'use client';

import { useEffect, useMemo, useState } from 'react';
import { logger } from '@/lib/utils/logger';
import { generateInviteToken, inviteExpiry, inviteUrl } from '@/lib/services/invitations/token';
import { useRoles } from '@/lib/hooks/use-roles';
import { useAuth } from '@/lib/auth/auth-context';
import { defaultInviteRole, departmentsInvitableBy, roleSummary } from '@/lib/utils/access';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from 'mochi-ui';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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

  const handleClose = (open: boolean) => {
    if (!open) {
      setCreatedToken(null);
      setCopied(false);
      setCopyFailed(false);
      setRoleId('');
    }
    onOpenChange(open);
  };

  const getInviteUrl = () => {
    if (!createdToken || typeof window === 'undefined') return '';
    return inviteUrl(createdToken);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md" titleOnly={!!createdToken}>
        <DialogHeader>
          <DialogTitle>
            {!createdToken ? 'Nueva Invitación' : copyFailed ? 'Enlace creado' : 'Enlace copiado'}
          </DialogTitle>
          {!createdToken && (
            <DialogDescription>Vale 24 horas y para una sola persona.</DialogDescription>
          )}
        </DialogHeader>

        {createdToken ? (
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-2">
              <Input 
                value={getInviteUrl()} 
                readOnly 
                className="flex-1 font-mono text-sm"
              />
              <Button
                variant="surface"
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
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Rol</Label>
              <Select value={roleId} onValueChange={setRoleId}>
                <SelectTrigger>
                  <SelectValue placeholder="Elige un rol" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {/* Lo que se da, antes de darlo. */}
              {selectedRole && (
                <p className="text-xs text-muted-foreground">{roleSummary(selectedRole)}</p>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          {createdToken ? (
            <Button variant="accent" fullWidth onClick={() => handleClose(false)}>
              Cerrar
            </Button>
          ) : (
            <>
              <Button variant="surface" onClick={() => handleClose(false)}>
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
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
