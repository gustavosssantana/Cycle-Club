import { Badge } from "./Feedback";

type Tone = "neutral" | "sucesso" | "aviso" | "perigo";

/**
 * Infere o tom pelo texto do status (em portugues) para nao precisar
 * declarar o tom em cada tela: "Disponivel", "Confirmada", "Pago" etc. sao
 * sempre positivos; "Lotada", "Pendente", "Aguardando" sao alerta;
 * "Falta", "Cancelada", "Em atraso" sao negativos. `tone` pode ser
 * informado explicitamente para os casos que fogem do padrao.
 */
const TONE_BY_KEYWORD: Array<[RegExp, Tone]> = [
  [/falta|cancelad|recusad|inativ|sumid|n[ãa]o renovou|manuten[çc][ãa]o|atrasad|em atraso|bloquead/i, "perigo"],
  [/lotad|pendente|aguardando|agendou|a vencer|proposto/i, "aviso"],
  [
    /dispon[íi]vel|ativ|confirmad|aprovad|pago|presente|comprou|compareceu|enviado|sucesso|liberad/i,
    "sucesso",
  ],
];

function inferTone(status: string): Tone {
  for (const [pattern, tone] of TONE_BY_KEYWORD) {
    if (pattern.test(status)) return tone;
  }
  return "neutral";
}

export function StatusBadge({ status, tone }: { status: string; tone?: Tone }) {
  return <Badge tone={tone ?? inferTone(status)}>{status}</Badge>;
}
