export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      className="tema-fixo-noite flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6b2355] to-[#352145] text-xs font-bold text-texto"
      style={{ height: size, width: size }}
      aria-hidden
    >
      {initials}
    </span>
  );
}
