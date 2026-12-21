import { AuthCard } from "../../../components/auth/AuthCard";
import { LoginFlow } from "../../../components/auth/LoginFlow";
import { DevQuickLogin } from "../../../components/auth/DevQuickLogin";

export default function ProfessorLoginPage() {
  return (
    <AuthCard title="Entrar como professor" subtitle="Use a conta criada pela gestão.">
      <LoginFlow loginEndpoint="/auth/professor/login" redirectTo="/professor" />
      <DevQuickLogin papeis={["PROFESSOR"]} redirectTo="/professor" />
    </AuthCard>
  );
}
