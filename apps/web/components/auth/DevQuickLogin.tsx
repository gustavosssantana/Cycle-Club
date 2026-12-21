"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { UserRole } from "@cycle-club/shared";
import { api, ApiError } from "../../lib/api";
import { useSession } from "../../lib/session-context";
import { Button } from "../ui/Button";
import { Alert } from "../ui/Feedback";

const ROLE_LABEL: Record<UserRole, string> = {
  ALUNO: "Entrar como Aluno",
  PROFESSOR: "Entrar como Professor",
  ADMIN: "Entrar como Gestão",
  FINANCEIRO: "Entrar como Financeiro",
};

/**
 * Botões de login rápido só para teste manual (EVO.md, Etapa 5) — pulam
 * senha e 2FA. Só aparecem quando a API confirma que está em
 * NODE_ENV=development com DEV_SKIP_2FA=true (nunca confiamos só numa env
 * var do front pra decidir isso: quem manda é a API).
 */
export function DevQuickLogin({ papeis, redirectTo }: { papeis: UserRole[]; redirectTo: string }) {
  const router = useRouter();
  const { reload } = useSession();
  const [disponivel, setDisponivel] = useState(false);
  const [loadingRole, setLoadingRole] = useState<UserRole | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ disponivel: boolean }>("/auth/dev/disponivel")
      .then((r) => setDisponivel(r.disponivel))
      .catch(() => setDisponivel(false));
  }, []);

  if (!disponivel) return null;

  async function entrarComo(papel: UserRole) {
    setErro(null);
    setLoadingRole(papel);
    try {
      await api.post("/auth/dev/login-rapido", { papel });
      reload();
      router.replace(redirectTo);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível entrar.");
    } finally {
      setLoadingRole(null);
    }
  }

  return (
    <div className="mt-6 rounded-lg border border-dashed border-aviso/60 bg-aviso/5 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-realce">Atalho de desenvolvimento</p>
      <p className="mt-1 text-xs text-texto-suave">Pula senha e código 2FA. Só aparece em ambiente de teste.</p>
      {erro && (
        <div className="mt-2">
          <Alert tone="perigo">{erro}</Alert>
        </div>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {papeis.map((papel) => (
          <Button key={papel} type="button" variant="secondary" loading={loadingRole === papel} onClick={() => entrarComo(papel)}>
            {ROLE_LABEL[papel]}
          </Button>
        ))}
      </div>
    </div>
  );
}
