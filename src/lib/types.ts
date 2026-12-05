export type TipoGanho = "recorrente" | "pontual";

export interface Ganho {
  id: string;
  tipo: TipoGanho;
  mes?: string; // "2026-07" — só existe quando tipo === "pontual"
  ativo?: boolean; // só relevante quando tipo === "recorrente"
  arquivado?: boolean; // só relevante quando tipo === "pontual"
  recebido?: boolean; // só relevante quando tipo === "pontual" (já é mês-específico)
  recebidoEm?: number;
  categoriaReceita?: string; // ver CATEGORIAS_RECEITA em categoriasFinanceiras.ts
  descricao: string;
  valor: number;
  semImposto?: boolean; // true pra renda que já chega líquida (ex: bico, trabalho por fora) — não desconta o imposto padrão dela
  /** Imposto próprio deste recebimento, em fração (0.04 = 4%). Ausente = a taxa padrão do Perfil. */
  taxaImposto?: number | null;
  /** Mês ("AAAA-MM") das comissões que esse pagamento quita — vínculo explícito com a previsão. */
  origemComissao?: string;
  /**
   * Recebido E somado ao saldo (quando "recebido entra no saldo" está
   * ligado). Ganho antigo marcado como recebido não tem isso: nunca é
   * reaplicado ao saldo (auditoria 25/10 F01).
   */
  entrouNoSaldo?: boolean;
  /** Quanto caiu na conta (líquido) quando entrou no saldo. */
  valorRecebido?: number;
  /** Recorrente: mês em que começou ("AAAA-MM"); ausente = mês do cadastro. */
  inicioEm?: string;
  /** Recorrente: arquivado a partir deste mês (vale até o anterior). */
  desativadaEm?: string | null;
  /** Pausas já encerradas (arquivou e depois reativou). */
  pausas?: PeriodoPausa[];
  /** Recorrente: mudanças de valor, cada uma valendo dali pra frente. */
  historicoValores?: VigenciaValor[];
  criadoEm: number;
  /** Id da transação no banco (Open Finance), quando veio de lá ou foi ligado a ela. */
  idExterno?: string;
  origem?: "banco";
  contraparte?: string;
  nomeBanco?: string;
}

/** Pausa de um recorrente: não cobra/recebe de `de` até o mês anterior a `ate`. */
export interface PeriodoPausa {
  de: string; // "AAAA-MM", primeiro mês pausado
  ate: string; // "AAAA-MM", mês em que voltou
}

export interface VigenciaValor {
  desde: string; // "AAAA-MM"
  valor: number;
}

export interface ContaFixa {
  id: string;
  nome: string;
  valor: number;
  categoria: string;
  ativa: boolean;
  diaVencimento?: number; // 1-31, opcional — sem isso o app assume fim do mês
  criadoEm: number;
  /** Primeiro mês em que existe ("AAAA-MM"). Ausente = mês do cadastro. */
  inicioEm?: string;
  /** Mês em que foi arquivada — meses anteriores continuam com ela. */
  desativadaEm?: string | null;
  /** Pausas já encerradas (arquivou e depois reativou). */
  pausas?: PeriodoPausa[];
  /** Mudanças de valor com vigência — mês antigo mantém o valor antigo. */
  historicoValores?: VigenciaValor[];
  /** Conta avulsa: vence só neste mês ("AAAA-MM"), não se repete. */
  mesUnico?: string;
}

export function diaVencimentoNoMes(mes: string, diaVencimento: number): string {
  const [ano, m] = mes.split("-").map(Number);
  const ultimoDia = new Date(ano, m, 0).getDate();
  const dia = Math.min(Math.max(1, diaVencimento), ultimoDia);
  return `${mes}-${String(dia).padStart(2, "0")}`;
}

export type TipoParcela = "cartao" | "financiamento";

/**
 * Cópia do desejo do ZXP Tasks no momento em que a parcela foi vinculada a
 * ele. É cópia mesmo, não referência viva — cruzar os dois bancos a cada
 * tela seria lento e frágil, e "decidi financiar baseado em R$ 1.200"
 * continua verdadeiro mesmo que o preço do item mude depois no Tasks.
 */
