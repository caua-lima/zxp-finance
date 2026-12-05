"use client";

import { FormEvent, useState } from "react";
import {
  mesPadrao,
  formatarMoeda,
  formatarMes,
  impostoDoGanho,
  taxaDoGanho,
  arredondarCentavos,
  Ganho,
} from "@/lib/types";
import { useConfigApp } from "@/lib/useConfigApp";
import { valorNoMes } from "@/lib/finance/recorrencia";
import { CATEGORIAS_RECEITA, iconeCategoriaReceita } from "@/lib/categoriasFinanceiras";
import { useGanhos } from "@/lib/useGanhos";
import { sugerirCategoriaReceita } from "@/lib/categorizacao";
import { usePagamentos } from "@/lib/usePagamentos";
import { MonthSelector } from "@/components/MonthSelector";
import { MoneyInput } from "@/components/MoneyInput";
import { ErroBanner } from "@/components/ErroBanner";
import { ConfirmModal } from "@/components/ConfirmModal";
import { SkeletonLista, Skeleton } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { Botao } from "@/components/Botao";
import { DarNome } from "@/components/DarNome";
import { CampoImposto, ValorImposto } from "@/components/CampoImposto";
import { Recolhivel } from "@/components/Recolhivel";

type Tipo = "recorrente" | "pontual";

const pct = (f: number) => String(Math.round(f * 1000) / 10).replace(".", ",");

// o que cai na conta: valor menos o imposto dele (mesma regra do total do mês)
const liquido = (g: Ganho) => arredondarCentavos(g.valor - impostoDoGanho(g));

