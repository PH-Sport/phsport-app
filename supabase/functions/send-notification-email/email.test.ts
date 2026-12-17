import { describe, expect, it } from 'vitest';
import { buildCopy, renderHtml, renderText, type EmailNotice } from './email';

const notice = (over: Partial<EmailNotice>): EmailNotice => ({
  type: 'system',
  title: 'Aviso',
  message: null,
  link: null,
  ...over,
});
const copyOf = (over: Partial<EmailNotice>) => buildCopy(notice(over), 'ana@prueba.test');

describe('buildCopy', () => {
  it('varios diseños: el titular lo dice todo y no repite debajo', () => {
    const c = copyOf({ type: 'assignment', message: 'Se te han asignado 3 nuevos diseños', meta: { assignment_count: 3 } });
    expect(c.subject).toBe('Tienes 3 diseños nuevos');
    expect(c.body).toBeUndefined();
    expect(c.url).toBe('https://phsport.app/mi-semana');
  });

  it('un diseño: lleva su nombre y va a su ficha', () => {
    const c = copyOf({ type: 'assignment', link: '/disenos?open=1', meta: { assignment_count: 1, design_title: 'Cartel' } });
    expect(c).toMatchObject({ subject: 'Diseño nuevo: Cartel', body: '«Cartel»', url: 'https://phsport.app/disenos?open=1' });
  });

  it('acceso concedido: dice con qué correo se pidió', () => {
    const c = copyOf({ type: 'access_granted', title: 'x' });
    expect(c.headline).toBe('Ya tienes acceso');
    expect(c.reason).toContain('ana@prueba.test');
  });

  it('un tipo que no conoce manda lo que trae el aviso', () => {
    expect(copyOf({ type: 'nuevo', title: 'Hola', message: 'Texto' })).toMatchObject({ headline: 'Hola', body: 'Texto' });
  });

  it.each(['@otro.test', '//otro.test', '/\\otro.test', 'https://otro.test'])('el botón nunca sale de la app: %s', (link) => {
    expect(copyOf({ link }).url).toBe('https://phsport.app/inicio');
  });
});

describe('render', () => {
  it('lo que escribe la gente no se cuela como código', () => {
    const html = renderHtml(copyOf({ title: '<img src=x>', message: '"a" & \'b\'' }));
    expect(html).not.toContain('<img src=x>');
    expect(html).toContain('&#60;img src=x&#62;');
    expect(html).toContain('&#34;a&#34; &#38; &#39;b&#39;');
  });

  it('sin texto debajo del titular no deja el hueco', () => {
    expect(renderHtml(copyOf({})).match(/<p /g)).toHaveLength(1);
  });

  it('la versión de solo texto lleva el enlace entero', () => {
    expect(renderText(copyOf({ type: 'deadline', message: '«Cartel» vence en menos de 24 horas' }))).toBe(
      'Entrega a punto de vencer\n\n«Cartel» vence en menos de 24 horas\n\nVer mis diseños: https://phsport.app/mi-semana\n\n--\nPuedes elegir qué avisos te llegan en Ajustes.\nPHSPORT'
    );
  });
});
