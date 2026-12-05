"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { formatarMoeda } from "@/lib/types";
import { CATEGORIAS_GASTO } from "@/lib/categoriasGasto";
import { sugerirCategoria, sugerirPagamento, OrigemPalpite } from "@/lib/categorizacao";
import { parseGastoTexto, separarRegistros, casarCartao } from "@/lib/parseGastoTexto";
import { useNomesCartoes } from "@/lib/useCartoesConfig";
import { FormaPagamento, ValorFormaPagamento } from "@/components/FormaPagamento";
import { useReconhecimentoVoz } from "@/lib/useReconhecimentoVoz";
import { useGastos } from "@/lib/useGastos";
import { useCaixinhas } from "@/lib/useCaixinhas";
import { totalPorGasto } from "@/lib/finance/caixinhas";
import { hojeISO } from "@/lib/finance/calculations";
import { areaDaVida, celebracao, investidoEm } from "@/lib/abundancia";
import { PageHeader } from "@/components/PageHeader";
import { ErroBanner } from "@/components/ErroBanner";
import { Botao } from "@/components/Botao";
import { IconMicrofone } from "@/components/icons";

type Mensagem =
  | { tipo: "voce"; texto: string; id: number }
  | { tipo: "app"; texto: string; id: number }
  | {
      tipo: "confirmar";
      id: number;
      valor: number;
      descricao: string;
      categoria: string;
      /** De onde veio a categoria — mostra "como você já registrou antes". */
      origem: OrigemPalpite;
      /** Dia do gasto ("ontem" dito na frase não é descartado). */
      data: string;
      /** Idempotência: confirmar duas vezes grava um gasto só. */
      chave: string;
      pagamento: ValorFormaPagamento;
    }
  | {
      tipo: "salvo";
      id: number;
      valor: number;
      descricao: string;
      categoria: string;
      guardado: number; // quanto foi pras caixinhas por causa deste gasto
      cartao: string | null; // no crédito: qual cartão
    };

/**
 * Omit sobre união precisa distribuir: `Omit<Mensagem, "id">` direto colapsa
 * as variantes e o TypeScript passa a rejeitar os campos de cada uma.
 */
type SemId<T> = T extends unknown ? Omit<T, "id"> : never;

let proximoId = 1;

