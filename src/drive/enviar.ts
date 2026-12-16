export const PASTA_RAIZ = 'Fotos Marketplace';

// Contrato do Drive. Os testes usam uma versão falsa; em produção é o Google Drive (google.ts).
export interface ClienteDrive {
  /** Id da pasta raiz (o Drive compartilhado da Zuazen). */
  raizId: string;
  /** Devolve o id da pasta mais antiga com esse nome, ou null. */
  acharPasta(nome: string, paiId: string): Promise<string | null>;
  criarPasta(nome: string, paiId: string): Promise<string>;
  existeArquivo(nome: string, paiId: string): Promise<boolean>;
  enviarArquivo(p: { nome: string; paiId: string; conteudo: Buffer; mimeType: string }): Promise<string>;
}

export type EnvioDrive = {
  pasta: string; // ex.: 45821_AZUL
  subpasta: 'final' | 'original';
  nome: string; // ex.: 45821_AZUL_02-costas.jpg
  arquivo: Buffer;
  versao: number;
};

export function escaparConsulta(texto: string): string {
  return texto.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

const nomeSeguro = (n: string) => !!n && !/[\\/]/.test(n) && n !== '.' && n !== '..' && !n.includes('..');

// Acha a pasta; se não existir, cria e busca de novo. Se duas pessoas criarem ao mesmo tempo,
// todo mundo passa a usar a mais antiga.
async function garantirPasta(d: ClienteDrive, nome: string, paiId: string): Promise<string> {
  const achada = await d.acharPasta(nome, paiId);
  if (achada) return achada;
  await d.criarPasta(nome, paiId);
  return (await d.acharPasta(nome, paiId)) as string;
}

function comVersao(nome: string, versao: number): string {
  if (versao <= 1) return nome;
  return nome.replace(/(\.[^.]+)$/, `_v${versao}$1`);
}

export async function enviarParaDrive(p: EnvioDrive, d: ClienteDrive): Promise<{ driveId: string }> {
  if (!nomeSeguro(p.nome) || !nomeSeguro(p.pasta)) throw new Error('Nome de arquivo ou pasta inválido para o Drive');
  try {
    const raiz = await garantirPasta(d, PASTA_RAIZ, d.raizId);
    const pastaProduto = await garantirPasta(d, p.pasta, raiz);
    const destino = await garantirPasta(d, p.subpasta, pastaProduto);

    // Nunca sobrescreve: se o nome já existe, grava como _v2, _v3...
    let versao = Math.max(1, p.versao);
    let nome = comVersao(p.nome, versao);
    while (await d.existeArquivo(nome, destino)) nome = comVersao(p.nome, ++versao);

    const driveId = await d.enviarArquivo({ nome, paiId: destino, conteudo: p.arquivo, mimeType: 'image/jpeg' });
    return { driveId };
  } catch (e) {
    throw new Error(`Não consegui enviar a foto ao Drive: ${(e as Error).message}`);
  }
}
