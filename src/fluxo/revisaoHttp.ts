import { z } from 'zod';
import { exigirUsuario, type ObterUsuario } from '@/lib/auth';
import { ErroDeEntrada, respostaDeErro } from '@/lib/erros';
import { decidirRevisao, type DepsRevisao } from './revisao';

const Corpo = z.object({
  fotoId: z.string().min(1).max(100),
  acao: z.enum(['aprovar', 'refazer']),
  motivo: z.string().optional(),
  versao: z.number().int().min(1),
  caminhoFinal: z.string().max(300).nullable(),
});

// Lógica da rota POST /api/revisao, separada para poder testar sem o Next.
export async function responderRevisao(req: Request, obterUsuario: ObterUsuario, criarDeps: () => DepsRevisao): Promise<Response> {
  try {
    const usuario = await exigirUsuario(req, obterUsuario);
    let bruto: unknown;
    try {
      bruto = await req.json();
    } catch {
      throw new ErroDeEntrada('Pedido inválido');
    }
    const corpo = Corpo.safeParse(bruto);
    if (!corpo.success) throw new ErroDeEntrada('Pedido inválido: informe a foto, a versão e a ação (aprovar ou refazer)');
    return Response.json(await decidirRevisao(criarDeps(), corpo.data, usuario));
  } catch (e) {
    return respostaDeErro(e);
  }
}
