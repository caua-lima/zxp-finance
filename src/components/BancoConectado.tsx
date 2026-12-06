"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useAuth } from "@/lib/AuthContext";
import { formatarMoeda } from "@/lib/types";
import { useToast } from "@/components/Toast";
import type { StatusBanco } from "@/lib/pluggy/sincronizar";

// widget oficial da Pluggy: só no navegador, carregado quando for usar
const PluggyConnect = dynamic(() => import("react-pluggy-connect").then((m) => m.PluggyConnect), { ssr: false });
/** Conector "MeuPluggy": as contas que você já conectou no meu.pluggy.ai. */
const CONECTOR_MEU_PLUGGY = 200;

const quando = (ms: number) =>
  new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const hora = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** O Meu Pluggy lê o banco 1x por dia, 24 h depois da última leitura. */
const DIA_MS = 24 * 3_600_000;
function proximaLeitura(lidoEm: number | null | undefined): number | null {
  if (!lidoEm) return null;
  let proxima = lidoEm + DIA_MS;
  while (proxima < Date.now() - 3_600_000) proxima += DIA_MS;
  return proxima;
}

function resumoEmTexto(s: StatusBanco): string {
  const n = s.resumo?.novos;
  if (!n) return "";
  const partes = [
    n.gasto + n.gasto_credito > 0 && `${n.gasto + n.gasto_credito} registro(s)`,
    n.pago > 0 && `${n.pago} conta(s) paga(s)`,
    n.ganho > 0 && `${n.ganho} entrada(s)`,
    n.vinculado > 0 && `${n.vinculado} ligado(s) ao que você anotou`,
  ].filter(Boolean);
  return partes.length ? partes.join(" · ") : "nada novo";
}

/**
 * Banco conectado (Open Finance via Meu Pluggy): quando o banco foi lido,
 * o que entrou na última sincronização e o botão de sincronizar. Pra quem
 * não tem banco conectado, não aparece.
 */
