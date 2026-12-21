"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthCard } from "../../../components/auth/AuthCard";
import { Button } from "../../../components/ui/Button";
import { Field, Input } from "../../../components/ui/Input";
import { Alert } from "../../../components/ui/Feedback";
import { api, ApiError } from "../../../lib/api";

export default function EsqueciSenhaPage() {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await api.post("/auth/aluno/esqueci-senha", { email });
      setEnviado(true);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Esqueci minha senha" subtitle="Vamos te enviar uma nova senha por e-mail.">
      {enviado ? (
        <div className="flex flex-col gap-4">
          <Alert tone="sucesso">Se o e-mail existir na nossa base, uma nova senha foi enviada.</Alert>
          <Link href="/aluno/login" className="text-center text-sm text-destaque underline">
            Voltar para o login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {erro && <Alert tone="perigo">{erro}</Alert>}
          <Field label="E-mail">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <Button type="submit" loading={loading}>
            Enviar nova senha
          </Button>
          <Link href="/aluno/login" className="text-center text-sm text-texto-suave underline">
            Voltar
          </Link>
        </form>
      )}
    </AuthCard>
  );
}
