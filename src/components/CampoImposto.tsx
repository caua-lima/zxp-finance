"use client";

import { useState } from "react";
import { taxaImpostoAtual } from "@/lib/types";

export interface ValorImposto {
  semImposto: boolean;
  /** Taxa própria em fração (0.04 = 4%); null = a padrão do Perfil. */
  taxaImposto: number | null;
}

const pct = (f: number) => String(Math.round(f * 1000) / 10).replace(".", ",");

/**
 * Imposto de um recebimento: a taxa padrão do Perfil, nenhuma ("já chega
 * líquido") ou uma própria — ex.: 4% no salário.
 */
export function CampoImposto({
  id,
  valor,
  onChange,
}: {
  id: string;
  valor: ValorImposto;
  onChange: (v: ValorImposto) => void;
}) {
  const padrao = taxaImpostoAtual();
  const modo = valor.semImposto ? "sem" : valor.taxaImposto !== null ? "outro" : "padrao";
  const [texto, setTexto] = useState(valor.taxaImposto !== null ? pct(valor.taxaImposto) : "");

  const chip = (ativo: boolean) =>
    `min-h-[40px] flex-1 rounded-xl border px-2 text-xs font-semibold transition-colors ${
      ativo ? "border-brand bg-brand/10 text-brand" : "border-white/12 bg-white/5 text-text-muted hover:text-text"
    }`;

  function aoDigitar(t: string) {
    setTexto(t);
    const n = Number(t.replace(",", "."));
    if (t.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 50) {
      onChange({ semImposto: false, taxaImposto: Math.round(n * 10) / 1000 });
    }
  }

  return (
    <fieldset>
      <legend className="rotulo">Imposto sobre esse recebimento</legend>
      <div className="flex gap-1.5" role="radiogroup">
        <button
          type="button"
          role="radio"
          aria-checked={modo === "padrao"}
          onClick={() => onChange({ semImposto: false, taxaImposto: null })}
          className={chip(modo === "padrao")}
        >
          Padrão ({pct(padrao)}%)
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={modo === "outro"}
          onClick={() => {
            const n = Number((texto || "4").replace(",", "."));
            if (!texto) setTexto("4");
            onChange({ semImposto: false, taxaImposto: Number.isFinite(n) ? Math.round(n * 10) / 1000 : 0.04 });
          }}
          className={chip(modo === "outro")}
        >
          Outra taxa
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={modo === "sem"}
          onClick={() => onChange({ semImposto: true, taxaImposto: null })}
          className={chip(modo === "sem")}
        >
          Sem imposto
        </button>
      </div>
      {modo === "outro" && (
        <div className="mt-2 flex items-center gap-2">
          <input
            id={id}
            inputMode="decimal"
            value={texto}
            onChange={(e) => aoDigitar(e.target.value)}
            aria-label="Taxa de imposto em porcentagem"
            className="campo num max-w-[7rem]"
          />
          <span className="text-sm text-text-muted">% do valor</span>
        </div>
      )}
      {modo === "sem" && (
        <p className="mt-1.5 text-xs text-text-faint">Já chega líquido (ex.: bico, trabalho por fora).</p>
      )}
    </fieldset>
  );
}
