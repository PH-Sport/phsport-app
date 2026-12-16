/** La salida secundaria bajo el botón: «He olvidado mi contraseña», «Volver a la entrada». */
export function AuthTextButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mx-auto block min-h-11 rounded-md px-3 text-sm font-medium text-muted-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </button>
  );
}
