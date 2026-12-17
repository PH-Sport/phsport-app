import { Button } from 'mochi-ui';

interface AuthSubmitButtonProps {
  loading: boolean;
  loadingLabel: string;
  children: React.ReactNode;
}

/** El botón principal de las pantallas de entrada. Mientras carga no atiende más pulsaciones. */
export function AuthSubmitButton({ loading, loadingLabel, children }: AuthSubmitButtonProps) {
  return (
    <Button
      type="submit"
      variant="accent"
      size="lg"
      fullWidth
      status={loading ? 'loading' : 'idle'}
      loadingLabel={loadingLabel}
    >
      {children}
    </Button>
  );
}
