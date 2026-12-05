import { useId } from "react";

/**
 * Arte de fundo original: horizonte de prédios, sol baixo e coqueiros em
 * silhueta, no clima de noite tropical neon. Puramente decorativa
 * (aria-hidden), leve (SVG inline) e sempre atrás do conteúdo — texto e
 * números ficam sobre superfícies opacas o bastante pra leitura.
 */
export function CenaViceCity({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 600 220"
      preserveAspectRatio="xMidYMax slice"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <linearGradient id={`cena-sol-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD166" />
          <stop offset="0.55" stopColor="#FF7B39" />
          <stop offset="1" stopColor="#FF2985" />
        </linearGradient>
        <linearGradient id={`cena-chao-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FF2985" stopOpacity="0.35" />
          <stop offset="1" stopColor="#FF2985" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`cena-faixas-${id}`}>
          <rect x="0" y="0" width="600" height="120" />
          <rect x="0" y="124" width="600" height="6" />
          <rect x="0" y="134" width="600" height="4" />
          <rect x="0" y="142" width="600" height="2" />
        </clipPath>
      </defs>
      {/* sol baixo, cortado em faixas */}
      <circle cx="360" cy="150" r="72" fill={`url(#cena-sol-${id})`} opacity="0.55" clipPath={`url(#cena-faixas-${id})`} />
      {/* horizonte de prédios */}
      <path
        d="M0 160 V128 h22 v-18 h16 v18 h14 v-34 h20 v34 h12 v-12 h18 v12 h26 v-46 h10 v-8 h8 v54 h20 v-22 h24 v22 h16 v-30 h14 v30 h30 v-14 h22 v14 h40 v-26 h18 v26 h24 v-40 h12 v40 h26 v-16 h20 v16 h34 v-24 h16 v24 h30 v-12 h24 v12 h22 V160 Z"
        fill="#140728"
        opacity="0.9"
      />
      {/* linha d'água */}
      <rect x="0" y="160" width="600" height="60" fill={`url(#cena-chao-${id})`} />
      <path d="M0 160 H600" stroke="#00F0FF" strokeOpacity="0.35" strokeWidth="1" />
      {/* coqueiros */}
      <Coqueiro x={248} altura={150} inclinacao={-6} />
      <Coqueiro x={284} altura={112} inclinacao={8} />
      <Coqueiro x={452} altura={136} inclinacao={5} />
    </svg>
  );
}

/** Coqueiro em silhueta. `base` é o y do chão; `cor` aceita cor ou url(#degradê). */
export function Coqueiro({
  x,
  altura,
  inclinacao,
  base = 220,
  cor = "#24103d",
  escala = 1,
}: {
  x: number;
  altura: number;
  inclinacao: number;
  base?: number;
  cor?: string;
  escala?: number;
}) {
  const topo = base - altura;
  const tx = x + inclinacao * 2;
  const g = 3 * escala;
  return (
    <g fill={cor}>
      <path
        d={`M${x - g} ${base} Q${x + inclinacao} ${topo + altura / 2} ${tx - g / 2} ${topo} L${tx + g / 2} ${topo} Q${x + inclinacao + g + 1} ${topo + altura / 2} ${x + g} ${base} Z`}
      />
      {[-150, -110, -70, -30, 10, 40].map((ang) => (
        <path
          key={ang}
          transform={`translate(${tx} ${topo}) rotate(${ang}) scale(${escala})`}
          d="M0 0 C 12 -10, 30 -10, 44 2 C 30 -3, 14 -2, 0 4 Z"
        />
      ))}
    </g>
  );
}
