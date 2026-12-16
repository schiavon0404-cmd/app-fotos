import { google } from 'googleapis';
import { Readable } from 'node:stream';
import { escaparConsulta, type ClienteDrive } from './enviar';

const PASTA = 'application/vnd.google-apps.folder';

// Drive compartilhado: a conta de serviço precisa ser membro dele (conta de serviço não tem espaço próprio).
export function criarClienteDriveGoogle(credenciaisJson: string, driveCompartilhadoId: string): ClienteDrive {
  const auth = new google.auth.GoogleAuth({ credentials: JSON.parse(credenciaisJson), scopes: ['https://www.googleapis.com/auth/drive'] });
  const drive = google.drive({ version: 'v3', auth });
  const comum = { supportsAllDrives: true, includeItemsFromAllDrives: true, corpora: 'drive' as const, driveId: driveCompartilhadoId };

  async function listar(q: string, orderBy?: string) {
    const r = await drive.files.list({ ...comum, q, fields: 'files(id)', orderBy, pageSize: 10 });
    return r.data.files ?? [];
  }

  return {
    raizId: driveCompartilhadoId,
    async acharPasta(nome, paiId) {
      const f = await listar(`name='${escaparConsulta(nome)}' and '${paiId}' in parents and mimeType='${PASTA}' and trashed=false`, 'createdTime');
      return f[0]?.id ?? null;
    },
    async criarPasta(nome, paiId) {
      const r = await drive.files.create({ requestBody: { name: nome, mimeType: PASTA, parents: [paiId] }, fields: 'id', supportsAllDrives: true });
      if (!r.data.id) throw new Error('O Drive não devolveu o id da pasta');
      return r.data.id;
    },
    async existeArquivo(nome, paiId) {
      return (await listar(`name='${escaparConsulta(nome)}' and '${paiId}' in parents and trashed=false`)).length > 0;
    },
    async enviarArquivo({ nome, paiId, conteudo, mimeType }) {
      const r = await drive.files.create({
        requestBody: { name: nome, parents: [paiId] },
        media: { mimeType, body: Readable.from(conteudo) },
        fields: 'id',
        supportsAllDrives: true,
      });
      if (!r.data.id) throw new Error('O Drive não devolveu o id do arquivo');
      return r.data.id;
    },
  };
}
