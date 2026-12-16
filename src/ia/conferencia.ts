import { z } from 'zod';
import type { ClienteIA } from './cliente';
import type { Problema } from './ajusteRoupa';

export type Veredito = { aprovado: boolean; problemas: Problema[]; observacao: string };

const PROBLEMAS = ['cor', 'estampa', 'logotipo', 'forma', 'quantidade'] as const;

const Resposta = z.object({
  aprovado: z.boolean(),
  problemas: z.array(z.enum(PROBLEMAS)),
  observacao: z.string(),
});

const SCHEMA = {
  type: 'object',
  properties: {
    aprovado: { type: 'boolean' },
    problemas: { type: 'array', items: { type: 'string', enum: [...PROBLEMAS] } },
    observacao: { type: 'string' },
  },
  required: ['aprovado', 'problemas', 'observacao'],
  additionalProperties: false,
};

const INSTRUCAO = `Você confere o trabalho de edição de uma foto de roupa de loja.
A PRIMEIRA imagem é a foto original. A SEGUNDA é a foto editada. Compare as duas.
A edição só pode ter alisado amassados, limpado o fundo e ajustado o enquadramento ou o ângulo.
Liste em "problemas" tudo o que mudou de verdade na peça:
- cor: cor ou tom diferente (mesmo que leve)
- estampa: desenho, listras ou estampa diferentes, faltando ou inventados
- logotipo: logotipo, texto ou etiqueta diferentes, apagados ou inventados
- forma: corte, comprimento, gola, mangas, bolsos, botões ou caimento diferentes
- quantidade: mais ou menos peças do que na original
Se a segunda imagem tiver pessoa ou parte do corpo humano, marque "forma" e explique em "observacao".
"aprovado" só é true se "problemas" estiver vazio. Em "observacao", explique em uma frase curta, em português. Responda só no formato pedido.`;

const reprovado = (observacao: string): Veredito => ({ aprovado: false, problemas: [], observacao });

// Conferência rígida: qualquer dúvida, erro ou demora reprova. Nada vai para `final` sem passar aqui.
export async function conferir(original: Buffer, ajustada: Buffer, cliente: ClienteIA, tempoMaxMs = 90_000): Promise<Veredito> {
  let bruto: unknown;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    const limite = new Promise<never>((_, rejeitar) => {
      temporizador = setTimeout(() => rejeitar(new Error('tempo esgotado')), tempoMaxMs);
    });
    bruto = await Promise.race([
      cliente.lerImagem({ instrucao: INSTRUCAO, imagens: [original, ajustada], nomeSchema: 'conferencia', schema: SCHEMA }),
      limite,
    ]);
  } catch (e) {
    const motivo = (e as Error).message;
    return reprovado(motivo === 'tempo esgotado' ? 'Não foi possível conferir: tempo esgotado.' : 'Não foi possível conferir: a IA deu erro.');
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
  const r = Resposta.safeParse(bruto);
  if (!r.success) return reprovado('Conferência inválida: a IA respondeu fora do formato.');
  const { aprovado, problemas, observacao } = r.data;
  return { aprovado: aprovado && problemas.length === 0, problemas, observacao };
}
