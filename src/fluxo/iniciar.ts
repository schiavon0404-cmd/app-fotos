import { start } from 'workflow/api';
import { fluxoProcessarFoto } from './workflow';

// Dispara o processamento de uma foto em segundo plano, sem fazer o funcionário esperar.
export async function iniciarProcessamento(fotoId: string): Promise<void> {
  await start(fluxoProcessarFoto, [fotoId]);
}
