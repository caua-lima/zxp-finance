import { ReactNode } from "react";

export type TomMetrica = "neutro" | "entrada" | "saida" | "alerta" | "erro" | "marca";

const COR: Record<TomMetrica, string> = {
  neutro: "text-text",
  entrada: "text-positive",
  saida: "text-gold",
  alerta: "text-sun",
  erro: "text-negative",
  marca: "text-brand",
};

/**
 * Número secundário com rótulo e, opcionalmente, uma definição curta
 * ("o que é isso?"). O tom vem junto de um ícone/sinal no texto — cor
 * nunca é a única pista.
 */
export function Metrica({
  rotulo,
  valor,
  tom = "neutro",
  ajuda,
  icone,
}: {
  rotulo: string;
  valor: ReactNode;
  tom?: TomMetrica;
  ajuda?: string;
  icone?: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface px-3.5 py-3">
      <p className="flex items-center gap-1 text-xs font-medium text-text-muted">
        {icone && <span aria-hidden="true">{icone}</span>}
        <span className="truncate">{rotulo}</span>
      </p>
      <p className={`num mt-1 text-base font-bold leading-tight sm:text-lg ${COR[tom]}`}>{valor}</p>
      {ajuda && <p className="mt-1 text-[11px] leading-snug text-text-faint">{ajuda}</p>}
    </div>
  );
}
