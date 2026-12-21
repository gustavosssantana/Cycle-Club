"use client";

import { useEffect, useState } from "react";
import { Bike as BikeIcon, CheckCircle2, Wrench } from "lucide-react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Button } from "../../../components/ui/Button";
import { Field, Input } from "../../../components/ui/Input";
import { Alert, ErrorState } from "../../../components/ui/Feedback";
import { SkeletonTable } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { MetricCard } from "../../../components/ui/MetricCard";
import { DataTable, DataRow, DataCell } from "../../../components/ui/DataTable";
import { Modal } from "../../../components/ui/Modal";
import { useConfirm } from "../../../components/ui/ConfirmDialog";
import { useToast } from "../../../components/ui/Toast";
import { Switch } from "../../../components/ui/Switch";
import { Reveal } from "../../../components/ui/Reveal";

interface Bike {
  id: string;
  number: number;
  row: number;
  col: number;
  isProfessorSpot: boolean;
  visible: boolean;
  inMaintenance: boolean;
  maintenanceReason: string | null;
}

export default function BikesPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ bikes: Bike[] }>("/gestao/bikes"));
  const { confirm, dialog } = useConfirm();
  const toast = useToast();
  const [modalBike, setModalBike] = useState<Bike | null>(null);
  const [editarBike, setEditarBike] = useState<Bike | null>(null);

  function liberar(bike: Bike) {
    confirm({
      title: `Liberar a bike ${bike.number}?`,
      confirmLabel: "Liberar",
      successMessage: "Bike liberada.",
      async onConfirm() {
        await api.post(`/gestao/bikes/${bike.id}/liberar`);
        reload();
      },
    });
  }

  const bikesDeAluno = data?.bikes.filter((b) => !b.isProfessorSpot) ?? [];
  const emManutencao = bikesDeAluno.filter((b) => b.inMaintenance).length;

  return (
    <div>
      <PageHeader eyebrow="Gestão" title="Bikes" description="Controle a disponibilidade e a posição de cada vaga da sala." />
      {dialog}

      {loading && <SkeletonTable />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Reveal index={0}>
              <MetricCard label="Bikes de aluno" value={String(bikesDeAluno.length)} icon={BikeIcon} />
            </Reveal>
            <Reveal index={1}>
              <MetricCard label="Disponíveis" value={String(bikesDeAluno.length - emManutencao)} hint="Prontas para pedalar" icon={CheckCircle2} />
            </Reveal>
            <Reveal index={2}>
              <MetricCard label="Em manutenção" value={String(emManutencao)} hint="Indisponíveis para reserva" icon={Wrench} tone={emManutencao > 0 ? "aviso" : "default"} />
            </Reveal>
          </div>

          <DataTable columns={["Vaga", "Posição", "Status", "Motivo", "Ação"]}>
            {data.bikes.map((bike) => (
              <DataRow key={bike.id}>
                <DataCell strong>
                  {bike.isProfessorSpot ? "Professor" : `Bike ${String(bike.number).padStart(2, "0")}`}
                  {!bike.visible && <span className="ml-2 text-xs text-texto-suave">(oculta no mapa)</span>}
                </DataCell>
                <DataCell>
                  linha {bike.row}, coluna {bike.col}
                </DataCell>
                <DataCell>
                  <StatusBadge status={bike.inMaintenance ? "Em manutenção" : "Disponível"} />
                </DataCell>
                <DataCell>{bike.maintenanceReason ?? "—"}</DataCell>
                <DataCell>
                  <div className="flex flex-wrap gap-2">
                    {bike.inMaintenance ? (
                      <Button size="sm" onClick={() => liberar(bike)}>
                        Liberar
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => setModalBike(bike)}>
                        Colocar em manutenção
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setEditarBike(bike)}>
                      Editar posição
                    </Button>
                  </div>
                </DataCell>
              </DataRow>
            ))}
          </DataTable>
        </>
      )}

      <ModalManutencao
        bike={modalBike}
        onClose={() => setModalBike(null)}
        onSuccess={() => {
          setModalBike(null);
          toast.show("Bike marcada em manutenção.", "sucesso");
          reload();
        }}
      />

      <ModalEditarPosicao
        bike={editarBike}
        onClose={() => setEditarBike(null)}
        onSuccess={() => {
          setEditarBike(null);
          toast.show("Posição da bike salva.", "sucesso");
          reload();
        }}
      />
    </div>
  );
}

function ModalManutencao({
  bike,
  onClose,
  onSuccess,
}: {
  bike: Bike | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bike) return;
    setErro(null);
    setLoading(true);
    try {
      await api.post("/gestao/bikes/manutencao", { roomSpotId: bike.id, motivo: motivo || undefined });
      setMotivo("");
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível marcar a bike.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={Boolean(bike)} title={`Colocar bike ${bike?.number ?? ""} em manutenção`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Motivo (opcional)">
          <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </Field>
        <Button type="submit" loading={loading}>
          Confirmar
        </Button>
      </form>
    </Modal>
  );
}

/**
 * Editor do mapa da sala (EVO.md/EVO-CLIENTE.md item 3): posição (linha/
 * coluna), se é a bike do professor e se aparece no mapa — nada disso é
 * fixo no código, a gestão ajusta aqui.
 */
function ModalEditarPosicao({
  bike,
  onClose,
  onSuccess,
}: {
  bike: Bike | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [row, setRow] = useState(0);
  const [col, setCol] = useState(0);
  const [isProfessorSpot, setIsProfessorSpot] = useState(false);
  const [visible, setVisible] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (bike) {
      setRow(bike.row);
      setCol(bike.col);
      setIsProfessorSpot(bike.isProfessorSpot);
      setVisible(bike.visible);
    }
  }, [bike]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bike) return;
    setErro(null);
    setLoading(true);
    try {
      await api.put(`/gestao/bikes/${bike.id}`, { row, col, isProfessorSpot, visible });
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível salvar a posição.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={Boolean(bike)} title={`Editar posição — ${bike?.isProfessorSpot ? "Professor" : `Bike ${bike?.number ?? ""}`}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Linha">
            <Input type="number" value={row} onChange={(e) => setRow(Number(e.target.value))} />
          </Field>
          <Field label="Coluna">
            <Input type="number" value={col} onChange={(e) => setCol(Number(e.target.value))} />
          </Field>
        </div>
        <Switch label="É a bike do professor (não reservável)" checked={isProfessorSpot} onChange={setIsProfessorSpot} />
        <Switch label="Aparece no mapa da sala" checked={visible} onChange={setVisible} />
        <Button type="submit" loading={loading}>
          Salvar posição
        </Button>
      </form>
    </Modal>
  );
}
