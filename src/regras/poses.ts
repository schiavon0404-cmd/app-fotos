import type { Posicao, Tipo } from './tipos';

// Texto de ajuda de cada foto. Único lugar para editar as instruções mostradas ao funcionário.
export const POSES: Record<Tipo, Partial<Record<Posicao, { titulo: string; dica: string }>>> = {
  roupa: {
    etiqueta: { titulo: 'Etiqueta', dica: 'Fotografe a etiqueta inteira, de perto, com o código bem legível.' },
    frente: { titulo: 'Frente', dica: 'Peça aberta e esticada sobre fundo branco, centralizada na moldura.' },
    costas: { titulo: 'Costas', dica: 'Vire a peça e mantenha o mesmo enquadramento da frente.' },
    detalhe: { titulo: 'Detalhe', dica: 'Chegue perto de um detalhe: estampa, costura, bolso ou tecido.' },
    look: { titulo: 'Look', dica: 'Peça no cabide ou no manequim, de frente, ocupando a moldura.' },
  },
  calcado: {
    etiqueta: { titulo: 'Etiqueta', dica: 'Fotografe a etiqueta inteira, de perto, com o código bem legível.' },
    lateral: { titulo: 'Lateral', dica: 'Um pé, de lado, com a ponta para a direita, centralizado.' },
    par: { titulo: 'Par', dica: 'Os dois pés juntos, de três quartos, mostrando a frente e a lateral.' },
    solado: { titulo: 'Solado', dica: 'Vire o calçado e mostre a sola inteira.' },
    detalhe: { titulo: 'Detalhe', dica: 'Chegue perto de um detalhe: cadarço, logotipo, palmilha ou costura.' },
  },
};