export default function ChatPage() {
  const { gastos, adicionar, erro } = useGastos();
  const nomesCartoes = useNomesCartoes();
  const { caixinhas } = useCaixinhas();
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [salvando, setSalvando] = useState<number | null>(null);
  const [texto, setTexto] = useState("");
  const fimRef = useRef<HTMLDivElement>(null);

  const hoje = hojeISO();


  function adicionarMensagem(m: SemId<Mensagem>) {
    setMensagens((atual) => [...atual, { ...m, id: proximoId++ } as Mensagem]);
  }

  /** Recebe uma frase (falada ou digitada) e devolve a interpretação. */
  function interpretar(frase: string) {
    const limpa = frase.trim();
    if (!limpa) return;
    adicionarMensagem({ tipo: "voce", texto: limpa });

    // "20 açaí e 49 esfihas" vira dois cartões pra confirmar
    const partes = separarRegistros(limpa);
    if (partes.length > 1) {
      adicionarMensagem({ tipo: "app", texto: `Encontrei ${partes.length} registros nessa frase.` });
    }
    for (const parte of partes) interpretarUm(parte);
  }

  function interpretarUm(frase: string) {
    const { valor, descricao, diasAtras, pagoCom, cartaoDito } = parseGastoTexto(frase);

    if (!valor || !descricao) {
      adicionarMensagem({
        tipo: "app",
        texto: !valor
          ? `Não achei o valor em “${frase}”. Tenta algo como “30 no mercado”.`
          : `Entendi o valor, mas não o que foi em “${frase}”. Tenta “30 no mercado”.`,
      });
      return;
    }

    const [ano, mes, dia] = hoje.split("-").map(Number);
    const d = new Date(ano, mes - 1, dia - diasAtras);
    const sugestao = sugerirCategoria(descricao, gastos);
    const daUltimaVez = sugerirPagamento(descricao, gastos);
    const pagamento: ValorFormaPagamento =
      pagoCom === "credito"
        ? { pagoCom: "credito", cartao: casarCartao(cartaoDito, nomesCartoes) ?? daUltimaVez?.cartao ?? nomesCartoes[0] ?? "" }
        : pagoCom === "conta"
          ? { pagoCom: "conta", cartao: "" }
          : daUltimaVez ?? { pagoCom: "conta", cartao: "" };
    adicionarMensagem({
      tipo: "confirmar",
      valor,
      descricao,
      categoria: sugestao.categoria,
      origem: sugestao.origem,
      data: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`,
      chave: crypto.randomUUID(),
      pagamento,
    });
  }

  const voz = useReconhecimentoVoz(interpretar);

  async function confirmar(
    m: Extract<Mensagem, { tipo: "confirmar" }>,
    categoria: string
  ) {
    // Só vira "✓ salvo" depois que gravou de verdade. Trava enquanto grava
    // e a chave impede um segundo gasto mesmo com toque duplo.
    if (salvando !== null) return;
    setSalvando(m.id);
    const ok = await adicionar(m.descricao, m.valor, categoria, {
      data: m.data,
      chave: m.chave,
      pagoCom: m.pagamento.pagoCom,
      cartao: m.pagamento.cartao || undefined,
    });
    setSalvando(null);
    if (!ok) {
      adicionarMensagem({
        tipo: "app",
        texto: "Não consegui salvar agora. Veja o aviso acima e tente de novo.",
      });
      return;
    }
    // as caixinhas se encheram junto com o gasto, no mesmo batch — mostrar
    // aqui é o que faz o hábito aparecer em vez de acontecer escondido
    const guardado = totalPorGasto(caixinhas);
    setMensagens((atual) =>
      atual.map((x) =>
        x.id === m.id
          ? {
              tipo: "salvo",
              id: m.id,
              valor: m.valor,
              descricao: m.descricao,
              categoria,
              guardado,
              cartao: m.pagamento.pagoCom === "credito" ? m.pagamento.cartao || "crédito" : null,
            }
          : x
      )
    );
  }

  function descartar(id: number) {
    setMensagens((atual) => atual.filter((x) => x.id !== id));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    interpretar(texto);
    setTexto("");
  }

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensagens, voz.parcial]);

  return (
    <div className="flex min-h-[calc(100vh-13rem)] flex-col">
      <PageHeader
        titulo="Investi em mim"
        descricao="Fale ou escreva do seu jeito — eu separo o valor e a área da vida"
      />
      <ErroBanner mensagem={erro || voz.erro} />

      {/* conversa */}
      <div className="flex-1 space-y-3">
        {mensagens.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line px-4 py-6 text-center">
            <p className="text-sm text-text-muted">
              {voz.suportado
                ? "Toque no microfone e diga no que você investiu em você."
                : "Escreva no que você investiu em você no campo abaixo."}
            </p>
            <p className="mt-2 text-xs text-text-faint">
              Ex: “acabei de gastar 3 reais em paieiro”
            </p>
          </div>
        )}

        {mensagens.map((m) => {
          if (m.tipo === "voce") {
            return (
              <div key={m.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md botao-sunset px-4 py-2.5 text-sm text-on-brand">
                  {m.texto}
                </p>
              </div>
            );
          }

          if (m.tipo === "app") {
            return (
              <div key={m.id} className="flex justify-start">
                <p className="max-w-[85%] rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-2.5 text-sm text-text-muted">
                  {m.texto}
                </p>
              </div>
            );
          }

          if (m.tipo === "confirmar") {
            return (
              <div key={m.id} className="rounded-2xl border border-line bg-surface p-4">
                <p className="text-xs text-text-faint">Entendi assim:</p>
                <p className="num mt-1 text-2xl font-bold text-gold">
                  {formatarMoeda(m.valor)}
                </p>
                <p className="text-sm text-text">{m.descricao}</p>
                <p className="mt-0.5 text-xs text-text-muted">
                  {m.data === hoje
                    ? "Hoje"
                    : `Dia ${m.data.split("-").reverse().slice(0, 2).join("/")} (como você disse)`}
                </p>

                <p className="rotulo mt-3">
                  Área da vida
                  {m.origem === "seus registros" && (
                    <span className="ml-1 font-normal text-brand">· como você já registrou antes</span>
                  )}
                  {m.origem === "palavra parecida" && (
                    <span className="ml-1 font-normal text-brand">· pelo seu jeito de registrar</span>
                  )}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIAS_GASTO.map((c) => (
                    <button
                      key={c}
                      onClick={() =>
                        setMensagens((atual) =>
                          atual.map((x) =>
                            x.id === m.id && x.tipo === "confirmar"
                              ? { ...x, categoria: c }
                              : x
                          )
                        )
                      }
                      className={`min-h-[36px] rounded-full border px-3 text-xs font-medium transition-colors ${
                        m.categoria === c
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-line text-text-faint active:bg-surface-2"
                      }`}
                    >
                      {areaDaVida(c).icone} {areaDaVida(c).nome}
                    </button>
                  ))}
                </div>

                <div className="mt-3">
                  <FormaPagamento
                    id={`chat-pagamento-${m.id}`}
                    valor={m.pagamento}
                    cartoes={nomesCartoes}
                    onChange={(pagamento) =>
                      setMensagens((atual) =>
                        atual.map((x) => (x.id === m.id && x.tipo === "confirmar" ? { ...x, pagamento } : x))
                      )
                    }
                  />
                </div>

                <div className="mt-4 flex gap-2">
                  <Botao
                    onClick={() => confirmar(m, m.categoria)}
                    disabled={salvando !== null}
                    larguraTotal
                  >
                    Confirmar
                  </Botao>
                  <Botao
                    onClick={() => descartar(m.id)}
                    variante="secundario"
                    larguraTotal
                  >
                    Descartar
                  </Botao>
                </div>
              </div>
            );
          }

          return (
            <div
              key={m.id}
              className="rounded-2xl border border-positive/30 bg-positive-soft/40 px-4 py-3"
            >
              <p className="text-sm font-semibold text-positive">
                ✓ {formatarMoeda(m.valor)} investido em {investidoEm(m.categoria)}
              </p>
              <p className="mt-0.5 text-xs text-text-faint">
                {areaDaVida(m.categoria).icone} {m.descricao} · {celebracao(m.id)}
                {m.guardado > 0 &&
                  ` · 🐷 ${formatarMoeda(m.guardado)} guardado`}
                {m.cartao && ` · 💳 ${m.cartao}`}
              </p>
            </div>
          );
        })}

        {voz.parcial && (
          <div className="flex justify-end">
            <p className="max-w-[85%] rounded-2xl rounded-br-md border border-brand/40 px-4 py-2.5 text-sm italic text-text-faint">
              {voz.parcial}…
            </p>
          </div>
        )}
        <div ref={fimRef} />
      </div>

      {/* barra de entrada, colada acima da tab bar */}
      <form
        onSubmit={handleSubmit}
        className="sticky bottom-0 -mx-4 mt-4 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur"
      >
        <div className="flex items-center gap-2">
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Ex: 80 numa camiseta nova"
            aria-label="Descreva no que você investiu"
            className="campo flex-1"
          />
          {voz.suportado ? (
            <button
              type="button"
              onClick={voz.ouvindo ? voz.parar : voz.ouvir}
              aria-label={voz.ouvindo ? "Parar de ouvir" : "Falar"}
              className={`flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
                voz.ouvindo
                  ? "animate-pulse border-negative bg-negative text-white"
                  : "border-line bg-surface text-text-muted active:bg-surface-2"
              }`}
            >
              <IconMicrofone width={20} height={20} />
            </button>
          ) : null}
          <Botao type="submit" disabled={!texto.trim()} className="shrink-0">
            Enviar
          </Botao>
        </div>
        {voz.ouvindo && (
          <p className="mt-1.5 text-center text-xs text-negative">
            Ouvindo… fale no que você investiu
          </p>
        )}
        {!voz.suportado && (
          <p className="mt-1.5 text-xs text-text-faint">
            Seu navegador não tem reconhecimento de voz — dá pra escrever
            normalmente. No celular, Chrome e Safari costumam ter.
          </p>
        )}
      </form>
    </div>
  );
}
