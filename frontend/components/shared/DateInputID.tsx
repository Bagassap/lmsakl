"use client";

import { TanggalDMY } from "./TanggalDMY";

export function DateInputID({ value, onChange, className, required, disabled, min, max }: {
  value: string; onChange: (v: string) => void; className?: string; required?: boolean; disabled?: boolean;
  birth?: boolean; min?: string; max?: string;
}) {
  return (
    <TanggalDMY value={value} onChange={onChange} kelas={className || undefined} required={required} disabled={disabled} min={min} max={max} />
  );
}
