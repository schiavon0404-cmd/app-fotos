// O "dia" do limite de gasto é o dia de Brasília (UTC-3, sem horário de verão).
const DESLOCAMENTO_MS = 3 * 60 * 60 * 1000;

export function inicioDoDiaBrasil(agora: Date = new Date()): Date {
  const local = new Date(agora.getTime() - DESLOCAMENTO_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + DESLOCAMENTO_MS);
}