export interface VinculoDesejo {
  taskId: string;
  nome: string;
  precoCentavos: number | null;
  vinculadoEm: number;
}

export interface Parcela {
  id: string;
  tipo: TipoParcela;
  nome: string;
  valorParcela: number;
  totalParcelas: number;
  parcelasRestantes: number;
  dividida?: boolean; // você paga só metade do valorParcela (ex: dividido com outra pessoa)
  cartao?: string; // qual dos CARTOES_PREDEFINIDOS ela é cobrada (só quando tipo === "cartao")
  naFatura?: boolean; // já contabilizada dentro do valor lançado em "Fatura do cartão" — não soma de novo
  mesReferencia?: string; // mês em que "parcelasRestantes" é válido
  vinculoDesejo?: VinculoDesejo; // presente só quando criada a partir de um item da lista de desejos do Tasks
  criadoEm: number;
}

export function valorMinhaParte(parcela: Parcela): number {
  return parcela.dividida ? parcela.valorParcela / 2 : parcela.valorParcela;
}

export type UsoPercebidoAssinatura = "essencial" | "util" | "revisar";

export interface Assinatura {
  id: string;
  nome: string;
  valor: number;
  ativa: boolean;
  cartao?: string; // qual dos CARTOES_PREDEFINIDOS ela é cobrada
  naFatura?: boolean; // já contabilizada dentro do valor lançado em "Fatura do cartão" — não soma de novo
  diaRenovacao?: number; // 1-31, opcional — sem isso o app assume fim do mês
  usoPercebido?: UsoPercebidoAssinatura;
  criadoEm: number;
  /** Primeiro mês em que existe ("AAAA-MM"). Ausente = mês do cadastro. */
  inicioEm?: string;
  /** Mês em que foi arquivada — meses anteriores continuam com ela. */
  desativadaEm?: string | null;
  /** Pausas já encerradas (arquivou e depois reativou). */
  pausas?: PeriodoPausa[];
  /** Mudanças de valor com vigência — mês antigo mantém o valor antigo. */
  historicoValores?: VigenciaValor[];
}

export interface FaturaCartao {
  id: string;
  nome: string;
  valor: number;
  mes: string;
  criadoEm: number;
}

export interface Gasto {
  id: string;
  descricao: string;
  valor: number;
  categoria: string;
  mes: string;
  criadoEm: number;
  estornado?: boolean; // true no lançamento original, depois que foi estornado
  estornadoEm?: number;
  estornoDeId?: string; // presente só na entrada de estorno — aponta pro gasto original
  ajusteConciliacaoId?: string; // presente só em gasto criado por ajuste de conciliação
  /** Dia em que o gasto aconteceu ("AAAA-MM-DD"). Ausente em gasto antigo = dia do registro. */
  data?: string;
  /**
   * Quanto foi guardado em cada caixinha por causa DESTE gasto, no formato
   * {caixinhaId: valor}. Guardado no próprio lançamento pra que o estorno
   * saiba exatamente o que devolver, mesmo que a configuração da caixinha
   * tenha mudado depois.
   */
  guardado?: Record<string, number>;
  /**
   * Por onde o dinheiro saiu. Ausente = da conta (Pix/débito/dinheiro), como
   * sempre foi. "credito": comprado no cartão de crédito — NÃO sai do saldo
   * agora; sai quando a fatura for paga (senão o mesmo dinheiro saía duas
   * vezes: no registro e na fatura).
   */
  pagoCom?: "conta" | "credito";
  /** Nome do cartão, quando `pagoCom` é "credito". */
  cartao?: string;
  /** Id da transação no banco (Open Finance), quando veio de lá ou foi ligado a ela. */
  idExterno?: string;
  /** "banco": criado pela sincronização com o banco. */
  origem?: "banco";
  /** Quem recebeu (resumo do CPF/CNPJ ou do nome): liga os lançamentos da mesma pessoa/empresa. */
  contraparte?: string;
  /** Nome que o banco mandou. Descrição diferente disso = você renomeou (vira apelido). */
  nomeBanco?: string;
  /** Compra no cartão ainda pendente no banco. */
  pendente?: boolean;
}

