import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { tratarFoto, type OpcoesIA } from '@/fluxo/tratar';
import type { ClienteIA } from '@/ia/cliente';
import type { Foto } from '@/fluxo/processarFoto';

const foto = (tipo: 'roupa' | 'calcado', posicao: Foto['posicao'], motivoRefazer?: string): Foto => ({
  id: 'f', produtoId: 'p', ordem: 2, posicao, versao: 1, status: 'processando',
  driveId: null, driveOriginalId: null, caminhoOriginal: 'x',
  produto: { codigo: '1', cor: 'AZUL', tipo },
  motivoRefazer,
});
const img = (corpo: string) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="#f0f0f0"/>${corpo}</svg>`)).jpeg({ quality: 95 }).toBuffer();
const TENIS = '<ellipse cx="800" cy="600" rx="500" ry="220" fill="#8b1a1a"/>';

describe('tratarFoto', () => {
  it('calçado com recorte confiável sai pronto, 1200x1200, sem passar pela IA', async () => {
    const r = await tratarFoto(foto('calcado', 'lateral'), await img(TENIS));
    expect(r.pronta).toBe(true);
    if (r.pronta) {
      const m = await sharp(r.final).metadata();
      expect([m.width, m.height]).toEqual([1200, 1200]);
      expect(r.custoUsd ?? 0).toBe(0);
    }
  });
  it('calçado sem recorte confiável vai para revisão humana, com a candidata padronizada', async () => {
    const r = await tratarFoto(foto('calcado', 'lateral'), await img(''));
    expect(r.pronta).toBe(false);
    if (!r.pronta) {
      expect(r.observacao).toMatch(/recorte/i);
      expect(r.candidata).toBeDefined();
    }
  });
  it('foto da etiqueta do calçado só é padronizada, sem recorte', async () => {
    const r = await tratarFoto(foto('calcado', 'etiqueta'), await img(''));
    expect(r.pronta).toBe(true);
  });
  it('roupa sem IA configurada falha em vez de sair sem ajuste', async () => {
    await expect(tratarFoto(foto('roupa', 'frente'), await img(TENIS))).rejects.toThrow(/IA/);
  });
  it('foto da etiqueta de roupa só é padronizada, sem chamar a IA', async () => {
    const { ia, chamadas } = montarIa();
    const r = await tratarFoto(foto('roupa', 'etiqueta'), await img(TENIS), ia);
    expect(r.pronta).toBe(true);
    expect(chamadas.editar).toBe(0);
  });
});

const BRANCA = () => sharp({ create: { width: 800, height: 800, channels: 3, background: '#ffffff' } }).jpeg().toBuffer();
const CINZA = () => sharp({ create: { width: 800, height: 800, channels: 3, background: '#808080' } }).jpeg().toBuffer();

function montarIa(sobre: { vereditos?: unknown[]; ajustada?: () => Promise<Buffer>; gastoDia?: number; limite?: number; erroEditar?: boolean; precoVisao?: number } = {}) {
  const chamadas = { editar: 0, ler: 0 };
  const gastos: number[] = [];
  const instrucoes: string[] = [];
  const vereditos = [...(sobre.vereditos ?? [{ aprovado: true, problemas: [], observacao: 'ok' }])];
  const cliente: ClienteIA = {
    editarImagem: async (_i, instrucao) => {
      chamadas.editar++;
      instrucoes.push(instrucao);
      if (sobre.erroEditar) throw new Error('fora do ar');
      return (sobre.ajustada ?? BRANCA)();
    },
    lerImagem: async () => { chamadas.ler++; return vereditos.length > 1 ? vereditos.shift() : vereditos[0]; },
  };
  const ia: OpcoesIA = {
    cliente,
    config: { maxRefazer: 2, precoImagemUsd: 0.1, precoVisaoUsd: sobre.precoVisao },
    // Imita a reserva atômica do banco: soma o que já foi gasto no dia e recusa se passar do limite.
    reservarGasto: async (_id, usd) => {
      const total = (sobre.gastoDia ?? 0) + gastos.reduce((a, b) => a + b, 0) + usd;
      if (total > (sobre.limite ?? 10) + 1e-9) return false;
      gastos.push(usd);
      return true;
    },
  };
  return { ia, chamadas, gastos, instrucoes };
}
const REPROVA = (p: string) => ({ aprovado: false, problemas: [p], observacao: `mudou ${p}` });

describe('tratarFoto: roupa com IA', () => {
  it('ajusta, confere e aprova de primeira: sai pronta com o custo de uma imagem', async () => {
    const { ia, chamadas, gastos } = montarIa();
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(r.pronta).toBe(true);
    if (r.pronta) {
      const m = await sharp(r.final).metadata();
      expect([m.width, m.height]).toEqual([1200, 1200]);
      expect(r.custoUsd).toBeCloseTo(0.1);
    }
    expect([chamadas.editar, chamadas.ler]).toEqual([1, 1]);
    expect(gastos).toEqual([0.1]);
  });
  it('reprovou e depois aprovou: refaz com o problema na instrução', async () => {
    const { ia, chamadas, instrucoes } = montarIa({ vereditos: [REPROVA('cor'), { aprovado: true, problemas: [], observacao: 'ok' }] });
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(r.pronta).toBe(true);
    expect(chamadas.editar).toBe(2);
    expect(instrucoes[0]).not.toMatch(/tentativa anterior/);
    expect(instrucoes[1]).toMatch(/tentativa anterior/);
    expect(instrucoes[1]).toMatch(/a cor/);
    if (r.pronta) expect(r.custoUsd).toBeCloseTo(0.2);
  });
  it('reprovou em todas as tentativas: no máximo 3 edições, vai para revisão e nunca para final', async () => {
    const { ia, chamadas } = montarIa({ vereditos: [REPROVA('estampa')] });
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(r.pronta).toBe(false);
    expect(chamadas.editar).toBe(3);
    if (!r.pronta) {
      expect(r.observacao).toMatch(/mudou estampa/);
      expect(r.candidata).toBeDefined();
      expect(r.custoUsd).toBeCloseTo(0.3);
      expect(r.adiar).toBeFalsy();
    }
  });
  it('conferência com erro da IA nunca aprova', async () => {
    const { ia } = montarIa();
    ia.cliente.lerImagem = async () => { throw new Error('503'); };
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(r.pronta).toBe(false);
  });
  it('edição com erro da IA vai para revisão sem lançar; o gasto já reservado continua contado', async () => {
    const { ia, gastos } = montarIa({ erroEditar: true });
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(r.pronta).toBe(false);
    if (!r.pronta) {
      expect(r.observacao).toMatch(/IA/);
      expect(r.observacao).not.toMatch(/fora do ar/); // detalhe do erro não vai para a tela
    }
    expect(gastos).toEqual([0.1]);
  });
  it('cada tentativa conta a edição e a conferência (leitura de imagem) no limite', async () => {
    const { ia, gastos } = montarIa({ precoVisao: 0.05 });
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(gastos[0]).toBeCloseTo(0.15);
    if (r.pronta) expect(r.custoUsd).toBeCloseTo(0.15);
  });
  it('cor da peça mudou mesmo com a IA aprovando: não vai para final e a nova tentativa pede a mesma cor', async () => {
    const AZUL_NO_BRANCO = () => sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="#ffffff"/><ellipse cx="800" cy="600" rx="500" ry="220" fill="#1a1a8b"/></svg>')).jpeg({ quality: 95 }).toBuffer();
    const { ia, chamadas, instrucoes } = montarIa({ ajustada: AZUL_NO_BRANCO });
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(r.pronta).toBe(false);
    expect(chamadas.editar).toBe(3);
    if (!r.pronta) expect(r.observacao).toMatch(/cor/i);
    expect(instrucoes[1]).toMatch(/mesma cor/i);
  });
  it('imagem ajustada com fundo que não é branco não passa, mesmo com a conferência aprovando', async () => {
    const { ia, chamadas } = montarIa({ ajustada: CINZA });
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(r.pronta).toBe(false);
    expect(chamadas.editar).toBe(3);
  });
  it('foto que uma pessoa mandou refazer já começa com o motivo dela na instrução', async () => {
    const { ia, instrucoes } = montarIa();
    await tratarFoto(foto('roupa', 'frente', 'a manga estava cortada'), await img(TENIS), ia);
    expect(instrucoes[0]).toMatch(/a manga estava cortada/);
  });
  it('fundo que não ficou branco: a nova tentativa pede fundo branco na instrução', async () => {
    const { ia, instrucoes } = montarIa({ ajustada: CINZA });
    await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(instrucoes[1]).toMatch(/fundo.*branco/i);
  });
  it('limite diário já estourado: não chama a IA e adia a foto, sem cobrar', async () => {
    const { ia, chamadas, gastos } = montarIa({ gastoDia: 9.95, limite: 10 });
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(r.pronta).toBe(false);
    if (!r.pronta) {
      expect(r.adiar).toBe(true);
      expect(r.observacao).toMatch(/limite diário/i);
    }
    expect([chamadas.editar, gastos]).toEqual([0, []]);
  });
  it('limite estoura no meio das tentativas: para e vai para revisão com o que já gastou', async () => {
    const { ia, chamadas } = montarIa({ vereditos: [REPROVA('forma')], gastoDia: 9.75, limite: 10 });
    const r = await tratarFoto(foto('roupa', 'frente'), await img(TENIS), ia);
    expect(chamadas.editar).toBe(2);
    expect(r.pronta).toBe(false);
    if (!r.pronta) {
      expect(r.adiar).toBeFalsy();
      expect(r.custoUsd).toBeCloseTo(0.2);
    }
  });
});
