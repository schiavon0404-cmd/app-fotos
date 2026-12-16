import sharp from 'sharp';
import { exigirUsuario } from '@/lib/auth';
import { LimiteExcedido, respostaDeErro } from '@/lib/erros';
import { usuarioAtual } from '@/lib/usuario';
import { validarImagem, exigirTamanhoDoPedido, OPCOES_SHARP } from '@/lib/upload';
import { clienteAdmin } from '@/lib/supabase/admin';
import { dentroDoLimiteDeUso, reservarGasto } from '@/fluxo/gastos';
import { carregarConfig } from '@/regras/config';
import { criarClienteOpenAI } from '@/ia/cliente';
import { lerEtiqueta } from '@/ia/etiqueta';

const MAX_LEITURAS = 20; // por pessoa
const JANELA_SEG = 60;

export async function POST(req: Request) {
  try {
    const usuario = await exigirUsuario(req, () => usuarioAtual());
    exigirTamanhoDoPedido(req);
    const admin = clienteAdmin();
    if (!(await dentroDoLimiteDeUso(admin, usuario.id, MAX_LEITURAS, JANELA_SEG))) throw new LimiteExcedido();
    const form = await req.formData();
    const imagem = await validarImagem(form.get('arquivo'));
    const config = carregarConfig();
    // Cada leitura gasta com a OpenAI e conta no limite diário, como as edições de imagem.
    if (!(await reservarGasto(admin, null, config.precoVisaoUsd, config.limiteDiarioUsd))) {
      throw new LimiteExcedido('Limite diário de gasto com IA atingido. Digite os dados da etiqueta à mão ou tente amanhã.');
    }
    // Gira conforme o celular e remove EXIF (inclui localização) antes de mandar a foto para fora.
    const limpa = await sharp(imagem, OPCOES_SHARP).rotate().jpeg({ quality: 92 }).toBuffer();
    const dados = await lerEtiqueta(limpa, criarClienteOpenAI(config));
    return Response.json(dados);
  } catch (e) {
    return respostaDeErro(e);
  }
}
