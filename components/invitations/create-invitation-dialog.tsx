'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { inviteUrl } from '@/lib/services/invitations/token';
import { createInvitation } from '@/lib/hooks/use-invitations';
import { useRoles } from '@/lib/hooks/use-roles';
import { useAuth } from '@/lib/auth/auth-context';
import { defaultInviteRole, departmentsInvitableBy, isGroupRole, roleSummary } from '@/lib/utils/access';
import { Button, SegmentedControl, Select, TextField } from 'mochi-ui';
import { AppWindow } from '@/components/ui/app-window';
import { Copy, CheckCircle } from 'lucide-react';
import { toast } from '@/components/ui/toast';

type Kind = 'one' | 'group';

const KINDS = [
  { value: 'one', label: 'Una persona' },
  { value: 'group', label: 'Un grupo' },
];

/** El mismo tope que pone la base (065). */
const MAX_SEATS = 50;

interface CreateInvitationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}

export function CreateInvitationDialog({ 
  open, 
  onOpenChange,
  onCreated 
}: CreateInvitationDialogProps) {
  const { roles: allRoles } = useRoles();
  const { access } = useAuth();
  // Solo los roles de los departamentos a los que esta cuenta puede invitar:
  // un responsable no invita a nadie como Gestor (y la base tampoco le dejaría).
  const departments = useMemo(() => departmentsInvitableBy(access), [access]);
  const invitable = useMemo(
    () => allRoles.filter((r) => departments.includes(r.department)),
    [allRoles, departments]
  );
  // Un grupo solo se ofrece a quien luego puede aceptar a esa gente.
  const groupRoles = useMemo(
    () => (access.can('invitar_agentes') ? invitable.filter(isGroupRole) : []),
    [access, invitable]
  );
  const [kind, setKind] = useState<Kind>('one');
  const isGroup = kind === 'group' && groupRoles.length > 0;
  const roles = isGroup ? groupRoles : invitable;

  const [pickedRoleId, setRoleId] = useState<string>('');
  // Por defecto, el rol de menos permisos del primer departamento: «Diseñador»
  // en creativo, «Agente» en Agentes. Sin comparar nombres.
  const selectedRole = roles.find((r) => r.id === pickedRoleId) ?? defaultInviteRole(roles, departments) ?? roles[0];
  const [seats, setSeats] = useState('');
  const [seatsError, setSeatsError] = useState<string | null>(null);
  const seatsRef = useRef<HTMLInputElement>(null);
  const [creating, setCreating] = useState(false);

  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // El título dice «Enlace copiado»: si el navegador no deja copiar, sería mentira.
  const [copyFailed, setCopyFailed] = useState(false);

  // El botón de crear desaparece y el foco se quedaría en ningún sitio: pasa al enlace.
  const linkRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (createdToken) linkRef.current?.focus();
  }, [createdToken]);

  const handleCreate = async () => {
    if (!selectedRole) {
      toast.error('Elige un rol');
      return;
    }
    const count = Number(seats);
    if (isGroup && !(Number.isInteger(count) && count >= 1 && count <= MAX_SEATS)) {
      setSeatsError(`Pon un número del 1 al ${MAX_SEATS}.`);
      seatsRef.current?.focus();
      return;
    }
    setCreating(true);

    try {
      const token = await createInvitation(selectedRole.id, isGroup ? count : null);
      setCreatedToken(token);

      try {
        await navigator.clipboard.writeText(inviteUrl(token));
        setCopied(true);
      } catch {
        setCopyFailed(true);
      }

      onCreated();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const copyToClipboard = async () => {
    if (!createdToken) return;
    
    const url = inviteUrl(createdToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setCopyFailed(false);
      toast.success('Enlace copiado');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('No se ha podido copiar el enlace');
    }
  };

  // Se vacía al abrir y no al cerrar: al cerrar, la ventana aún se ve un momento y
  // volvería a «Nueva Invitación» antes de irse.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setCreatedToken(null);
      setCopied(false);
      setCopyFailed(false);
      setRoleId('');
      setKind('one');
      setSeats('');
      setSeatsError(null);
    }
  }

  const getInviteUrl = () => {
    if (!createdToken || typeof window === 'undefined') return '';
    return inviteUrl(createdToken);
  };

  return (
    <AppWindow
      open={open}
      onOpenChange={onOpenChange}
      // También con el enlace ya creado: si no se copió, aquí es el único sitio donde está.
      form
      title={!createdToken ? 'Nueva Invitación' : copyFailed ? 'Enlace creado' : 'Enlace copiado'}
      description={
        isGroup
          ? 'Vale 7 días. Tendrás que aceptar a cada persona.'
          : createdToken
            ? undefined
            : 'Vale 24 horas y para una sola persona.'
      }
      actions={
        createdToken ? (
          <Button variant="accent" fullWidth onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        ) : (
          <>
            <Button variant="surface" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              variant="accent"
              onClick={handleCreate}
              status={creating ? 'loading' : 'idle'}
              loadingLabel="Creando"
            >
              Crear y Copiar
            </Button>
          </>
        )
      }
    >
      {createdToken ? (
        <div className="flex items-center gap-2">
          <TextField
            ref={linkRef}
            label="Enlace"
            value={getInviteUrl()}
            readOnly
            className="min-w-0 flex-1"
          />
          <Button
            variant="surface"
            size="lg"
            iconOnly
            onClick={copyToClipboard}
            aria-label={copied ? 'Enlace copiado' : 'Copiar el enlace'}
          >
            {copied ? (
              <CheckCircle className="h-4 w-4 text-status-success" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupRoles.length > 0 && (
            <SegmentedControl
              aria-label="Para quién es"
              options={KINDS}
              value={kind}
              onValueChange={(v) => setKind(v as Kind)}
            />
          )}
          {isGroup && (
            <TextField
              ref={seatsRef}
              label="Cuántas personas"
              inputMode="numeric"
              autoComplete="off"
              value={seats}
              onValueChange={(v) => {
                setSeats(v.replace(/\D/g, ''));
                setSeatsError(null);
              }}
              error={seatsError}
            />
          )}
          <div className="space-y-2">
            <Select
              label="Rol"
              placeholder="Elige un rol"
              value={selectedRole?.id ?? ''}
              onValueChange={setRoleId}
              options={roles.map((r) => ({ value: r.id, label: r.name }))}
            />
            {/* Lo que se da, antes de darlo. */}
            {selectedRole && <p className="px-1 text-xs text-muted-foreground">{roleSummary(selectedRole)}</p>}
          </div>
        </div>
      )}
    </AppWindow>
  );
}
