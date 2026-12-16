import Link from 'next/link';
import { notFound } from 'next/navigation';
import { clienteServidor } from '@/lib/supabase/servidor';
import { sequenciaPorTipo } from '@/regras/sequencias';
import { Capturador, type ProdutoInicial } from '../Capturador';
import type { Tipo } from '@/regras/tipos';

export const dynamic = 'force-dynamic';

export default async function Capturar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let inicial: ProdutoInicial | null = null;
  if (id !== 'novo') {
    const supabase = await clienteServidor();
    const { data: p } = await supabase.from('produtos').select('id, tipo, codigo, cor, fotos(ordem)').eq('id', id).maybeSingle();
    if (!p) notFound();
    const feitas = new Set((p.fotos ?? []).map((f: { ordem: number }) => f.ordem));
    const total = sequenciaPorTipo(p.tipo as Tipo).length;
    let proxima = 1;
    while (proxima <= total && feitas.has(proxima)) proxima++;
    inicial = { id: p.id, tipo: p.tipo as Tipo, codigo: p.codigo, cor: p.cor, proximaOrdem: Math.min(proxima, total) };
  }
  return (
    <>
      <header className="topo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/zuazen-logo-branco.svg" alt="Zuazen" />
        <Link href="/produtos">Produtos</Link>
      </header>
      <main className="pagina"><Capturador inicial={inicial} /></main>
    </>
  );
}
