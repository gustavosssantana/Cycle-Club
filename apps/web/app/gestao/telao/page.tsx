"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bike as BikeIcon, Music, Wrench, X } from "lucide-react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { nomeDaAula } from "../../../lib/format";
import { Spinner } from "../../../components/ui/Feedback";
import { Logo } from "../../../components/ui/Logo";

interface TelaoBike {
  number: number;
  row: number;
  col: number;
  isProfessorSpot: boolean;
  inMaintenance: boolean;
  primeiroNome: string | null;
}

interface TelaoDTO {
  agoraIso: string;
  sessao: {
    sessionId: string;
    atividade: string;
    professor: string;
    horaInicio: string;
    horaFim: string;
    tema: string | null;
    playlistUrl: string | null;
    segundosParaComecar: number;
    jaComecou: boolean;
  } | null;
  bikes: TelaoBike[];
}

const REFRESH_MS = 15_000;

function formatarContagem(segundos: number): string {
  const s = Math.max(0, segundos);
  const min = Math.floor(s / 60);
  const seg = Math.floor(s % 60);
  return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

/**
 * REDESIGN-4.md item 5(d): "Modo Telão" — pensado pra ficar numa TV/monitor
 * da recepção, sempre no modo escuro (independente da preferência pessoal
 * de quem configurou), com texto grande o bastante pra ler de longe.
 * Atualiza sozinho a cada 15s (sem WebSocket — não vale a complexidade pra
 * uma tela que só é vista de longe, 15s de atraso não importa aqui).
 */
export default function ModoTelaoPage() {
  const { data, reload } = useApiData(() => api.get<TelaoDTO>("/gestao/telao"));
  const [contagem, setContagem] = useState(0);

  useEffect(() => {
    const id = setInterval(reload, REFRESH_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!data?.sessao) return;
    setContagem(data.sessao.segundosParaComecar);
    const id = setInterval(() => setContagem((c) => c - 1), 1000);
    return () => clearInterval(id);
  }, [data?.sessao]);

  const cols = useMemo(() => Math.max(1, ...(data?.bikes.map((b) => b.col) ?? [1])), [data]);
  const minRow = useMemo(() => Math.min(0, ...(data?.bikes.map((b) => b.row) ?? [0])), [data]);

  return (
    <div className="tema-fixo-noite min-h-screen bg-base px-10 py-8 text-texto">
      <div className="mb-8 flex items-center justify-between">
        <Logo width={160} height={74} className="h-16 w-auto" />
        <Link
          href="/gestao"
          className="flex items-center gap-2 rounded-control border border-borda px-4 py-2 text-sm text-texto-suave hover:text-texto"
        >
          <X className="h-4 w-4" aria-hidden /> Sair do Modo Telão
        </Link>
      </div>

      {!data && <Spinner label="Carregando o telão..." />}

      {data && !data.sessao && (
        <div className="flex h-[60vh] flex-col items-center justify-center text-center">
          <BikeIcon className="h-16 w-16 text-texto-suave" aria-hidden />
          <p className="mt-4 text-3xl font-bold">Nenhuma aula de bike agendada no momento</p>
        </div>
      )}

      {data?.sessao && (
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-realce">
              {contagem > 0 ? "Próxima aula começa em" : "Em andamento"}
            </p>
            {contagem > 0 ? (
              <p className="font-display text-8xl text-destaque">{formatarContagem(contagem)}</p>
            ) : (
              <p className="font-display text-6xl text-destaque">Pedalando agora</p>
            )}
            <h1 className="mt-4 text-4xl font-bold">
              {nomeDaAula({ atividade: data.sessao.atividade, horaInicio: data.sessao.horaInicio, tema: data.sessao.tema ?? undefined })}
            </h1>
            <p className="mt-2 text-2xl text-texto-suave">
              {data.sessao.horaInicio} – {data.sessao.horaFim} · Professor(a) {data.sessao.professor}
            </p>
            {data.sessao.playlistUrl && (
              <div className="mt-6 flex items-center gap-3 text-xl text-realce">
                <Music className="h-6 w-6" aria-hidden /> Com playlist especial
              </div>
            )}
          </div>

          <div
            className="grid gap-3"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            role="group"
            aria-label="Mapa da sala"
          >
            {data.bikes.map((bike) => (
              <div
                key={bike.number}
                style={{ gridRow: bike.row - minRow + 1, gridColumn: bike.col }}
                className={
                  "flex aspect-square flex-col items-center justify-center gap-1 rounded-full border text-center transition " +
                  (bike.isProfessorSpot
                    ? "border-aviso/70 bg-roxo text-aviso"
                    : bike.inMaintenance
                      ? "border-transparent bg-raised text-texto-suave"
                      : bike.primeiroNome
                        ? "border-destaque bg-destaque/20 text-texto"
                        : "border-borda bg-base-elevated text-texto-suave")
                }
              >
                {bike.inMaintenance ? (
                  <Wrench className="h-5 w-5" aria-hidden />
                ) : (
                  <BikeIcon className="h-5 w-5" aria-hidden />
                )}
                <span className="px-1 text-xs font-bold leading-tight">
                  {bike.isProfessorSpot ? "Prof." : bike.primeiroNome ?? String(bike.number).padStart(2, "0")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
