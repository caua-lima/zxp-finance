import { gravarJuntas, listarDocumentos, obterDocumento, Escrita } from "@/lib/firestoreRest";
import { diaISOde } from "@/lib/finance/calculations";
import type { Assinatura, Caixinha, ContaFixa, FaturaCartao, Ganho, Gasto, Parcela } from "@/lib/types";
import {
  ConfigPluggy,
  ContaPluggy,
  InvestimentoPluggy,
  ItemPluggy,
  TransacaoPluggy,
  listarContas,
  listarInvestimentos,
  listarTransacoes,
  obterItem,
} from "./cliente";
import { planejarSincronizacao, reservaDaTransacao, ResumoSincronizacao } from "./plano";
import type { Apelido } from "./apelidos";

/**
 * Lê o banco (Pluggy) e o app (Firestore), planeja e grava. Status fica em
 * usuarios/{uid}/integracoes/banco — sem valor de chave nem token.
 */

export interface StatusBanco {
  ultimaSincronizacao: number;
  bancoLidoEm: number | null;
  itens: { status: string; executionStatus: string | null; conector: string | null }[];
  contas: { nome: string; tipo: string; saldo: number; investidoAutomatico: number | null }[];
  resumo: ResumoSincronizacao | null;
  erro: string | null;
  /** Última leitura dos 12 meses de reservas (uma vez por dia). */
  historicoReservasEm?: number | null;
}

const DIA = 86_400_000;

export interface Previa {
  status: StatusBanco;
  /** Só no modo prévia: o que seria gravado (caminho relativo e dados). */
  escritas: { caminho: string; dados: Record<string, unknown> }[];
}

/** Sincroniza e grava. */
export async function sincronizarBanco(cfg: ConfigPluggy): Promise<StatusBanco> {
  return (await executar(cfg, false)).status;
}

/** Mesma conta, SEM gravar nada: pra conferir a classificação antes da primeira vez. */
export function previaDoBanco(cfg: ConfigPluggy): Promise<Previa> {
  return executar(cfg, true);
}

