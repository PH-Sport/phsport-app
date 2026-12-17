'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Calendar as CalendarIcon } from 'lucide-react';
import { Popover, Select } from 'mochi-ui';
import { Calendar } from '@/components/ui/calendar';
import { minuteOptions } from '@/lib/utils/deadline';

interface DateTimePickerProps {
  /** Va dentro del campo, como en los demás de Mochi. */
  label: string;
  value?: Date;
  onChange: (date: Date | undefined) => void;
  disabled?: boolean;
  minDate?: Date;
}

const twoDigits = (n: number) => ({ value: String(n), label: String(n).padStart(2, '0') });
const HOURS = Array.from({ length: 24 }, (_, i) => twoDigits(i));

/**
 * Fecha y hora de entrega. Mochi no tiene campo de fecha: el botón se pinta con las
 * clases de su desplegable para que sea un campo más de la fila (mismo alto, mismo filo
 * y mismo anillo de foco), y el calendario sale en su panel, que en el móvil es una hoja.
 */
export function DateTimePicker({ label, value, onChange, disabled = false, minDate }: DateTimePickerProps) {
  const labelId = React.useId();
  const valueId = React.useId();

  // Sin fecha, la hora de partida son las 12:00.
  const selectedHour = value ? value.getHours() : 12;
  const selectedMinute = value ? value.getMinutes() : 0;

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) {
      onChange(undefined);
      return;
    }
    // Cambiar el día conserva la hora.
    const next = new Date(date);
    next.setHours(selectedHour, selectedMinute, 0, 0);
    onChange(next);
  };

  const handleTimeChange = (hour: number, minute: number) => {
    const next = value ? new Date(value) : new Date();
    next.setHours(hour, minute, 0, 0);
    onChange(next);
  };

  return (
    <Popover
      label={label}
      content={
        <div className="flex flex-col items-center gap-3">
          <Calendar
            mode="single"
            selected={value}
            onSelect={handleDateSelect}
            locale={es}
            disabled={minDate ? { before: minDate } : undefined}
            showOutsideDays={false}
            className="bg-transparent p-0"
          />
          <div className="flex w-full items-center justify-center gap-2 border-t border-border pt-3">
            <Select
              size="sm"
              label="Hora"
              value={String(selectedHour)}
              options={HOURS}
              onValueChange={(h) => handleTimeChange(Number(h), selectedMinute)}
            />
            <span className="text-muted-foreground">:</span>
            <Select
              size="sm"
              label="Minutos"
              value={String(selectedMinute)}
              options={minuteOptions(selectedMinute).map(twoDigits)}
              onValueChange={(m) => handleTimeChange(selectedHour, Number(m))}
            />
          </div>
        </div>
      }
    >
      <button
        type="button"
        disabled={disabled}
        aria-labelledby={`${labelId} ${valueId}`}
        className="mochi-select mochi-field__box mochi-select__trigger"
      >
        <span
          id={labelId}
          className="mochi-field__label mochi-select__label"
          data-floated={value ? true : undefined}
        >
          {label}
        </span>
        <span id={valueId} className="mochi-select__value">
          {value && format(value, 'd MMM yyyy, HH:mm', { locale: es })}
        </span>
        <CalendarIcon className="mochi-select__chevron h-[18px] w-[18px]" aria-hidden />
        <span className="mochi-field__ring" aria-hidden />
      </button>
    </Popover>
  );
}