/**
 * Caixinha: um potinho de dinheiro guardado. A cada gasto registrado o app
 * separa um valor fixo em cada caixinha ativa — mesmo num gasto de um
 * centavo. É o "guarde um trocado toda vez que gastar" automatizado.
 *
 * Importante: caixinha NÃO desconta do saldo nem vira gasto. O dinheiro
 * continua na conta; a caixinha só marca quanto dele já está prometido
 * pra outra coisa. Se descontasse, a próxima "Conferir saldo" — onde você
 * digita o saldo real do banco — acusaria uma diferença e criaria um
 * ajuste do nada.
 */
export interface Caixinha {
  id: string;
  nome: string;
  saldo: number; // quanto tem guardado hoje
  porGasto: number; // quanto separa a cada gasto registrado
  meta?: number | null; // objetivo opcional, só pra medir o progresso
  ativa: boolean; // pausa sem apagar o que já foi guardado
  depositos: number; // quantas vezes já guardou — explica o saldo
  criadoEm: number;
  atualizadoEm: number;
  /**
   * Quanto do CDI a caixinha rende (100 = Cofrinho do Mercado Pago), só pra
   * ESTIMAR rendimento na tela. Ausente/0 = sem estimativa. O saldo da
   * caixinha só muda por depósito ou quando você corrige o valor.
   */
  percentualCdi?: number;
  /** Quanto já rendeu, segundo o banco (só caixinha sincronizada). */
  rendimento?: number;
  /** Id do cofrinho/investimento no banco: o saldo vem de lá a cada sincronização. */
  idExterno?: string;
  /** Quando o valor foi montado pela soma dos movimentos de reserva dos últimos 12 meses. */
  reconstruidaEm?: number;
  origem?: "banco";
}

export type NivelEscolaridade =
  | "sem_instrucao"
  | "fundamental"
  | "medio_incompleto"
  | "medio"
  | "superior_incompleto"
  | "superior";

export type TipoEscola = "publica" | "particular" | "ambas";

export type SituacaoTrabalho = "clt" | "pj" | "mei" | "autonomo" | "estagio" | "informal" | "outro";

export interface PerfilUsuario {
  dataNascimento?: string; // "YYYY-MM-DD" — idade é derivada disso (ver idadeEm)
  idade?: number; // legado: preenchido manualmente antes de dataNascimento existir
  escolaridade?: NivelEscolaridade;
  tipoEscola?: TipoEscola;
  situacaoTrabalho?: SituacaoTrabalho;
  uf?: string; // sigla do estado
  pessoasNaCasa?: number; // quantas pessoas moram na casa, contando você — base pra dividir benchmark per capita
  moraSozinho?: boolean;
  contasProprias?: string; // texto livre: o que é responsabilidade sua vs. dividida/de outra pessoa
  biografia?: string; // texto livre: contexto de vida que os números sozinhos não contam
  rendaAproximada?: number;
  atualizadoEm: number;
}

/**
 * Idade em anos completos em `hojeISO`, a partir de "YYYY-MM-DD". Compara
 * mês/dia direto na string (sem `new Date`) pra não cair no mesmo problema
 * de fuso que já mordeu o resto do app.
 */
export function idadeEm(dataNascimento: string, hojeISO: string): number {
  const [anoN, mesN, diaN] = dataNascimento.split("-").map(Number);
  const [anoH, mesH, diaH] = hojeISO.split("-").map(Number);
  let idade = anoH - anoN;
  if (mesH < mesN || (mesH === mesN && diaH < diaN)) idade--;
  return Math.max(0, idade);
}

