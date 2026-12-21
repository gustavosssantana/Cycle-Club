"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Bike, Clock, Flame, Share2, Sparkles } from "lucide-react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Spinner, ErrorState } from "../../../components/ui/Feedback";
import { Button } from "../../../components/ui/Button";

interface MeuMesDTO {
  nome: string;
  mesReferencia: string;
  aulas: number;
  minutos: number;
  kmEstimado: number;
  bikeFavorita: number | null;
  horarioFavorito: string | null;
  professorFavorito: string | null;
  sequenciaSemanas: number;
}

const SLIDE_MS = 4500;

/**
 * REDESIGN-4.md item 5(a): "Meu mês no Cycle" — retrospectiva estilo
 * Instagram Stories, só com dado que já existe no banco (sem chamada extra
 * ao EVO). Segmentos no topo avançam sozinhos (como stories de verdade);
 * tocar nos lados também avança/volta, pra quem não quer esperar.
 */
export default function MeuMesPage() {
  const { data, loading, error } = useApiData(() => api.get<MeuMesDTO>("/aluno/meu-mes"));
  const [slide, setSlide] = useState(0);
  const [progresso, setProgresso] = useState(0);
  const [gerando, setGerando] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const mesLabel = useMemo(() => {
    if (!data) return "";
    const [ano, mes] = data.mesReferencia.split("-").map(Number);
    return format(new Date(ano, mes - 1, 1), "MMMM 'de' yyyy", { locale: ptBR });
  }, [data]);

  const slides = useMemo(() => {
    if (!data) return [];
    const itens = [
      {
        titulo: `Em ${mesLabel}, você pedalou`,
        destaque: `${data.aulas}`,
        legenda: data.aulas === 1 ? "aula" : "aulas",
        icon: Bike,
      },
      {
        titulo: "No total, foram",
        destaque: `${data.kmEstimado} km`,
        legenda: `em ${data.minutos} minutos de pedal`,
        icon: Sparkles,
      },
    ];
    if (data.bikeFavorita != null) {
      itens.push({
        titulo: "Sua bike da vez",
        destaque: `#${String(data.bikeFavorita).padStart(2, "0")}`,
        legenda: "foi a mais escolhida do mês",
        icon: Bike,
      });
    }
    if (data.horarioFavorito) {
      itens.push({
        titulo: "Seu horário preferido",
        destaque: data.horarioFavorito,
        legenda: data.professorFavorito ? `com Professor(a) ${data.professorFavorito}` : "",
        icon: Clock,
      });
    }
    if (data.sequenciaSemanas > 0) {
      itens.push({
        titulo: "E olha só",
        destaque: `${data.sequenciaSemanas}`,
        legenda: `semana${data.sequenciaSemanas === 1 ? "" : "s"} seguida${data.sequenciaSemanas === 1 ? "" : "s"} pedalando 🔥`,
        icon: Flame,
      });
    }
    return itens;
  }, [data, mesLabel]);

  useEffect(() => {
    if (slides.length === 0) return;
    setProgresso(0);
    const inicio = Date.now();
    const id = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - inicio) / SLIDE_MS) * 100);
      setProgresso(pct);
      if (pct >= 100) {
        setSlide((s) => (s + 1 < slides.length ? s + 1 : s));
      }
    }, 60);
    return () => clearInterval(id);
  }, [slide, slides.length]);

  function irPara(delta: number) {
    setSlide((s) => Math.max(0, Math.min(slides.length - 1, s + delta)));
  }

  async function gerarImagem() {
    if (!data || !canvasRef.current) return;
    setGerando(true);
    try {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d")!;
      canvas.width = 1080;
      canvas.height = 1920;

      const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
      grad.addColorStop(0, "#161420");
      grad.addColorStop(1, "#2a0f2e");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      ctx.fillStyle = "#ECED16";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText("CYCLE CLUB OVERALL", 80, 140);

      ctx.fillStyle = "#EC0A67";
      ctx.font = "bold 56px sans-serif";
      ctx.fillText(`Meu mês — ${mesLabel}`, 80, 230);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 220px sans-serif";
      ctx.fillText(`${data.aulas}`, 80, 520);
      ctx.font = "bold 60px sans-serif";
      ctx.fillText(data.aulas === 1 ? "aula pedalada" : "aulas pedaladas", 80, 600);

      const linhas = [
        `${data.kmEstimado} km em ${data.minutos} min`,
        data.bikeFavorita != null ? `Bike favorita: #${String(data.bikeFavorita).padStart(2, "0")}` : null,
        data.horarioFavorito ? `Horário favorito: ${data.horarioFavorito}` : null,
        data.professorFavorito ? `Professor(a): ${data.professorFavorito}` : null,
        data.sequenciaSemanas > 0 ? `${data.sequenciaSemanas} semana(s) seguida(s) pedalando 🔥` : null,
      ].filter(Boolean) as string[];

      ctx.font = "44px sans-serif";
      linhas.forEach((linha, i) => {
        ctx.fillStyle = "#D9D2E3";
        ctx.fillText(linha, 80, 760 + i * 90);
      });

      ctx.fillStyle = "#ECED16";
      ctx.font = "bold 40px sans-serif";
      ctx.fillText(`${data.nome.split(" ")[0]} · cycleclub.com.br`, 80, 1840);

      await new Promise<void>((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `meu-mes-cycle-club-${data.mesReferencia}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
          }
          resolve();
        }, "image/png");
      });
    } finally {
      setGerando(false);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} />;
  if (!data || slides.length === 0) return null;

  const atual = slides[slide];
  const Icon = atual.icon;

  return (
    <div>
      <PageHeader eyebrow="Sua evolução, em forma de resumo" title="Meu mês no Cycle" description="Toque nos lados pra navegar." />

      <div className="mx-auto max-w-sm overflow-hidden rounded-card border border-borda">
        <div
          className="tema-fixo-noite relative isolate flex aspect-[9/16] flex-col justify-center overflow-hidden bg-gradient-to-br from-[#2a0f2e] via-base to-[#161420] px-8 text-center"
          role="group"
          aria-label={`Meu mês no Cycle, slide ${slide + 1} de ${slides.length}`}
        >
          <div className="absolute inset-x-3 top-3 flex gap-1.5">
            {slides.map((_, i) => (
              <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full bg-white"
                  style={{ width: `${i < slide ? 100 : i === slide ? progresso : 0}%` }}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            aria-label="Slide anterior"
            onClick={() => irPara(-1)}
            className="absolute inset-y-0 left-0 w-1/3"
          />
          <button
            type="button"
            aria-label="Próximo slide"
            onClick={() => irPara(1)}
            className="absolute inset-y-0 right-0 w-1/3"
          />

          <Icon className="mx-auto mb-6 h-14 w-14 text-realce motion-safe:animate-fade-up-in" aria-hidden />
          <p className="text-sm font-bold uppercase tracking-[0.15em] text-texto-suave motion-safe:animate-fade-up-in">
            {atual.titulo}
          </p>
          <p className="mt-3 font-display text-6xl text-destaque motion-safe:animate-fade-up-in">{atual.destaque}</p>
          {atual.legenda && <p className="mt-2 text-lg text-texto motion-safe:animate-fade-up-in">{atual.legenda}</p>}
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" aria-hidden />

      <div className="mx-auto mt-6 flex max-w-sm flex-col gap-3">
        <Button onClick={gerarImagem} loading={gerando} className="w-full justify-center">
          <Share2 className="h-4 w-4" aria-hidden /> Gerar imagem pra compartilhar
        </Button>
        <Link href="/aluno" className="text-center text-sm text-texto-suave underline underline-offset-2">
          Voltar pra agenda
        </Link>
      </div>
    </div>
  );
}
