"use client";

import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { api, ApiError, triggerBlobDownload } from "../../lib/api";
import { Button } from "../ui/Button";
import { Alert } from "../ui/Feedback";

export function ExportButton({ path, filename, label = "Exportar Excel" }: { path: string; filename: string; label?: string }) {
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setErro(null);
    try {
      const blob = await api.download(path);
      triggerBlobDownload(blob, filename);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível exportar o relatório.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button variant="secondary" size="sm" loading={loading} onClick={handleClick}>
        <FileSpreadsheet className="h-4 w-4" aria-hidden /> {label}
      </Button>
      {erro && <Alert tone="perigo">{erro}</Alert>}
    </div>
  );
}