/** Dias até o próximo aniversário (0 = é hoje). */
export function diasAteAniversario(dataNascimento: string, hojeISO: string): number {
  const [, mesN, diaN] = dataNascimento.split("-").map(Number);
  const [anoH, mesH, diaH] = hojeISO.split("-").map(Number);
  const hoje = new Date(anoH, mesH - 1, diaH);
  let proximo = new Date(anoH, mesN - 1, diaN);
  if (proximo < hoje) proximo = new Date(anoH + 1, mesN - 1, diaN);
  return Math.round((proximo.getTime() - hoje.getTime()) / 86400000);
}

export interface ComissaoConfig {
  valorReuniao: number;
  valorVendaPerformance: number;
  valorVendaAcelera: number;
  atualizadoEm: number;
}

// Valores de referência informados — usados enquanto o usuário não salva
// uma configuração própria (usuarios/{uid}/comissaoConfig/atual).
export const COMISSAO_PADRAO: Omit<ComissaoConfig, "atualizadoEm"> = {
  valorReuniao: 12,
  valorVendaPerformance: 30,
  valorVendaAcelera: 45,
};

export interface Comissao {
  id: string; // = data (mesmo valor de `data`, doc por dia)
  data: string; // "YYYY-MM-DD"
  mes: string; // "YYYY-MM", derivado de `data` — pra filtrar por mês igual o resto do app
  reunioes: number;
  vendasPerformance: number;
  vendasAcelera: number;
  valorTotal: number; // calculado e gravado no momento do registro, com os valores vigentes então
  criadoEm: number;
  atualizadoEm: number;
}

export interface MonthClose {
  month: string;
  status: "open" | "closed";
  closedAt?: number;
  closedBy?: string;
  notes?: string;
  snapshot?: {
    income: number;
    expenses: number;
    result: number;
  };
  /** Versão do fechamento atual (sobe a cada fechar). */
  versao?: number;
  /** SHA-256 do resumo da versão atual (ver finance/fechamento.ts). */
  hash?: string;
  reabertoEm?: number;
  motivoReabertura?: string;
}

export interface Conciliacao {
  id: string;
  dataISO: string;
  saldoInformado: number;
  saldoEsperado: number;
  diferenca: number;
  ajusteCriado: boolean;
  responsavelUid: string;
  responsavelEmail?: string;
  criadoEm: number;
}

