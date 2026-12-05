import { useId } from "react";
import { Coqueiro } from "./CenaViceCity";

/**
 * Fundo fixo de todas as telas logadas: sol baixo em faixas, horizonte e
 * uma fileira de coqueiros na base da tela. Bem apagado, atrás de tudo e
 * sem receber clique — os cards continuam por cima, legíveis.
 * No celular aparece o miolo da cena (sol + coqueiros centrais).
 */
export function FundoTropical() {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1200 240"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none fixed inset-x-0 bottom-0 -z-[1] h-[34vh] w-full select-none opacity-60 md:h-[30vh]"
    >
      <defs>
        <linearGradient id={`fundo-sol-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD166" />
          <stop offset="0.55" stopColor="#FF7B39" />
          <stop offset="1" stopColor="#FF2985" />
        </linearGradient>
        <linearGradient id={`fundo-palma-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a1458" />
          <stop offset="1" stopColor="#1a0830" />
        </linearGradient>
        <linearGradient id={`fundo-agua-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FF2985" stopOpacity="0.22" />
          <stop offset="1" stopColor="#FF2985" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`fundo-faixas-${id}`}>
          <rect x="0" y="0" width="1200" height="150" />
          <rect x="0" y="156" width="1200" height="8" />
          <rect x="0" y="170" width="1200" height="5" />
          <rect x="0" y="181" width="1200" height="3" />
        </clipPath>
      </defs>
      <circle cx="600" cy="190" r="96" fill={`url(#fundo-sol-${id})`} opacity="0.32" clipPath={`url(#fundo-faixas-${id})`} />
      <path
        d="M0 196 V176 h40 v-14 h26 v14 h60 v-24 h22 v24 h90 v-10 h30 v10 h110 v-6 h40 v6 h360 v-12 h34 v12 h80 v-22 h20 v22 h70 v-16 h28 v16 h70 v-28 h24 v28 h76 V196 Z"
        fill="#140728"
        opacity="0.8"
      />
      <rect x="0" y="196" width="1200" height="44" fill={`url(#fundo-agua-${id})`} />
      <path d="M0 196 H1200" stroke="#00F0FF" strokeOpacity="0.28" strokeWidth="1" />
      {[
        [70, 150, -6],
        [118, 108, 7],
        [300, 126, 5],
        [455, 168, -7],
        [500, 118, 8],
        [722, 150, 6],
        [760, 104, -5],
        [905, 132, -6],
        [1085, 160, 6],
        [1130, 112, -8],
      ].map(([x, altura, inc]) => (
        <Coqueiro key={x} x={x} altura={altura} inclinacao={inc} base={240} cor={`url(#fundo-palma-${id})`} />
      ))}
    </svg>
  );
}
