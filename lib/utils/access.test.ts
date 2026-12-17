import { describe, it, expect } from 'vitest';
import {
  canSeeMembers,
  defaultInviteRole,
  deriveAccess,
  departmentsInvitableBy,
  departmentsManagedBy,
  homeFor,
  isDevAccount,
  membersVisibleTo,
  normalizeProfile,
  roleBadgeLabel,
  roleSummary,
  toProfile,
  viewModeFor,
  type ProfileWithRoles,
} from './access';

const base = {
  id: 'u1',
  given_name: 'Mario',
  family_name: null,
  alias: null,
  full_name: 'Mario',
  display_name: 'Mario',
  kind: 'AGENCIA' as const,
};

const gestor = {
  id: 'r1',
  name: 'Gestor',
  department: 'creativo' as const,
  permissions: ['invitar_personal', 'gestionar_roles'] as const,
};
const disenador = {
  id: 'r3',
  name: 'Diseñador',
  department: 'creativo' as const,
  permissions: ['recibir_asignaciones'] as const,
};

describe('normalizeProfile', () => {
  it('aplana la forma anidada que devuelve PostgREST', () => {
    const raw = {
      ...base,
      profile_roles: [
        {
          role: {
            id: 'r3',
            name: 'Diseñador',
            department: 'creativo',
            role_permissions: [{ permission: 'recibir_asignaciones' }],
          },
        },
      ],
    };
    const p = normalizeProfile(raw);
    expect(p.roles).toEqual([disenador]);
    expect('profile_roles' in p).toBe(false);
  });

  it('sin filas anidadas deja roles vacío', () => {
    expect(normalizeProfile({ ...base, profile_roles: undefined }).roles).toEqual([]);
    expect(normalizeProfile({ ...base, profile_roles: null }).roles).toEqual([]);
  });

  it('toProfile convierte una fila cualquiera en perfil con roles', () => {
    const p = toProfile({ ...base, profile_roles: null });
    expect(p.kind).toBe('AGENCIA');
    expect(p.roles).toEqual([]);
  });

  // `invitar_jugadores` se retiró con Jugadores (migración 052): si alguien
  // vuelve a meter la fila en la base, no debe dar nada.
  it('ignora permisos que el código no conoce, también los retirados', () => {
    const raw = {
      ...base,
      profile_roles: [
        {
          role: {
            id: 'r9',
            name: 'Raro',
            department: 'creativo',
            role_permissions: [
              { permission: 'volar' },
              { permission: 'invitar_jugadores' },
              { permission: 'gestionar_roles' },
            ],
          },
        },
      ],
    };
    expect(normalizeProfile(raw).roles[0].permissions).toEqual(['gestionar_roles']);
  });
});

describe('deriveAccess', () => {
  it('une los permisos de todos los roles', () => {
    const a = deriveAccess({ ...base, roles: [gestor, disenador] });
    expect(a.can('gestionar_roles')).toBe(true);
    expect(a.can('recibir_asignaciones')).toBe(true);
    expect(a.inDepartment('creativo')).toBe(true);
    expect(a.roleNames).toEqual(['Gestor', 'Diseñador']);
  });

  it('un futbolista no tiene permisos aunque tenga roles', () => {
    const a = deriveAccess({ ...base, kind: 'JUGADOR', roles: [gestor] });
    expect(a.can('gestionar_roles')).toBe(false);
    expect(a.inDepartment('creativo')).toBe(false);
    expect(a.kind).toBe('JUGADOR');
  });

  it('sin perfil no hay nada', () => {
    const a = deriveAccess(null);
    expect(a.can('invitar_personal')).toBe(false);
    expect(a.kind).toBeNull();
    expect(a.roleNames).toEqual([]);
  });
});

describe('viewModeFor / homeFor', () => {
  const withRoles = (roles: ProfileWithRoles['roles']): ProfileWithRoles => ({ ...base, roles });

  it('quien recibe asignaciones ve la cara de diseñador', () => {
    expect(viewModeFor(withRoles([disenador]))).toBe('designer');
    expect(homeFor('designer')).toBe('/mi-semana');
  });

  it('quien no las recibe ve la cara de gestión', () => {
    expect(viewModeFor(withRoles([gestor]))).toBe('manager');
    expect(homeFor('manager')).toBe('/inicio');
  });

  it('un senior recibe trabajo, así que ve la cara de diseñador', () => {
    const senior = {
      ...gestor,
      id: 'r2',
      name: 'Diseñador senior',
      permissions: ['invitar_personal', 'recibir_asignaciones'] as const,
    };
    expect(viewModeFor(withRoles([senior]))).toBe('designer');
  });

  // Jugadores salió de la app (2026-11-02) y ya no nacen cuentas JUGADOR (052).
  // Si queda alguna, no tiene cara propia: es una cuenta sin permisos.
  it('un futbolista cae en la cara de una cuenta sin roles, tenga lo que tenga', () => {
    expect(viewModeFor({ ...base, kind: 'JUGADOR', roles: [disenador] })).toBe(
      viewModeFor({ ...base, roles: [] })
    );
  });

  it('sin perfil, la cara de menos privilegio (como hasta ahora)', () => {
    expect(viewModeFor(null)).toBe('designer');
  });
});