async function executar(cfg: ConfigPluggy, simular: boolean): Promise<Previa> {
  const base = `usuarios/${cfg.uid}`;
  const agora = Date.now();
  try {
    // ---- banco ----
    const itens: ItemPluggy[] = [];
    const contas: ContaPluggy[] = [];
    const investimentos: InvestimentoPluggy[] = [];
    for (const id of cfg.itemIds) {
      itens.push(await obterItem(cfg, id));
      contas.push(...(await listarContas(cfg, id)));
      investimentos.push(...(await listarInvestimentos(cfg, id)));
    }
    // a leitura mais antiga manda: o saldo de referência vale a partir dela
    const lidos = itens.map((i) => (i.lastUpdatedAt ? Date.parse(i.lastUpdatedAt) : NaN)).filter(Number.isFinite);
    const lidoEm = lidos.length ? Math.min(...lidos) : agora;

    // ---- app ----
    const ler = async <T,>(colecao: string) =>
      (await listarDocumentos<T>(`${base}/${colecao}`)).map((d) => ({ id: d.id, ...d.dados }) as T & { id: string });
    const anterior = await obterDocumento<{ historicoReservasEm?: number }>(`${base}/integracoes/banco`).catch(() => null);
    const [prefs, saldo, gastos, ganhos, pagamentos, contasFixas, assinaturas, parcelas, faturas, caixinhas, tratados, apelidos] =
      await Promise.all([
        obterDocumento<{ inicioUso?: string }>(`${base}/preferencias/app`),
        obterDocumento<{ valor: number; atualizadoEm: number }>(`${base}/saldo/atual`),
        ler<Gasto & { idExterno?: string }>("gastos"),
        ler<Ganho & { idExterno?: string }>("ganhos"),
        ler<{ pagoEm?: number; idExterno?: string }>("pagamentos"),
        ler<ContaFixa>("contasFixas"),
        ler<Assinatura>("assinaturas"),
        ler<Parcela>("parcelas"),
        ler<FaturaCartao>("faturasCartao"),
        ler<Caixinha & { idExterno?: string }>("caixinhas"),
        ler<Record<string, unknown>>("bancoTransacoes"),
        ler<Apelido>("apelidos"),
      ]);
    const inicioUso = typeof prefs?.inicioUso === "string" ? prefs.inicioUso : "";

    // janela: do início da contagem (ou 60 dias) até hoje
    const hoje = diaISOde(agora);
    const limite = diaISOde(agora - 60 * DIA);
    const de = inicioUso && inicioUso > limite ? inicioUso : limite;
    const transacoes: TransacaoPluggy[] = [];
    for (const c of contas) transacoes.push(...(await listarTransacoes(cfg, c.id, de, hoje)));

    // reservas (caixinhas do Mercado Pago): uma vez por dia, lê 12 meses de
    // movimento pra montar o valor de cada uma — inclusive a que está parada.
    // Se o banco recusar, segue só com a janela normal.
    let historicoReservas: TransacaoPluggy[] | undefined;
    let historicoReservasEm = typeof anterior?.historicoReservasEm === "number" ? anterior.historicoReservasEm : null;
    if (simular || !historicoReservasEm || agora - historicoReservasEm > DIA) {
      try {
        const lidas: TransacaoPluggy[] = [];
        const desde = diaISOde(agora - 365 * DIA);
        for (const c of contas.filter((x) => x.type === "BANK")) {
          lidas.push(...(await listarTransacoes(cfg, c.id, desde, hoje)).filter((t) => reservaDaTransacao(t)));
        }
        historicoReservas = lidas;
        historicoReservasEm = agora;
      } catch {
        historicoReservas = undefined;
      }
    }

    const plano = planejarSincronizacao(
      {
        inicioUso,
        saldo: saldo && typeof saldo.atualizadoEm === "number" ? saldo : null,
        gastos, ganhos, pagamentos, contas: contasFixas, assinaturas, parcelas, faturas, caixinhas,
        processados: new Set(tratados.map((t) => t.id)),
        apelidos: new Map(apelidos.map((a) => [a.id, a])),
      },
      { lidoEm, contas, transacoes, investimentos, historicoReservas }
    );

    const escritas: Escrita[] = plano.escritas.map((e) => ({
      caminho: `${base}/${e.caminho}`,
      dados: e.dados,
      ...(e.campos ? { campos: e.campos } : {}),
    }));
    // em lotes (limite de escritas por commit do Firestore)
    for (let i = 0; !simular && i < escritas.length; i += 400) {
      const r = await gravarJuntas(escritas.slice(i, i + 400));
      if (r !== "ok") throw new Error("O Firestore recusou a gravação (conflito).");
    }

    const status: StatusBanco = {
      ultimaSincronizacao: agora,
      bancoLidoEm: lidos.length ? lidoEm : null,
      itens: itens.map((i) => ({
        status: i.status, executionStatus: i.executionStatus ?? null, conector: i.connector?.name ?? null,
      })),
      contas: contas.map((c) => ({
        nome: (c.marketingName || c.name).slice(0, 60), tipo: c.type, saldo: c.balance,
        investidoAutomatico: c.bankData?.automaticallyInvestedBalance ?? null,
      })),
      resumo: plano.resumo,
      erro: null,
      historicoReservasEm,
    };
    if (!simular) {
      await gravarJuntas([{ caminho: `${base}/integracoes/banco`, dados: status as unknown as Record<string, unknown> }]);
    }
    return { status, escritas: simular ? plano.escritas : [] };
  } catch (e) {
    const erro = e instanceof Error ? e.message.slice(0, 200) : "Erro desconhecido.";
    const status: StatusBanco = {
      ultimaSincronizacao: agora, bancoLidoEm: null, itens: [], contas: [], resumo: null, erro,
    };
    if (!simular) {
      await gravarJuntas([
        { caminho: `${base}/integracoes/banco`, dados: { ultimaSincronizacao: agora, erro }, campos: ["ultimaSincronizacao", "erro"] },
      ]).catch(() => undefined);
    }
    return { status, escritas: [] };
  }
}

/** Conexões gravadas pelo botão "Conectar banco" (usuarios/{uid}/integracoes/conexao). */
export async function conexoesGravadas(uid: string): Promise<string[]> {
  const doc = await obterDocumento<{ itemIds?: unknown }>(`usuarios/${uid}/integracoes/conexao`);
  return Array.isArray(doc?.itemIds) ? (doc.itemIds as unknown[]).filter((x): x is string => typeof x === "string") : [];
}

export async function gravarConexao(uid: string, itemId: string): Promise<string[]> {
  const ids = [...new Set([...(await conexoesGravadas(uid)), itemId])];
  await gravarJuntas([
    { caminho: `usuarios/${uid}/integracoes/conexao`, dados: { itemIds: ids, atualizadoEm: Date.now() }, campos: ["itemIds", "atualizadoEm"] },
  ]);
  return ids;
}

export async function statusDoBanco(uid: string): Promise<StatusBanco | null> {
  return obterDocumento<StatusBanco>(`usuarios/${uid}/integracoes/banco`);
}
