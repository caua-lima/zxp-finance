"use client";

import { FormEvent, useState } from "react";
import { FirebaseError } from "firebase/app";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  verifyBeforeUpdateEmail,
} from "firebase/auth";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/Toast";
import { Botao } from "@/components/Botao";

function mensagemAuth(e: unknown): string {
  const code = e instanceof FirebaseError ? e.code : "";
  if (code === "auth/wrong-password" || code === "auth/invalid-credential") return "Senha atual incorreta.";
  if (code === "auth/too-many-requests") return "Muitas tentativas. Espere alguns minutos e tente de novo.";
  if (code === "auth/email-already-in-use") return "Esse e-mail já é usado por outra conta.";
  if (code === "auth/invalid-email") return "E-mail inválido.";
  if (code === "auth/weak-password") return "Senha fraca: use pelo menos 8 caracteres.";
  if (code === "auth/network-request-failed") return "Sem conexão. Tente de novo.";
  if (code === "auth/requires-recent-login") return "Por segurança, saia e entre de novo antes de mudar.";
  return "Não consegui salvar agora. Tente de novo.";
}

/**
 * E-mail e senha de login. Toda mudança pede a senha atual (o Firebase
 * exige login recente). O e-mail novo só passa a valer depois que você
 * clicar no link enviado pra ele — evita trocar pra um endereço digitado errado.
 */
export function AcessoConta() {
  const { user } = useAuth();
  const toast = useToast();
  const [aberto, setAberto] = useState<"email" | "senha" | null>(null);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novoEmail, setNovoEmail] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!user) return null;
  const comSenha = user.providerData.some((p) => p.providerId === "password");

  function fechar() {
    setAberto(null);
    setSenhaAtual("");
    setNovoEmail("");
    setNovaSenha("");
    setConfirmar("");
    setErro(null);
  }

  async function reautenticar() {
    await reauthenticateWithCredential(user!, EmailAuthProvider.credential(user!.email ?? "", senhaAtual));
  }

  async function salvarEmail(e: FormEvent) {
    e.preventDefault();
    const email = novoEmail.trim().toLowerCase();
    if (!email || email === user!.email) {
      setErro("Digite um e-mail diferente do atual.");
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await reautenticar();
      await verifyBeforeUpdateEmail(user!, email);
      toast.sucesso(`Enviamos um link pra ${email}. O login muda quando você clicar nele.`);
      fechar();
    } catch (err) {
      setErro(mensagemAuth(err));
    } finally {
      setSalvando(false);
    }
  }

  async function salvarSenha(e: FormEvent) {
    e.preventDefault();
    if (novaSenha.length < 8) {
      setErro("A senha nova precisa de pelo menos 8 caracteres.");
      return;
    }
    if (novaSenha !== confirmar) {
      setErro("A confirmação não bate com a senha nova.");
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await reautenticar();
      await updatePassword(user!, novaSenha);
      toast.sucesso("Senha alterada.");
      fechar();
    } catch (err) {
      setErro(mensagemAuth(err));
    } finally {
      setSalvando(false);
    }
  }

  const campoSenhaAtual = (
    <div>
      <label htmlFor="acesso-senha-atual" className="rotulo">
        Senha atual
      </label>
      <input
        id="acesso-senha-atual"
        type={mostrar ? "text" : "password"}
        autoComplete="current-password"
        value={senhaAtual}
        onChange={(e) => setSenhaAtual(e.target.value)}
        className="campo"
        required
      />
    </div>
  );

  return (
    <section className="rounded-2xl border border-line bg-surface p-5" aria-labelledby="acesso-titulo">
      <h2 id="acesso-titulo" className="text-sm">
        E-mail e senha
      </h2>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-text-muted">E-mail de login</p>
          <p className="truncate text-sm font-medium">{user.email ?? "—"}</p>
        </div>
        {comSenha && aberto !== "email" && (
          <Botao variante="secundario" tamanho="pequeno" onClick={() => { fechar(); setAberto("email"); }}>
            Alterar
          </Botao>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line-soft pt-3">
        <div>
          <p className="text-xs text-text-muted">Senha</p>
          <p className="text-sm font-medium tracking-widest">••••••••</p>
        </div>
        {comSenha && aberto !== "senha" && (
          <Botao variante="secundario" tamanho="pequeno" onClick={() => { fechar(); setAberto("senha"); }}>
            Alterar
          </Botao>
        )}
      </div>

      {!comSenha && (
        <p className="mt-3 text-xs text-text-faint">
          Você entra sem senha (por outro provedor), então e-mail e senha são geridos por ele.
        </p>
      )}

      {aberto === "email" && (
        <form onSubmit={salvarEmail} className="mt-4 space-y-3 border-t border-line-soft pt-4">
          <div>
            <label htmlFor="acesso-novo-email" className="rotulo">
              Novo e-mail
            </label>
            <input
              id="acesso-novo-email"
              type="email"
              autoComplete="email"
              value={novoEmail}
              onChange={(e) => setNovoEmail(e.target.value)}
              className="campo"
              required
            />
          </div>
          {campoSenhaAtual}
          <p className="text-xs text-text-faint">
            Vamos mandar um link pro e-mail novo. Até você clicar, o login continua com o atual.
          </p>
          {erro && <p className="text-xs text-negative" role="alert">{erro}</p>}
          <div className="flex gap-2">
            <Botao variante="secundario" larguraTotal onClick={fechar} disabled={salvando}>
              Cancelar
            </Botao>
            <Botao type="submit" larguraTotal disabled={salvando}>
              {salvando ? "Enviando..." : "Enviar link"}
            </Botao>
          </div>
        </form>
      )}

      {aberto === "senha" && (
        <form onSubmit={salvarSenha} className="mt-4 space-y-3 border-t border-line-soft pt-4">
          {campoSenhaAtual}
          <div>
            <label htmlFor="acesso-nova-senha" className="rotulo">
              Senha nova
            </label>
            <input
              id="acesso-nova-senha"
              type={mostrar ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
              className="campo"
              required
            />
          </div>
          <div>
            <label htmlFor="acesso-confirmar" className="rotulo">
              Confirme a senha nova
            </label>
            <input
              id="acesso-confirmar"
              type={mostrar ? "text" : "password"}
              autoComplete="new-password"
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
              className="campo"
              required
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-text-muted">
            <input type="checkbox" checked={mostrar} onChange={(e) => setMostrar(e.target.checked)} className="h-4 w-4 accent-brand" />
            Mostrar senhas
          </label>
          {erro && <p className="text-xs text-negative" role="alert">{erro}</p>}
          <div className="flex gap-2">
            <Botao variante="secundario" larguraTotal onClick={fechar} disabled={salvando}>
              Cancelar
            </Botao>
            <Botao type="submit" larguraTotal disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar senha"}
            </Botao>
          </div>
        </form>
      )}
    </section>
  );
}
