import { AuthCard } from "../../../components/auth/AuthCard";
import { LoginFlow } from "../../../components/auth/LoginFlow";
import { DevQuickLogin } from "../../../components/auth/DevQuickLogin";

export default function GestaoLoginPage() {
  return (
    <AuthCard title="Entrar na gestão" subtitle="Acesso de administrador ou financeiro.">
      <LoginFlow loginEndpoint="/auth/gestao/login" redirectTo="/gestao" />
      <DevQuickLogin papeis={["ADMIN", "FINANCEIRO"]} redirectTo="/gestao" />
    </AuthCard>
  );
}
