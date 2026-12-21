"use client";

import { useState } from "react";
import { Input } from "./Input";

/**
 * REDESIGN-2.md, auditoria item 8: `<input type="date">` nativo mostra o
 * formato do SO/navegador (ex.: "mm/dd/yyyy" em inglês) — não dá pra forçar
 * via HTML/CSS, o navegador decide sozinho pela localidade do sistema, não
 * pelo `lang` da página. Em vez de lutar contra isso, um campo de texto
 * mascarado sempre em dd/mm/aaaa, convertido pra ISO (`yyyy-mm-dd`, o que a
 * API espera) só quando os 8 dígitos estão completos.
 */
export function DateFieldBr({
  value,
  onChange,
  required,
}: {
  /** Valor em ISO (`yyyy-mm-dd`) ou vazio — mesmo formato que o resto do form usa. */
  value: string;
  onChange: (isoOuVazio: string) => void;
  required?: boolean;
}) {
  const [texto, setTexto] = useState(() => (value ? isoParaBr(value) : ""));

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const digitos = e.target.value.replace(/\D/g, "").slice(0, 8);
    let formatado = digitos;
    if (digitos.length > 4) formatado = `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
    else if (digitos.length > 2) formatado = `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
    setTexto(formatado);

    if (digitos.length === 8) {
      const dia = Number(digitos.slice(0, 2));
      const mes = Number(digitos.slice(2, 4));
      const ano = Number(digitos.slice(4));
      const valido = mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31 && ano >= 1900 && ano <= new Date().getFullYear();
      onChange(valido ? `${digitos.slice(4)}-${digitos.slice(2, 4)}-${digitos.slice(0, 2)}` : "");
    } else {
      onChange("");
    }
  }

  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="bday"
      placeholder="dd/mm/aaaa"
      value={texto}
      onChange={handleChange}
      maxLength={10}
      required={required}
    />
  );
}

function isoParaBr(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : "";
}
