import { useState } from 'react';

/**
 * El último valor que hubo. Una ventana de Mochi sigue en pantalla mientras se cierra,
 * y quien la abre suele soltar sus datos justo al cerrarla: sin esto se vaciaría a media
 * salida («¿Eliminar a este usuario?» en vez del nombre).
 *
 * Solo con algo que no se cree en cada render (un estado, un dato de SWR): un objeto
 * nuevo cada vez no acabaría nunca.
 */
export function useLastValue<T>(value: T | null | undefined): T | null {
  const [last, setLast] = useState<T | null>(value ?? null);
  // En el render y no en un efecto: así no nace ni un fotograma con lo de antes.
  if (value != null && value !== last) setLast(value);
  return value ?? last;
}
