import { describe, it, expect } from 'vitest';
import { enviarParaDrive, escaparConsulta, type ClienteDrive } from '@/drive/enviar';

type No = { id: string; nome: string; pai: string; pasta: boolean; criadoEm: number; conteudo?: Buffer };

function driveFalso(sobre: Partial<ClienteDrive> = {}) {
  const nos: No[] = [];
  let n = 0;
  const chamadas = { criarPasta: 0, enviar: 0 };
  const d: ClienteDrive = {
    raizId: 'RAIZ',
    acharPasta: async (nome, pai) => nos.filter((x) => x.pasta && x.nome === nome && x.pai === pai).sort((a, b) => a.criadoEm - b.criadoEm)[0]?.id ?? null,
    criarPasta: async (nome, pai) => { chamadas.criarPasta++; const id = `P${++n}`; nos.push({ id, nome, pai, pasta: true, criadoEm: n }); return id; },
    existeArquivo: async (nome, pai) => nos.some((x) => !x.pasta && x.nome === nome && x.pai === pai),
    enviarArquivo: async ({ nome, paiId, conteudo }) => { chamadas.enviar++; const id = `F${++n}`; nos.push({ id, nome, pai: paiId, pasta: false, criadoEm: n, conteudo }); return id; },
    ...sobre,
  };
  const caminho = (id: string): string => { const x = nos.find((y) => y.id === id)!; return x.pai === 'RAIZ' ? x.nome : `${caminho(x.pai)}/${x.nome}`; };
  return { d, nos, chamadas, caminho };
}
const base = { pasta: '45821_AZUL', subpasta: 'final' as const, nome: '45821_AZUL_02-costas.jpg', arquivo: Buffer.from('img'), versao: 1 };

describe('enviarParaDrive', () => {
  it('cria Fotos Marketplace / pasta / final e grava o arquivo', async () => {
    const { d, caminho } = driveFalso();
    const r = await enviarParaDrive(base, d);
    expect(caminho(r.driveId)).toBe('Fotos Marketplace/45821_AZUL/final/45821_AZUL_02-costas.jpg');
  });
  it('segundo envio com o mesmo nome vira _v2 e o terceiro _v3, sem sobrescrever', async () => {
    const { d, caminho } = driveFalso();
    await enviarParaDrive(base, d);
    const r2 = await enviarParaDrive(base, d);
    const r3 = await enviarParaDrive(base, d);
    expect(caminho(r2.driveId)).toMatch(/45821_AZUL_02-costas_v2\.jpg$/);
    expect(caminho(r3.driveId)).toMatch(/45821_AZUL_02-costas_v3\.jpg$/);
  });
  it('quando a foto é da versão 2, já entra com _v2', async () => {
    const { d, caminho } = driveFalso();
    const r = await enviarParaDrive({ ...base, versao: 2 }, d);
    expect(caminho(r.driveId)).toMatch(/_v2\.jpg$/);
  });
  it('reaproveita as pastas em vez de criar de novo', async () => {
    const { d, chamadas } = driveFalso();
    await enviarParaDrive(base, d);
    await enviarParaDrive({ ...base, nome: '45821_AZUL_03-detalhe.jpg' }, d);
    expect(chamadas.criarPasta).toBe(3); // Fotos Marketplace, 45821_AZUL, final
  });
  it('original e final ficam em subpastas separadas da mesma pasta do produto', async () => {
    const { d, caminho } = driveFalso();
    const a = await enviarParaDrive(base, d);
    const b = await enviarParaDrive({ ...base, subpasta: 'original' }, d);
    expect(caminho(a.driveId)).toContain('45821_AZUL/final/');
    expect(caminho(b.driveId)).toContain('45821_AZUL/original/');
  });
  it('se duas pastas iguais forem criadas ao mesmo tempo, todos os arquivos vão para a mais antiga', async () => {
    const { d, nos } = driveFalso();
    await Promise.all([enviarParaDrive(base, d), enviarParaDrive({ ...base, nome: 'outra.jpg' }, d)]);
    const pais = new Set(nos.filter((x) => !x.pasta).map((x) => x.pai));
    expect(pais.size).toBe(1);
  });
  it('erro do Drive sobe com mensagem clara em português', async () => {
    const { d } = driveFalso({ enviarArquivo: async () => { throw new Error('403 insufficientPermissions'); } });
    await expect(enviarParaDrive(base, d)).rejects.toThrow(/Não consegui enviar a foto ao Drive/);
  });
  it('recusa nome de arquivo ou pasta com barra', async () => {
    const { d } = driveFalso();
    await expect(enviarParaDrive({ ...base, nome: '../x.jpg' }, d)).rejects.toThrow(/nome/i);
    await expect(enviarParaDrive({ ...base, pasta: 'a/b' }, d)).rejects.toThrow(/nome/i);
  });
});

describe('escaparConsulta', () => {
  it('escapa aspas simples e barras para a busca do Drive', () => {
    expect(escaparConsulta("a'b\\c")).toBe("a\\'b\\\\c");
  });
});
