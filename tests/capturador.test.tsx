import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Capturador } from '@/app/capturar/Capturador';

describe('tela de captura', () => {
  it('começa pela foto da etiqueta quando é produto novo', () => {
    const html = renderToStaticMarkup(<Capturador inicial={null} />);
    expect(html).toContain('Foto 1');
    expect(html).toContain('Etiqueta');
  });
  it('retoma na próxima pose de um produto que já tem fotos', () => {
    const html = renderToStaticMarkup(
      <Capturador inicial={{ id: 'p1', tipo: 'calcado', codigo: '45821', cor: 'Azul', proximaOrdem: 3 }} />,
    );
    expect(html).toContain('Foto 3 de 5');
    expect(html).toContain('Par');
    expect(html).toContain('45821');
  });
});
