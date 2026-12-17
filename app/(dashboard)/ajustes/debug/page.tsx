import { redirect } from 'next/navigation';
import { DebugPage } from '@/components/features/account/debug-page';
import { getServerAuth } from '@/lib/auth/get-server-auth';
import { isDevAccount } from '@/lib/utils/access';

/**
 * Se mira en el servidor, con la cuenta real: probando un rol o viendo la app como una
 * persona, la cuenta de desarrollador entra igual. Es por donde se sale de las dos cosas.
 */
export default async function Page() {
  const { profile } = await getServerAuth();
  if (!isDevAccount(profile)) redirect('/ajustes');
  return <DebugPage />;
}
