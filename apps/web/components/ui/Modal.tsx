"use client";

import { X } from "lucide-react";

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-card border border-borda bg-raised p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-texto">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="flex min-h-touch min-w-touch items-center justify-center rounded-control text-texto-suave hover:text-texto"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
