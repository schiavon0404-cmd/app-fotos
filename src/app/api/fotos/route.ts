import sharp from 'sharp';
import { exigirUsuario } from '@/lib/auth';
import { ErroDeEntrada, respostaDeErro } from '@/lib/erros';
import { usuarioAtual } from '@/lib/usuario';
import { validarImagem, exigirTamanhoDoPedido, OPCOES_SHARP } from '@/lib/upload';
import { clienteServidor } from '@/lib/supabase/servidor';
import { clienteAdmin } from '@/lib/supabase/admin';
import { registrarFoto } from '@/fluxo/registrarFoto';
import { depsRegistro } from '@/fluxo/depsSupabase';
import { iniciarProcessamento } from '@/fluxo/iniciar';
import type { Posicao } from '@/regras/tipos';

export async function POST(req: Request) {
  try {
    await exigirUsuario(req, () => usuarioAtual());
    exigirTamanhoDoPedido(req);
    const form = await req.formData();
    const produtoId = String(form.get('produtoId') ?? '');
    const ordem = Number(form.get('ordem'));
    const posicao = String(form.get('posicao') ?? '') as Posicao;
    if (!produtoId) throw new ErroDeEntrada('Faltou o produto');
    const original = await validarImagem(form.get('arquivo'));
    // Gira conforme o celular, vira JPEG e perde dados de localização (EXIF).
    const arquivo = await sharp(original, OPCOES_SHARP).rotate().jpeg({ quality: 92 }).toBuffer();
    const deps = depsRegistro(await clienteServidor(), clienteAdmin(), iniciarProcessamento);
    return Response.json(await registrarFoto(deps, { produtoId, ordem, posicao, arquivo }));
  } catch (e) {
    return respostaDeErro(e);
  }
}
