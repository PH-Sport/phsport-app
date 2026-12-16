import type { Page } from '@playwright/test';

/**
 * Elige en un desplegable por su nombre, por texto o por orden. En táctil el de Mochi es
 * un `<select>` del sistema, que no se abre ni se toca como una lista dibujada por la app.
 */
export async function elegir(page: Page, campo: string, opcion: string | number) {
  const desplegable = page.getByRole('combobox', { name: campo });
  if (await desplegable.evaluate((el) => el.tagName === 'SELECT')) {
    await desplegable.selectOption(typeof opcion === 'number' ? { index: opcion } : { label: opcion });
    return;
  }
  await desplegable.click();
  const lista = page.getByRole('option');
  await (typeof opcion === 'number' ? lista.nth(opcion) : page.getByRole('option', { name: opcion, exact: true })).click();
}
