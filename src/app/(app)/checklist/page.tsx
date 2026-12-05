"use client";

import { useMemo, useState } from "react";
import {
  mesPadrao,
  formatarMoeda,
  parcelasRestantesEm,
  parcelaPagaNoMes,
  valorMinhaParte,
} from "@/lib/types";
import { iconeCategoria } from "@/lib/categorias";
import { useContasFixas } from "@/lib/useContasFixas";
import { useAssinaturas } from "@/lib/useAssinaturas";
import { useParcelas } from "@/lib/useParcelas";
import { useFaturasCartao } from "@/lib/useFaturasCartao";
import { usePagamentos, OrigemItem } from "@/lib/usePagamentos";
import { useCartoesConfig } from "@/lib/useCartoesConfig";
import { hojeISO } from "@/lib/finance/calculations";
import { vencimentoEfetivo } from "@/lib/finance/diasUteis";
import { faturasPrevistasParaEntries } from "@/lib/finance/adapters";
import { recorrenciaNoMes, valorNoMes } from "@/lib/finance/recorrencia";
import { useMonthClose } from "@/lib/useMonthClose";
import { MonthSelector } from "@/components/MonthSelector";
import { ErroBanner } from "@/components/ErroBanner";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonLista } from "@/components/Skeleton";

interface ItemChecklist {
  id: string;
  origem: OrigemItem;
  nome: string;
  detalhe?: string;
  valor: number;
  /** Dia do mês em que vence, quando cadastrado. Ordena a lista e marca atraso. */
  diaVencimento?: number;
  /** Valor estimado pelo app (fatura prevista), não lançado. */
  estimado?: boolean;
}

