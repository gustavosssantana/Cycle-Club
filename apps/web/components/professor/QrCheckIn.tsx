"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, QrCode, X } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { Button } from "../ui/Button";
import { Field, Input } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { useToast } from "../ui/Toast";

/**
 * REDESIGN-4.md item 5(b): check-in por QR no tablet do professor —
 * alternativa ao toque manual na lista. A câmera é só uma forma mais rápida
 * de "digitar" o código: por isso o campo manual sempre fica disponível
 * (tablets sem câmera liberada, luz ruim, ou simplesmente o professor
 * preferir digitar o código que o aluno dita em voz alta).
 */
export function QrCheckIn({ sessionId, onCheckIn }: { sessionId: string; onCheckIn: (nome: string, marco: number | null) => void }) {
  const [open, setOpen] = useState(false);
  const [codigoManual, setCodigoManual] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [erroCamera, setErroCamera] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const toast = useToast();

  async function enviarCodigo(codigo: string) {
    if (!codigo.trim() || enviando) return;
    setEnviando(true);
    try {
      const resultado = await api.post<{ nome: string; marco: number | null }>(`/professor/turmas/${sessionId}/checkin-qr`, {
        codigo: codigo.trim(),
      });
      toast.show(`✓ Check-in de ${resultado.nome} confirmado!`, "sucesso");
      onCheckIn(resultado.nome, resultado.marco);
      setCodigoManual("");
      setOpen(false);
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Não foi possível fazer o check-in.", "erro");
    } finally {
      setEnviando(false);
    }
  }

  function pararCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraAtiva(false);
  }

  async function iniciarCamera() {
    setErroCamera(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraAtiva(true);
    } catch {
      setErroCamera("Não foi possível acessar a câmera. Digite o código manualmente abaixo.");
    }
  }

  useEffect(() => {
    if (!cameraAtiva) return;
    let ativo = true;
    const tick = () => {
      if (!ativo) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const resultado = jsQR(imageData.data, imageData.width, imageData.height);
          if (resultado?.data) {
            pararCamera();
            enviarCodigo(resultado.data);
            return;
          }
        }
      }
      requestAnimationFrame(tick);
    };
    const raf = requestAnimationFrame(tick);
    return () => {
      ativo = false;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraAtiva]);

  useEffect(() => () => pararCamera(), []);

  function fechar() {
    pararCamera();
    setCodigoManual("");
    setErroCamera(null);
    setOpen(false);
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <QrCode className="h-4 w-4" aria-hidden /> Check-in por QR
      </Button>

      <Modal open={open} title="Check-in por QR" onClose={fechar}>
        <div className="flex flex-col gap-4">
          {cameraAtiva ? (
            <div className="relative overflow-hidden rounded-control border border-borda bg-black">
              {/* eslint-disable-next-line jsx-a11y/media-has-caption -- feed ao vivo da câmera, sem áudio */}
              <video ref={videoRef} className="aspect-square w-full object-cover" muted playsInline />
              <canvas ref={canvasRef} className="hidden" />
              <button
                type="button"
                onClick={pararCamera}
                aria-label="Parar câmera"
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ) : (
            <Button variant="secondary" onClick={iniciarCamera} className="w-full justify-center">
              <Camera className="h-4 w-4" aria-hidden /> Abrir câmera e escanear
            </Button>
          )}
          {erroCamera && <p className="text-xs text-perigo">{erroCamera}</p>}

          <div className="flex items-center gap-2 text-xs text-texto-suave">
            <span className="h-px flex-1 bg-borda" /> ou digite o código <span className="h-px flex-1 bg-borda" />
          </div>

          <Field label="Código da carteirinha">
            <Input
              value={codigoManual}
              onChange={(e) => setCodigoManual(e.target.value)}
              placeholder="Peça pro aluno ditar o código abaixo do QR"
              onKeyDown={(e) => {
                if (e.key === "Enter") enviarCodigo(codigoManual);
              }}
            />
          </Field>
          <Button onClick={() => enviarCodigo(codigoManual)} loading={enviando} disabled={!codigoManual.trim()}>
            Confirmar check-in
          </Button>
        </div>
      </Modal>
    </>
  );
}
