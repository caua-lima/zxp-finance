"use client";

import { useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { Gasto, Ganho } from "@/lib/types";
import { CATEGORIAS_GASTO } from "@/lib/categoriasGasto";
import { CATEGORIAS_RECEITA, iconeCategoriaReceita } from "@/lib/categoriasFinanceiras";
import { sugerirCategoria, sugerirCategoriaReceita } from "@/lib/categorizacao";
import { ehIntermediario } from "@/lib/pluggy/apelidos";
import { areaDaVida } from "@/lib/abundancia";
import { Dialogo } from "@/components/Dialogo";
import { CampoImposto, ValorImposto } from "@/components/CampoImposto";
import { Botao } from "@/components/Botao";
import { useToast } from "@/components/Toast";

/**
 * "Dar nome" a um lançamento que veio do banco: você escreve como chama
 * (ex.: BEER IGOR), escolhe a categoria e se vale só pra este ou pra este e
 * os próximos do mesmo destinatário. Pagamento por maquininha (Cardpay,
 * PagSeguro...) começa em "só este": vários lugares caem no mesmo CNPJ.
 *
 * Funciona igual pra entrada (`ganho`): "ZXP Solutions" vira "Salário", na
 * categoria Salário, e os próximos pagamentos da mesma empresa já chegam assim.
 */
export function DarNome({
  gasto,
  ganho,
  mesmoDestinatario,
  historico = [],
  aberto,
  onFechar,
}: {
  /** O lançamento a nomear: um gasto OU uma entrada (ganho). */
  gasto?: Gasto;
  ganho?: Ganho;
  /** Quantos lançamentos (contando este) já foram pro mesmo destinatário/pagador. */
  mesmoDestinatario: number;
  historico?: Gasto[];
  aberto: boolean;
  onFechar: () => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const entrada = !gasto && !!ganho;
  const item = (gasto ?? ganho) as Gasto | Ganho;
  const nomeBanco = item.nomeBanco ?? item.descricao;
  const maquininha = !entrada && ehIntermediario(nomeBanco);
  const [nome, setNome] = useState(item.descricao === nomeBanco ? "" : item.descricao);
  const [categoria, setCategoria] = useState(
    gasto ? gasto.categoria : ganho?.categoriaReceita || "Outros"
  );
  const [categoriaManual, setCategoriaManual] = useState(false);
  // entrada do banco chega "sem imposto" (já caiu na conta); aqui dá pra pôr a taxa
  const [imposto, setImposto] = useState<ValorImposto>({
    semImposto: ganho ? ganho.semImposto !== false && ganho.taxaImposto == null : true,
    taxaImposto: ganho?.taxaImposto ?? null,
  });
  const [escopo, setEscopo] = useState<"todos" | "este">(maquininha ? "este" : "todos");
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    const descricao = nome.trim();
    if (!user || !descricao) return;
    setSalvando(true);
    try {
      const token = await user.getIdToken();
      const r = await fetch("/api/banco/apelido", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id: item.id, tipo: entrada ? "ganho" : "gasto", descricao, categoria, escopo,
          ...(entrada ? { semImposto: imposto.semImposto, taxaImposto: imposto.taxaImposto } : {}),
        }),
      });
      const corpo = (await r.json().catch(() => ({}))) as {
        ok?: boolean;
        erro?: string;
        atualizados?: number;
        ignoradosMesFechado?: number;
      };
      if (!r.ok || !corpo.ok) {
        toast.erro(corpo.erro ?? "Não consegui salvar agora.");
        return;
      }
      const n = corpo.atualizados ?? 1;
      toast.sucesso(
        escopo === "todos"
          ? `Pronto: "${descricao}" em ${n} lançamento${n === 1 ? "" : "s"}, e os próximos já chegam assim.`
          : `Pronto: este lançamento agora é "${descricao}".`
      );
      onFechar();
    } finally {
      setSalvando(false);
    }
  }

  const outros = Math.max(0, mesmoDestinatario - 1);

  return (
    <Dialogo
      aberto={aberto}
      titulo="Dar nome"
      descricao={`No banco: ${nomeBanco}`}
      onFechar={onFechar}
      bloqueado={salvando}
    >
      <div className="space-y-3">
        <div>
          <label htmlFor={`dar-nome-${item.id}`} className="rotulo">
            Como você chama isso?
          </label>
          <input
            id={`dar-nome-${item.id}`}
            autoFocus
            value={nome}
            maxLength={80}
            placeholder={entrada ? "Ex.: Salário, Comissão da ZXP, Aluguel do apê" : "Ex.: BEER IGOR, Barbearia do Luis, Almoço da firma"}
            onChange={(e) => {
              setNome(e.target.value);
              if (!categoriaManual && e.target.value.trim().length >= 3) {
                if (entrada) {
                  const r = sugerirCategoriaReceita(e.target.value);
                  if (r) setCategoria(r);
                } else {
                  const s = sugerirCategoria(e.target.value, historico);
                  if (s.categoria !== "Outros") setCategoria(s.categoria);
                }
              }
            }}
            className="campo"
          />
        </div>

        <div>
          <label htmlFor={`dar-nome-cat-${item.id}`} className="rotulo">
            Categoria
            {!categoriaManual && <span className="ml-1 font-normal text-brand">· sugerida pelo nome</span>}
          </label>
          <select
            id={`dar-nome-cat-${item.id}`}
            value={categoria}
            onChange={(e) => {
              setCategoria(e.target.value);
              setCategoriaManual(true);
            }}
            className="campo"
          >
            {entrada
              ? CATEGORIAS_RECEITA.map((c) => (
                  <option key={c} value={c}>
                    {iconeCategoriaReceita(c)} {c}
                  </option>
                ))
              : CATEGORIAS_GASTO.map((c) => (
                  <option key={c} value={c}>
                    {areaDaVida(c).icone} {areaDaVida(c).nome}
                  </option>
                ))}
          </select>
        </div>

        {entrada && <CampoImposto id={`dar-nome-imposto-${item.id}`} valor={imposto} onChange={setImposto} />}

        {item.contraparte && (
          <fieldset className="space-y-1.5">
            <legend className="rotulo">Vale pra quê?</legend>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line px-3 py-2.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft/40">
              <input
                type="radio"
                name={`escopo-${item.id}`}
                checked={escopo === "todos"}
                onChange={() => setEscopo("todos")}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <span>
                {entrada ? "Este e os próximos de quem te pagou" : "Este e os próximos pra esse destinatário"}
                <span className="block text-xs text-text-muted">
                  {outros === 1 ? "Renomeia também o anterior. " : outros > 1 ? `Renomeia também os ${outros} anteriores. ` : ""}
                  {entrada
                    ? "Todo pagamento novo desse mesmo CPF/CNPJ já entra com esse nome."
                    : "Todo Pix novo pra esse mesmo CPF/CNPJ já chega com esse nome."}
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line px-3 py-2.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft/40">
              <input
                type="radio"
                name={`escopo-${item.id}`}
                checked={escopo === "este"}
                onChange={() => setEscopo("este")}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <span>
                Só este lançamento
                {maquininha && (
                  <span className="block text-xs text-text-muted">
                    Recomendado: é pagamento por maquininha, e lugares diferentes caem no mesmo CNPJ.
                  </span>
                )}
              </span>
            </label>
          </fieldset>
        )}

        <div className="flex gap-2 pt-1">
          <Botao variante="secundario" larguraTotal onClick={onFechar} disabled={salvando}>
            Cancelar
          </Botao>
          <Botao larguraTotal onClick={salvar} disabled={salvando || !nome.trim()}>
            {salvando ? "Salvando..." : "Salvar nome"}
          </Botao>
        </div>
      </div>
    </Dialogo>
  );
}