describe('roleBadgeLabel', () => {
  it('junta los nombres de rol, o un guion si no hay', () => {
    expect(roleBadgeLabel({ roles: [gestor, disenador] })).toBe('Gestor · Diseñador');
    expect(roleBadgeLabel({ roles: [] })).toBe('—');
    expect(roleBadgeLabel(null)).toBe('—');
  });
  it('la cuenta de desarrollador no enseña roles: dice lo que es', () => {
    expect(roleBadgeLabel({ roles: [], is_dev: true })).toBe('Desarrollador · acceso maestro');
    expect(roleBadgeLabel({ roles: [gestor], is_dev: true })).toBe('Desarrollador · acceso maestro');
  });
});

describe('roleSummary', () => {
  it('Gestor: lo de todo creativo más invitar y gestionar', () => {
    expect(roleSummary({ department: 'creativo', permissions: ['gestionar_roles', 'invitar_personal'] })).toBe(
      'Crea y reparte diseños, invita a creativo y cambia roles y borra cuentas.'
    );
  });
  it('Diseñador: crea, reparte y recibe', () => {
    expect(roleSummary({ department: 'creativo', permissions: ['recibir_asignaciones'] })).toBe(
      'Crea y reparte diseños y recibe diseños.'
    );
  });
  it('Responsable: lo que ve, lo que edita y a quién gestiona', () => {
    expect(
      roleSummary({
        department: 'agentes',
        permissions: [
          'dar_de_baja_jugadores',
          'gestionar_agentes',
          'invitar_agentes',
          'editar_mercado',
          'editar_campograma',
        ],
      })
    ).toBe(
      'Ve la cartera y el mercado, invita agentes, cambia sus roles, edita la cartera, da de baja y recupera jugadores y edita el mercado.'
    );
  });
  it('Agente: solo mira', () => {
    expect(roleSummary({ department: 'agentes', permissions: [] })).toBe('Ve la cartera y el mercado.');
  });
});

const agente = {
  id: 'r5',
  name: 'Agente',
  department: 'agentes' as const,
  permissions: [] as const,
};
const director = {
  id: 'r4',
  name: 'Responsable',
  department: 'agentes' as const,
  permissions: ['invitar_agentes', 'gestionar_agentes'] as const,
};

describe('la cara de agente', () => {
  const withRoles = (roles: ProfileWithRoles['roles']): ProfileWithRoles => ({ ...base, roles });

  it('quien solo es de Agentes ve la cara de agente y entra al campograma', () => {
    expect(viewModeFor(withRoles([agente]))).toBe('agent');
    expect(viewModeFor(withRoles([director]))).toBe('agent');
    expect(homeFor('agent')).toBe('/campograma');
  });

  it('quien es de los dos departamentos conserva su cara de creativo', () => {
    expect(viewModeFor(withRoles([gestor, director]))).toBe('manager');
    expect(viewModeFor(withRoles([disenador, agente]))).toBe('designer');
  });

  it('un rol de Agentes da el departamento aunque no traiga permisos', () => {
    const a = deriveAccess(withRoles([agente]));
    expect(a.inDepartment('agentes')).toBe(true);
    expect(a.inDepartment('creativo')).toBe(false);
  });

  it('normalizeProfile ya no descarta el departamento de Agentes', () => {
    const raw = {
      ...base,
      profile_roles: [
        {
          role: {
            id: 'r4',
            name: 'Responsable',
            department: 'agentes',
            role_permissions: [{ permission: 'invitar_agentes' }, { permission: 'gestionar_agentes' }],
          },
        },
      ],
    };
    expect(normalizeProfile(raw).roles).toEqual([director]);
  });
});

