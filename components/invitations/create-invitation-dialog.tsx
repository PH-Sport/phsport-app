'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { logger } from '@/lib/utils/logger';
import { generateInviteToken, inviteExpiry, inviteUrl } from '@/lib/services/invitations/token';
import { useRoles } from '@/lib/hooks/use-roles';
import { useAuth } from '@/lib/auth/auth-context';
import { defaultInviteRole, departmentsInvitableBy, roleSummary } from '@/lib/utils/access';
import { Button, Select, TextField } from 'mochi-ui';
import { AppWindow } from '@/components/ui/app-window';
import { Copy, CheckCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';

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
  const roles = useMemo(
    () => allRoles.filter((r) => departments.includes(r.department)),
    [allRoles, departments]
  );
  const [roleId, setRoleId] = useState<string>('');
  const selectedRole = roles.find((r) => r.id === roleId);
  const [creating, setCreating] = useState(false);

  // Por defecto, el rol de menos permisos del primer departamento: «Diseñador»
  // en creativo, «Agente» en Agentes. Sin comparar nombres.
  useEffect(() => {
    if (!roleId && roles.length) {
      setRoleId(defaultInviteRole(roles, departments)?.id ?? roles[0].id);
    }
  }, [roles, roleId, departments]);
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
    if (!roleId) {
      toast.error('Elige un rol');
      return;
    }
    setCreating(true);

    try {
      const supabase = createClient();
      const token = generateInviteToken();

      // Caducidad corta: 24h, 1 uso (evita invitaciones "flotando")
      const expiresAt = inviteExpiry();

      // `role_id` es el rol de verdad; la columna antigua `role` se queda en su
      // valor por defecto hasta que la migración 046 la retire. `created_by` lo
      // pone la base.
      const { error } = await supabase
        .from('invitations')
        .insert({
          token,
          role_id: roleId,
          max_uses: 1,
          expires_at: expiresAt.toISOString(),
        });

      if (error) {
        toast.error('No se ha podido crear la invitación');
        logger.error('Error creating invitation:', error);
        setCreating(false);
        return;
      }

      setCreatedToken(token);
      
      // Auto-copy to clipboard
      const url = inviteUrl(token);
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      } catch {
        setCopyFailed(true);
      }
      
      onCreated();
    } catch {
      toast.error('No se ha podido crear la invitación');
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
      description={createdToken ? undefined : 'Vale 24 horas y para una sola persona.'}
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
            inputClassName="font-mono"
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
        <div className="space-y-2">
          <Select
            label="Rol"
            placeholder="Elige un rol"
            value={roleId}
            onValueChange={setRoleId}
            options={roles.map((r) => ({ value: r.id, label: r.name }))}
          />
          {/* Lo que se da, antes de darlo. */}
          {selectedRole && (
            <p className="px-1 text-xs text-muted-foreground">{roleSummary(selectedRole)}</p>
          )}
        </div>
      )}
    </AppWindow>
  );
}
