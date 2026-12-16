export type NotificationChannel = 'email' | 'in_app' | 'push';
export type NotificationEvent =
  | 'assignment'
  | 'review'
  | 'upcomingDeadlines';

export type NotificationChannelPrefs = Record<NotificationEvent, boolean>;

export interface NotificationPreferences {
  email: NotificationChannelPrefs;
  in_app: NotificationChannelPrefs;
  push: NotificationChannelPrefs;
  /**
   * El correo está apagado porque los avisos van al móvil, y sale si el móvil falla.
   * Solo lo enciende activar el móvil: quien apagó el correo a mano no recibe ninguno.
   * Guardar desde la versión anterior de la app lo borra, y eso la deja como estaba.
   */
  emailBackup: boolean;
}

/**
 * Forma en la base (snake_case, todo opcional). La función que manda el push
 * busca la clave por el tipo del aviso, así que las de revisión se llaman como
 * esos tipos: `review_request` (a quien revisa, al subirse un diseño) y
 * `review_result` (al diseñador, aprobado o con cambios). Las dos van juntas
 * en la fila «Revisión» de Ajustes. Por correo no se mandan (la base se los
 * salta en `notify_user_email`); en el canal del correo se guardan igual, sin
 * efecto, para que la forma sea la misma en los tres canales.
 *
 * `status_change` fue la fila «Cambios de Estado», que no controlaba ningún
 * aviso (la app nunca lo manda) y se quitó el 2026-12-04 (P3.2). Puede seguir
 * guardada en perfiles antiguos: no se lee y se deja de escribir.
 */
interface ChannelDb {
  assignment?: boolean;
  review_request?: boolean;
  review_result?: boolean;
  deadline?: boolean;
  status_change?: boolean;
}

export interface NotificationPreferencesDb {
  email?: ChannelDb;
  in_app?: ChannelDb;
  push?: ChannelDb;
  email_backup?: boolean;
}

const ALL_ON: NotificationChannelPrefs = {
  assignment: true,
  review: true,
  upcomingDeadlines: true,
};

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  email: { ...ALL_ON },
  in_app: { ...ALL_ON },
  push: { ...ALL_ON },
  emailBackup: false,
};

function channelToUi(db: ChannelDb | undefined, missing = true): NotificationChannelPrefs {
  return {
    assignment: db?.assignment ?? missing,
    // Desde la app siempre se escriben a la vez; si alguna vez difieren, la fila
    // se ve apagada en cuanto una de las dos lo esté, para no prometer un aviso
    // que no llega.
    review: (db?.review_request ?? missing) && (db?.review_result ?? missing),
    upcomingDeadlines: db?.deadline ?? missing,
  };
}

function channelToDb(ui: NotificationChannelPrefs): ChannelDb {
  return {
    assignment: ui.assignment,
    review_request: ui.review,
    review_result: ui.review,
    deadline: ui.upcomingDeadlines,
  };
}

/**
 * De la base a la forma de la pantalla; lo que falta cuenta como encendido, menos el
 * correo de quien ya recibe en el móvil: un aviso nuevo no le llega por los dos sitios.
 */
export function dbToUi(db: NotificationPreferencesDb): NotificationPreferences {
  return {
    email: channelToUi(db.email, !db.email_backup),
    in_app: channelToUi(db.in_app),
    push: channelToUi(db.push),
    emailBackup: db.email_backup ?? false,
  };
}

/** De la pantalla a lo que se guarda en la base. */
export function uiToDb(ui: NotificationPreferences): NotificationPreferencesDb {
  return {
    email: channelToDb(ui.email),
    in_app: channelToDb(ui.in_app),
    push: channelToDb(ui.push),
    email_backup: ui.emailBackup,
  };
}
