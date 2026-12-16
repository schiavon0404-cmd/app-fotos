import { describe, it, expect } from 'vitest';
import { carregarConfig } from '@/regras/config';

const base = {
  OPENAI_API_KEY: 'k', OPENAI_MODELO_VISAO: 'v', OPENAI_MODELO_IMAGEM: 'i',
  PRECO_IMAGEM_USD: '0.04', LIMITE_DIARIO_USD: '5',
};

describe('config', () => {
  it('falha sem OPENAI_API_KEY e cita o nome da variável', () => {
    const { OPENAI_API_KEY, ...resto } = base;
    expect(() => carregarConfig(resto)).toThrow(/OPENAI_API_KEY/);
  });
  it('falha com limite diário que não é número', () => {
    expect(() => carregarConfig({ ...base, LIMITE_DIARIO_USD: 'abc' })).toThrow(/LIMITE_DIARIO_USD/);
  });
  it('lê os valores e fixa maxRefazer em 2', () => {
    const c = carregarConfig(base);
    expect(c.modeloImagem).toBe('i');
    expect(c.limiteDiarioUsd).toBe(5);
    expect(c.precoImagemUsd).toBe(0.04);
    expect(c.maxRefazer).toBe(2);
  });
});
