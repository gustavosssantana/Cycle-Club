import { AuthCard } from "../../../components/auth/AuthCard";
import { LoginFlow } from "../../../components/auth/LoginFlow";
import { DevQuickLogin } from "../../../components/auth/DevQuickLogin";

export default function AlunoLoginPage() {
  return (
    <AuthCard title="BORA PEDALAR?" highlight="PEDALAR?" subtitle="Acesse sua conta no Cycle Club Overall para agendar aulas.">
      <LoginFlow
        loginEndpoint="/auth/aluno/login"
        redirectTo="/aluno"
        esqueciSenhaHref="/aluno/esqueci-senha"
        cadastroHref="/aluno/cadastro"
      />
      <DevQuickLogin papeis={["ALUNO"]} redirectTo="/aluno" />
    </AuthCard>
  );
}
