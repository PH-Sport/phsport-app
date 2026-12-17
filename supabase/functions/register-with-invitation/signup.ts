// Qué se admite al darse de alta. Sin Deno ni red, para poder probarlo con vitest.

export interface SignUp {
  token: string;
  givenName: string;
  familyName: string;
  alias: string | null;
  email: string;
  password: string;
}

const MAX_NAME = 80;

// Los mismos topes que `lib/utils/password.ts`: aquí no se puede importar de la app.
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

// Sin saltos de línea ni caracteres invisibles: el nombre sale en un aviso y en la lista
// donde se decide a quién se deja entrar.
const clean = (value: unknown): string =>
  typeof value === "string" ? value.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim() : "";

/** Solo recoge los campos de la lista: un rol o un tipo de cuenta en la petición se pierde. */
export function parseSignUp(body: unknown): SignUp | "invalid" | "weak_password" {
  const b = (body ?? {}) as Record<string, unknown>;
  const token = typeof b.token === "string" ? b.token : "";
  const givenName = clean(b.given_name);
  const familyName = clean(b.family_name);
  const alias = clean(b.alias) || null;
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const password = typeof b.password === "string" ? b.password : "";

  if (!/^[A-Za-z0-9]{16,64}$/.test(token)) return "invalid";
  if (!givenName || !familyName) return "invalid";
  if ([givenName, familyName, alias ?? ""].some((n) => n.length > MAX_NAME)) return "invalid";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "invalid";
  if (
    [...password].length < MIN_PASSWORD_LENGTH ||
    new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES
  ) {
    return "weak_password";
  }
  return { token, givenName, familyName, alias, email, password };
}
