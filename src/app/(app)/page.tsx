"use client";

import { useState } from "react";
import Link from "next/link";
import { FinancialEntry, formatarMoeda, formatarMes, mesPadrao } from "@/lib/types";
import { useFinanceDashboard } from "@/lib/finance/useFinanceDashboard";
import { hojeISO, isEntryPaid, LinhaCompromisso } from "@/lib/finance/calculations";
import { MonthSelector } from "@/components/MonthSelector";
import { ErroBanner } from "@/components/ErroBanner";
import { FinanceActionCenter } from "@/components/FinanceActionCenter";
import { CashFlowChart } from "@/components/CashFlowChart";
import { UpcomingList } from "@/components/UpcomingList";
import { CategoryDonut } from "@/components/CategoryDonut";
import { SkeletonHome } from "@/components/Skeleton";
import { PageHeader } from "@/components/PageHeader";
import { fraseDoDia } from "@/lib/abundancia";
import { previsaoDoMes } from "@/lib/finance/previsao";
import { CenaViceCity } from "@/components/CenaViceCity";
import { Metrica } from "@/components/Metrica";

const HREF_COMPROMISSO: Record<LinhaCompromisso["chave"], string> = {
  contas: "/contas",
  parcelas: "/parcelas",
  faturas: "/fatura",
  assinaturas: "/assinaturas",
};

