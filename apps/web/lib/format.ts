export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatDateBr(isoDate: string): string {
  const [ano, mes, dia] = isoDate.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

export function formatDateTimeBr(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export function todayIso(): string {
  const now = new Date();
  const sp = new Date(now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const y = sp.getFullYear();
  const m = String(sp.getMonth() + 1).padStart(2, "0");
  const d = String(sp.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const MODALIDADE_LABEL: Record<string, string> = {
  BIKE: "Bike",
  HIIT: "HIIT",
  BOOTCAMP: "Bootcamp",
  GYM: "Gym",
};

/**
 * REDESIGN-2.md item 4: "a aula precisa ter um nome (Power Ride, Energia da
 * manhã...)". O `Activity.name` é sempre genérico ("Bike" — cadastro único
 * por modalidade), e o `tema` da sessão (`ClassSession.theme`) é opcional,
 * só para dias com tema musical especial (Pop Ride, Sertanejo Power...).
 * Para o nome "do dia a dia" de cada horário, usamos este mapa por horário
 * de início — puramente de exibição, sem precisar de outro campo no banco.
 * `nomeDaAula` abaixo decide a prioridade: tema do dia > nome do horário >
 * nome genérico da atividade.
 */
const NOME_AULA_POR_HORARIO: Record<string, string> = {
  "06:00": "Energia da manhã",
  "07:00": "Sunrise Ride",
  "08:00": "Climb & Burn",
  "09:15": "Giro Express",
  "17:00": "Power Ride",
  "18:00": "Sunset Express",
  "19:00": "Beat Ride",
  "19:30": "Night Cycle",
  "20:00": "Sprint Final",
};

export function nomeDaAula(item: { atividade: string; horaInicio: string; tema?: string }): string {
  return item.tema || NOME_AULA_POR_HORARIO[item.horaInicio] || item.atividade;
}

export const STATUS_RESERVA_LABEL: Record<string, string> = {
  RESERVADA: "Reservada",
  CANCELADA: "Cancelada",
  PRESENTE: "Presente",
  FALTA: "Falta",
  FALTA_JUSTIFICADA: "Falta justificada",
  LISTA_ESPERA: "Lista de espera",
};

export const STATUS_AULA_LABEL: Record<string, string> = {
  ABERTA: "Disponível",
  LOTADA: "Lotada",
  FINALIZADA: "Finalizada",
  CANCELADA: "Cancelada",
};