export default function GanhosPage() {
  const [mes, setMes] = useState(mesPadrao());
  const {
    recorrentes,
    recorrentesNoMes,
    pontuais,
    orfaos,
    loading,
    erro,
    total,
    imposto,
    totalLiquido,
    adicionarRecorrente,
    adicionarPontual,
    editar,
    remover,
    removerOrfao,
    alternarAtivo,
    alternarArquivadoPontual,
    marcarRecebidoPontual,
  } = useGanhos(mes);
  const { config } = useConfigApp();
  const pagamentos = usePagamentos(mes);
  const mesCurto = formatarMes(mes).split(" ")[0].toLowerCase();

  function estaRecebido(g: Ganho): boolean {
    return g.tipo === "recorrente" ? pagamentos.estaPago("ganho", g.id) : !!g.recebido;
  }

  function alternarRecebido(g: Ganho, recebido: boolean) {
    const entraNoSaldo = !!config?.entradasNoSaldo;
    // recorrente e pontual guardam "recebido" em lugares diferentes, mas os
    // dois caminhos precisam devolver se a gravação deu certo
    return g.tipo === "recorrente"
      ? pagamentos.marcar(
          "ganho",
          g.id,
          recebido,
          { nome: g.descricao, valor: entraNoSaldo ? liquido(g) : g.valor },
          { entraNoSaldo }
        )
      : marcarRecebidoPontual(g.id, recebido, { entraNoSaldo, valorLiquido: liquido(g) });
  }

  // os mesmos itens que entram no total do mês, com o valor daquele mês
  const recorrentesDoMes = recorrentesNoMes.map((g) => ({ ...g, valor: valorNoMes(g, mes) }));
  const contam = [...recorrentesDoMes, ...pontuais.filter((g) => !g.arquivado)];
  const recebidoLiquido = arredondarCentavos(
    contam.filter(estaRecebido).reduce((acc, g) => acc + liquido(g), 0)
  );
  const aReceber = contam.filter((g) => !estaRecebido(g));
  const aReceberLiquido = arredondarCentavos(aReceber.reduce((acc, g) => acc + liquido(g), 0));

  // lista: recorrentes com o valor do mês (inclui os pausados, pra reativar)
  const recorrentesLista = recorrentes.map((g) => ({ ...g, valor: valorNoMes(g, mes) }));
  const ativosRec = recorrentesLista.filter((g) => g.ativo !== false);
  const pausadosRec = recorrentesLista.filter((g) => g.ativo === false);
  const ativosPont = pontuais.filter((g) => !g.arquivado);
  const arquivadosPont = pontuais.filter((g) => g.arquivado);

  const acoesItem = {
    onEditar: editar,
    onRemover: remover,
    estaRecebido,
    onAlternarRecebido: alternarRecebido,
  };

  return (
    <div>
      <PageHeader titulo="Ganhos" descricao="Tudo que entra no mês" />
      <MonthSelector mes={mes} onChange={setMes} />
      <ErroBanner mensagem={erro} />

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Carregando ganhos">
          <Skeleton className="h-36" />
          <SkeletonLista linhas={3} />
        </div>
      ) : (
        <ResumoDoMes
          mesCurto={mesCurto}
          liquidoTotal={totalLiquido}
          bruto={total}
          imposto={imposto}
          recebido={recebidoLiquido}
          aReceber={aReceberLiquido}
          pendentes={aReceber.length}
        />
      )}

      <NovoRecebimento
        mesCurto={mesCurto}
        abertoAoIniciar={!loading && recorrentes.length === 0 && pontuais.length === 0}
        onAdicionar={(d) =>
          d.tipo === "recorrente"
            ? adicionarRecorrente(d.descricao, d.valor, d.categoria, d.imposto.semImposto, d.imposto.taxaImposto)
            : adicionarPontual(d.descricao, d.valor, d.categoria, true, d.imposto.semImposto, undefined, d.imposto.taxaImposto)
        }
      />

      {!loading && (
        <div className="mt-6 space-y-6">
          <Secao
            titulo="Todo mês"
            descricao="Recorrentes: repetem até você pausar."
            vazio="Nenhum recebimento recorrente. Salário fixo, aluguel que você recebe..."
            itens={ativosRec}
            arquivados={pausadosRec}
            rotuloArquivados="Pausados"
            onAlternarAtivo={alternarAtivo}
            textoPausar="Pausar"
            {...acoesItem}
          />
          <Secao
            titulo={`Só em ${mesCurto}`}
            descricao="Entradas avulsas deste mês e o que veio do banco."
            vazio={`Nada avulso em ${mesCurto} ainda.`}
            itens={ativosPont}
            arquivados={arquivadosPont}
            rotuloArquivados="Arquivados"
            onAlternarAtivo={alternarArquivadoPontual}
            textoPausar="Arquivar"
            {...acoesItem}
          />
          {orfaos.length > 0 && <Manutencao itens={orfaos} onRemover={removerOrfao} />}
        </div>
      )}
    </div>
  );
}

/** Resumo: o líquido em destaque; recebido × a receber logo abaixo; bruto e imposto em segundo plano. */
function ResumoDoMes({
  mesCurto,
  liquidoTotal,
  bruto,
  imposto,
  recebido,
  aReceber,
  pendentes,
}: {
  mesCurto: string;
  liquidoTotal: number;
  bruto: number;
  imposto: number;
  recebido: number;
  aReceber: number;
  pendentes: number;
}) {
  const progresso = liquidoTotal > 0 ? Math.min(100, (recebido / liquidoTotal) * 100) : 0;
  return (
    <section className="card-heroi p-5 md:p-6" aria-labelledby="resumo-ganhos">
      <p id="resumo-ganhos" className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
        Líquido de {mesCurto}
      </p>
      <p className="num mt-2 text-[2.5rem] font-bold leading-none tracking-tight texto-sunset md:text-5xl">
        {formatarMoeda(arredondarCentavos(liquidoTotal))}
      </p>
      <p className="mt-2 text-xs text-text-muted">O que fica com você depois do imposto de cada recebimento.</p>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/8" aria-hidden="true">
        <div className="h-full rounded-full bg-positive" style={{ width: `${progresso}%` }} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-text-muted">✓ Já recebido</dt>
          <dd className="num text-base font-bold text-positive">{formatarMoeda(recebido)}</dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">◌ A receber{pendentes > 0 ? ` (${pendentes})` : ""}</dt>
          <dd className="num text-base font-bold text-info">{formatarMoeda(aReceber)}</dd>
        </div>
      </dl>

      <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-white/8 pt-3 text-xs text-text-muted">
        <div className="flex gap-1.5">
          <dt>Bruto</dt>
          <dd className="num text-text">{formatarMoeda(bruto)}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt>Imposto</dt>
          <dd className="num text-text">− {formatarMoeda(arredondarCentavos(imposto))}</dd>
        </div>
      </dl>
    </section>
  );
}