export default function DashboardPage() {
  const [mes, setMes] = useState(mesPadrao());
  const dash = useFinanceDashboard(mes);

  const entradasDoMes = dash.entries.filter(
    (e) => e.type === "income" && e.competenceMonth === mes
  );
  // confirmado × previsto: nenhum número "disponível" inclui o que ainda não entrou
  const previsao = previsaoDoMes(dash.saldoDisponivel, dash.entradasPendentes, dash.compromissosPendentes);
  const numeroPrevisto = previsao.fimDoMesPrevisto ?? previsao.resultadoPrevisto;
  const passos = {
    saldo: dash.saldoDisponivel !== null,
    compromissos: dash.entries.some((e) =>
      ["fixed_cost", "installment", "card_bill", "subscription"].includes(e.source)
    ),
    gasto: dash.entries.some((e) => e.source === "manual"),
  };
  const semNada = !passos.saldo && !passos.compromissos && !passos.gasto;
  const onboardingPendente = !passos.saldo || !passos.compromissos || !passos.gasto;

  return (
    <div className="space-y-4">
      <div>
        <PageHeader titulo="Início" descricao={formatarMes(mes)} />
        <MonthSelector mes={mes} onChange={setMes} />
      </div>

      {/* sinal do dia — pequeno, sempre no topo */}
      <p className="border-l-2 border-brand/60 px-3 py-1 text-sm italic leading-relaxed text-text-muted">
        “{fraseDoDia(hojeISO())}”
      </p>

      <ErroBanner mensagem={dash.erro} />

      {dash.loading ? (
        <SkeletonHome />
      ) : semNada ? (
        // sem dado nenhum: orientação, não um painel de zeros que parece
        // uma situação financeira conhecida
        <Onboarding passos={passos} />
      ) : (
        <>
          {onboardingPendente && <Onboarding passos={passos} compacto />}
          {/* herói — o número do dia a dia, com atalho pra tela onde ele mora */}
          <Link
            href="/saldo"
            className="card-heroi block p-6 transition-transform duration-200 hover:-translate-y-px md:p-8"
          >
            <CenaViceCity className="absolute bottom-0 right-0 h-28 w-full opacity-40 md:h-40 md:w-[440px]" />
            <div className="relative">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Na conta agora</p>
                <span className="text-xs font-semibold text-brand">Ver saldo →</span>
              </div>
              <p
                className={`num mt-3 text-[2.75rem] font-bold leading-none tracking-tight md:text-6xl ${
                  dash.saldoDisponivel === null
                    ? "text-text-faint"
                    : dash.saldoDisponivel < 0
                    ? "text-negative"
                    : "texto-sunset"
                }`}
              >
                {dash.saldoDisponivel === null ? "—" : formatarMoeda(dash.saldoDisponivel)}
              </p>
              <p className="mt-2 text-xs text-text-muted">
                {dash.saldoDisponivel === null
                  ? "Informe o saldo do banco pra começar."
                  : "Saldo confirmado: o último saldo do banco, com o que entrou e saiu depois."}
              </p>
              <p className="mt-6 inline-flex flex-wrap items-baseline gap-x-2 rounded-xl bg-bg/70 px-3 py-2 text-xs text-text-muted backdrop-blur">
                {previsao.fimDoMesPrevisto !== null ? "Fim do mês (previsto)" : "Resultado previsto"}
                <span className={`num text-sm font-bold ${numeroPrevisto >= 0 ? "text-positive" : "text-negative"}`}>
                  {formatarMoeda(numeroPrevisto)}
                </span>
              </p>
            </div>
          </Link>

          {/* o mês: o que ainda vai entrar e o que falta pagar — tudo estimativa */}
          <div className="grid grid-cols-2 gap-3">
            <Metrica
              rotulo="Vai entrar"
              icone="↓"
              valor={formatarMoeda(dash.entradasPendentes)}
              tom="entrada"
              ajuda="Recebimentos do mês ainda não confirmados."
            />
            <Metrica
              rotulo="Falta pagar"
              icone="↑"
              valor={formatarMoeda(dash.compromissosPendentes)}
              tom="saida"
              ajuda="Contas, parcelas e faturas em aberto."
            />
          </div>
          <p className="-mt-2 px-1 text-xs text-text-faint">
            Previsto = {previsao.formula}. Só vira dinheiro quando entra ou sai de verdade.
          </p>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start [&>*]:min-w-0">
            <QuantoPagar mes={mes} compromissos={dash.compromissos} />
            <Entradas mes={mes} entradas={entradasDoMes} />
          </div>

          {/* boa notícia: parcela terminando é dinheiro que volta todo mês */}
          {dash.liberando.totalMensal > 0 && (
            <div className="rounded-2xl border border-positive/25 bg-positive-soft/40 p-4">
              <p className="num text-sm font-semibold text-positive">
                +{formatarMoeda(dash.liberando.totalMensal)} por mês a partir do mês que vem
              </p>
              <p className="mt-1 text-xs text-text-muted">
                {dash.liberando.parcelas.length === 1
                  ? `A última parcela de ${dash.liberando.parcelas[0].nome} cai neste mês.`
                  : `${dash.liberando.parcelas.length} parcelas terminam neste mês: ${dash.liberando.parcelas
                      .map((p) => p.nome)
                      .join(", ")}.`}
              </p>
            </div>
          )}

          {dash.alertas.length > 0 && (
            <div>
              <h2 className="mb-2 px-1 text-base">⚠ Precisa de atenção</h2>
              <FinanceActionCenter alertas={dash.alertas} />
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-base">Próximos vencimentos</h2>
              <Link href="/checklist" className="inline-flex min-h-[44px] items-center px-2 -mx-2 text-xs text-brand hover:text-brand-dark">
                Marcar pagas
              </Link>
            </div>
            <UpcomingList itens={dash.proximosVencimentos} hojeISO={hojeISO()} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start [&>*]:min-w-0">
            <CashFlowChart pontos={dash.fluxoDiario} entries={dash.entries} />
            <CategoryDonut grupos={dash.distribuicaoGastos} />
          </div>
        </>
      )}
    </div>
  );
}

/**
 * "Quanto eu tenho que pagar esse mês?" — contas fixas, parcelas, faturas e
 * assinaturas separadas, cada uma com o que já foi pago. Fatura ainda não
 * lançada entra como prevista (parcelas e assinaturas já conhecidas do
 * cartão), senão os compromissos do mês que vem simplesmente sumiam.
 */
function QuantoPagar({
  mes,
  compromissos,
}: {
  mes: string;
  compromissos: {
    linhas: LinhaCompromisso[];
    total: number;
    pago: number;
    falta: number;
  };
}) {
  if (compromissos.linhas.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-4 py-5 text-center text-sm text-text-faint">
        Nenhuma conta, parcela ou fatura em {formatarMes(mes).split(" ")[0].toLowerCase()}.
      </div>
    );
  }
  const temEstimado = compromissos.linhas.some((l) => l.estimado > 0);
  const progresso = compromissos.total > 0 ? (compromissos.pago / compromissos.total) * 100 : 0;

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base">Contas do mês</h2>
        <span className="num text-lg font-bold text-gold">{formatarMoeda(compromissos.total)}</span>
      </div>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-positive shadow-[0_0_12px_rgba(0,240,255,0.6)]" style={{ width: `${progresso}%` }} />
      </div>
      <p className="num mt-1 text-xs text-text-faint">
        {formatarMoeda(compromissos.pago)} pago · falta {formatarMoeda(compromissos.falta)}
      </p>

      <ul className="mt-3 divide-y divide-line-soft">
        {compromissos.linhas.map((l) => (
          <li key={l.chave}>
            <Link
              href={HREF_COMPROMISSO[l.chave]}
              className="flex items-center justify-between gap-3 py-2.5 active:opacity-70"
            >
              <div className="min-w-0">
                <p className="text-sm">
                  {l.titulo}
                  {l.estimado > 0 && (
                    <span className="ml-1.5 rounded-full bg-surface-2 px-1.5 py-0.5 text-xs text-text-faint">
                      prevista
                    </span>
                  )}
                </p>
                <p className="text-xs text-text-faint">
                  {l.falta <= 0 ? "✓ tudo pago" : `falta ${formatarMoeda(l.falta)}`}
                </p>
              </div>
              <span className="num shrink-0 text-sm font-medium">{formatarMoeda(l.total)}</span>
            </Link>
          </li>
        ))}
      </ul>

      {temEstimado && (
        <p className="mt-2 text-xs leading-relaxed text-text-faint">
          Fatura prevista = parcelas e assinaturas que você já cadastrou naquele cartão. Quando
          lançar o valor real da fatura, ele substitui a previsão.
        </p>
      )}
    </div>
  );
}

