import { describe, it, expect } from 'vitest';
import { nomeArquivo, nomePasta, limparCor } from '@/regras/nomes';
import { sequenciaPorTipo } from '@/regras/sequencias';

describe('nomes de arquivo e pasta', () => {
  it('monta o nome com código, cor, ordem e posição', () => {
    expect(nomeArquivo({ codigo: '45821', cor: 'Azul', ordem: 2, posicao: 'costas' })).toBe('45821_AZUL_02-costas.jpg');
  });
  it('troca barra, espaço e acento da cor por hífen e letras simples', () => {
    expect(limparCor('Azul Marinho/Branco')).toBe('AZUL-MARINHO-BRANCO');
    expect(limparCor('Cinza Açaí')).toBe('CINZA-ACAI');
  });
  it('nome do arquivo nunca contém barra mesmo com cor composta', () => {
    const nome = nomeArquivo({ codigo: '45821', cor: 'Azul Marinho/Branco', ordem: 1, posicao: 'etiqueta' });
    expect(nome).toBe('45821_AZUL-MARINHO-BRANCO_01-etiqueta.jpg');
    expect(nome).not.toContain('/');
  });
  it('monta o nome da pasta', () => {
    expect(nomePasta({ codigo: '45821', cor: 'Azul' })).toBe('45821_AZUL');
  });
  it('recusa código vazio', () => {
    expect(() => nomeArquivo({ codigo: '  ', cor: 'Azul', ordem: 1, posicao: 'frente' })).toThrow(/código/i);
    expect(() => nomePasta({ codigo: '', cor: 'Azul' })).toThrow(/código/i);
  });
  it('recusa cor vazia ou só símbolos', () => {
    expect(() => nomePasta({ codigo: '45821', cor: '///' })).toThrow(/cor/i);
  });
  it('limpa também o código para não quebrar pasta', () => {
    expect(nomePasta({ codigo: '45 821/1', cor: 'Azul' })).toBe('45-821-1_AZUL');
  });
});

describe('sequência por tipo', () => {
  it('roupa', () => {
    expect(sequenciaPorTipo('roupa')).toEqual(['etiqueta', 'frente', 'costas', 'detalhe', 'look']);
  });
  it('calçado', () => {
    expect(sequenciaPorTipo('calcado')).toEqual(['etiqueta', 'lateral', 'par', 'solado', 'detalhe']);
  });
});