export function mesAtual(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

// hojeISO()/diaISOde() (fuso de Brasília, pra "hoje"/"que dia é esse
// timestamp") moraram em src/lib/finance/calculations.ts — não duplicar
// aqui.

// Início do histórico: nenhum mês antes dele aparece no app. Era fixo em
// agosto/2026 (o mês em que o app nasceu, pro dono); pra outros clientes
// é o mês em que eles começaram (auditoria O03). Configurado no carregamento
// do app — ver useConfigApp.
export const MES_MINIMO = "2026-08";
let mesMinimo = MES_MINIMO;

export function configurarInicioHistorico(mes: string) {
  if (/^\d{4}-\d{2}$/.test(mes)) mesMinimo = mes;
}

export function mesMinimoAtual(): string {
  return mesMinimo;
}

// Dia a partir do qual o cliente "começou a valer" no app. Gasto lançado
// com data anterior não entra em totais e relatórios (continua guardado e
// continua contando pro saldo, que tem a própria referência).
let inicioUso = "";

export function configurarInicioUso(dia: string) {
  inicioUso = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : "";
}

export function inicioUsoAtual(): string {
  return inicioUso;
}

/**
 * `diaISO` (AAAA-MM-DD) já é do período contado? Sem início definido, tudo
 * conta. `inicio` explícito vence o global (servidor passa o do cliente).
 */
export function contaNoPeriodo(diaISO: string, inicio: string = inicioUso): boolean {
  return !inicio || diaISO >= inicio;
}

/**
 * Configuração financeira de UM usuário, passada explicitamente pros
 * cálculos (auditoria 25/10 F07/D31). Tela e servidor (aviso diário,
 * Consultor) leem a mesma `preferencias/app` e passam este objeto — os
 * números batem, e A com imposto de 10% não herda os 6% de B.
 */
export interface ConfigFinanceira {
  taxaImposto: number;
  /** "AAAA-MM-DD" ou "": dia em que a contagem começou. */
  inicioUso: string;
}

/** Lê `preferencias/app` com os mesmos padrões e limites do app. */
export function configFinanceiraDe(prefs: { taxaImposto?: unknown; inicioUso?: unknown } | null | undefined): ConfigFinanceira {
  const taxa = typeof prefs?.taxaImposto === "number" && prefs.taxaImposto >= 0 && prefs.taxaImposto <= 0.5 ? prefs.taxaImposto : TAXA_IMPOSTO;
  const inicio = typeof prefs?.inicioUso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(prefs.inicioUso) ? prefs.inicioUso : "";
  return { taxaImposto: taxa, inicioUso: inicio };
}

export function mesPadrao(): string {
  const atual = mesAtual();
  return atual > mesMinimo ? atual : mesMinimo;
}

export function diferencaMeses(de: string, para: string): number {
  const [anoDe, mesDe] = de.split("-").map(Number);
  const [anoPara, mesPara] = para.split("-").map(Number);
  return (anoPara - anoDe) * 12 + (mesPara - mesDe);
}

export function mesSeguinte(mes: string): string {
  const [ano, m] = mes.split("-").map(Number);
  const d = new Date(ano, m, 1); // m já é o índice do mês seguinte (m é 1-indexado)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function mesAnteriorDe(mes: string): string {
  const [ano, m] = mes.split("-").map(Number);
  const d = new Date(ano, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Quantas parcelas faltam pra `parcela`, no mês `mes`. Devolve 0 quando
 * `mes` é anterior ao `mesReferencia` da parcela — ela ainda não começou
 * (ou já foi dada baixa até esse ponto) e não deve contar como compromisso
 * ativo desse mês em nenhum lugar (checklist, DRE, Agenda/Home). Antes,
 * meses antes da referência devolviam a contagem cheia, o que fazia uma
 * parcela cujo início era só no mês seguinte aparecer como "parcela 1"
 * já no mês atual, em toda tela que usa essa função.
 */
/**
 * Quantas parcelas faltam no começo de `mes` (contando a do mês), pela
 * agenda: uma por mês a partir da próxima a pagar (`mesReferencia`). Vale
 * pra trás também — a parcela do mês continua lá depois de paga (só fica
 * marcada como paga, ver parcelaPagaNoMes). Fora da agenda (antes da 1ª ou
 * depois da última) é 0; antes do cadastro, também.
 */
export function parcelasRestantesEm(parcela: Parcela, mes: string): number {
  const referencia = parcela.mesReferencia ?? mesPadrao();
  const decorridos = diferencaMeses(referencia, mes);
  const restantes = parcela.parcelasRestantes - decorridos;
  if (restantes <= 0 || restantes > parcela.totalParcelas) return 0;
  if (decorridos < 0 && parcela.criadoEm > 0) {
    const criado = new Date(parcela.criadoEm);
    const mesCadastro = `${criado.getFullYear()}-${String(criado.getMonth() + 1).padStart(2, "0")}`;
    if (mes < mesCadastro) return 0;
  }
  return restantes;
}

/** A parcela que cai em `mes` já foi paga? */
export function parcelaPagaNoMes(parcela: Parcela, mes: string): boolean {
  return parcelasRestantesEm(parcela, mes) > 0 && (parcela.mesReferencia ?? mesPadrao()) > mes;
}

export function formatarMes(mes: string): string {
  const [ano, m] = mes.split("-");
  const nomes = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];
  return `${nomes[parseInt(m, 10) - 1]} de ${ano}`;
}

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Soma/subtração de dinheiro em ponto flutuante acumula resíduo binário
// (ex: 277.32000000000016, visto de verdade em produção numa conciliação).
// Arredondar pra centavo no ponto de saída de qualquer cálculo evita esse
// resíduo se propagar/compostar por saldo, conciliação, gastável-por-dia etc.
export function arredondarCentavos(valor: number): number {
  return Math.round(valor * 100) / 100;
}

// Desconto padrão sobre tudo que é emitido (nota/recibo) — salário + comissões.
/**
 * Imposto sobre a renda, em fração. 6% era a regra do dono (Simples); pra
 * outro cliente é configurável no Perfil (auditoria O03) — não é regra
 * fiscal universal.
 */
export const TAXA_IMPOSTO = 0.06;
let taxaImposto = TAXA_IMPOSTO;

export function configurarTaxaImposto(taxa: number) {
  if (Number.isFinite(taxa) && taxa >= 0 && taxa <= 0.5) taxaImposto = taxa;
}

export function taxaImpostoAtual(): number {
  return taxaImposto;
}

export function calcularImposto(valorBruto: number, taxa: number = taxaImposto): number {
  return valorBruto * taxa;
}

/** Taxa válida (0 a 50%) ou null. */
export function taxaValida(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 0.5 ? v : null;
}

/** A taxa que vale pra este recebimento: 0 se "sem imposto", a dele se tiver, senão a padrão. */
export function taxaDoGanho(
  g: Pick<Ganho, "semImposto" | "taxaImposto">,
  taxaPadrao: number = taxaImposto
): number {
  if (g.semImposto) return 0;
  return taxaValida(g.taxaImposto) ?? taxaPadrao;
}

/** Imposto de um recebimento (valor padrão: o do próprio ganho). */
export function impostoDoGanho(
  g: Pick<Ganho, "semImposto" | "taxaImposto" | "valor">,
  valor: number = g.valor,
  taxaPadrao: number = taxaImposto
): number {
  return calcularImposto(valor, taxaDoGanho(g, taxaPadrao));
}

// ---------------------------------------------------------------------------
// Modelo financeiro consolidado (FinancialEntry)
//
// As coleções antigas (ganhos, contasFixas, assinaturas, parcelas,
// faturasCartao, gastos) continuam sendo a fonte de dados real no Firestore.
// FinancialEntry é uma visão unificada, montada em memória por
// src/lib/finance/adapters.ts, usada pra alimentar a Home, a Agenda e os
// cálculos de saldo/fluxo de caixa sem precisar migrar nada.
// ---------------------------------------------------------------------------

export type FinancialEntryType = "income" | "expense" | "transfer";

export type FinancialEntryStatus =
  | "planned"
  | "pending"
  | "paid"
  | "received"
  | "cancelled"
  | "archived";

export type FinancialEntrySource =
  | "manual"
  | "income"
  | "fixed_cost"
  | "subscription"
  | "installment"
  | "card_bill"
  | "adjustment"
  | "transfer";

export interface AuditLog {
  id: string;
  action:
    | "created"
    | "updated"
    | "archived"
    | "cancelled"
    | "reversed"
    | "paid"
    | "received"
    | "reconciled"
    | "closed_month";
  entityType: string;
  entityId: string;
  summary: string;
  actorUid: string;
  actorEmail?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  createdAt: number;
}

export interface FinancialEntry {
  id: string;
  type: FinancialEntryType;
  status: FinancialEntryStatus;
  amount: number;
  dueDate: string; // "YYYY-MM-DD"
  paidAt?: string; // ISO
  competenceMonth: string; // "YYYY-MM"
  description: string;
  categoryId: string;
  accountId?: string;
  cardId?: string;
  installmentId?: string;
  recurrenceId?: string;
  source: FinancialEntrySource;
  createdAt: number;
  updatedAt: number;
  archivedAt?: number;
  cancelledAt?: number;
  cancelledReason?: string;
  /**
   * Valor estimado pelo app, não lançado por você: fatura prevista (montada
   * das parcelas e assinaturas já conhecidas do cartão) ou comissão do mês
   * anterior que ainda vai cair. Some sozinho quando o valor real é lançado.
   */
  estimado?: boolean;
  /**
   * Estimativa cujo vencimento já passou sem o valor real ter sido
   * lançado: não é dívida vencida certa, mas também não pode sumir —
   * fica pendente como "valor a confirmar" (auditoria F14).
   */
  aConfirmar?: boolean;
}
