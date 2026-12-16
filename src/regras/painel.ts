export type FotoDoPainel = { status: string; custo_usd: number | string | null };

export type ResumoProduto = {
  status: 'revisar' | 'pronta' | 'processando' | 'pendente';
  prontas: number; processando: number; revisar: number; total: number; custoUsd: number;
};

// Resumo mostrado no painel: situação do produto, contagem por situação e custo estimado.
export function resumoDoProduto(fotos: FotoDoPainel[]): ResumoProduto {
  const conta = (...st: string[]) => fotos.filter((f) => st.includes(f.status)).length;
  const prontas = conta('pronta');
  const processando = conta('processando', 'pendente');
  const revisar = conta('revisar');
  const custoUsd = fotos.reduce((soma, f) => soma + Number(f.custo_usd ?? 0), 0);
  let status: ResumoProduto['status'] = 'pendente';
  if (revisar > 0) status = 'revisar';
  else if (fotos.length > 0 && prontas === fotos.length) status = 'pronta';
  else if (conta('processando') > 0) status = 'processando';
  return { status, prontas, processando, revisar, total: fotos.length, custoUsd };
}

export function formatarUsd(valor: number): string {
  return `US$ ${valor.toFixed(2).replace('.', ',')}`;
}
