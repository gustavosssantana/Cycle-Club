"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError } from "../../lib/api";
import { useSession } from "../../lib/session-context";
import { Button } from "../ui/Button";
import { Field, Input } from "../ui/Input";
import { Alert } from "../ui/Feedback";
import { OtpInput } from "../ui/OtpInput";
import { Switch } from "../ui/Switch";

export function LoginFlow({
  loginEndpoint,
  redirectTo,
  esqueciSenhaHref,
  cadastroHref,
}: {
  loginEndpoint: string;
  redirectTo: string;
  esqueciSenhaHref?: string;
  cadastroHref?: string;
}) {
  const router = useRouter();
  const { reload } = useSession();

  const [etapa, setEtapa] = useState<"senha" | "codigo">("senha");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [codigo, setCodigo] = useState("");
  const [loginTicketId, setLoginTicketId] = useState("");
  const [lembrarAparelho, setLembrarAparelho] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reenviado, setReenviado] = useState(false);
  const [reenviando, setReenviando] = useState(false);

  async function handleSenha(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const result = await api.post<{ pulou2fa: boolean; loginTicketId?: string }>(loginEndpoint, { email, senha });
      // "Lembrar este aparelho" (EVO-CLIENTE.md item 7): se este navegador
      // já foi lembrado, a API loga direto, sem pedir o código de novo.
      if (result.pulou2fa) {
        reload();
        router.replace(redirectTo);
        return;
      }
      setLoginTicketId(result.loginTicketId!);
      setEtapa("codigo");
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível entrar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCodigo(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await api.post("/auth/verificar-2fa", { loginTicketId, codigo, lembrarAparelho });
      reload();
      router.replace(redirectTo);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível confirmar o código.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReenviar() {
    setErro(null);
    setReenviando(true);
    try {
      await api.post("/auth/reenviar-2fa", { loginTicketId });
      setReenviado(true);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível reenviar o código.");
    } finally {
      setReenviando(false);
    }
  }

  if (etapa === "codigo") {
    return (
      <form onSubmit={handleCodigo} className="flex flex-col gap-4">
        <p className="text-sm text-texto-suave">
          Enviamos um código de 6 dígitos para o e-mail <strong className="text-texto">{email}</strong>.
        </p>
        {erro && <Alert tone="perigo">{erro}</Alert>}
        {reenviado && <Alert tone="sucesso">Código reenviado.</Alert>}
        <OtpInput value={codigo} onChange={setCodigo} autoFocus />
        <Switch label="Lembrar este aparelho por 30 dias" checked={lembrarAparelho} onChange={setLembrarAparelho} />
        <Button type="submit" loading={loading} disabled={codigo.length !== 6}>
          Verificar código
        </Button>
        <button
          type="button"
          onClick={handleReenviar}
          disabled={reenviando}
          className="text-center text-sm text-texto-suave underline underline-offset-2 hover:text-texto disabled:opacity-50"
        >
          {reenviando ? "Enviando..." : "Reenviar código"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSenha} className="flex flex-col gap-4">
      {erro && <Alert tone="perigo">{erro}</Alert>}
      <Field label="E-mail">
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
      </Field>
      <Field label="Senha">
        <Input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
      </Field>
      <Button type="submit" loading={loading}>
        Entrar
      </Button>
      {esqueciSenhaHref && (
        <Link href={esqueciSenhaHref} className="text-center text-sm text-texto-suave underline">
          Esqueci minha senha
        </Link>
      )}
      {cadastroHref && (
        <Link href={cadastroHref} className="text-center text-sm text-texto-suave underline">
          Ainda não tem conta? Cadastre-se
        </Link>
      )}
    </form>
  );
}
