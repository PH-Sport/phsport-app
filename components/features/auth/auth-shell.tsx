import { PhSportMark } from '@/components/layout/ph-sport-mark';

/** Entrada, contraseña, invitación y la espera a que te acepten: una sola columna (P3.6). */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    // Los huecos de arriba y abajo cuentan con la muesca y la barra del iPhone: instalada,
    // la app dibuja también debajo de ellas.
    <div className="flex min-h-svh flex-col bg-background px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center">
        <PhSportMark className="mb-8 h-9 self-start text-foreground" />
        {children}
      </main>
      <p className="mt-8 text-center text-[13px] text-muted-foreground">
        PHSPORT · Career Performance Agency
      </p>
    </div>
  );
}
