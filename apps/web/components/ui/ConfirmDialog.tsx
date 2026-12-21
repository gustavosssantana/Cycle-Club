"use client";

import { useState } from "react";
import { Button } from "./Button";
import { useToast } from "./Toast";
import { ApiError } from "../../lib/api";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  /** Toast mostrado quando `onConfirm` termina sem erro — padroniza a confirmação de toda ação deste tipo (MELHORIAS.md Fase 3). */
  successMessage?: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

/**
 * Modal de confirmação para ações destrutivas (cancelar reserva, desativar
 * cupom etc). Também é o único lugar que precisa tratar erro de `onConfirm`:
 * antes, uma falha aqui virava uma promise rejeitada sem dono — o modal
 * nunca fechava e nada era mostrado. Agora qualquer erro vira um toast e o
 * modal continua aberto, pra dar pro usuário tentar de novo ou cancelar.
 */
export function ConfirmDialog({ open, title, description, confirmLabel = "Confirmar", successMessage, danger, onConfirm, onClose }: ConfirmDialogProps) {
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  if (!open) return null;

  async function handleConfirm() {
    setLoading(true);
    try {
      await onConfirm();
      onClose();
      if (successMessage) toast.show(successMessage, "sucesso");
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Não foi possível concluir a ação.", "erro");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-card border border-borda bg-raised p-6">
        <h3 className="text-lg font-bold text-texto">{title}</h3>
        {description && <p className="mt-2 text-sm text-texto-suave">{description}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button variant={danger ? "danger" : "primary"} size="sm" onClick={handleConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Hook simples para controlar um ConfirmDialog sem precisar de estado espalhado na página. */
export function useConfirm() {
  const [state, setState] = useState<{ open: boolean; props: Omit<ConfirmDialogProps, "open" | "onClose"> } | null>(null);

  function confirm(props: Omit<ConfirmDialogProps, "open" | "onClose">) {
    setState({ open: true, props });
  }

  const dialog = state ? <ConfirmDialog {...state.props} open={state.open} onClose={() => setState(null)} /> : null;

  return { confirm, dialog };
}
