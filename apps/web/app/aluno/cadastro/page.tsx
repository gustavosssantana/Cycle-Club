"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { POLITICA_PRIVACIDADE_RASCUNHO } from "@cycle-club/shared";
import { api, ApiError } from "../../../lib/api";
import { useSession } from "../../../lib/session-context";
import { AuthCard } from "../../../components/auth/AuthCard";
import { Button } from "../../../components/ui/Button";
import { Field, Input } from "../../../components/ui/Input";
import { DateFieldBr } from "../../../components/ui/DateFieldBr";
import { Switch } from "../../../components/ui/Switch";
import { Alert } from "../../../components/ui/Feedback";
import { OtpInput } from "../../../components/ui/OtpInput";
import { Modal } from "../../../components/ui/Modal";

/** Cadastro local do aluno (OPCAO-B.md, item 2) — não depende de já existir no EVO. */
export default function CadastroPage() {
  const router = useRouter();
  const { reload } = useSession();

  const [etapa, setEtapa] = useState<"dados" | "codigo">("dados");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [cpf, setCpf] = useState("");
  const [telefone, setTelefone] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [estudanteOverall, setEstudanteOverall] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [cadastroId, setCadastroId] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reenviado, setReenviado] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [jaEraAlunoOverall, setJaEraAlunoOverall] = useState(false);
  const [aceitouPoliticaPrivacidade, setAceitouPoliticaPrivacidade] = useState(false);
  const [politicaAberta, setPoliticaAberta] = useState(false);

  async function handleDados(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const result = await api.post<{ cadastroId: string }>("/auth/aluno/cadastro", {
        nome,
        email,
        senha,
        cpf,
        telefone,
        dataNascimento,
        aceitouPoliticaPrivacidade,
      });
      setCadastroId(result.cadastroId);
      setEtapa("codigo");
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível criar sua conta. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCodigo(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const result = await api.post<{ vinculadoAlunoExistente: boolean }>("/auth/aluno/cadastro/confirmar", { cadastroId, codigo });
      reload();
      if (result.vinculadoAlunoExistente) {
        // TAREFA 2 (demo-segunda): o CPF já existia no EVO — a conta foi
        // vinculada ao cliente existente (sem duplicar). Avisa antes de
        // seguir, já que a senha criada agora é a de acesso ao Cycle Club.
        setJaEraAlunoOverall(true);
        return;
      }
      router.replace("/aluno");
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
      await api.post("/auth/aluno/cadastro/reenviar", { cadastroId });
      setReenviado(true);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível reenviar o código.");
    } finally {
      setReenviando(false);
    }
  }

  if (jaEraAlunoOverall) {
    return (
      <AuthCard title="VOCÊ JÁ É ALUNO!" highlight="JÁ É ALUNO!" subtitle="Encontramos seu cadastro na Overall.">
        <div className="flex flex-col gap-4">
          <Alert tone="sucesso">
            Você já é aluno da Overall! Sua senha para acessar o Cycle Club foi criada — sua conta aqui está ligada ao seu cadastro de lá, sem duplicar nada.
          </Alert>
          <Button onClick={() => router.replace("/aluno")}>Começar a usar o Cycle Club</Button>
        </div>
      </AuthCard>
    );
  }

  if (etapa === "codigo") {
    return (
      <AuthCard title="Confirme seu e-mail" subtitle="Só mais um passo para começar a treinar.">
        <form onSubmit={handleCodigo} className="flex flex-col gap-4">
          <p className="text-sm text-texto-suave">
            Enviamos um código de 6 dígitos para <strong className="text-texto">{email}</strong>.
          </p>
          {erro && <Alert tone="perigo">{erro}</Alert>}
          {reenviado && <Alert tone="sucesso">Código reenviado.</Alert>}
          <OtpInput value={codigo} onChange={setCodigo} autoFocus />
          <Button type="submit" loading={loading} disabled={codigo.length !== 6}>
            Confirmar e entrar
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
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="SEU PRIMEIRO GIRO."
      highlight="PRIMEIRO GIRO."
      subtitle="Crie sua conta no Cycle Club Overall e venha viver a experiência do indoor cycling."
    >
      <form onSubmit={handleDados} className="flex flex-col gap-4">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Nome completo">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} required autoFocus />
        </Field>
        <Field label="E-mail">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Senha" hint="Pelo menos 8 caracteres.">
          <Input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} minLength={8} required />
        </Field>
        <Field label="CPF">
          <Input value={cpf} onChange={(e) => setCpf(e.target.value)} placeholder="000.000.000-00" required />
        </Field>
        <Field label="Telefone (com DDD)">
          <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(11) 99999-0000" required />
        </Field>
        <Field label="Data de nascimento">
          <DateFieldBr value={dataNascimento} onChange={setDataNascimento} required />
        </Field>
        <div className="rounded-control border border-borda bg-base-elevated px-3.5 py-3">
          <Switch label="Estudante da Overall?" checked={estudanteOverall} onChange={setEstudanteOverall} />
          {estudanteOverall && (
            <p className="mt-2 text-xs text-texto-suave">
              Assim que você fizer sua primeira compra, conferimos seu contrato ativo na Overall Sports para liberar os preços especiais de aluno.
            </p>
          )}
        </div>
        <label className="flex items-start gap-2 text-sm text-texto-suave">
          <input
            type="checkbox"
            checked={aceitouPoliticaPrivacidade}
            onChange={(e) => setAceitouPoliticaPrivacidade(e.target.checked)}
            required
            className="mt-0.5 min-h-[18px] min-w-[18px]"
          />
          <span>
            Li e aceito a{" "}
            <button type="button" onClick={() => setPoliticaAberta(true)} className="underline underline-offset-2 hover:text-texto">
              política de privacidade
            </button>
            .
          </span>
        </label>
        <Button type="submit" loading={loading} disabled={!aceitouPoliticaPrivacidade}>
          Criar conta
        </Button>
        <Link href="/aluno/login" className="text-center text-sm text-texto-suave underline">
          Já tenho conta — entrar
        </Link>
      </form>
      <Modal open={politicaAberta} title="Política de privacidade" onClose={() => setPoliticaAberta(false)}>
        <div className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap text-sm text-texto-suave">
          {POLITICA_PRIVACIDADE_RASCUNHO}
        </div>
      </Modal>
    </AuthCard>
  );
}