describe('Miembros e invitaciones por departamento', () => {
  const acc = (...roles: ProfileWithRoles['roles']) => deriveAccess({ ...base, roles });
  const senior = {
    id: 'r2',
    name: 'Diseñador senior',
    department: 'creativo' as const,
    permissions: ['invitar_personal', 'recibir_asignaciones'] as const,
  };

  it('quien gestiona roles reparte e invita en los dos departamentos', () => {
    expect(departmentsManagedBy(acc(gestor))).toEqual(['creativo', 'agentes']);
    expect(departmentsInvitableBy(acc(gestor))).toEqual(['creativo', 'agentes']);
  });

  it('un responsable solo reparte e invita en Agentes', () => {
    expect(departmentsManagedBy(acc(director))).toEqual(['agentes']);
    expect(departmentsInvitableBy(acc(director))).toEqual(['agentes']);
  });

  it('un senior invita a creativo pero no reparte roles', () => {
    expect(departmentsManagedBy(acc(senior))).toEqual([]);
    expect(departmentsInvitableBy(acc(senior))).toEqual(['creativo']);
  });

  it('ver Miembros: quien invita o reparte algo; un agente o un diseñador, no', () => {
    expect(canSeeMembers(acc(director))).toBe(true);
    expect(canSeeMembers(acc(senior))).toBe(true);
    expect(canSeeMembers(acc(agente))).toBe(false);
    expect(canSeeMembers(acc(disenador))).toBe(false);
  });

  it('un responsable solo ve en Miembros a la gente de Agentes', () => {
    const people = [
      { id: 'a', roles: [disenador] },
      { id: 'b', roles: [agente] },
      { id: 'c', roles: [gestor, director] },
    ];
    expect(membersVisibleTo(people, acc(director)).map((p) => p.id)).toEqual(['b', 'c']);
    expect(membersVisibleTo(people, acc(gestor)).map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });

  it('el rol por defecto al invitar es el de menos permisos del primer departamento', () => {
    const roles = [gestor, disenador, director, agente];
    expect(defaultInviteRole(roles, ['creativo', 'agentes'])?.id).toBe('r3');
    expect(defaultInviteRole(roles, ['agentes'])?.id).toBe('r5');
    expect(defaultInviteRole([], ['agentes'])).toBeUndefined();
  });
});

describe('la cartera', () => {
  const directorConBaja = {
    ...director,
    permissions: [...director.permissions, 'dar_de_baja_jugadores'] as const,
  };

  it('normalizeProfile conserva el permiso de dar de baja jugadores', () => {
    const raw = {
      ...base,
      profile_roles: [
        {
          role: {
            id: 'r4',
            name: 'Responsable',
            department: 'agentes',
            role_permissions: [{ permission: 'dar_de_baja_jugadores' }],
          },
        },
      ],
    };
    expect(normalizeProfile(raw).roles[0].permissions).toEqual(['dar_de_baja_jugadores']);
  });

  it('solo quien tiene el permiso puede dar de baja; ser de Agentes no basta', () => {
    expect(deriveAccess({ ...base, roles: [directorConBaja] }).can('dar_de_baja_jugadores')).toBe(true);
    expect(deriveAccess({ ...base, roles: [agente] }).can('dar_de_baja_jugadores')).toBe(false);
    expect(deriveAccess({ ...base, roles: [gestor] }).can('dar_de_baja_jugadores')).toBe(false);
  });

  it('un agente ve la cartera pero no la edita', () => {
    const responsable = { ...director, permissions: [...director.permissions, 'editar_campograma'] as const };
    const a = deriveAccess({ ...base, roles: [agente] });
    expect(a.inDepartment('agentes')).toBe(true);
    expect(a.can('editar_campograma')).toBe(false);
    expect(deriveAccess({ ...base, roles: [responsable] }).can('editar_campograma')).toBe(true);
  });
});

// La cuenta de desarrollador es el «admin absoluto» (pendiente 6, 2026-11-02):
// todos los departamentos y todos los poderes sin tener rol en ellos. La base
// decide lo mismo con `is_dev` (migración 053); esto es su espejo en la app.
describe('la cuenta de desarrollador', () => {
  const dev = { ...base, is_dev: true, roles: [gestor] };

  it('ve y gestiona los dos departamentos sin tener rol en Agentes', () => {
    const a = deriveAccess(dev);
    expect(a.inDepartment('creativo')).toBe(true);
    expect(a.inDepartment('agentes')).toBe(true);
    expect(a.can('gestionar_roles')).toBe(true);
    expect(a.can('invitar_agentes')).toBe(true);
    expect(a.can('gestionar_agentes')).toBe(true);
    expect(a.can('dar_de_baja_jugadores')).toBe(true);
  });

  it('no se convierte en diseñador: no recibe asignaciones ni cambia de cara', () => {
    expect(deriveAccess(dev).can('recibir_asignaciones')).toBe(false);
    expect(viewModeFor(dev)).toBe('manager');
  });

  it('sin ningún rol también lo ve todo y entra por la cara de gestión', () => {
    const solo = { ...base, is_dev: true, roles: [] };
    expect(deriveAccess(solo).inDepartment('agentes')).toBe(true);
    expect(deriveAccess(solo).can('gestionar_agentes')).toBe(true);
    expect(viewModeFor(solo)).toBe('manager');
  });

  it('la marca suma y no quita: un rol que recibe asignaciones sigue valiendo', () => {
    const conDisenador = { ...base, is_dev: true, roles: [disenador] };
    expect(deriveAccess(conDisenador).can('recibir_asignaciones')).toBe(true);
    expect(viewModeFor(conDisenador)).toBe('designer');
  });

  it('el distintivo enseña sus roles de verdad, no uno inventado', () => {
    expect(deriveAccess(dev).roleNames).toEqual(['Gestor']);
  });

  it('la marca no vale en una cuenta de futbolista', () => {
    const a = deriveAccess({ ...base, kind: 'JUGADOR', is_dev: true, roles: [] });
    expect(a.inDepartment('agentes')).toBe(false);
    expect(a.can('gestionar_agentes')).toBe(false);
  });
});

// La página Debug (migración 054): la cuenta elige con qué rol trabaja y, mientras
// tanto, cuenta ese rol y nada más, ni los suyos ni el acceso total.
describe('la cuenta de desarrollador probando un rol', () => {
  const directorConBaja = {
    ...director,
    permissions: [...director.permissions, 'dar_de_baja_jugadores'] as const,
  };
  const probando = (dev_role: ProfileWithRoles['dev_role']) => ({
    ...base,
    is_dev: true,
    roles: [gestor],
    dev_role,
  });

  it('sigue siendo la cuenta de desarrollador: puede volver a Debug a quitarlo', () => {
    expect(isDevAccount(probando(agente))).toBe(true);
    expect(isDevAccount({ ...base, is_dev: false })).toBe(false);
    expect(isDevAccount({ ...base, kind: 'JUGADOR', is_dev: true })).toBe(false);
    expect(isDevAccount(null)).toBe(false);
  });

  it('como Agente solo hay Agentes: ni sus roles reales ni el acceso total', () => {
    const a = deriveAccess(probando(agente));
    expect(a.inDepartment('agentes')).toBe(true);
    expect(a.inDepartment('creativo')).toBe(false);
    expect(a.can('gestionar_roles')).toBe(false);
    expect(a.can('dar_de_baja_jugadores')).toBe(false);
    expect(viewModeFor(probando(agente))).toBe('agent');
  });

  it('como Responsable puede dar de baja', () => {
    expect(deriveAccess(probando(directorConBaja)).can('dar_de_baja_jugadores')).toBe(true);
  });

  it('como Diseñador tiene la cara de diseñador', () => {
    expect(deriveAccess(probando(disenador)).can('recibir_asignaciones')).toBe(true);
    expect(viewModeFor(probando(disenador))).toBe('designer');
  });

  it('como Gestor no ve Agentes', () => {
    const a = deriveAccess(probando(gestor));
    expect(a.inDepartment('agentes')).toBe(false);
    expect(viewModeFor(probando(gestor))).toBe('manager');
  });

  it('sin rol de prueba vuelve al acceso total', () => {
    const a = deriveAccess(probando(null));
    expect(a.inDepartment('agentes')).toBe(true);
    expect(a.can('gestionar_agentes')).toBe(true);
  });

  it('sin la marca, el rol de prueba no vale', () => {
    const a = deriveAccess({ ...base, is_dev: false, roles: [disenador], dev_role: directorConBaja });
    expect(a.inDepartment('agentes')).toBe(false);
    expect(a.can('dar_de_baja_jugadores')).toBe(false);
    expect(a.can('recibir_asignaciones')).toBe(true);
  });

  it('un futbolista no obtiene nada', () => {
    const a = deriveAccess({ ...base, kind: 'JUGADOR', is_dev: true, roles: [], dev_role: director });
    expect(a.inDepartment('agentes')).toBe(false);
    expect(a.can('gestionar_agentes')).toBe(false);
  });

  it('normalizeProfile traduce el rol de prueba y descarta lo que no conoce', () => {
    const raw = (department: string) => ({
      ...base,
      profile_roles: [],
      dev_role: {
        id: 'r4',
        name: 'Responsable',
        department,
        role_permissions: [{ permission: 'gestionar_agentes' }, { permission: 'volar' }],
      },
    });
    expect(normalizeProfile(raw('agentes')).dev_role).toEqual({
      id: 'r4',
      name: 'Responsable',
      department: 'agentes',
      permissions: ['gestionar_agentes'],
    });
    expect(normalizeProfile(raw('marketing')).dev_role).toBeNull();
    expect(normalizeProfile({ ...base, profile_roles: [] }).dev_role).toBeNull();
  });
});
