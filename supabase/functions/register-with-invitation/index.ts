// Edge function: crea una cuenta con una invitación, de una persona o de un grupo.
//
// Primero aparta la plaza y luego crea la cuenta, que nace con el correo ya dado por bueno:
// el alta no depende de que llegue ninguno. El paso de reserva a solicitud lo hace la base al
// nacer la cuenta (`handle_new_user`, migración 065), así que no puede quedar una sin apuntar.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";
import { parseSignUp } from "./signup.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Outcome =
  | "pending" // hay que aceptarle
  | "ready" // ya puede entrar
  | "gone" // el enlace no vale: anulado, caducado o inventado
  | "full"
  | "exists" // ya hay una cuenta con ese correo
  | "weak_password"
  | "invalid"
  | "failed";

const reply = (outcome: Outcome) =>
  new Response(JSON.stringify({ outcome }), {
    status: outcome === "failed" ? 500 : outcome === "invalid" ? 400 : 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply("invalid");

  const signUp = parseSignUp(await req.json().catch(() => null));
  if (typeof signUp === "string") return reply(signUp);

  const { data: seats, error: seatError } = await supabase.rpc("reserve_invitation_seat", {
    p_token: signUp.token,
    p_email: signUp.email,
    p_full_name: `${signUp.givenName} ${signUp.familyName}`,
  });
  const seat = seats?.[0];
  if (seatError || !seat) {
    console.error("reserve_invitation_seat:", seatError);
    return reply("failed");
  }
  if (seat.state !== "open") return reply(seat.state);

  const { error } = await supabase.auth.admin.createUser({
    email: signUp.email,
    password: signUp.password,
    email_confirm: true,
    user_metadata: {
      given_name: signUp.givenName,
      family_name: signUp.familyName,
      alias: signUp.alias,
      reservation: seat.reservation,
    },
  });
  if (!error) return reply(seat.needs_approval ? "pending" : "ready");

  const { error: releaseError } = await supabase.rpc("release_invitation_seat", {
    p_reservation: seat.reservation,
  });
  if (releaseError) console.error("release_invitation_seat:", releaseError);

  if (error.code === "email_exists" || error.code === "user_already_exists") return reply("exists");
  if (error.code === "weak_password") return reply("weak_password");
  console.error("createUser:", error.code, error.status, error.message);
  // Si han anulado el enlace a mitad del alta, se dice eso y no «inténtalo de nuevo».
  const { data: info } = await supabase.rpc("invitation_info", { p_token: signUp.token });
  return reply(info?.[0]?.state === "gone" ? "gone" : "failed");
});
