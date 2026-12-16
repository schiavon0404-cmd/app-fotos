import { depsReais } from './depsProcessar';
import { processarFoto } from './processarFoto';

// Fluxo durável (Vercel Workflow): se o servidor cair no meio, retoma de onde parou.
export async function fluxoProcessarFoto(fotoId: string) {
  'use workflow';
  await passoProcessar(fotoId);
}

async function passoProcessar(fotoId: string) {
  'use step';
  await processarFoto(fotoId, depsReais());
}
passoProcessar.maxRetries = 2;
