import { describe, it, expect } from 'vitest';
import { resumoDoProduto, formatarUsd } from '@/regras/painel';

describe('resumoDoProduto', () => {
  it('conta cada situação e soma o custo', () => {
    const r = resumoDoProduto([
      { status: 'pronta', custo_usd: 0.1 }, { status: 'pronta', custo_usd: '0.2' },
      { status: 'processando', custo_usd: 0 }, { status: 'pendente', custo_usd: null }, { status: 'revisar', custo_usd: 0.3 },
    ]);
    expect(r).toMatchObject({ prontas: 2, processando: 2, revisar: 1, total: 5, status: 'revisar' });
    expect(r.custoUsd).toBeCloseTo(0.6);
  });
  it('tudo pronto => pronta; sem fotos => pendente; revisar tem prioridade', () => {
    expect(resumoDoProduto([{ status: 'pronta', custo_usd: 0 }]).status).toBe('pronta');
    expect(resumoDoProduto([]).status).toBe('pendente');
    expect(resumoDoProduto([{ status: 'processando', custo_usd: 0 }, { status: 'pronta', custo_usd: 0 }]).status).toBe('processando');
  });
});

describe('formatarUsd', () => {
  it('mostra em dólar com vírgula e duas casas', () => {
    expect(formatarUsd(0)).toBe('US$ 0,00');
    expect(formatarUsd(1.256)).toBe('US$ 1,26');
  });
});
