// Edge function: manda por correo un aviso. La llama `dispatch_notification_email` con la
// entrega que toca; los textos y el aspecto están en `email.ts`.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";
import { buildCopy, renderHtml, renderText, type EmailNotice } from "./email.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL") || "noreply@phsport.app";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface DeliveryRecord {
  status: "queued" | "sending" | "sent" | "failed" | "timeout" | "skipped";
  attempt_count: number;
  backup: boolean;
  notifications: (EmailNotice & { user_id: string }) | null;
}

const MAX_EMAIL_ATTEMPTS = 3;

const nextRetryAtFromAttempt = (attemptCount: number): string | null => {
  if (attemptCount >= MAX_EMAIL_ATTEMPTS) return null;
  const minutes = attemptCount <= 1 ? 1 : attemptCount === 2 ? 5 : 15;
  return new Date(Date.now() + minutes * 60_000).toISOString();
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

Deno.serve(async (req: Request) => {
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);
  let deliveryId: string | null = null;
  let attemptCount = 0;

  const updateDelivery = (values: Record<string, unknown>) =>
    supabase
      .from("notification_email_deliveries")
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq("id", deliveryId);

  try {
    if (!RESEND_API_KEY) {
      console.error("Missing RESEND_API_KEY");
      return json({ error: "Missing RESEND_API_KEY" }, 500);
    }

    // De la petición solo se toma qué entrega es: a quién va y qué dice se lee en la base.
    const { delivery_id: requested } = (await req.json()) as { delivery_id?: string };
    if (!requested) return json({ error: "delivery_id required" }, 400);

    const { data, error: deliveryError } = await supabase
      .from("notification_email_deliveries")
      .select("status, attempt_count, backup, notifications(*)")
      .eq("id", requested)
      .maybeSingle();
    const delivery = data as unknown as DeliveryRecord | null;
    const notice = delivery?.notifications;
    if (!delivery || !notice) {
      console.error("Delivery record not found:", deliveryError);
      return json({ error: "Delivery record not found" }, 404);
    }
    if (delivery.status === "sent" || delivery.status === "skipped") {
      return json({ success: true, duplicate: true });
    }
    deliveryId = requested;
    attemptCount = delivery.attempt_count;
    await updateDelivery({ status: "sending", last_error: null });

    const { data: userData, error: userError } = await supabase.auth.admin.getUserById(notice.user_id);
    const recipient = userData?.user?.email;
    if (userError || !recipient) {
      console.error("Error getting user email:", userError);
      return json({ error: "User or Email not found" }, 404);
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("notification_preferences")
      .eq("id", notice.user_id)
      .single();
    if (profileError) {
      console.error("Error getting preferences:", profileError);
      return json({ error: "Profile/Preferences not found" }, 404);
    }

    // Lo que la persona no ha tocado cuenta como encendido. El de respaldo (migración 061)
    // sale aunque el correo esté apagado: la base ya ha comprobado que el móvil no lo ha
    // recibido.
    const prefs = profile.notification_preferences as { email?: Record<string, boolean> } | null;
    if (!delivery.backup && prefs?.email?.[notice.type] === false) {
      await updateDelivery({
        status: "skipped",
        sent_at: new Date().toISOString(),
        next_retry_at: null,
        last_error: "Skipped due to user notification preference",
      });
      return json({ skipped: true, reason: "User preference" });
    }

    const copy = buildCopy(notice, recipient);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: `PHSPORT <${FROM_EMAIL}>`,
        to: [recipient],
        subject: copy.subject.replace(/[\r\n]+/g, " ").trim(),
        html: renderHtml(copy),
        text: renderText(copy),
      }),
    });
    const result = await response.json();

    if (!response.ok) {
      console.error("Resend API Error:", result);
      const isTransient = response.status >= 500 || response.status === 429;
      await updateDelivery({
        status: "failed",
        last_error: JSON.stringify(result).slice(0, 1000),
        next_retry_at: isTransient ? nextRetryAtFromAttempt(attemptCount) : null,
      });
      return json({ error: result }, 400);
    }

    await updateDelivery({
      status: "sent",
      provider_message_id: result.id ?? null,
      sent_at: new Date().toISOString(),
      next_retry_at: null,
      last_error: null,
    });
    return json({ success: true, id: result.id });
  } catch (error) {
    console.error("send-notification-email exception:", error);
    if (deliveryId) {
      await updateDelivery({
        status: /timeout/i.test(String(error)) ? "timeout" : "failed",
        last_error: String(error).slice(0, 1000),
        next_retry_at: nextRetryAtFromAttempt(attemptCount),
      });
    }
    return json({ error: String(error) }, 500);
  }
});
