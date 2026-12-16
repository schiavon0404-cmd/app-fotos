import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { podeContinuar, EtiquetaForm } from '@/app/capturar/EtiquetaForm';

const dados = { codigo: '45821', cor: 'AZUL', tamanho: 'M', marca: 'X', tipo: 'roupa' as const, confianca: 0.9 };

describe('conferência da etiqueta', () => {
  it('não deixa continuar sem código nem cor', () => {
    expect(podeContinuar({ ...dados, codigo: null })).toBe(false);
    expect(podeContinuar({ ...dados, codigo: '  ' })).toBe(false);
    expect(podeContinuar({ ...dados, cor: null })).toBe(false);
    expect(podeContinuar(dados)).toBe(true);
  });
  it('o botão "continuar" aparece desligado quando falta o código', () => {
    const html = renderToStaticMarkup(<EtiquetaForm dados={{ ...dados, codigo: null }} onConfirmar={() => {}} />);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Continuar/);
    expect(html).toMatch(/digite o código/i);
  });
  it('o botão "continuar" fica ligado com código e cor', () => {
    const html = renderToStaticMarkup(<EtiquetaForm dados={dados} onConfirmar={() => {}} />);
    expect(html).not.toMatch(/<button[^>]*disabled/);
  });
});
