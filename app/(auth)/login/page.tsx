import { LoginScreen } from '@/components/features/auth/login-screen';
import { failedLinkFromQuery } from '@/lib/utils/auth-link';

interface LoginPageProps {
  searchParams: Promise<{ error?: string | string[] }>;
}

/** El aviso de un enlace que ya no vale se lee en el servidor: así no asoma antes la entrada. */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;
  return <LoginScreen failedLink={failedLinkFromQuery(error)} />;
}
