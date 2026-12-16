import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { pushReceiptSchema } from '@/lib/api/schemas';
import { logger } from '@/lib/utils/logger';

/**
 * El móvil confirma que ha enseñado un aviso (public/sw.js). Va sin sesión a
 * propósito: el aviso puede llegar con la sesión caducada. Lo que autoriza es el
 * código, que viaja cifrado dentro del propio aviso y solo conoce ese móvil.
 */
export async function POST(request: Request) {
  const parsed = pushReceiptSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid receipt' }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('confirm_push_receipt', {
    p_notification: parsed.data.notification,
    p_device: parsed.data.device,
    p_code: parsed.data.code,
  });
  if (error) {
    logger.serverError('confirm_push_receipt failed:', error);
    return NextResponse.json({ error: 'Receipt not saved' }, { status: 500 });
  }
  return NextResponse.json({ ok: data === true });
}
