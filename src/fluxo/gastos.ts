import type { SupabaseClient } from '@supabase/supabase-js';
import { inicioDoDiaBrasil } from '@/regras/dia';

// Reserva o gasto ANTES de chamar a OpenAI, de forma atômica no banco (um de cada vez).
// Devolve false se o limite diário não comporta. Falha na chamada depois da reserva não devolve o valor:
// a OpenAI pode ter cobrado mesmo assim, então é melhor contar a mais do que a menos.
export async function reservarGasto(admin: SupabaseClient, fotoId: string | null, usd: number, limiteUsd: number): Promise<boolean> {
  if (usd <= 0) return true;
  const { data, error } = await admin.rpc('reservar_gasto', {
    p_foto: fotoId, p_usd: usd, p_limite: limiteUsd, p_inicio: inicioDoDiaBrasil().toISOString(),
  });
  if (error) throw new Error(error.message);
  return data === true;
}

// Limite de chamadas por pessoa numa janela de tempo. Devolve false quando passou do limite.
export async function dentroDoLimiteDeUso(admin: SupabaseClient, usuarioId: string, max: number, janelaSeg: number): Promise<boolean> {
  const { data, error } = await admin.rpc('limitar_uso', { p_user: usuarioId, p_max: max, p_janela_seg: janelaSeg });
  if (error) throw new Error(error.message);
  return data === true;
}