function Entradas({ mes, entradas }: { mes: string; entradas: FinancialEntry[] }) {
  if (entradas.length === 0) return null;
  const mesCurto = formatarMes(mes).split(" ")[0].toLowerCase();
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-base">Entradas de {mesCurto}</h2>
      <ul className="mt-2 divide-y divide-line-soft">
        {entradas.map((e) => {
          const recebido = isEntryPaid(e);
          return (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm">{e.description}</p>
                <p className="text-xs text-text-faint">
                  {recebido ? "✓ recebido" : e.estimado ? "previsto · já sem o imposto" : "a receber"}
                </p>
              </div>
              <span
                className={`num shrink-0 text-sm font-medium ${
                  recebido ? "text-text-faint" : "text-positive"
                }`}
              >
                {formatarMoeda(e.amount)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Primeiros passos (auditoria, Etapa 5): explicar o modelo, informar o
 * saldo, cadastrar compromissos, registrar o primeiro gasto — e só então
 * oferecer notificações, quando já existe algo útil pra avisar.
 */
function Onboarding({
  passos,
  compacto,
}: {
  passos: { saldo: boolean; compromissos: boolean; gasto: boolean };
  compacto?: boolean;
}) {
  const itens = [
    {
      feito: passos.saldo,
      titulo: "Quanto você tem na conta hoje",
      detalhe: "Olhe no app do banco e digite. É o ponto de partida de tudo.",
      href: "/saldo",
      acao: "Informar saldo",
    },
    {
      feito: passos.compromissos,
      titulo: "O que você já tem pra pagar todo mês",
      detalhe: "Contas fixas, parcelas e cartões. Assim o app sabe o que vem pela frente.",
      href: "/contas",
      acao: "Cadastrar contas",
    },
    {
      feito: passos.gasto,
      titulo: "Seu primeiro investimento em você",
      detalhe: "Escreva ou fale: “25 almoço”. O app confere antes de salvar.",
      href: "/saldo",
      acao: "Registrar",
    },
  ];
  const basicoFeito = itens.every((i) => i.feito);
  return (
    <section
      className={`rounded-2xl border border-brand/25 bg-surface-elevated ${compacto ? "p-4" : "p-5"}`}
      aria-labelledby="onboarding-titulo"
    >
      <h2 id="onboarding-titulo" className="text-base font-semibold">
        {compacto ? "Termine de configurar" : "Vamos começar"}
      </h2>
      {!compacto && (
        <p className="mt-1 text-sm text-text-muted">
          O app junta o que você TEM (saldo), os seus compromissos (contas, parcelas, cartões) e o
          que você INVESTE em você no dia a dia. Com os três, você enxerga sua vida financeira com
          clareza e tranquilidade.
        </p>
      )}
      <ol className="mt-3 space-y-2">
        {itens.map((i, n) => (
          <li key={i.titulo} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                i.feito ? "bg-positive text-bg" : "border border-line text-text-muted"
              }`}
            >
              {i.feito ? "✓" : n + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm ${i.feito ? "text-text-muted line-through" : "font-medium"}`}>
                {i.titulo}
                {i.feito && <span className="sr-only"> (feito)</span>}
              </p>
              {!i.feito && (
                <>
                  <p className="text-xs text-text-muted">{i.detalhe}</p>
                  <Link href={i.href} className="mt-1 inline-block text-sm font-medium text-brand">
                    {i.acao} →
                  </Link>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      {basicoFeito && (
        <p className="mt-3 text-sm text-text-muted">
          Pronto. Quer ser avisado de vencimentos no celular?{" "}
          <Link href="/notificacoes" className="font-medium text-brand">
            Ligar notificações →
          </Link>
        </p>
      )}
    </section>
  );
}
