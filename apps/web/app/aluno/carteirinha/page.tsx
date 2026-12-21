"use client";

import Image from "next/image";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Bike, Clock } from "lucide-react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { useSession } from "../../../lib/session-context";
import { nomeDaAula } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Spinner, ErrorState, EmptyState } from "../../../components/ui/Feedback";

interface CarteirinhaDTO {
  nome: string;
  fotoUrl: string | null;
  qrCodeDataUrl: string;
  codigo: string;
  proximaAula: {
    sessionId: string;
    data: string;
    horaInicio: string;
    atividade: string;
    tema?: string;
    professor: string;
  } | null;
}

/**
 * REDESIGN-4.md item 5(b): carteirinha digital — mostra a próxima aula
 * reservada e um QR que o professor escaneia pra fazer o check-in (o mesmo
 * código também aparece em texto, pra digitar quando não dá pra escanear).
 */
export default function CarteirinhaPage() {
  const { user } = useSession();
  const { data, loading, error } = useApiData(() => api.get<CarteirinhaDTO>("/aluno/carteirinha"));

  return (
    <div>
      <PageHeader eyebrow="Sua identificação no estúdio" title="Carteirinha" description="Mostre o QR pro professor fazer seu check-in." />

      {loading && <Spinner />}
      {error && <ErrorState message={error} />}

      {data && (
        <div className="mx-auto max-w-sm">
          <Card className="tema-fixo-noite flex flex-col items-center gap-4 bg-gradient-to-br from-[#2a0f2e] to-[#13101a] text-center">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-realce">Cycle Club Overall</p>
            <div className="flex items-center gap-3">
              {data.fotoUrl ? (
                <Image src={data.fotoUrl} alt={data.nome} width={48} height={48} className="h-12 w-12 rounded-full object-cover" />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destaque/20 text-lg font-bold text-destaque">
                  {data.nome.charAt(0).toUpperCase()}
                </span>
              )}
              <p className="text-lg font-bold text-texto">{user?.nome ?? data.nome}</p>
            </div>

            <div className="rounded-card bg-white p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL gerado no servidor, não é um asset do Next */}
              <img src={data.qrCodeDataUrl} alt="QR Code de check-in" width={200} height={200} />
            </div>
            <p className="select-all rounded-control border border-dashed border-borda bg-base-elevated px-3 py-1.5 font-mono text-xs tracking-wide text-texto-suave">
              {data.codigo}
            </p>

            {data.proximaAula ? (
              <div className="flex items-center gap-2 text-sm text-texto-suave">
                <Clock className="h-4 w-4 text-realce" aria-hidden />
                Próxima aula:{" "}
                {nomeDaAula({
                  atividade: data.proximaAula.atividade,
                  horaInicio: data.proximaAula.horaInicio,
                  tema: data.proximaAula.tema,
                })}{" "}
                às {data.proximaAula.horaInicio},{" "}
                {format(new Date(`${data.proximaAula.data}T12:00:00`), "d 'de' MMMM", { locale: ptBR })}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-texto-suave">
                <Bike className="h-4 w-4" aria-hidden /> Você ainda não tem aula reservada.
              </div>
            )}
          </Card>

          <p className="mt-4 text-center text-xs text-texto-suave">
            Câmera indisponível? O professor também pode digitar manualmente o código abaixo.
          </p>
        </div>
      )}
      {data === null && !loading && !error && <EmptyState title="Não foi possível carregar a carteirinha." />}
    </div>
  );
}
