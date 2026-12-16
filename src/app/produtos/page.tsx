import Link from 'next/link';
import { clienteServidor } from '@/lib/supabase/servidor';
import { resumoDoProduto, formatarUsd, type FotoDoPainel } from '@/regras/painel';
import { RetomarPendentes } from './RetomarPendentes';

export const dynamic = 'force-dynamic';

type Linha = { id: string; codigo: string; cor: string; tipo: string; fotos: FotoDoPainel[] };

const ROTULO: Record<string, string> = { pronta: '✔ pronto', processando: '⏳ processando', pendente: '⏳ na fila', revisar: '⚠ revisar' };

export default async function Produtos() {
  const supabase = await clienteServidor();
  const { data } = await supabase
    .from('produtos')
    .select('id, codigo, cor, tipo, fotos(status, custo_usd)')
    .order('criado_em', { ascending: false })
    .limit(100);
  const produtos = (data ?? []) as Linha[];

  return (
    <>
      <header className="topo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/zuazen-logo-branco.svg" alt="Zuazen" />
      </header>
      <main className="pagina">
        <RetomarPendentes />
        <h1>Produtos</h1>
        <Link className="botao" href="/capturar/novo" style={{ marginBottom: 18 }}>Fotografar novo produto</Link>
        {produtos.length === 0 && <p className="vazio">Nenhum produto ainda. Comece fotografando a etiqueta.</p>}
        {produtos.map((p) => {
          const r = resumoDoProduto(p.fotos ?? []);
          const st = r.status;
          return (
            <Link key={p.id} href={st === 'revisar' ? `/revisar/${p.id}` : `/capturar/${p.id}`} className="cartao" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span>
                <strong>{p.codigo}</strong>
                <small>{p.cor} · {p.tipo === 'calcado' ? 'calçado' : 'roupa'}</small>
                <small className="contagem">✔ {r.prontas} · ⏳ {r.processando} · ⚠ {r.revisar} · custo estimado {formatarUsd(r.custoUsd)}</small>
              </span>
              <span className={`selo ${st}`}>{ROTULO[st]}</span>
            </Link>
          );
        })}
      </main>
    </>
  );
}
