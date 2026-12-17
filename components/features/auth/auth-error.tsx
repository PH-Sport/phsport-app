interface AuthErrorProps {
  message: string;
}

/** Error que no es de un campo concreto. No pinta nada si no hay mensaje. */
export function AuthError({ message }: AuthErrorProps) {
  if (!message) return null;
  return (
    // El rojo del texto es el de los avisos de Mochi: `text-destructive` sobre su propio
    // fondo se quedaba en 4,2 de contraste.
    <p
      role="alert"
      className="rounded-2xl bg-destructive/10 px-5 py-3 text-sm text-[color:var(--mochi-danger-strong)]"
    >
      {message}
    </p>
  );
}
