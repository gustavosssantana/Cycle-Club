"use client";

import { useMemo, useState } from "react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Input, Select } from "../../../components/ui/Input";
import { Alert, ErrorState } from "../../../components/ui/Feedback";
import { SkeletonTable } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { DataTable, DataRow, DataCell } from "../../../components/ui/DataTable";
import { useConfirm } from "../../../components/ui/ConfirmDialog";
import { useToast } from "../../../components/ui/Toast";

interface Staff {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
}

const ROLE_LABEL: Record<string, string> = { PROFESSOR: "Professor", ADMIN: "Gestão • Administrador", FINANCEIRO: "Gestão • Financeiro" };

export default function EquipePage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ equipe: Staff[] }>("/gestao/equipe"));
  const { confirm, dialog } = useConfirm();
  const toast = useToast();

  function alternarAtivo(staff: Staff) {
    confirm({
      title: staff.active ? `Desativar ${staff.name}?` : `Reativar ${staff.name}?`,
      danger: staff.active,
      successMessage: staff.active ? "Membro desativado." : "Membro reativado.",
      async onConfirm() {
        await api.put(`/gestao/equipe/${staff.id}`, { ativo: !staff.active });
        reload();
      },
    });
  }

  const professores = useMemo(() => data?.equipe.filter((s) => s.role === "PROFESSOR") ?? [], [data]);
  const gestao = useMemo(() => data?.equipe.filter((s) => s.role !== "PROFESSOR") ?? [], [data]);

  function tabela(lista: Staff[]) {
    return (
      <DataTable columns={["Nome", "E-mail", "Perfil", "Status", "Ação"]}>
        {lista.map((staff) => (
          <DataRow key={staff.id}>
            <DataCell strong>{staff.name}</DataCell>
            <DataCell>{staff.email}</DataCell>
            <DataCell>{ROLE_LABEL[staff.role] ?? staff.role}</DataCell>
            <DataCell>
              <StatusBadge status={staff.active ? "Ativo" : "Inativo"} />
            </DataCell>
            <DataCell>
              <Button size="sm" variant="secondary" onClick={() => alternarAtivo(staff)}>
                {staff.active ? "Desativar" : "Reativar"}
              </Button>
            </DataCell>
          </DataRow>
        ))}
      </DataTable>
    );
  }

  return (
    <div>
      <PageHeader eyebrow="Equipe" title="Equipe" description="Professores e usuários da gestão." />
      {dialog}

      {loading && <SkeletonTable />}
      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          {data && (
            <>
              <Card>
                <h2 className="mb-4 text-lg font-bold text-texto">Professores</h2>
                {tabela(professores)}
              </Card>
              <Card>
                <h2 className="mb-4 text-lg font-bold text-texto">Gestão (Administrativo)</h2>
                {tabela(gestao)}
              </Card>
            </>
          )}
        </div>

        <FormularioStaff
          onSuccess={() => {
            toast.show("Usuário criado.", "sucesso");
            reload();
          }}
        />
      </div>
    </div>
  );
}

function FormularioStaff({ onSuccess }: { onSuccess: () => void }) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [papel, setPapel] = useState<"PROFESSOR" | "ADMIN" | "FINANCEIRO">("PROFESSOR");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await api.post("/gestao/equipe", { nome, email, papel, senha });
      setNome("");
      setEmail("");
      setSenha("");
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível criar o usuário.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="h-fit">
      <h2 className="mb-4 text-lg font-bold text-texto">Adicionar membro</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Nome">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder="Ex.: Fernanda Silva" />
        </Field>
        <Field label="E-mail">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="Ex.: fernanda@cycleclub.com.br" />
        </Field>
        <Field label="Perfil">
          <Select value={papel} onChange={(e) => setPapel(e.target.value as "PROFESSOR" | "ADMIN" | "FINANCEIRO")}>
            <option value="PROFESSOR">Professor</option>
            <option value="ADMIN">Gestão • Administrador</option>
            <option value="FINANCEIRO">Gestão • Financeiro</option>
          </Select>
        </Field>
        <Field label="Senha inicial">
          <Input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} minLength={8} required />
        </Field>
        <Button type="submit" loading={loading}>
          Adicionar
        </Button>
      </form>
    </Card>
  );
}
