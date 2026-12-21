"use client";

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-h-touch cursor-pointer items-center justify-between gap-5 text-sm text-texto">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="relative h-6 w-11 shrink-0 appearance-none rounded-full bg-borda transition-colors checked:bg-destaque disabled:opacity-50
          before:absolute before:left-[3px] before:top-[3px] before:h-[18px] before:w-[18px] before:rounded-full before:bg-white before:shadow-sm before:transition-transform before:content-['']
          checked:before:translate-x-[20px]"
      />
    </label>
  );
}
