import { ReactNode, useId } from "react";
import { Coqueiro } from "./CenaViceCity";

/**
 * Cabeçalho padrão de página. Existe pra que todas as telas tenham o mesmo
 * tamanho de título, o mesmo respiro e o mesmo lugar pra ação do topo —
 * antes cada página repetia o próprio h1/p com margens levemente
 * diferentes, o que dava uma sensação de tela "torta" ao navegar entre elas.
 *
 * Toda aba leva a mesma assinatura visual: um par de coqueiros com sol
 * baixo à direita do título, decorativo e atrás da ação do topo.
 */
export function PageHeader({
  titulo,
  descricao,
  acao,
}: {
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
}) {
  return (
    <div className="relative mb-5 flex flex-wrap items-start justify-between gap-3">
      <CoqueirosDoTitulo />
      <div className="relative min-w-0">
        <h1 className="text-[1.75rem] leading-none md:text-3xl">{titulo}</h1>
        {descricao && (
          <p className="mt-1.5 text-sm text-text-muted first-letter:uppercase">{descricao}</p>
        )}
      </div>
      {acao && <div className="relative shrink-0">{acao}</div>}
    </div>
  );
}

function CoqueirosDoTitulo() {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 120 70"
      className="pointer-events-none absolute -top-3 right-0 h-[4.5rem] w-[7.75rem] select-none opacity-70 md:h-20 md:w-[8.5rem]"
    >
      <defs>
        <linearGradient id={`titulo-sol-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD166" />
          <stop offset="0.6" stopColor="#FF7B39" />
          <stop offset="1" stopColor="#FF2985" />
        </linearGradient>
        <linearGradient id={`titulo-palma-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FF2985" />
          <stop offset="1" stopColor="#7a1a5a" />
        </linearGradient>
        <clipPath id={`titulo-faixas-${id}`}>
          <rect x="0" y="0" width="120" height="48" />
          <rect x="0" y="51" width="120" height="3" />
          <rect x="0" y="57" width="120" height="2" />
        </clipPath>
      </defs>
      <circle cx="74" cy="56" r="24" fill={`url(#titulo-sol-${id})`} opacity="0.35" clipPath={`url(#titulo-faixas-${id})`} />
      <path d="M30 62 H120" stroke="#00F0FF" strokeOpacity="0.35" strokeWidth="0.8" />
      <g opacity="0.55">
        <Coqueiro x={52} altura={50} inclinacao={-3} base={62} escala={0.42} cor={`url(#titulo-palma-${id})`} />
        <Coqueiro x={96} altura={38} inclinacao={4} base={62} escala={0.36} cor={`url(#titulo-palma-${id})`} />
      </g>
    </svg>
  );
}
