import { Selo, TomSelo } from "./Selo";

export type StatusBadgeValor =
  | "paid"
  | "received"
  | "pending"
  | "planned"
  | "overdue"
  | "cancelled"
  | "archived";

const CONFIG: Record<StatusBadgeValor, { label: string; simbolo: string; tom: TomSelo }> = {
  paid: { label: "Pago", simbolo: "✓", tom: "ok" },
  received: { label: "Recebido", simbolo: "✓", tom: "ok" },
  pending: { label: "Pendente", simbolo: "○", tom: "alerta" },
  planned: { label: "Previsto", simbolo: "◌", tom: "previsto" },
  overdue: { label: "Atrasado", simbolo: "!", tom: "erro" },
  cancelled: { label: "Cancelado", simbolo: "✕", tom: "neutro" },
  archived: { label: "Arquivado", simbolo: "▢", tom: "neutro" },
};

/**
 * Nunca comunica status só por cor — sempre símbolo + texto junto,
 * pra quem tem daltonismo ou usa contraste alto conseguir ler igual.
 */
export function StatusBadge({ status }: { status: StatusBadgeValor }) {
  const c = CONFIG[status];
  return (
    <Selo tom={c.tom} simbolo={c.simbolo}>
      {c.label}
    </Selo>
  );
}