/** Estado do banco conectado e a ação de sincronizar, compartilhados entre telas. */
export function useBanco() {
  const { user } = useAuth();
  const toast = useToast();
  const [disponivel, setDisponivel] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [status, setStatus] = useState<StatusBanco | null>(null);
  const [sincronizando, setSincronizando] = useState(false);

  const chamar = useCallback(
    async (metodo: "GET" | "POST") => {
      if (!user) return null;
      const token = await user.getIdToken();
      const r = await fetch("/api/banco", { method: metodo, headers: { Authorization: `Bearer ${token}` } });
      const corpo = (await r.json().catch(() => null)) as
        | { disponivel?: boolean; conectado: boolean; status: StatusBanco | null; aguarde?: boolean }
        | null;
      if (!corpo) return null;
      setDisponivel(!!corpo.disponivel);
      setConectado(corpo.conectado);
      setStatus(corpo.status);
      return corpo;
    },
    [user]
  );

  useEffect(() => {
    if (!user) return;
    let ativo = true;
    user
      .getIdToken()
      .then((token) => fetch("/api/banco", { headers: { Authorization: `Bearer ${token}` } }))
      .then((r) => r.json())
      .then((corpo: { disponivel?: boolean; conectado: boolean; status: StatusBanco | null }) => {
        if (!ativo) return;
        setDisponivel(!!corpo.disponivel);
        setConectado(corpo.conectado);
        setStatus(corpo.status);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [user]);

  async function sincronizar() {
    setSincronizando(true);
    try {
      const r = await chamar("POST");
      if (!r?.status) toast.erro("Não consegui falar com o banco agora.");
      else if (r.status.erro) toast.erro(r.status.erro);
      else if (r.aguarde) toast.sucesso("Acabou de sincronizar. Tente de novo em um minuto.");
      else {
        const texto = resumoEmTexto(r.status);
        const prox = proximaLeitura(r.status.bancoLidoEm);
        toast.sucesso(
          texto === "nada novo" && prox
            ? `Nada novo ainda: o banco manda dados 1x por dia, a próxima leitura é por volta das ${hora(prox)}.`
            : `Banco sincronizado: ${texto}.`
        );
      }
    } catch {
      toast.erro("Não consegui falar com o banco agora.");
    } finally {
      setSincronizando(false);
    }
  }

  return { disponivel, conectado, status, sincronizando, chamar, sincronizar };
}

/** Botão compacto de sincronizar, pra telas que mostram dados do banco (ex.: caixinhas). */
export function BotaoSincronizar() {
  const { disponivel, conectado, status, sincronizando, sincronizar } = useBanco();
  if (!disponivel || !conectado) return null;
  return (
    <button
      type="button"
      onClick={sincronizar}
      disabled={sincronizando}
      title={status?.bancoLidoEm ? `Banco lido em ${quando(status.bancoLidoEm)}` : undefined}
      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/14 bg-white/[0.04] px-3 text-xs font-semibold text-text hover:border-brand/55 hover:bg-white/[0.07] disabled:opacity-50"
    >
      <span aria-hidden="true" className={sincronizando ? "animate-spin" : ""}>↻</span>
      {sincronizando ? "Sincronizando..." : "Sincronizar"}
    </button>
  );
}

export function BancoConectado() {
  const { user } = useAuth();
  const toast = useToast();
  const { disponivel, conectado, status, sincronizando, chamar, sincronizar } = useBanco();
  const [tokenConexao, setTokenConexao] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);

  if (!disponivel) return null;

  async function abrirConexao() {
    if (!user) return;
    setConectando(true);
    try {
      const token = await user.getIdToken();
      const r = await fetch("/api/banco/conectar", { headers: { Authorization: `Bearer ${token}` } });
      const corpo = (await r.json()) as { accessToken?: string; erro?: string };
      if (!corpo.accessToken) throw new Error(corpo.erro);
      setTokenConexao(corpo.accessToken);
    } catch (e) {
      toast.erro(e instanceof Error && e.message ? e.message : "A Pluggy não liberou a conexão agora.");
      setConectando(false);
    }
  }

  async function aoConectar(itemId: string) {
    setTokenConexao(null);
    setConectando(false);
    if (!user) return;
    const token = await user.getIdToken();
    const r = await fetch("/api/banco/conectar", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ itemId }),
    });
    if (!r.ok) {
      toast.erro("A conexão foi feita, mas não consegui guardar. Tente de novo.");
      return;
    }
    toast.sucesso("Banco conectado. Toque em Sincronizar agora.");
    await chamar("GET");
  }

  const widget = tokenConexao && (
    <PluggyConnect
      connectToken={tokenConexao}
      includeSandbox={false}
      connectorIds={[CONECTOR_MEU_PLUGGY]}
      selectedConnectorId={CONECTOR_MEU_PLUGGY}
      onSuccess={({ item }) => aoConectar(item.id)}
      onError={() => toast.erro("A conexão com o banco não terminou. Tente de novo.")}
      onClose={() => {
        setTokenConexao(null);
        setConectando(false);
      }}
    />
  );

  if (!conectado) {
    return (
      <div className="mb-3 rounded-2xl border border-brand/30 bg-brand-soft/30 p-4">
        <p className="text-sm font-medium">🏦 Conecte seu banco</p>
        <p className="mt-0.5 text-xs text-text-muted">
          Saldo, gastos, contas pagas e cofrinhos entram sozinhos, pelo Open Finance (Meu Pluggy). Na janela que
          abrir, entre no Meu Pluggy e autorize.
        </p>
        <button
          type="button"
          onClick={abrirConexao}
          disabled={conectando}
          className="mt-2 min-h-[40px] rounded-xl botao-sunset px-4 text-sm font-semibold disabled:opacity-50"
        >
          {conectando ? "Abrindo..." : "Conectar banco"}
        </button>
        {widget}
      </div>
    );
  }

  const problema = status?.itens.find((i) => i.status === "LOGIN_ERROR" || i.status === "OUTDATED");
  const investido = status?.contas.reduce((a, c) => a + (c.investidoAutomatico ?? 0), 0) ?? 0;

  return (
    <div className="mb-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">🏦 Banco conectado</p>
          <p className="text-xs text-text-muted">
            {status?.bancoLidoEm
              ? `Saldo e extrato do banco de ${quando(status.bancoLidoEm)}`
              : "Ainda não sincronizado"}
            {status?.ultimaSincronizacao ? ` · conferido ${quando(status.ultimaSincronizacao)}` : ""}
          </p>
          {status?.resumo && !status.erro && (
            <p className="mt-0.5 text-xs text-text-faint">Última vez: {resumoEmTexto(status)}</p>
          )}
          {proximaLeitura(status?.bancoLidoEm) && (
            <p className="mt-0.5 text-xs text-text-faint">
              O banco manda dados novos 1x por dia: próxima leitura por volta das{" "}
              {hora(proximaLeitura(status?.bancoLidoEm) as number)}, e o app busca sozinho. Gastou agora? Anote em
              &quot;Investi em mim&quot;: quando o banco chegar, ele só liga ao que você anotou.
            </p>
          )}
          {investido > 0 && (
            <p className="mt-0.5 text-xs text-text-faint">
              Rendendo automático na conta: {formatarMoeda(investido)}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={sincronizar}
          disabled={sincronizando}
          className="min-h-[40px] shrink-0 rounded-xl border border-brand/40 px-3 text-xs font-semibold text-brand hover:bg-brand-soft disabled:opacity-50"
        >
          {sincronizando ? "Sincronizando..." : "Sincronizar agora"}
        </button>
      </div>
      {status?.erro && <p className="mt-2 text-xs text-negative">{status.erro}</p>}
      {problema && (
        <p className="mt-2 text-xs text-negative">
          A conexão com o banco expirou. Abra o Meu Pluggy e reconecte o banco.
        </p>
      )}
    </div>
  );
}
