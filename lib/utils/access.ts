/**
 * Permisos por roles — la única fuente de verdad de QUÉ permisos existen.
 *
 * La base guarda roles y qué permisos tiene cada uno (fijados por migración:
 * no hay pantalla que los edite); el código decide qué permisos existen y qué
 * significa cada uno. Añadir un permiso es añadirlo a PERMISSIONS y darlo al
 * rol que toque en una migración de una fila.
 *
 * Todo lo de aquí es puro: lo usan el navegador, el servidor y el middleware.
 */

export const PERMISSIONS = [
  'invitar_personal',
  // `invitar_jugadores` existió con la sección Jugadores y se retiró con ella
  // (migración 052). Si vuelve, vuelve aquí y en una migración.
  'gestionar_roles',
  'recibir_asignaciones',
  // Los de Agentes van aparte de los de creativo a propósito: `gestionar_roles`
  // abre también borrar cuentas, leer la auditoría y mandar avisos, e
  // `invitar_personal` invita a creativo; un responsable no debe tener nada de eso.
  'invitar_agentes',
  'gestionar_agentes',
  // Dar de alta y editar jugadores de la cartera (migración 064). Hasta entonces era de todo
  // Agentes; desde que entran personas que solo consultan, un agente la ve y nada más.
  'editar_campograma',
  // Dar de baja y recuperar jugadores de la cartera.
  'dar_de_baja_jugadores',
  // Dar un diseño por aprobado en el feed de revisión (migración 056). Opinar puede
  // todo creativo; cerrar la revisión, solo quien tenga este.
  'aprobar_disenos',
  // Crear, cambiar y borrar en el Mercado (migración 058). Leerlo es de todo Agentes.
  'editar_mercado',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const DEPARTMENTS = ['creativo', 'agentes'] as const;
export type Department = (typeof DEPARTMENTS)[number];

/** Barrera dura: un futbolista no tiene roles, tenga lo que tenga en la tabla. */
export type AccountKind = 'AGENCIA' | 'JUGADOR';

export interface ProfileRole {
  id: string;
  name: string;
  department: Department;
  permissions: readonly Permission[];
}

/** Lo mínimo que hace falta de un perfil para decidir acceso. */
export interface ProfileWithRoles {
  id: string;
  given_name: string;
  family_name?: string | null;
  alias?: string | null;
  full_name: string;
  display_name: string;
  kind: AccountKind;
  roles: ProfileRole[];
  avatar_url?: string | null;
  is_dev?: boolean;
  /** Rol con el que trabaja una cuenta con `is_dev` (página Debug). Sin la marca no cuenta. */
  dev_role?: ProfileRole | null;
  accent_color?: string | null;
}

/**
 * Selección para traer un perfil CON sus roles en una sola petición.
 * `profile_roles` tiene dos claves hacia `profiles` (quién lo tiene y quién lo
 * dio), así que hay que decirle a PostgREST cuál seguir.
 */
export const PROFILE_ROLES_EMBED =
  'profile_roles!profile_roles_profile_id_fkey(role:roles(id, name, department, role_permissions(permission)))';
const DEV_ROLE_EMBED =
  'dev_role:roles!profiles_dev_role_id_fkey(id, name, department, role_permissions(permission))';
export const PROFILE_WITH_ROLES_SELECT = `*, ${PROFILE_ROLES_EMBED}, ${DEV_ROLE_EMBED}`;

export interface RawRole {
  id: string;
  name: string;
  department: string;
  role_permissions?: { permission: string }[] | null;
}
/** Forma anidada que devuelve PostgREST con PROFILE_ROLES_EMBED. */
export interface RawProfileRoles {
  profile_roles?: { role: RawRole | null }[] | null;
  dev_role?: RawRole | null;
}

function isPermission(x: string): x is Permission {
  return (PERMISSIONS as readonly string[]).includes(x);
}
function isDepartment(x: string): x is Department {
  return (DEPARTMENTS as readonly string[]).includes(x);
}

function toRole(r: RawRole | null | undefined): ProfileRole | null {
  if (!r || !isDepartment(r.department)) return null;
  return {
    id: r.id,
    name: r.name,
    department: r.department,
    permissions: (r.role_permissions ?? []).map((p) => p.permission).filter(isPermission),
  };
}

/**
 * Convierte la forma anidada de PostgREST en `roles: ProfileRole[]`.
 * Permisos o departamentos que el código no conoce se descartan en silencio:
 * un permiso que no existe en PERMISSIONS no puede dar acceso a nada.
 */
export function normalizeProfile<T extends RawProfileRoles>(
  raw: T
): Omit<T, 'profile_roles' | 'dev_role'> & { roles: ProfileRole[]; dev_role: ProfileRole | null } {
  const { profile_roles, dev_role, ...rest } = raw;
  const roles: ProfileRole[] = [];
  for (const row of profile_roles ?? []) {
    const role = toRole(row?.role);
    if (role) roles.push(role);
  }
  return { ...rest, roles, dev_role: toRole(dev_role) };
}

/**
 * Una fila de `profiles` con el embed, tal como llega de supabase-js (tipada
 * como `any` por el `*`), convertida en perfil. El único cast vive aquí.
 */
export function toProfile(raw: unknown): ProfileWithRoles {
  return normalizeProfile(raw as RawProfileRoles & Omit<ProfileWithRoles, 'roles'>) as ProfileWithRoles;
}

/**
 * Si Revisión es ya para el equipo. La app sale a producción sin ella (Mario,
 * 2026-12-16): falta probarla con el equipo y decidir sus reglas, y sus avisos solo
 * le llegan a él (`review_notices_live()` en la base, migración 057). Las dos cosas
 * se encienden a la vez: con la pestaña puesta y los avisos apagados, los diseñadores
 * subirían imágenes sin que nadie se enterase.
 */
const REVIEW_OPEN_TO_TEAM = false;

export interface Access {
  kind: AccountKind | null;
  permissions: ReadonlySet<Permission>;
  departments: ReadonlySet<Department>;
  /** Si ve Revisión: la pestaña, subir imágenes desde la ficha y sus avisos. */
  review: boolean;
  roleNames: string[];
  can: (permission: Permission) => boolean;
  inDepartment: (department: Department) => boolean;
}

const NO_ACCESS: Access = {
  kind: null,
  permissions: new Set(),
  departments: new Set(),
  review: false,
  roleNames: [],
  can: () => false,
  inDepartment: () => false,
};

/**
 * ¿Es la cuenta de desarrollador? Mira la cuenta y no lo que puede ahora mismo: probando
 * un rol sigue siéndolo, y por eso puede volver a la página Debug a quitarlo.
 */
export function isDevAccount(
  profile: Pick<ProfileWithRoles, 'kind' | 'is_dev'> | null | undefined
): boolean {
  return profile?.is_dev === true && profile.kind === 'AGENCIA';
}

/**
 * Lo que la cuenta de desarrollador tiene por su marca, sin rol (pendiente 6
 * del estado): todos los departamentos y todos los poderes. Todos menos
 * `recibir_asignaciones`, que no es un poder sino «ser diseñador»: con él la
 * cuenta tomaría la cara de diseñador y entraría en /mi-semana. La base hace lo
 * mismo con `is_dev` en `has_permission` e `in_department` (migraciones 053 y
 * 054); si esto cambia, cambia allí también.
 */
const DEV_PERMISSIONS: readonly Permission[] = PERMISSIONS.filter((p) => p !== 'recibir_asignaciones');

/**
 * Une los permisos de todos los roles, más los de la marca de desarrollador,
 * que suma y nunca quita. Un JUGADOR no obtiene nada, tenga la marca o no.
 *
 * Si la cuenta con la marca está probando un rol (página Debug), cuenta ese rol
 * y nada más, igual que en la base. Con una diferencia a propósito: aquí
 * `recibir_asignaciones` sí vale, porque es lo que da la cara de diseñador. En la
 * base no, para que la cuenta nunca sirva de destino de una asignación.
 *
 * Revisión, mientras no sea para el equipo, solo la ve la cuenta de desarrollador, y
 * no cuando prueba un rol: ahí tiene que ver lo mismo que ellos.
 */
export function deriveAccess(
  profile: Pick<ProfileWithRoles, 'kind' | 'roles' | 'is_dev' | 'dev_role'> | null | undefined,
  reviewOpenToTeam: boolean = REVIEW_OPEN_TO_TEAM
): Access {
  if (!profile) return NO_ACCESS;
  if (profile.kind !== 'AGENCIA') {
    return { ...NO_ACCESS, kind: profile.kind, roleNames: profile.roles.map((r) => r.name) };
  }
  const testRole = profile.is_dev ? profile.dev_role : null;
  const activeRoles = testRole ? [testRole] : profile.roles;
  const permissions = new Set<Permission>();
  const departments = new Set<Department>();
  for (const role of activeRoles) {
    departments.add(role.department);
    for (const p of role.permissions) permissions.add(p);
  }
  if (profile.is_dev && !testRole) {
    for (const d of DEPARTMENTS) departments.add(d);
    for (const p of DEV_PERMISSIONS) permissions.add(p);
  }
  return {
    kind: profile.kind,
    permissions,
    departments,
    review: reviewOpenToTeam || (!!profile.is_dev && !testRole),
    roleNames: activeRoles.map((r) => r.name),
    can: (p) => permissions.has(p),
    inDepartment: (d) => departments.has(d),
  };
}

/**
 * Qué cara de la app ve cada cuenta. Sustituye a `role === 'ADMIN'`:
 * quien recibe asignaciones ve su semana y su panel; quien no, el del equipo.
 * Sin perfil resuelto, la cara de menos privilegio (igual que antes).
 */
export type ViewMode = 'manager' | 'designer' | 'agent';

export function viewModeFor(
  profile: Pick<ProfileWithRoles, 'kind' | 'roles' | 'is_dev' | 'dev_role'> | null | undefined
): ViewMode {
  if (!profile) return 'designer';
  // Una cuenta JUGADOR (ya no nacen: Jugadores salió de la app, migración 052)
  // no tiene cara propia: deriveAccess no le da nada y cae como una sin roles.
  const access = deriveAccess(profile);
  // Solo es «agente» quien no tiene nada en creativo: quien tiene los dos
  // departamentos conserva su cara de creativo y ve el campograma como una
  // entrada más de la navegación.
  if (!access.inDepartment('creativo') && access.inDepartment('agentes')) return 'agent';
  return access.can('recibir_asignaciones') ? 'designer' : 'manager';
}

/** Página de entrada tras iniciar sesión. */
export function homeFor(mode: ViewMode): string {
  switch (mode) {
    case 'designer':
      return '/mi-semana';
    case 'agent':
      return '/campograma';
    default:
      return '/inicio';
  }
}

/**
 * Página de entrada contando con la vista elegida (la cuenta de desarrollador y quien
 * está en dos departamentos): en Agentes entra en el campograma; en Marketing, como
 * siempre. Para el resto de cuentas la vista no cuenta. La regla de quién elige vista es
 * `usesDepartmentView` (navigation.ts); aquí se repite para no importar en círculo.
 */
export function homeForProfile(
  profile: Pick<ProfileWithRoles, 'kind' | 'roles' | 'is_dev' | 'dev_role'> | null | undefined,
  view: Department
): string {
  const usesView =
    profile?.kind === 'AGENCIA' &&
    (profile.is_dev ? !profile.dev_role : new Set(profile.roles.map((r) => r.department)).size > 1);
  if (usesView && view === 'agentes') return homeFor('agent');
  return homeFor(viewModeFor(profile));
}

/** Clases de color por cara — literales completos para que Tailwind las detecte. */
export const VIEW_MODE_ACCENT: Record<ViewMode, string> = {
  manager: 'bg-primary/15 text-primary-text',
  designer: 'bg-role-designer/15 text-role-designer',
  agent: 'bg-foreground/10 text-foreground',
};

/**
 * Texto del distintivo bajo el nombre: los roles, o un guion si no hay. La cuenta
 * de desarrollador no tiene rol (055): su acceso sale de la marca, y eso es lo que
 * dice. El rol que esté probando ya lo anuncia su píldora.
 */
export function roleBadgeLabel(
  profile: (Pick<ProfileWithRoles, 'roles'> & { is_dev?: boolean }) | null | undefined
): string {
  if (profile?.is_dev) return 'Desarrollador · acceso maestro';
  const names = profile?.roles.map((r) => r.name) ?? [];
  return names.length ? names.join(' · ') : '—';
}

/** Lo que da pertenecer al departamento, sin ningún permiso. */
const DEPARTMENT_BASE: Record<Department, string> = {
  creativo: 'Crea y reparte diseños',
  agentes: 'Ve la cartera y el mercado',
};

/** Cada permiso dicho en llano, para la frase de `roleSummary`. */
const PERMISSION_PHRASE: Record<Permission, string> = {
  invitar_personal: 'invita a creativo',
  gestionar_roles: 'cambia roles y borra cuentas',
  recibir_asignaciones: 'recibe diseños',
  invitar_agentes: 'invita agentes',
  gestionar_agentes: 'cambia sus roles',
  editar_campograma: 'edita la cartera',
  dar_de_baja_jugadores: 'da de baja y recupera jugadores',
  aprobar_disenos: 'aprueba diseños',
  editar_mercado: 'edita el mercado',
};

/**
 * Qué puede hacer quien tiene este rol, en una frase. Sale de los permisos que
 * el rol tiene en la base, no de su nombre: si cambian sus permisos, cambia la
 * frase. La enseñan los selectores de rol (Miembros e invitar) para que se vea
 * lo que se da antes de darlo.
 */
export function roleSummary(role: { department: Department; permissions: readonly Permission[] }): string {
  const parts = [
    DEPARTMENT_BASE[role.department],
    ...PERMISSIONS.filter((p) => role.permissions.includes(p)).map((p) => PERMISSION_PHRASE[p]),
  ];
  const sentence = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : parts[0];
  return `${sentence}.`;
}

/**
 * Departamentos cuyos roles puede repartir esta cuenta en Miembros.
 * `gestionar_roles` es el de siempre y vale para todos; `gestionar_agentes`
 * solo para Agentes (spec 2026-10-11 §2: un responsable no hace a nadie Gestor).
 */
export function departmentsManagedBy(access: Pick<Access, 'can'>): Department[] {
  if (access.can('gestionar_roles')) return [...DEPARTMENTS];
  return access.can('gestionar_agentes') ? ['agentes'] : [];
}

/** Departamentos a cuyos roles puede invitar. Misma regla que la RLS de `invitations` (migración 050). */
export function departmentsInvitableBy(access: Pick<Access, 'can'>): Department[] {
  if (access.can('gestionar_roles')) return [...DEPARTMENTS];
  const out: Department[] = [];
  if (access.can('invitar_personal')) out.push('creativo');
  if (access.can('invitar_agentes')) out.push('agentes');
  return out;
}

export function canSeeMembers(access: Pick<Access, 'can'>): boolean {
  return departmentsManagedBy(access).length > 0 || departmentsInvitableBy(access).length > 0;
}

/**
 * A quién ve en Miembros. Quien gestiona roles, a todos; el resto, solo a la
 * gente de los departamentos en los que invita o reparte. Ver nombres ajenos
 * no es un riesgo (la base deja leer perfiles a todo el personal), pero una
 * tarjeta que no puedes tocar es ruido.
 */
export function membersVisibleTo<T extends Pick<ProfileWithRoles, 'roles'>>(
  members: T[],
  access: Pick<Access, 'can'>
): T[] {
  if (access.can('gestionar_roles')) return members;
  const depts = new Set<Department>([...departmentsManagedBy(access), ...departmentsInvitableBy(access)]);
  return members.filter((m) => m.roles.some((r) => depts.has(r.department)));
}

/**
 * ¿Está dentro? Un rol, o la marca de desarrollador. Lo mismo que `is_staff` en la base: sin
 * esto no lee nada del equipo, y la app enseña la espera en vez de pantallas vacías.
 */
export function isStaff(profile: Pick<ProfileWithRoles, 'kind' | 'roles' | 'is_dev'>): boolean {
  return profile.kind === 'AGENCIA' && (!!profile.is_dev || profile.roles.length > 0);
}

/**
 * Lo único que puede dar un enlace de grupo: un rol de Agentes sin ningún permiso, es decir,
 * de solo lectura. La base lo vuelve a comprobar (`is_group_role`, migración 065).
 */
export function isGroupRole(role: { department: Department; permissions: readonly Permission[] }): boolean {
  return role.department === 'agentes' && role.permissions.length === 0;
}

/**
 * Rol que viene marcado al invitar: el de menos permisos del primer
 * departamento que tenga roles. Así sale «Diseñador» para creativo y «Agente»
 * para Agentes sin comparar nombres (un rol se puede renombrar).
 */
export function defaultInviteRole<
  R extends { id: string; department: Department; permissions: readonly Permission[] },
>(roles: R[], departments: Department[]): R | undefined {
  for (const d of departments) {
    const inDept = roles.filter((r) => r.department === d);
    if (inDept.length) {
      return inDept.reduce((least, r) => (r.permissions.length < least.permissions.length ? r : least));
    }
  }
  return undefined;
}
