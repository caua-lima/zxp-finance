import { ReactNode } from "react";

export type TomSelo = "ok" | "previsto" | "alerta" | "erro" | "marca" | "neutro";

/**
 * Selo de status (recebido, previsto, recorrente, estimativa...). Nunca só
 * cor: sempre texto, e o símbolo opcional reforça pra quem não distingue tons.
 */
export function Selo({ tom = "neutro", simbolo, children, className = "" }: { tom?: TomSelo; simbolo?: string; children: ReactNode; className?: string }) {
  return (
    <span className={`selo selo-${tom} ${className}`}>
      {simbolo && <span aria-hidden="true">{simbolo}</span>}
      {children}
    </span>
  );
}
