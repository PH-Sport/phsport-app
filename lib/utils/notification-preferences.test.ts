import { describe, it, expect } from 'vitest';
import {
  dbToUi,
  uiToDb,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from './notification-preferences';

describe('respaldo por correo', () => {
  it('apagado si no consta: quien apagó el correo en la versión anterior no recibe correos', () => {
    expect(dbToUi({ email: { assignment: false } }).emailBackup).toBe(false);
  });
  it('va y vuelve de la base', () => {
    const db = uiToDb({ ...DEFAULT_NOTIFICATION_PREFERENCES, emailBackup: true });
    expect(db.email_backup).toBe(true);
    expect(dbToUi(db).emailBackup).toBe(true);
  });
});

describe('un aviso que se añada más adelante', () => {
  it('a quien tiene el móvil activado le llega al móvil y no también por correo', () => {
    const ui = dbToUi({ email: {}, push: {}, email_backup: true });
    expect(ui.push.assignment).toBe(true);
    expect(ui.email.assignment).toBe(false);
  });
});

describe('notification-preferences push channel', () => {
  it('defaults push a true en los 3 eventos', () => {
    expect(DEFAULT_NOTIFICATION_PREFERENCES.push).toEqual({
      assignment: true,
      review: true,
      upcomingDeadlines: true,
    });
  });

  it('dbToUi rellena push ausente a true (retrocompatible)', () => {
    const ui = dbToUi({ email: {}, in_app: {} });
    expect(ui.push).toEqual({
      assignment: true,
      review: true,
      upcomingDeadlines: true,
    });
  });

  it('dbToUi lee push desde snake_case', () => {
    const ui = dbToUi({
      push: { assignment: false, review_request: false, review_result: false, deadline: false },
    });
    expect(ui.push).toEqual({
      assignment: false,
      review: false,
      upcomingDeadlines: false,
    });
  });

  it('uiToDb serializa push a snake_case', () => {
    const db = uiToDb(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(db.push).toEqual({
      assignment: true,
      review_request: true,
      review_result: true,
      deadline: true,
    });
  });

  it('round-trip preserva push', () => {
    const start = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      push: { assignment: false, review: false, upcomingDeadlines: true },
    };
    expect(dbToUi(uiToDb(start))).toEqual(start);
  });
});

// La fila «Revisión» (P3.2, 2026-12-04) sustituye a «Cambios de Estado». Las
// funciones de envío buscan la preferencia por el tipo del aviso, así que lo que
// importa es que se guarden con esos nombres exactos.
describe('notification-preferences, fila «Revisión»', () => {
  it('apagarla apaga los dos avisos de revisión, con el nombre de su tipo', () => {
    const ui = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      email: { assignment: true, review: false, upcomingDeadlines: true },
    };
    const db = uiToDb(ui);
    expect(db.email?.review_request).toBe(false);
    expect(db.email?.review_result).toBe(false);
  });

  it('ya no escribe la clave de «Cambios de Estado»', () => {
    const db = uiToDb(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(db.email).not.toHaveProperty('status_change');
    expect(db.push).not.toHaveProperty('status_change');
  });

  it('un perfil antiguo con «Cambios de Estado» apagado no apaga «Revisión»', () => {
    const ui = dbToUi({ email: { status_change: false } });
    expect(ui.email.review).toBe(true);
  });

  it('si solo una de las dos está apagada, la fila se ve apagada', () => {
    const ui = dbToUi({ push: { review_request: true, review_result: false } });
    expect(ui.push.review).toBe(false);
  });
});
