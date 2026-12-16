import { describe, it, expect } from 'vitest';
import { processarFoto, type DepsProcessar, type Foto } from '@/fluxo/processarFoto';

const foto = (sobre: Partial<Foto> = {}): Foto => ({
  id: 'f1', produtoId: 'p1', ordem: 2, posicao: 'costas', versao: 1, status: 'pendente',
  driveId: null, driveOriginalId: null, caminhoOriginal: 'p1/02-v1.jpg',
  produto: { codigo: '45821', cor: 'Azul', tipo: 'roupa' },
  ...sobre,
});

function deps(f: Foto | null, sobre: Partial<DepsProcessar> = {}, reservado = true) {
  const log: string[] = [];
  const estado: Record<string, unknown> = {};
  const d: DepsProcessar = {
    esperaMs: 0,
    carregar: async () => f,
    reservar: async (_id, versao) => { log.push(`reservar:v${versao}`); return reservado; },
    baixarOriginal: async () => Buffer.from('original'),
    atualizar: async (_id, c) => { Object.assign(estado, c); log.push(`atualizar:${JSON.stringify(c)}`); },
    enviarDrive: async (p) => { log.push(`drive:${p.pasta}/${p.subpasta}/${p.nome}`); return { driveId: `d-${p.subpasta}` }; },
    apagarTemporario: async (c) => { log.push(`apagar:${c.join(',')}`); },
    tratar: async () => ({ pronta: true, final: Buffer.from('final') }),
    ...sobre,
  };
  return { d, log, estado };
}

describe('processarFoto', () => {
  it('foto pendente termina pronta, com original e final no Drive e temporário apagado', async () => {
    const { d, log, estado } = deps(foto());
    await processarFoto('f1', d);
    expect(log).toContain('drive:45821_AZUL/final/45821_AZUL_02-costas.jpg');
    expect(log).toContain('drive:45821_AZUL/original/45821_AZUL_02-costas.jpg');
    expect(estado.status).toBe('pronta');
    expect(estado.driveId).toBe('d-final');
    expect(estado.driveOriginalId).toBe('d-original');
    expect(log[log.length - 1]).toBe('apagar:p1/02-v1.jpg');
  });
  it('reserva a foto (atômico) antes de começar', async () => {
    const { d, log } = deps(foto({ versao: 2 }));
    await processarFoto('f1', d);
    expect(log[0]).toBe('reservar:v2');
  });
  it('se outro fluxo já pegou a foto, não faz nada (sem IA, sem Drive, sem gastar)', async () => {
    let tratou = false;
    const { d, log } = deps(foto(), { tratar: async () => { tratou = true; return { pronta: true, final: Buffer.from('x') }; } }, false);
    await processarFoto('f1', d);
    expect(tratou).toBe(false);
    expect(log).toEqual(['reservar:v1']);
  });
  it('o erro mostrado na tela não vaza detalhe interno (só o rótulo da etapa)', async () => {
    const { d, estado } = deps(foto(), { enviarDrive: async () => { throw new Error('token ya29.SECRETO inválido'); } });
    await expect(processarFoto('f1', d)).rejects.toThrow(/Drive/);
    expect(String(estado.observacao)).not.toContain('SECRETO');
  });
  it('erro fora de uma etapa (ex.: banco) também vira frase fixa na tela', async () => {
    const { d, estado } = deps(foto(), { atualizar: async (_i, c) => { if (c.driveId) throw new Error('conexão postgres://u:senha@h'); Object.assign(estado0, c); } });
    const estado0: Record<string, unknown> = {};
    await expect(processarFoto('f1', d)).rejects.toThrow();
    expect(String(estado0.observacao)).not.toContain('senha');
  });
  it('falha temporária do Drive é repetida e a foto termina pronta', async () => {
    let n = 0;
    const { d, estado } = deps(foto(), {
      enviarDrive: async (p) => { if (p.subpasta === 'final' && ++n < 3) throw new Error('503'); return { driveId: `d-${p.subpasta}` }; },
    });
    await processarFoto('f1', d);
    expect(n).toBe(3);
    expect(estado.status).toBe('pronta');
  });
  it('falha que não passa vira "revisar", mantém o temporário e avisa o erro', async () => {
    const { d, log, estado } = deps(foto(), { enviarDrive: async () => { throw new Error('403'); } });
    await expect(processarFoto('f1', d)).rejects.toThrow(/Drive/);
    expect(estado.status).toBe('revisar');
    expect(String(estado.observacao)).toMatch(/Drive/);
    expect(log.some((l) => l.startsWith('apagar'))).toBe(false);
  });
  it('foto já pronta não é processada de novo', async () => {
    const { d, log } = deps(foto({ status: 'pronta' }));
    await processarFoto('f1', d);
    expect(log).toEqual([]);
  });
  it('se o final já foi enviado antes de uma queda, não envia de novo', async () => {
    const { d, log } = deps(foto({ driveId: 'ja-existe' }));
    await processarFoto('f1', d);
    expect(log.some((l) => l.includes('/final/'))).toBe(false);
    expect(log.some((l) => l.includes('/original/'))).toBe(true);
  });
  it('foto que não existe lança erro claro', async () => {
    const { d } = deps(null);
    await expect(processarFoto('zzz', d)).rejects.toThrow(/não encontrada/i);
  });
  it('quando o tratamento pede revisão, não envia o final e guarda o motivo', async () => {
    const { d, log, estado } = deps(foto(), { tratar: async () => ({ pronta: false, observacao: 'cor mudou', candidata: Buffer.from('x') }) });
    await processarFoto('f1', d);
    expect(estado.status).toBe('revisar');
    expect(estado.observacao).toBe('cor mudou');
    expect(log.some((l) => l.includes('/final/'))).toBe(false);
    expect(log.some((l) => l.startsWith('apagar'))).toBe(false);
  });
  it('em revisão, a original vai para a pasta original do Drive e nunca para final', async () => {
    const { d, log, estado } = deps(foto(), { tratar: async () => ({ pronta: false, observacao: 'x', custoUsd: 0.3 }) });
    await processarFoto('f1', d);
    expect(log).toContain('drive:45821_AZUL/original/45821_AZUL_02-costas.jpg');
    expect(estado.driveOriginalId).toBe('d-original');
    expect(estado.custoUsd).toBe(0.3);
  });
  it('em revisão, se a original já está no Drive, não envia de novo', async () => {
    const { d, log } = deps(foto({ driveOriginalId: 'ja' }), { tratar: async () => ({ pronta: false, observacao: 'x' }) });
    await processarFoto('f1', d);
    expect(log.some((l) => l.startsWith('drive:'))).toBe(false);
  });
  it('foto adiada (limite diário) volta a pendente, sem ir ao Drive e sem virar revisão', async () => {
    const { d, log, estado } = deps(foto(), { tratar: async () => ({ pronta: false, adiar: true, observacao: 'limite diário' }) });
    await processarFoto('f1', d);
    expect(estado.status).toBe('pendente');
    expect(estado.observacao).toBe('limite diário');
    expect(log.some((l) => l.startsWith('drive:') || l.startsWith('apagar'))).toBe(false);
  });
  it('a versão da foto vai junto para o Drive (v2 entra como _v2)', async () => {
    const vistos: number[] = [];
    const { d } = deps(foto({ versao: 2 }), { enviarDrive: async (p) => { vistos.push(p.versao); return { driveId: 'x' }; } });
    await processarFoto('f1', d);
    expect(vistos).toEqual([2, 2]);
  });
});
