import { useId } from "react";

export function Logo({ size = "sm" }: { size?: "sm" | "lg" }) {
  const iconBox = size === "lg" ? 40 : 26;
  const word = size === "lg" ? "text-2xl" : "text-base";
  const handle = size === "lg" ? "text-xs" : "text-[10px]";
  // id único por instância: o logo da barra lateral (escondida no celular)
  // não pode ser a fonte do degradê do logo do topo
  const gradiente = `logo-sunset-${useId().replace(/:/g, "")}`;

  return (
    <div className="flex items-center gap-2.5">
      <svg
        width={iconBox}
        height={iconBox}
        viewBox="0 0 200 200"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradiente} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FF2985" />
            <stop offset="0.55" stopColor="#FF7B39" />
            <stop offset="1" stopColor="#FFD166" />
          </linearGradient>
        </defs>
        <polyline
          points="30,47 170,47 30,153 170,153"
          fill="none"
          strokeWidth={34}
          strokeLinejoin="miter"
          strokeLinecap="butt"
          stroke={`url(#${gradiente})`}
        />
      </svg>
      <div className="leading-none">
        <p
          className={`font-heading font-bold tracking-tight texto-sunset ${word}`}
        >
          ZXP
        </p>
        <p
          className={`font-medium uppercase tracking-[0.18em] text-text ${handle}`}
        >
          Finance
        </p>
      </div>
    </div>
  );
}
