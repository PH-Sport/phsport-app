// Los correos de PHSPORT: qué dice cada uno y cómo se ve. Sin nada de Deno ni de red, para
// poder probarlo con vitest.

const SITE = "https://phsport.app";

export interface EmailNotice {
  type: string; // 'assignment' | 'deadline' | 'access_granted' | 'system'
  title: string;
  message: string | null;
  link: string | null;
  meta?: { assignment_count?: number; design_title?: string } | null;
}

export interface EmailCopy {
  subject: string;
  headline: string;
  /** Solo si añade algo al titular. */
  body?: string;
  cta: string;
  url: string;
  /** Por qué le llega. */
  reason: string;
}

// Solo rutas de la app: con «@otro.com» o «//otro.com» el botón llevaría fuera.
const appUrl = (link: string | null | undefined, fallback: string): string =>
  SITE + (link && /^\/(?![/\\])/.test(link) ? link : fallback);

const NOTICE_REASON = "Puedes elegir qué avisos te llegan en Ajustes.";

export function buildCopy(notice: EmailNotice, recipient: string): EmailCopy {
  const body = notice.message?.trim() || undefined;

  switch (notice.type) {
    case "assignment": {
      const count = Number(notice.meta?.assignment_count) || 1;
      const design = notice.meta?.design_title?.trim();
      if (count > 1) {
        const headline = `Tienes ${count} diseños nuevos`;
        return {
          subject: headline,
          headline,
          cta: "Ver mis diseños",
          url: appUrl(notice.link, "/mi-semana"),
          reason: NOTICE_REASON,
        };
      }
      return {
        subject: design ? `Diseño nuevo: ${design}` : "Tienes un diseño nuevo",
        headline: "Tienes un diseño nuevo",
        body: design ? `«${design}»` : body,
        cta: "Ver el diseño",
        url: appUrl(notice.link, "/mi-semana"),
        reason: NOTICE_REASON,
      };
    }
    case "deadline":
      return {
        subject: "Entrega a punto de vencer",
        headline: "Entrega a punto de vencer",
        body,
        cta: "Ver mis diseños",
        url: appUrl(notice.link, "/mi-semana"),
        reason: NOTICE_REASON,
      };
    case "access_granted":
      return {
        subject: "Ya tienes acceso a PHSPORT",
        headline: "Ya tienes acceso",
        body: "Entra con tu correo y tu contraseña.",
        cta: "Entrar en PHSPORT",
        url: appUrl(notice.link, "/"),
        reason: `Te escribimos porque pediste acceso con ${recipient}.`,
      };
    default:
      return {
        subject: notice.title,
        headline: notice.title,
        body,
        cta: "Abrir PHSPORT",
        url: appUrl(notice.link, "/inicio"),
        reason: NOTICE_REASON,
      };
  }
}

const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** La versión de solo texto. Los filtros se fían menos de un correo que no la lleva. */
export function renderText(copy: EmailCopy): string {
  return [copy.headline, copy.body, `${copy.cta}: ${copy.url}`, `--\n${copy.reason}\nPHSPORT`]
    .filter(Boolean)
    .join("\n\n");
}

// Como las pantallas de entrada de la app: una columna en blanco, a la izquierda. Con tablas
// y estilos en línea porque Outlook ignora casi todo lo demás. El logo va en su cuadro negro:
// en modo oscuro hay programas que oscurecen el fondo y no la imagen, y en negro sin cuadro
// desaparecería. La misma pinta está en `supabase/templates/recovery.html`.
const FONT = "Geist,'Helvetica Neue',Helvetica,Arial,sans-serif";

export function renderHtml(copy: EmailCopy): string {
  const t = {
    headline: escapeHtml(copy.headline),
    body: copy.body ? escapeHtml(copy.body) : "",
    cta: escapeHtml(copy.cta),
    url: escapeHtml(copy.url),
    reason: escapeHtml(copy.reason),
  };
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t.headline}</title>
</head>
<body style="margin:0;padding:0;background-color:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;">
<tr><td align="center" style="padding:40px 24px;">
<table role="presentation" width="440" cellpadding="0" cellspacing="0" style="width:100%;max-width:440px;font-family:${FONT};text-align:left;">
<tr><td style="padding-bottom:28px;">
<img src="${SITE}/images/logo-ph-sport-email-192.png" width="48" height="48" alt="PHSPORT" style="display:block;width:48px;height:48px;border:0;border-radius:12px;">
</td></tr>
<tr><td>
<h1 style="margin:0;font-size:28px;line-height:36px;font-weight:700;letter-spacing:-0.02em;color:#0d0d0e;">${t.headline}</h1>${
    t.body
      ? `
<p style="margin:10px 0 0;font-size:16px;line-height:26px;color:#5f6068;">${t.body}</p>`
      : ""
  }
</td></tr>
<tr><td style="padding-top:28px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td align="center" bgcolor="#dc9e18" style="background-color:#dc9e18;border-radius:999px;">
<a href="${t.url}" style="display:block;padding:13px 24px;font-size:16px;line-height:24px;font-weight:600;color:#181b20;text-decoration:none;">${t.cta}</a>
</td></tr></table>
</td></tr>
<tr><td style="padding-top:40px;">
<p style="margin:0;padding-top:18px;border-top:1px solid #ececee;font-size:13px;line-height:20px;color:#6f7077;">${t.reason}<br>PHSPORT · Career Performance Agency</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
