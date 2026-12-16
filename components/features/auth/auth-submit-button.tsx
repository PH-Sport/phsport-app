import { Button } from 'mochi-ui';

interface AuthSubmitButtonProps {
  loading: boolean;
  loadingLabel: string;
  children: React.ReactNode;
  disabled?: boolean;
}

/** Botón submit estándar de forms de auth, con loader integrado. */
export function AuthSubmitButton({ loading, loadingLabel, children, disabled }: AuthSubmitButtonProps) {
  return (
    <Button
      type="submit"
      variant="accent"
      fullWidth
      disabled={disabled}
      status={loading ? 'loading' : 'idle'}
      loadingLabel={loadingLabel}
    >
      {children}
    </Button>
  );
}
