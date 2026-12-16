'use client';
import { useState } from 'react';
import type { DadosEtiqueta } from '@/ia/etiqueta';

export function podeContinuar(d: DadosEtiqueta): boolean {
  return !!d.codigo?.trim() && !!d.cor?.trim();
}

export function EtiquetaForm({ dados, onConfirmar }: { dados: DadosEtiqueta; onConfirmar: (d: DadosEtiqueta) => void }) {
  const [d, setD] = useState<DadosEtiqueta>(dados);
  const campo = (nome: 'codigo' | 'cor' | 'tamanho' | 'marca', rotulo: string) => (
    <label className="campo">
      <span>{rotulo}</span>
      <input value={d[nome] ?? ''} onChange={(e) => setD({ ...d, [nome]: e.target.value })} inputMode={nome === 'codigo' ? 'numeric' : 'text'} />
    </label>
  );
  const ok = podeContinuar(d);
  return (
    <div>
      {campo('codigo', 'Código do produto')}
      {campo('cor', 'Cor')}
      {campo('tamanho', 'Tamanho')}
      {campo('marca', 'Marca')}
      <div className="campo">
        <span>Tipo de peça</span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className={d.tipo === 'roupa' ? 'botao' : 'botao claro'} aria-pressed={d.tipo === 'roupa'} onClick={() => setD({ ...d, tipo: 'roupa' })}>Roupa</button>
          <button type="button" className={d.tipo === 'calcado' ? 'botao' : 'botao claro'} aria-pressed={d.tipo === 'calcado'} onClick={() => setD({ ...d, tipo: 'calcado' })}>Calçado</button>
        </div>
      </div>
      {!ok && <p className="erro">Digite o código e a cor da etiqueta para continuar.</p>}
      <button type="button" className="botao" disabled={!ok} onClick={() => onConfirmar(d)} style={{ width: '100%' }}>Continuar</button>
    </div>
  );
}
