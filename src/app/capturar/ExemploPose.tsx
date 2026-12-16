import type { Posicao, Tipo } from '@/regras/tipos';

// Desenhos simples de referência. Troque por fotos de exemplo da Zuazen quando houver.
export function ExemploPose({ tipo, posicao }: { tipo: Tipo; posicao: Posicao }) {
  const tracos = { fill: 'none', stroke: '#00263B', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  let desenho: React.ReactNode;
  if (posicao === 'etiqueta') {
    desenho = (<><path d="M30 22h40l16 16v40H30z" {...tracos} /><circle cx="44" cy="36" r="4" {...tracos} /><path d="M40 56h36M40 66h28" {...tracos} /></>);
  } else if (posicao === 'detalhe') {
    desenho = (<><circle cx="52" cy="48" r="22" {...tracos} /><path d="M68 64l18 18" {...tracos} /><path d="M42 48h20M52 38v20" {...tracos} /></>);
  } else if (tipo === 'calcado' && posicao === 'solado') {
    desenho = <path d="M36 20c10-4 20 0 22 14 2 12-4 18-4 30 0 10-8 18-16 14-10-4-8-18-6-30 2-12-2-24 4-28z" {...tracos} />;
  } else if (tipo === 'calcado' && posicao === 'par') {
    desenho = (<><path d="M14 66c0-10 6-12 14-14l12-18 10 8h16c8 2 14 8 14 18v6H14z" {...tracos} /><path d="M24 78h58" {...tracos} /></>);
  } else if (tipo === 'calcado') {
    desenho = (<><path d="M16 64c0-10 6-12 14-14l12-18 10 8h16c8 2 14 8 14 18v6H16z" {...tracos} /><path d="M16 74h78" {...tracos} /></>);
  } else if (posicao === 'look') {
    desenho = (<><path d="M52 20v8M52 28c-10 0-14 6-14 6l-22 10h72L66 34s-4-6-14-6z" {...tracos} /><path d="M30 44l-6 36h56l-6-36" {...tracos} /></>);
  } else {
    desenho = (<path d="M36 22l-20 12 8 16 10-5v37h36V45l10 5 8-16-20-12c-3 6-9 9-16 9s-13-3-16-9z" {...tracos} />);
  }
  return (
    <svg viewBox="0 0 104 96" role="img" aria-label={`Exemplo: ${posicao}`} style={{ width: 96, height: 88, flex: 'none' }}>
      {desenho}
      {posicao === 'costas' && <text x="52" y="62" textAnchor="middle" fontSize="12" fill="#00263B" fontWeight="700">COSTAS</text>}
    </svg>
  );
}
