import { criarClienteDriveGoogle } from '@/drive/google';
import type { ClienteDrive } from '@/drive/enviar';

let memo: ClienteDrive | null = null;

// Cliente do Drive compartilhado, lido do ambiente do servidor só na hora de usar.
export function driveReal(): ClienteDrive {
  if (!memo) {
    const cred = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
    const raiz = process.env.DRIVE_COMPARTILHADO_ID;
    if (!cred || !raiz) throw new Error('Drive não configurado no servidor');
    memo = criarClienteDriveGoogle(cred, raiz);
  }
  return memo;
}