interface DadosNovo {
  tipo: Tipo;
  descricao: string;
  valor: number;
  categoria?: string;
  imposto: ValorImposto;
}

/**
 * Cadastro em sequência natural: tipo → descrição → valor → categoria →
 * imposto, com o líquido estimado antes de salvar. Só limpa depois que a
 * gravação confirma; se falhar, o que você digitou continua aí.
 */
function NovoRecebimento({
  mesCurto,
  abertoAoIniciar,
  onAdicionar,
}: {
  mesCurto: string;
  abertoAoIniciar: boolean;
  onAdicionar: (d: DadosNovo) => Promise<boolean>;
}) {
  const toast = useToast();
  const [tipo, setTipo] = useState<Tipo>("pontual");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState(0);
  const [categoria, setCategoria] = useState("");
  // a categoria acompanha a descrição até você escolher uma na mão
  const [categoriaManual, setCategoriaManual] = useState(false);
  const [imposto, setImposto] = useState<ValorImposto>({ semImposto: false, taxaImposto: null });
  const [erros, setErros] = useState<{ descricao?: string; valor?: string }>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const impostoPrevisto = arredondarCentavos(impostoDoGanho({ ...imposto, valor }));
  const liquidoPrevisto = arredondarCentavos(valor - impostoPrevisto);
  const taxa = taxaDoGanho(imposto);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const desc = descricao.trim();
    const novos: typeof erros = {};
    if (!desc) novos.descricao = "Dê um nome, ex.: Salário.";
    if (!(valor > 0)) novos.valor = "Digite o valor que entra.";
    setErros(novos);
    if (novos.descricao || novos.valor) {
      document.getElementById(novos.descricao ? "ganhos-form-descricao" : "ganhos-form-valor")?.focus();
      return;
    }
    setSalvando(true);
    setFalha(null);
    const ok = await onAdicionar({ tipo, descricao: desc, valor, categoria: categoria || undefined, imposto }).catch(
      () => false
    );
    setSalvando(false);
    if (!ok) {
      setFalha("Não consegui salvar. O que você digitou continua aqui — confira a conexão e tente de novo.");
      return;
    }
    toast.sucesso(`"${desc}" adicionado.`);
    setDescricao("");
    setValor(0);
    setCategoria("");
    setCategoriaManual(false);
    setImposto({ semImposto: false, taxaImposto: null });
    setErros({});
  }

  const opcaoTipo = (t: Tipo, titulo: string, detalhe: string) => (
    <label
      className={`flex min-h-[56px] cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 transition-colors ${
        tipo === t ? "border-brand bg-brand/10" : "border-white/10 bg-white/[0.03] hover:border-white/20"
      }`}
    >
      <input
        type="radio"
        name="ganhos-tipo"
        value={t}
        checked={tipo === t}
        onChange={() => setTipo(t)}
        className="sr-only"
      />
      <span className={`text-sm font-semibold ${tipo === t ? "text-brand" : "text-text"}`}>{titulo}</span>
      <span className="text-xs text-text-muted">{detalhe}</span>
    </label>
  );

  return (
    <Recolhivel
      titulo="+ Adicionar recebimento"
      resumo={<span className="hidden sm:inline">salário, comissão, freela...</span>}
      aberto={abertoAoIniciar}
      className="mt-4"
    >
      <form onSubmit={enviar} noValidate className="space-y-4">
        <fieldset>
          <legend className="rotulo">Quando entra?</legend>
          <div className="grid grid-cols-2 gap-2">
            {opcaoTipo("pontual", `Só em ${mesCurto}`, "Uma vez, neste mês")}
            {opcaoTipo("recorrente", "Todo mês", "Repete até você pausar")}
          </div>
        </fieldset>

        <div>
          <label htmlFor="ganhos-form-descricao" className="rotulo">
            Descrição
          </label>
          <input
            id="ganhos-form-descricao"
            placeholder="ex.: Salário, Comissão"
            value={descricao}
            aria-invalid={!!erros.descricao}
            aria-describedby={erros.descricao ? "ganhos-erro-descricao" : undefined}
            onChange={(e) => {
              setDescricao(e.target.value);
              if (erros.descricao) setErros((x) => ({ ...x, descricao: undefined }));
              if (!categoriaManual) setCategoria(sugerirCategoriaReceita(e.target.value));
            }}
            className="campo"
          />
          {erros.descricao && (
            <p id="ganhos-erro-descricao" className="mt-1 text-xs text-negative">
              {erros.descricao}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="ganhos-form-valor" className="rotulo">
              Valor bruto
            </label>
            <MoneyInput
              id="ganhos-form-valor"
              value={valor}
              onChange={(v) => {
                setValor(v);
                if (erros.valor) setErros((x) => ({ ...x, valor: undefined }));
              }}
              className="campo num"
            />
            {erros.valor && <p className="mt-1 text-xs text-negative">{erros.valor}</p>}
          </div>
          <div>
            <label htmlFor="ganhos-form-categoria" className="rotulo">
              Categoria
            </label>
            <select
              id="ganhos-form-categoria"
              value={categoria}
              onChange={(e) => {
                setCategoria(e.target.value);
                setCategoriaManual(true);
              }}
              className="campo"
            >
              <option value="">Nenhuma</option>
              {CATEGORIAS_RECEITA.map((c) => (
                <option key={c} value={c}>
                  {iconeCategoriaReceita(c)} {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <CampoImposto id="ganhos-form-imposto" valor={imposto} onChange={setImposto} />

        {valor > 0 && (
          <p className="rounded-xl bg-white/[0.04] px-3 py-2.5 text-sm text-text-muted" aria-live="polite">
            Fica com você (estimativa):{" "}
            <span className="num font-bold text-positive">{formatarMoeda(liquidoPrevisto)}</span>
            {taxa > 0 && (
              <span className="text-xs">
                {" "}
                · imposto {pct(taxa)}% = <span className="num">{formatarMoeda(impostoPrevisto)}</span>
              </span>
            )}
          </p>
        )}

        {falha && (
          <p className="rounded-xl border border-negative/40 bg-negative-soft px-3 py-2.5 text-sm text-negative" role="alert">
            {falha}
          </p>
        )}

        <Botao type="submit" larguraTotal disabled={salvando}>
          {salvando ? "Salvando..." : "Adicionar recebimento"}
        </Botao>
      </form>
    </Recolhivel>
  );
}

type AcoesItem = {
  onEditar: (
    id: string,
    dados: { descricao: string; valor: number; categoriaReceita?: string; semImposto?: boolean; taxaImposto?: number | null }
  ) => Promise<boolean>;
  onRemover: (id: string, motivo: string) => Promise<boolean>;
  estaRecebido: (g: Ganho) => boolean;
  onAlternarRecebido: (g: Ganho, recebido: boolean) => Promise<boolean>;
};

function Secao({
  titulo,
  descricao,
  vazio,
  itens,
  arquivados,
  rotuloArquivados,
  onAlternarAtivo,
  textoPausar,
  ...acoes
}: {
  titulo: string;
  descricao: string;
  vazio: string;
  itens: Ganho[];
  arquivados: Ganho[];
  rotuloArquivados: string;
  onAlternarAtivo: (id: string, ativo: boolean) => Promise<boolean>;
  textoPausar: string;
} & AcoesItem) {
  const soma = arredondarCentavos(itens.reduce((acc, g) => acc + liquido(g), 0));
  const todosDoGrupo = [...itens, ...arquivados];
  const item = (g: Ganho, ativo: boolean) => (
    <ItemGanho
      key={g.id}
      ganho={g}
      ativo={ativo}
      recebido={acoes.estaRecebido(g)}
      onAlternarRecebido={(r) => acoes.onAlternarRecebido(g, r)}
      onEditar={acoes.onEditar}
      onRemover={acoes.onRemover}
      onAlternarAtivo={onAlternarAtivo}
      textoPausar={textoPausar}
      mesmoPagador={g.contraparte ? todosDoGrupo.filter((x) => x.contraparte === g.contraparte).length : 1}
    />
  );

  return (
    <section>
      <div className="mb-2 flex items-end justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="text-base">{titulo}</h2>
          <p className="text-xs text-text-faint">{descricao}</p>
        </div>
        {itens.length > 0 && <span className="num shrink-0 text-sm font-semibold text-text-muted">{formatarMoeda(soma)}</span>}
      </div>
      {itens.length === 0 ? (
        <EmptyState mensagem={vazio} alvoId="ganhos-form-descricao" textoAcao="Adicionar recebimento" />
      ) : (
        <ul className="divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface">
          {itens.map((g) => item(g, true))}
        </ul>
      )}
      {arquivados.length > 0 && (
        <Recolhivel titulo={`${rotuloArquivados} (${arquivados.length})`} className="mt-2 bg-transparent">
          <ul className="-mx-4 -my-4 divide-y divide-line-soft">{arquivados.map((g) => item(g, false))}</ul>
        </Recolhivel>
      )}
    </section>
  );
}

function ItemGanho({
  ganho,
  ativo,
  recebido,
  onAlternarRecebido,
  onEditar,
  onRemover,
  onAlternarAtivo,
  textoPausar,
  mesmoPagador,
}: {
  ganho: Ganho;
  ativo: boolean;
  recebido: boolean;
  onAlternarRecebido: (recebido: boolean) => Promise<boolean>;
  onEditar: AcoesItem["onEditar"];
  onRemover: AcoesItem["onRemover"];
  onAlternarAtivo: (id: string, ativo: boolean) => Promise<boolean>;
  textoPausar: string;
  mesmoPagador: number;
}) {
  const toast = useToast();
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [dandoNome, setDandoNome] = useState(false);

  const taxa = taxaDoGanho(ganho);
  const valorLiquido = liquido(ganho);
  const doBanco = ganho.origem === "banco";

  if (editando) {
    return (
      <li className="p-4">
        <EditarGanho ganho={ganho} onEditar={onEditar} onFechar={() => setEditando(false)} />
      </li>
    );
  }

  const meta = [
    ganho.categoriaReceita,
    ganho.tipo === "recorrente" ? "todo mês" : null,
    ganho.semImposto ? "sem imposto" : `imposto ${pct(taxa)}%`,
    doBanco ? "veio do banco" : null,
  ].filter(Boolean);

  return (
    <li className={ativo ? "" : "opacity-60"}>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-white/[0.03] active:bg-white/[0.05]"
      >
        <span className="shrink-0 text-base" aria-hidden="true">
          {iconeCategoriaReceita(ganho.categoriaReceita)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{ganho.descricao}</span>
          <span className="block truncate text-xs text-text-faint">
            {meta.join(" · ")}
            {doBanco && ganho.nomeBanco && ganho.nomeBanco !== ganho.descricao ? ` · 🏦 ${ganho.nomeBanco}` : ""}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`num block text-sm font-bold ${recebido ? "text-positive" : "text-info"}`}>
            {formatarMoeda(valorLiquido)}
          </span>
          <span className="block text-[11px] text-text-faint">
            {recebido ? "✓ recebido" : "◌ a receber"}
            {taxa > 0 && <span className="num"> · bruto {formatarMoeda(ganho.valor)}</span>}
          </span>
        </span>
      </button>

      {aberto && (
        <div className="surgir flex flex-wrap gap-2 px-3.5 pb-3">
          {ativo && (
            <Botao
              tamanho="pequeno"
              variante={recebido ? "secundario" : "primario"}
              onClick={() =>
                toast.sucessoSe(
                  onAlternarRecebido(!recebido),
                  recebido ? "Voltou pra a receber." : "Marcado como recebido."
                )
              }
            >
              {recebido ? "Desmarcar recebido" : "✓ Marcar recebido"}
            </Botao>
          )}
          {doBanco && (
            <Botao tamanho="pequeno" variante="secundario" onClick={() => setDandoNome(true)}>
              Dar nome
            </Botao>
          )}
          <Botao tamanho="pequeno" variante="secundario" onClick={() => setEditando(true)}>
            Editar
          </Botao>
          <Botao
            tamanho="pequeno"
            variante="secundario"
            onClick={() =>
              toast.sucessoSe(
                onAlternarAtivo(ganho.id, !ativo),
                ativo ? `"${ganho.descricao}" ${textoPausar === "Pausar" ? "pausado" : "arquivado"}.` : "Reativado."
              )
            }
          >
            {ativo ? textoPausar : "Reativar"}
          </Botao>
          {!ativo && (
            <Botao tamanho="pequeno" variante="fantasma" className="text-negative!" onClick={() => setConfirmando(true)}>
              Excluir de vez
            </Botao>
          )}
        </div>
      )}

      {dandoNome && (
        <DarNome ganho={ganho} mesmoDestinatario={mesmoPagador} aberto={dandoNome} onFechar={() => setDandoNome(false)} />
      )}

      <ConfirmModal
        aberto={confirmando}
        titulo="Excluir definitivamente"
        descricao={`"${ganho.descricao}" será apagado de vez — isso não pode ser desfeito. Se é só pra parar de contar, deixe ${
          textoPausar === "Pausar" ? "pausado" : "arquivado"
        }.`}
        textoConfirmar="Excluir"
        perigo
        pedirMotivo
        onConfirmar={(motivo) => {
          toast.sucessoSe(onRemover(ganho.id, motivo ?? ""), "Ganho excluído.");
          setConfirmando(false);
        }}
        onCancelar={() => setConfirmando(false)}
      />
    </li>
  );
}

function EditarGanho({
  ganho,
  onEditar,
  onFechar,
}: {
  ganho: Ganho;
  onEditar: AcoesItem["onEditar"];
  onFechar: () => void;
}) {
  const toast = useToast();
  const [descricao, setDescricao] = useState(ganho.descricao);
  const [valor, setValor] = useState(ganho.valor);
  const [categoriaReceita, setCategoriaReceita] = useState(ganho.categoriaReceita ?? "");
  const [imposto, setImposto] = useState<ValorImposto>({
    semImposto: !!ganho.semImposto,
    taxaImposto: ganho.semImposto ? null : ganho.taxaImposto ?? null,
  });
  const [salvando, setSalvando] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);

  async function salvar() {
    const desc = descricao.trim();
    if (!desc || !valor) {
      setFalha("Descrição e valor são obrigatórios.");
      return;
    }
    setSalvando(true);
    const ok = await onEditar(ganho.id, {
      descricao: desc,
      valor,
      categoriaReceita: categoriaReceita || undefined,
      semImposto: imposto.semImposto,
      taxaImposto: imposto.taxaImposto,
    }).catch(() => false);
    setSalvando(false);
    if (!ok) {
      setFalha("Não consegui salvar. Suas mudanças continuam aqui — tente de novo.");
      return;
    }
    toast.sucesso("Ganho atualizado.");
    onFechar();
  }

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={`ganho-desc-${ganho.id}`} className="rotulo">
          Descrição
        </label>
        <input
          id={`ganho-desc-${ganho.id}`}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          className="campo"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor={`ganho-valor-${ganho.id}`} className="rotulo">
            Valor bruto
          </label>
          <MoneyInput id={`ganho-valor-${ganho.id}`} value={valor} onChange={setValor} className="campo num" />
        </div>
        <div>
          <label htmlFor={`ganho-cat-${ganho.id}`} className="rotulo">
            Categoria
          </label>
          <select
            id={`ganho-cat-${ganho.id}`}
            value={categoriaReceita}
            onChange={(e) => setCategoriaReceita(e.target.value)}
            className="campo"
          >
            <option value="">Nenhuma</option>
            {CATEGORIAS_RECEITA.map((c) => (
              <option key={c} value={c}>
                {iconeCategoriaReceita(c)} {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      {ganho.tipo === "recorrente" && (
        <p className="text-xs text-text-faint">Mudar o valor vale deste mês em diante; os meses passados ficam como estavam.</p>
      )}
      <CampoImposto id={`ganho-imposto-${ganho.id}`} valor={imposto} onChange={setImposto} />
      {falha && (
        <p className="text-xs text-negative" role="alert">
          {falha}
        </p>
      )}
      <div className="flex gap-2">
        <Botao onClick={salvar} larguraTotal disabled={salvando}>
          {salvando ? "Salvando..." : "Salvar"}
        </Botao>
        <Botao onClick={onFechar} variante="secundario" larguraTotal disabled={salvando}>
          Cancelar
        </Botao>
      </div>
    </div>
  );
}

/**
 * Registros sem "tipo" (sobra de edição manual antiga): não entram em
 * nenhuma conta. Fica como aviso discreto de manutenção — sem id técnico —
 * e a exclusão continua atrás de confirmação.
 */
function Manutencao({ itens, onRemover }: { itens: Ganho[]; onRemover: (id: string) => Promise<boolean> }) {
  const toast = useToast();
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const alvo = itens.find((g) => g.id === confirmandoId) ?? null;

  return (
    <>
      <Recolhivel
        titulo={<span className="text-text-muted">🛠 Manutenção: {itens.length} registro{itens.length === 1 ? "" : "s"} incompleto{itens.length === 1 ? "" : "s"}</span>}
        className="border-dashed bg-transparent"
      >
        <p className="text-xs leading-relaxed text-text-muted">
          {itens.length === 1 ? "Este registro está" : "Estes registros estão"} sem o tipo (todo mês / só no mês), então
          não {itens.length === 1 ? "entra" : "entram"} em nenhum total. Normalmente é sobra de uma edição antiga. Se
          reconhecer como um recebimento real, cadastre de novo acima; se não, pode excluir.
        </p>
        <ul className="mt-3 space-y-2">
          {itens.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-sm">{g.descricao || "Sem descrição"}</span>
                <span className="num block text-xs text-text-faint">{formatarMoeda(g.valor ?? 0)}</span>
              </span>
              <Botao variante="fantasma" tamanho="pequeno" className="text-negative!" onClick={() => setConfirmandoId(g.id)}>
                Excluir
              </Botao>
            </li>
          ))}
        </ul>
      </Recolhivel>
      <ConfirmModal
        aberto={!!alvo}
        titulo="Excluir registro incompleto"
        descricao={`"${alvo?.descricao || "Sem descrição"}" (${formatarMoeda(alvo?.valor ?? 0)}) será apagado de vez — isso não pode ser desfeito.`}
        textoConfirmar="Excluir"
        perigo
        onConfirmar={() => {
          if (alvo) toast.sucessoSe(onRemover(alvo.id), "Registro excluído.");
          setConfirmandoId(null);
        }}
        onCancelar={() => setConfirmandoId(null)}
      />
    </>
  );
}