export default function ChecklistPage() {
  const [mes, setMes] = useState(mesPadrao());
  const contas = useContasFixas();
  const assinaturas = useAssinaturas();
  const parcelas = useParcelas();
  const faturas = useFaturasCartao(mes);
  const pagamentos = usePagamentos(mes);
  const cartoesConfig = useCartoesConfig();
  const monthClose = useMonthClose(mes);

  const loading =
    contas.loading ||
    assinaturas.loading ||
    parcelas.loading ||
    faturas.loading ||
    pagamentos.loading;
  const erro =
    contas.erro ||
    assinaturas.erro ||
    parcelas.erro ||
    faturas.erro ||
    pagamentos.erro ||
    monthClose.erro;

  const grupos = useMemo(() => {
    const itensContas: ItemChecklist[] = contas.contas
      .filter((c) => recorrenciaNoMes(c, mes))
      .map((c) => ({
        id: c.id,
        origem: "conta" as const,
        nome: c.nome,
        detalhe: `${iconeCategoria(c.categoria)} ${c.categoria}`,
        valor: valorNoMes(c, mes),
        diaVencimento: c.diaVencimento,
      }));

    const itensAssinaturas: ItemChecklist[] = assinaturas.assinaturas
      .filter((a) => recorrenciaNoMes(a, mes) && !a.naFatura)
      .map((a) => ({
        id: a.id,
        origem: "assinatura" as const,
        nome: a.nome,
        valor: valorNoMes(a, mes),
        diaVencimento: a.diaRenovacao,
      }));

    const itensParcelas: ItemChecklist[] = parcelas.parcelas
      .filter((p) => parcelasRestantesEm(p, mes) > 0 && !p.naFatura)
      .map((p) => {
        const restantes = parcelasRestantesEm(p, mes);
        const numeroAtual = p.totalParcelas - restantes + 1;
        return {
          id: p.id,
          origem: "parcela" as const,
          nome: p.nome,
          detalhe: `parcela ${numeroAtual} de ${p.totalParcelas}${
            p.dividida ? " · você paga metade" : ""
          }`,
          valor: valorMinhaParte(p),
        };
      });

    const diaPorCartao: Record<string, number> = {};
    for (const c of cartoesConfig.configs) {
      if (c.diaVencimento) diaPorCartao[c.nome] = c.diaVencimento;
    }

    const itensFaturas: ItemChecklist[] = [
      ...faturas.faturas
        .filter((f) => f.valor > 0)
        .map((f) => ({
          id: f.id,
          origem: "fatura" as const,
          nome: f.nome,
          valor: f.valor,
          diaVencimento: diaPorCartao[f.nome],
        })),
      // cartão sem fatura lançada ainda: entra a prevista (parcelas e
      // assinaturas já conhecidas dele). Mesmo id de pagamento da real.
      ...faturasPrevistasParaEntries(
        faturas.faturas,
        parcelas.parcelas,
        assinaturas.assinaturas,
        mes,
        () => false,
        diaPorCartao
      ).map((e) => ({
        id: `${mes}__${e.cardId}`,
        origem: "fatura" as const,
        nome: e.cardId ?? "Cartão",
        detalhe: e.aConfirmar
          ? "valor a confirmar · lance o valor real em Fatura"
          : "prevista · lance o valor real em Fatura",
        valor: e.amount,
        diaVencimento: e.cardId ? diaPorCartao[e.cardId] : undefined,
        estimado: true,
      })),
    ];

    // Dentro de cada grupo, o que vence antes vem antes — no começo do mês a
    // pergunta é "qual pago primeiro", e ordem de cadastro não responde isso.
    // Sem dia cadastrado vai pro fim (o app assume fim do mês nesses casos).
    const porVencimento = (a: ItemChecklist, b: ItemChecklist) =>
      (a.diaVencimento ?? 99) - (b.diaVencimento ?? 99);

    return [
      { titulo: "Contas", itens: [...itensContas].sort(porVencimento) },
      { titulo: "Assinaturas", itens: [...itensAssinaturas].sort(porVencimento) },
      { titulo: "Parcelas e financiamentos", itens: itensParcelas },
      { titulo: "Fatura do cartão", itens: [...itensFaturas].sort(porVencimento) },
    ];
  }, [
    contas.contas,
    assinaturas.assinaturas,
    parcelas.parcelas,
    faturas.faturas,
    cartoesConfig.configs,
    mes,
  ]);

  const hoje = hojeISO();
  const ehMesCorrente = mes === hoje.slice(0, 7);

  // Parcela: marcar aqui é a MESMA operação do "Dar baixa" da tela de
  // Parcelas (as duas telas mostram sempre o mesmo). Fatura: pagar dá baixa
  // nas parcelas que estão dentro dela; desmarcar desfaz.
  function alternarPago(item: ItemChecklist, marcado: boolean) {
    if (monthClose.fechado) return;
    if (item.origem === "parcela") {
      parcelas.marcarPaga(item.id, mes, marcado);
      return;
    }
    pagamentos.marcar(item.origem, item.id, marcado, {
      nome: item.nome,
      valor: item.valor,
    });
    if (item.origem === "fatura") parcelas.baixaPelaFatura(item.nome, mes, marcado);
  }

  // parcela cadastrada com "já pagas" cobrindo este mês aparece paga mesmo
  // sem marcação aqui
  const estaPago = (origem: ItemChecklist["origem"], id: string) => {
    if (pagamentos.estaPago(origem, id)) return true;
    if (origem !== "parcela") return false;
    const p = parcelas.parcelas.find((x) => x.id === id);
    return !!p && parcelaPagaNoMes(p, mes);
  };

  const todosItens = grupos.flatMap((g) => g.itens);
  const totalGeral = todosItens.reduce((acc, i) => acc + i.valor, 0);
  const itensPagos = todosItens.filter((i) =>
    estaPago(i.origem, i.id)
  );
  const totalPago = itensPagos.reduce((acc, i) => acc + i.valor, 0);
  const totalFalta = totalGeral - totalPago;
  const progresso =
    todosItens.length === 0
      ? 0
      : Math.round((itensPagos.length / todosItens.length) * 100);

  return (
    <div>
      <PageHeader
        titulo="A pagar"
        descricao="Vá marcando o que já pagou no mês"
      />
      <MonthSelector mes={mes} onChange={setMes} />
      <ErroBanner mensagem={erro} />
      {monthClose.fechado && (
        <div className="mb-4 rounded-xl border border-line-soft bg-surface-2/50 px-4 py-3 text-xs text-text-faint">
          🔒 Mês fechado — marcar pago fica bloqueado. Reabra na aba DRE pra
          corrigir algo.
        </div>
      )}

      {loading ? (
        <SkeletonLista linhas={5} />
      ) : todosItens.length === 0 ? (
        <p className="text-sm text-text-faint">
          Nada a pagar neste mês. Cadastre contas fixas, assinaturas ou
          parcelas primeiro.
        </p>
      ) : (
        <div className="space-y-5">
          {/* PROGRESSO */}
          <div className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-baseline justify-between mb-3">
              <span className="text-sm text-text-muted">
                {itensPagos.length} de {todosItens.length} pagas
              </span>
              <span
                className={`text-2xl font-bold ${
                  progresso === 100 ? "text-positive" : "text-text"
                }`}
              >
                {progresso}%
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-surface-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-[image:var(--gradiente-sunset)] transition-all duration-300"
                style={{ width: `${progresso}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 mt-4 text-center">
              <div>
                <p className="text-xs text-text-faint">Total do mês</p>
                <p className="num text-sm font-semibold mt-0.5">
                  {formatarMoeda(totalGeral)}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-faint">Já paguei</p>
                <p className="num text-sm font-semibold mt-0.5 text-positive">
                  {formatarMoeda(totalPago)}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-faint">Ainda falta</p>
                <p
                  className={`num text-sm font-semibold mt-0.5 ${
                    totalFalta === 0 ? "text-positive" : "text-gold"
                  }`}
                >
                  {formatarMoeda(totalFalta)}
                </p>
              </div>
            </div>
          </div>

          {/* LISTAS */}
          {grupos.map(
            (grupo) =>
              grupo.itens.length > 0 && (
                <div key={grupo.titulo}>
                  <div className="flex items-center justify-between mb-2 px-1">
                    <h2 className="text-sm font-medium text-text-muted">
                      {grupo.titulo}
                    </h2>
                    <span className="text-xs text-text-faint">
                      {
                        grupo.itens.filter((i) =>
                          estaPago(i.origem, i.id)
                        ).length
                      }
                      /{grupo.itens.length}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {grupo.itens.map((item) => {
                      const pago = estaPago(item.origem, item.id);
                      // Só marca atraso no mês corrente: navegando pra um mês
                      // futuro nada está atrasado, e num passado tudo estaria.
                      // Vencimento efetivo: caindo em fim de semana ou
                      // feriado, só vence no próximo dia útil — comparar o
                      // dia cadastrado direto acusava atraso que não existia.
                      const venceEm =
                        item.diaVencimento !== undefined
                          ? vencimentoEfetivo(item.diaVencimento, mes).efetivo
                          : null;
                      // estimativa vencida não é dívida atrasada certa:
                      // aparece como "a confirmar", sem alarme vermelho
                      const atrasada =
                        !pago &&
                        !item.estimado &&
                        ehMesCorrente &&
                        venceEm !== null &&
                        venceEm < hoje;
                      const diaQueVence = venceEm ? Number(venceEm.split("-")[2]) : null;
                      return (
                        <li key={`${item.origem}-${item.id}`}>
                          <label
                            className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                              pago
                                ? "border-brand/30 bg-brand-soft/40"
                                : atrasada
                                ? "border-negative/40 bg-negative-soft/30"
                                : "border-line bg-surface hover:border-brand/25"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <input
                                type="checkbox"
                                checked={pago}
                                disabled={monthClose.fechado}
                                onChange={(e) =>
                                  alternarPago(item, e.target.checked)
                                }
                                aria-label={`${item.nome} — ${pago ? "pago" : "marcar como pago"}`}
                                className="h-5 w-5 shrink-0 accent-brand disabled:opacity-40 disabled:cursor-not-allowed"
                              />
                              <div className="min-w-0">
                                <p
                                  className={`truncate text-sm ${
                                    pago
                                      ? "text-text-muted line-through"
                                      : "text-text"
                                  }`}
                                >
                                  {item.nome}
                                </p>
                                <p className="truncate text-xs text-text-faint">
                                  {diaQueVence !== null && (
                                    <span className={atrasada ? "font-medium text-negative" : ""}>
                                      {atrasada
                                        ? `venceu dia ${diaQueVence}`
                                        : `vence dia ${diaQueVence}`}
                                    </span>
                                  )}
                                  {diaQueVence !== null && item.detalhe && " · "}
                                  {item.detalhe}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`num shrink-0 text-sm font-medium ${
                                pago ? "text-text-faint" : atrasada ? "text-negative" : "text-gold"
                              }`}
                            >
                              {formatarMoeda(item.valor)}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )
          )}
        </div>
      )}
    </div>
  );
}
