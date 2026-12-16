import OpenAI, { toFile } from 'openai';
import type { Config } from '@/regras/config';

export type LerImagemParams = {
  instrucao: string;
  imagens: Buffer[];
  nomeSchema: string;
  schema: Record<string, unknown>;
};

// Contrato único da IA. Os testes usam uma versão falsa; em produção é o OpenAI.
export interface ClienteIA {
  /** Lê imagens e devolve JSON no formato do schema (já convertido de texto). */
  lerImagem(p: LerImagemParams): Promise<unknown>;
  /** Edita uma imagem seguindo a instrução e devolve a imagem nova (JPEG ou PNG). */
  editarImagem(imagem: Buffer, instrucao: string): Promise<Buffer>;
}

const aDataUrl = (b: Buffer) => `data:image/jpeg;base64,${b.toString('base64')}`;

export function criarClienteOpenAI(config: Config, openai?: OpenAI): ClienteIA {
  const api = openai ?? new OpenAI({ apiKey: config.openaiApiKey });
  return {
    async lerImagem({ instrucao, imagens, nomeSchema, schema }) {
      const resposta = await api.responses.create({
        model: config.modeloVisao,
        input: [
          {
            role: 'user',
            content: [
              { type: 'input_text', text: instrucao },
              ...imagens.map((b) => ({ type: 'input_image' as const, image_url: aDataUrl(b), detail: 'high' as const })),
            ],
          },
        ],
        text: { format: { type: 'json_schema', name: nomeSchema, schema, strict: true } },
      });
      return JSON.parse(resposta.output_text);
    },
    async editarImagem(imagem, instrucao) {
      const arquivo = await toFile(imagem, 'foto.jpg', { type: 'image/jpeg' });
      const resposta = await api.images.edit({
        model: config.modeloImagem,
        image: arquivo,
        prompt: instrucao,
        size: '1024x1024',
      });
      const b64 = resposta.data?.[0]?.b64_json;
      if (!b64) throw new Error('A IA não devolveu imagem');
      return Buffer.from(b64, 'base64');
    },
  };
}
