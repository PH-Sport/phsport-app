'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Camera } from 'lucide-react';
import { AvatarUploadDialog } from './avatar-upload-dialog';

interface AccountTabProps {
  givenName: string;
  onGivenNameChange: (v: string) => void;
  familyName: string;
  onFamilyNameChange: (v: string) => void;
  alias: string;
  onAliasChange: (v: string) => void;
  /** Al salir de un campo de nombre: se guarda solo, no hay botón de guardar. */
  onNamesCommit: () => void;
  email: string | undefined;
  /** Nombres de los roles, ya escritos para enseñar («Gestor»). */
  roleLabel: string;
  avatarUrl: string | null | undefined;
  uploading: boolean;
  /** Sube el JPEG recortado/comprimido. Devuelve true si tuvo éxito. */
  onAvatarConfirm: (blob: Blob) => Promise<boolean>;
}

export function AccountTab({
  givenName,
  onGivenNameChange,
  familyName,
  onFamilyNameChange,
  alias,
  onAliasChange,
  onNamesCommit,
  email,
  roleLabel,
  avatarUrl,
  uploading,
  onAvatarConfirm,
}: AccountTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Permitir volver a elegir el mismo fichero más tarde.
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Selecciona un archivo de imagen (JPG o PNG).');
      return;
    }
    setSelectedFile(file);
    setDialogOpen(true);
  };

  const handleConfirm = async (blob: Blob) => {
    const ok = await onAvatarConfirm(blob);
    if (ok) {
      setDialogOpen(false);
      setSelectedFile(null);
    }
  };

  const displayName = alias.trim() || givenName.trim() || email?.split('@')[0];

  // Intro cierra el campo, y al cerrarlo se guarda.
  const commitProps = {
    onBlur: onNamesCommit,
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') e.currentTarget.blur();
    },
  };

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col items-center gap-4 py-4">
        <div className="relative group cursor-pointer" onClick={handleAvatarClick}>
          <UserAvatar
            name={displayName}
            src={avatarUrl}
            className="h-24 w-24 border-2 border-border group-hover:border-primary transition-colors"
            fallbackClassName="text-2xl font-bold bg-primary/10 text-primary-text"
          />
          <div className="absolute inset-0 hidden rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 md:flex items-center justify-center">
            <Camera className="h-6 w-6 text-white" />
          </div>
          {/* Táctil: el hover no existe — badge de cámara siempre visible (patrón WhatsApp). */}
          <span className="absolute -bottom-0.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground md:hidden">
            <Camera className="h-4 w-4" />
          </span>
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="image/*"
            onChange={handleFileChange}
            disabled={uploading}
          />
        </div>
        <div className="text-center">
          <p className="text-sm font-medium text-muted-foreground">Haz clic para cambiar tu foto</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="givenName">Nombre</Label>
            <Input
              id="givenName"
              value={givenName}
              onChange={(e) => onGivenNameChange(e.target.value)}
              {...commitProps}
              placeholder="Tu nombre"
              className="bg-background border-input"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="familyName">Primer apellido</Label>
            <Input
              id="familyName"
              value={familyName}
              onChange={(e) => onFamilyNameChange(e.target.value)}
              {...commitProps}
              placeholder="Tu apellido"
              className="bg-background border-input"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="alias">Alias (opcional)</Label>
          <Input
            id="alias"
            value={alias}
            onChange={(e) => onAliasChange(e.target.value)}
              {...commitProps}
            placeholder={givenName || 'Cómo quieres que te muestren'}
            className="bg-background border-input"
          />
          <p className="text-xs text-muted-foreground">
            Si lo rellenas, se mostrará en vez de tu nombre.
          </p>
        </div>
        {/* Correo y rol, como texto y no como campos bloqueados: no se cambian
            aquí, y un campo gris invita a intentarlo (fase E del plan de Mochi). */}
        <dl className="space-y-3 text-sm">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted-foreground">Correo</dt>
            <dd className="min-w-0 truncate text-right">{email || '—'}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted-foreground">Rol</dt>
            <dd className="text-right">{roleLabel}</dd>
          </div>
        </dl>
      </div>

      <AvatarUploadDialog
        file={selectedFile}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setSelectedFile(null);
        }}
        onConfirm={handleConfirm}
        uploading={uploading}
      />
    </div>
  );
}
