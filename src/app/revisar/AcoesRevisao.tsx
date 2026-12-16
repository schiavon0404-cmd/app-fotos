'use client';

import { useState } from 'react';
import { enviarDecisao } from './enviarDecisao';

export function AcoesRevisao({ fotoId, versao, caminhoFinal, temCandidata }: { fotoId: string; versao: number; caminhoFinal: string | null; temCandidata: boolean }) {
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function decidir(acao: 'aprovar' | 'refazer') {
    setOcupado(true);
    setErro(null);
    const r = await enviarDecisao(fotoId, acao, motivo, { versao, caminhoFinal });
    setOcupado(false);
    if (r.ok) window.location.reload(); // recarrega a lista: a foto decidida sai da revisão
    else setErro(r.erro);
  }

  return (
    <div className="acoes">
      {!temCandidata && <p className="aviso">Não há imagem ajustada para aprovar. Peça para refazer.</p>}
      <label className="campo">
        <span>Se for refazer, o que está errado? (opcional)</span>
        <input value={motivo} maxLength={500} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: a cor ficou mais clara" />
      </label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="botao" type="button" disabled={!temCandidata || ocupado} onClick={() => decidir('aprovar')}>
        Aprovar e enviar ao Drive
      </button>
      <button className="botao claro" type="button" disabled={ocupado} onClick={() => decidir('refazer')}>
        Refazer
      </button>
    </div>
  );
}
