'use client';

import { useState } from 'react';
import { ChevronRight, Link2, Pencil, Trash2 } from 'lucide-react';

import { Collapse } from '@/components/ui/collapse';
import { Turn } from '@/components/ui/turn';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { Button, Select, TextArea, TextField } from 'mochi-ui';
import {
  CREATABLE_DESIGN_TYPES,
  DESIGN_TYPE_LABELS,
  getDesignWeightValue,
  type DesignType,
} from '@/lib/types/design';
import { autoTitleFor, effectiveTitle, type DesignCard } from '@/lib/utils/design-cards';
import type { DesignerLike } from '@/lib/utils/designer-display';
import { HelpHint } from '@/components/ui/help-hint';
import { Surface } from '@/components/ui/surface';
import { CardSummaryRow } from './card-summary-row';
import { PlayerInput } from './player-input';
import { TeamInput } from './team-input';

export interface DesignCardItemProps {
  card: DesignCard;
  /** 1-based; se muestra "01", "02"…. */
  index: number;
  open: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<DesignCard>) => void;
  onRemove: () => void;
  canRemove: boolean;
  designers: DesignerLike[];
  loadingDesigners: boolean;
  /** El diálogo lo calcula con `isOutsideWeek`. */
  outsideWeek: boolean;
}

export function DesignCardItem({
  card,
  index,
  open,
  onToggle,
  onChange,
  onRemove,
  canRemove,
  designers,
  loadingDesigners,
  outsideWeek,
}: DesignCardItemProps) {
  const [driveOpen, setDriveOpen] = useState(() => card.folder_url.trim() !== '');
  const [titleOpen, setTitleOpen] = useState(() => card.titleEdited);

  const hasMatch = card.type === 'matchday';
  const designerName = card.designer_id
    ? (designers.find((d) => d.id === card.designer_id)?.displayName ?? 'Auto')
    : 'Auto';
  const titleInputValue = card.titleEdited ? card.title : effectiveTitle(card);
  // Solo los tipos que se usan (P1.9). Si la tarjeta trae otro (editar uno antiguo), se
  // añade para que no se quede el campo en blanco.
  const types: readonly DesignType[] =
    card.type && !(CREATABLE_DESIGN_TYPES as readonly DesignType[]).includes(card.type)
      ? [...CREATABLE_DESIGN_TYPES, card.type]
      : CREATABLE_DESIGN_TYPES;
  const typeOptions = types.map((t) => ({
    value: t,
    label: `${DESIGN_TYPE_LABELS[t]} · ${getDesignWeightValue(t)}`,
  }));

  return (
    <Surface variant="inset" padded={false}>
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        className="flex cursor-pointer items-center gap-3 px-4 py-3"
      >
        <CardSummaryRow
          card={card}
          index={index}
          designerName={designerName}
          outsideWeek={outsideWeek}
        />
        <Turn open={open} to={90} className="shrink-0 text-muted-foreground">
          <ChevronRight className="h-4 w-4" />
        </Turn>
      </div>

      <Collapse open={open}>
        <div className="space-y-4 border-t border-border/60 px-4 py-4">
          {/* Las columnas salen del ancho de la ventana y no de la pantalla: la de editar
              es más estrecha que la de crear, y con tres se cortaban la fecha y el tipo. */}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,210px),1fr))] gap-3">
            {/* El desplegable ya enseña un número por tipo (el peso). El «?» de al lado
                explica de dónde sale y por qué decide a quién le toca. */}
            <div className="flex items-center gap-1">
              <Select
                className="flex-1"
                label="Tipo"
                value={card.type ?? ''}
                onValueChange={(value) => onChange({ type: value as DesignType })}
                options={typeOptions}
              />
              <HelpHint tipId="peso-por-tipo" align="end" />
            </div>

            <PlayerInput
              id={`player-${card.id}`}
              value={card.player}
              onChange={(player) => onChange({ player })}
            />

            {hasMatch && (
              <>
                <TeamInput
                  id={`local-${card.id}`}
                  label="Equipo local"
                  value={card.match_home}
                  onChange={(match_home) => onChange({ match_home })}
                />
                <TeamInput
                  id={`away-${card.id}`}
                  label="Equipo visitante"
                  value={card.match_away}
                  onChange={(match_away) => onChange({ match_away })}
                />
              </>
            )}

            <DateTimePicker
              label="Entrega"
              value={card.deadline_at}
              onChange={(date) => onChange({ deadline_at: date })}
            />

            <Select
              label="Diseñador"
              value={card.designer_id ?? 'auto'}
              onValueChange={(value) => onChange({ designer_id: value === 'auto' ? null : value })}
              options={[
                { value: 'auto', label: 'Automático' },
                ...(loadingDesigners
                  ? [{ value: 'loading', label: 'Cargando…', disabled: true }]
                  : designers.map((d) => ({ value: d.id, label: d.displayName }))),
              ]}
            />
          </div>

          <TextArea
            id={`details-${card.id}`}
            label="Detalles"
            minRows={2}
            value={card.details}
            onValueChange={(details) => onChange({ details })}
            placeholder="Rival, motivo, detalle de la pieza…"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="surface"
              size="sm"
              icon={<Link2 className="h-3.5 w-3.5" />}
              onClick={() => setDriveOpen((v) => !v)}
            >
              Carpeta de Drive
            </Button>
            <Button
              variant="surface"
              size="sm"
              icon={<Pencil className="h-3.5 w-3.5" />}
              onClick={() => setTitleOpen((v) => !v)}
            >
              Título
            </Button>
            {/* El margen va en un envoltorio: el botón de Mochi escribe sus propios
                márgenes en línea (lo hace al cargar) y pisaría el `ml-auto`. */}
            <div className="ml-auto">
              <Button
                variant="surface"
                size="sm"
                icon={<Trash2 className="h-3.5 w-3.5 text-destructive" />}
                onClick={onRemove}
                disabled={!canRemove}
              >
                <span className="text-destructive">Quitar</span>
              </Button>
            </div>
          </div>

          {/* La separación, dentro del plegable (`pt-4`) y no como margen: si no, al abrirlo o
              cerrarlo del todo quedaba un salto de 16 px. */}
          <Collapse open={driveOpen} className="!mt-0">
            <div className="pt-4">
              <TextField
                type="url"
                label="Carpeta de Drive"
                value={card.folder_url}
                onValueChange={(folder_url) => onChange({ folder_url })}
                placeholder="https://drive.google.com/..."
              />
            </div>
          </Collapse>

          <Collapse open={titleOpen} className="!mt-0">
            <div className="flex items-center gap-2 pt-4">
              <TextField
                className="flex-1"
                label="Título"
                value={titleInputValue}
                onValueChange={(title) => onChange({ title, titleEdited: title.trim() !== '' })}
                placeholder={autoTitleFor(card)}
              />
              <span className="shrink-0 text-[11px] text-muted-foreground md:text-[10px]">
                {card.titleEdited ? 'editado' : 'auto'}
              </span>
            </div>
          </Collapse>
        </div>
      </Collapse>
    </Surface>
  );
}
