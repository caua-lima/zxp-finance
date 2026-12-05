"use client";

import { ReactNode } from "react";

type Variante = "primario" | "secundario" | "fantasma" | "perigo";
type Tamanho = "normal" | "pequeno";

/**
 * Botão padrão. O ponto principal é a altura mínima: no celular, um botão
 * de 32px é difícil de acertar. `normal` tem 44px (mínimo confortável pra
 * dedo) e `pequeno` tem 36px, pra ações secundárias dentro de um card que
 * já está denso.
 *
 * Variantes: primario (uma ação principal por bloco), secundario (ações de
 * apoio), fantasma (discreta, sem contorno) e perigo (apagar/desfazer).
 */
export function Botao({
  children,
  onClick,
  type = "button",
  variante = "primario",
  tamanho = "normal",
  disabled,
  larguraTotal,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  variante?: Variante;
  tamanho?: Tamanho;
  disabled?: boolean;
  larguraTotal?: boolean;
  className?: string;
}) {
  const porVariante: Record<Variante, string> = {
    primario: "botao-sunset font-bold",
    secundario:
      "border border-white/14 bg-white/[0.04] text-text font-semibold hover:border-brand/55 hover:bg-white/[0.07] active:border-brand active:bg-brand/10",
    fantasma: "text-text-muted font-semibold hover:bg-white/[0.05] hover:text-text active:bg-white/[0.08]",
    // ação que apaga ou desfaz: contorno vermelho, nunca o destaque da página
    perigo:
      "border border-negative/45 bg-negative/[0.06] text-negative font-semibold hover:border-negative hover:bg-negative/15 active:bg-negative/20",
  };
  const porTamanho: Record<Tamanho, string> = {
    normal: "min-h-[44px] px-4 text-sm",
    pequeno: "min-h-[36px] px-3 text-xs",
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl transition-all duration-200 ease-out disabled:opacity-40 disabled:cursor-not-allowed ${
        porVariante[variante]
      } ${porTamanho[tamanho]} ${larguraTotal ? "w-full" : ""} ${className}`}
    >
      {children}
    </button>
  );
}
