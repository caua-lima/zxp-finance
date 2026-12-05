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
      <div className="segmentado" role="radiogroup" aria-label="Imposto sobre esse recebimento">
        <button
          type="button"
          role="radio"
          aria-checked={modo === "padrao"}
          onClick={() => onChange({ semImposto: false, taxaImposto: null })}
          className="segmentado-opcao"
        >
          Padrão <span className="num text-text-faint">{pct(padrao)}%</span>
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
          className="segmentado-opcao"
        >
          Outra taxa
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={modo === "sem"}
          onClick={() => onChange({ semImposto: true, taxaImposto: null })}
          className="segmentado-opcao"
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
        <p className="texto-meta mt-1.5">Já chega líquido (ex.: bico, trabalho por fora).</p>
      )}
    </fieldset>
  );
}
