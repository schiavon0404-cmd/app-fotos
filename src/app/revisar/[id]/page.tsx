import Link from 'next/link';
import { redirect } from 'next/navigation';
import { clienteServidor } from '@/lib/supabase/servidor';
import { clienteAdmin } from '@/lib/supabase/admin';
import { usuarioAtual } from '@/lib/usuario';
import { BUCKET_TEMP } from '@/fluxo/depsSupabase';
import { AcoesRevisao } from '../AcoesRevisao';

export const dynamic = 'force-dynamic';

type Linha = {
  id: string; ordem: number; posicao: string; versao: number; observacao: string | null;
  caminho_original: string | null; caminho_final: string | null;
};

// `id` é o do produto. Mostra cada foto em revisão com a original e a ajustada lado a lado.
export default async function Revisar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await usuarioAtual())) redirect('/login');

  const supabase = await clienteServidor();
  const { data: produto } = await supabase.from('produtos').select('id, codigo, cor').eq('id', id).maybeSingle();
  const { data } = await supabase
    .from('fotos')
    .select('id, ordem, posicao, versao, observacao, caminho_original, caminho_final')
    .eq('produto_id', id)
    .eq('status', 'revisar')
    .order('ordem');
  const fotos = (data ?? []) as Linha[];

  // As imagens ficam num armazenamento privado: links temporários (10 minutos), gerados só no servidor.
  const caminhos = fotos.flatMap((f) => [f.caminho_original, f.caminho_final]).filter((c): c is string => !!c);
  const links = new Map<string, string>();
  if (caminhos.length) {
    const { data: assinados } = await clienteAdmin().storage.from(BUCKET_TEMP).createSignedUrls(caminhos, 600);
    for (const a of assinados ?? []) if (a.path && a.signedUrl) links.set(a.path, a.signedUrl);
  }

  return (
    <>
      <header className="topo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/zuazen-logo-branco.svg" alt="Zuazen" />
        <Link href="/produtos">Produtos</Link>
      </header>
      <main className="pagina">
        <h1>Revisar {produto ? `${produto.codigo} · ${produto.cor}` : 'produto'}</h1>
        {fotos.length === 0 && (
          <p className="vazio">Nenhuma foto esperando revisão neste produto. <Link href="/produtos">Voltar aos produtos</Link></p>
        )}
        {fotos.map((f) => {
          const original = f.caminho_original ? links.get(f.caminho_original) : undefined;
          const ajustada = f.caminho_final ? links.get(f.caminho_final) : undefined;
          return (
            <section key={f.id} className="revisao">
              <h2>Foto {f.ordem} · {f.posicao} · versão {f.versao}</h2>
              {f.observacao && <p className="aviso">{f.observacao}</p>}
              <div className="lado-a-lado">
                <figure>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {original ? <img src={original} alt="Foto original" /> : <div className="sem-imagem">Sem imagem</div>}
                  <figcaption>Original</figcaption>
                </figure>
                <figure>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {ajustada ? <img src={ajustada} alt="Foto ajustada" /> : <div className="sem-imagem">Sem imagem ajustada</div>}
                  <figcaption>Ajustada</figcaption>
                </figure>
              </div>
              <AcoesRevisao fotoId={f.id} versao={f.versao} caminhoFinal={f.caminho_final} temCandidata={!!ajustada} />
            </section>
          );
        })}
      </main>
    </>
  );
}
