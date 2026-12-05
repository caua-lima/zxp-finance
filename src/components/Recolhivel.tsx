import { ReactNode } from "react";

/**
 * Seção que abre e fecha (details/summary nativo: teclado, leitor de tela e
 * estado aberto funcionam sem JS). Pra detalhe que não precisa ficar sempre
 * na tela — metodologia, histórico, itens arquivados.
 */
export function Recolhivel({
  titulo,
  resumo,
  aberto,
  children,
  className = "",
}: {
  titulo: ReactNode;
  /** Texto curto à direita (contagem, total). */
  resumo?: ReactNode;
  aberto?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details open={aberto} className={`group rounded-2xl border border-line bg-surface ${className}`}>
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 text-sm font-semibold">{titulo}</span>
        <span className="flex shrink-0 items-center gap-2 text-xs text-text-muted">
          {resumo}
          <span aria-hidden="true" className="transition-transform duration-200 group-open:rotate-180">
            ▾
          </span>
        </span>
      </summary>
      <div className="border-t border-line-soft px-4 py-4">{children}</div>
    </details>
  );
}
