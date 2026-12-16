import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

/**
 * El `test` de las pruebas que entran con sesión. Deja en pausa la ventana que invita a
 * activar los avisos (`components/pwa/push-invite.tsx`): sale sola en las pantallas de
 * entrada y lo tapa todo. Para la app es como si alguien acabara de pulsar «Ahora no»;
 * solo cambia lo que se lee en ese navegador.
 */
export const test = base.extend({
  page: async ({ page }, run) => {
    await page.addInitScript(() => {
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key: string) {
        if (key.startsWith('phsport-push-invite:')) return JSON.stringify({ times: 1, at: Date.now() });
        return read.call(this, key);
      };
    });
    await run(page);
  },
});
