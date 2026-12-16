'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CameraQuadrada } from './CameraQuadrada';
import { EtiquetaForm } from './EtiquetaForm';
import { ExemploPose } from './ExemploPose';
import type { DadosEtiqueta } from '@/ia/etiqueta';
import { avaliarQualidade } from '@/imagem/qualidade';
import { ErroPermanente, FilaDeEnvio, type ItemFila } from '@/lib/filaEnvio';
import { armazemNoCelular } from '@/lib/armazemIdb';
import { POSES } from '@/regras/poses';
import { sequenciaPorTipo } from '@/regras/sequencias';
import type { Posicao, Tipo } from '@/regras/tipos';

export type ProdutoInicial = { id: string; tipo: Tipo; codigo: string; cor: string; proximaOrdem: number };
type Payload = { produtoId: string; ordem: number; posicao: Posicao; foto: Blob };

async function pixelsDe(foto: Blob) {
  const bmp = await createImageBitmap(foto);
  const escala = 256 / Math.max(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = Math.max(3, Math.round(bmp.width * escala));
  c.height = Math.max(3, Math.round(bmp.height * escala));
  const ctx = c.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return ctx.getImageData(0, 0, c.width, c.height);
}

export function Capturador({ inicial }: { inicial: ProdutoInicial | null }) {
  const [etapa, setEtapa] = useState<'etiqueta' | 'conferir' | 'poses' | 'fim'>(inicial ? 'poses' : 'etiqueta');
  const [produto, setProduto] = useState<ProdutoInicial | null>(inicial);
  const [dados, setDados] = useState<DadosEtiqueta | null>(null);
  const [fotoEtiqueta, setFotoEtiqueta] = useState<Blob | null>(null);
  const [ordem, setOrdem] = useState(inicial?.proximaOrdem ?? 1);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const [avisos, setAvisos] = useState<string[]>([]);
  const [foraDaFila, setForaDaFila] = useState<string[]>([]);
  const [pendentes, setPendentes] = useState(0);
  const [pendente, setPendente] = useState<Blob | null>(null);
  const fila = useRef<FilaDeEnvio | null>(null);

  const enviar = useCallback(async (item: ItemFila) => {
    const p = item.payload as Payload;
    const form = new FormData();
    form.set('produtoId', p.produtoId);
    form.set('ordem', String(p.ordem));
    form.set('posicao', p.posicao);
    form.set('arquivo', p.foto, 'foto.jpg');
    const r = await fetch('/api/fotos', { method: 'POST', body: form });
    if (r.status === 400) throw new ErroPermanente((await r.json().catch(() => ({}))).erro ?? 'Foto recusada');
    if (!r.ok) throw new Error(`Falha ${r.status}`); // sem login, servidor fora ou sem sinal: tenta de novo
  }, []);

  const rodarFila = useCallback(async () => {
    if (!fila.current) return;
    const r = await fila.current.processar();
    setPendentes(r.pendentes);
  }, []);

  useEffect(() => {
    fila.current = new FilaDeEnvio(armazemNoCelular(), enviar, (item, motivo) =>
      setForaDaFila((l) => [...l, `Foto ${(item.payload as Payload).ordem}: ${motivo}`]));
    void rodarFila();
    const timer = setInterval(rodarFila, 15000);
    window.addEventListener('online', rodarFila);
    return () => { clearInterval(timer); window.removeEventListener('online', rodarFila); };
  }, [enviar, rodarFila]);

  const sequencia = useMemo(() => (produto ? sequenciaPorTipo(produto.tipo) : []), [produto]);

  async function aoFotografarEtiqueta(foto: Blob) {
    setErro(''); setLendo(true); setFotoEtiqueta(foto);
    try {
      const form = new FormData();
      form.set('arquivo', foto, 'etiqueta.jpg');
      const r = await fetch('/api/etiqueta', { method: 'POST', body: form });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro ?? 'Falha ao ler a etiqueta');
      setDados(j as DadosEtiqueta);
    } catch (e) {
      // Se a leitura falhar, a pessoa digita os dados à mão.
      setErro((e as Error).message);
      setDados({ codigo: null, cor: null, tamanho: null, marca: null, tipo: 'roupa', confianca: 0 });
    } finally {
      setLendo(false);
      setEtapa('conferir');
    }
  }

  async function confirmarEtiqueta(d: DadosEtiqueta) {
    setErro('');
    const r = await fetch('/api/produtos', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ codigo: d.codigo, cor: d.cor, tipo: d.tipo, marca: d.marca, tamanho: d.tamanho }),
    });
    const j = await r.json();
    if (!r.ok) { setErro(j.erro ?? 'Não consegui salvar o produto'); return; }
    const novo: ProdutoInicial = { id: j.id, tipo: d.tipo, codigo: d.codigo!, cor: d.cor!, proximaOrdem: 2 };
    setProduto(novo);
    if (j.jaExistia) setAvisos(['Esse produto já tinha fotos. As novas ficam como uma nova versão, nada é apagado.']);
    await colocarNaFila(novo, 1, 'etiqueta', fotoEtiqueta!);
    setOrdem(2);
    setEtapa('poses');
  }

  async function colocarNaFila(p: ProdutoInicial, o: number, posicao: Posicao, foto: Blob) {
    const payload: Payload = { produtoId: p.id, ordem: o, posicao, foto };
    await fila.current!.adicionar({ id: `${p.id}:${o}:${Date.now()}`, criadoEm: Date.now(), payload });
    void rodarFila();
    setPendentes((n) => n + 1);
  }

  async function aoFotografarPose(foto: Blob) {
    setAvisos([]);
    try {
      const q = avaliarQualidade(await pixelsDe(foto));
      const lista: string[] = [];
      if (!q.nitida) lista.push('A foto parece tremida ou desfocada.');
      if (!q.clara) lista.push('A foto está escura. Procure mais luz.');
      if (!q.fundoClaro) lista.push('O fundo precisa ser branco ou bem claro.');
      if (lista.length) { setAvisos(lista); setPendente(foto); return; }
    } catch { /* se não der para avaliar, segue sem aviso */ }
    await aceitar(foto);
  }

  async function aceitar(foto: Blob) {
    if (!produto) return;
    setAvisos([]); setPendente(null);
    await colocarNaFila(produto, ordem, sequencia[ordem - 1], foto);
    if (ordem >= sequencia.length) setEtapa('fim'); else setOrdem(ordem + 1);
  }

  if (etapa === 'etiqueta') {
    return (
      <>
        <h1>Foto 1 · Etiqueta</h1>
        <p>Fotografe a etiqueta inteira, de perto, com o código bem legível.</p>
        {lendo ? <p>Lendo a etiqueta…</p> : <CameraQuadrada aoFotografar={aoFotografarEtiqueta} />}
        {erro && <p className="erro">{erro}</p>}
      </>
    );
  }
  if (etapa === 'conferir' && dados) {
    return (
      <>
        <h1>Confira a etiqueta</h1>
        {erro && <p className="erro">{erro}</p>}
        <EtiquetaForm dados={dados} onConfirmar={confirmarEtiqueta} />
      </>
    );
  }
  if (etapa === 'fim' || !produto) {
    return (
      <>
        <h1>Fotos enviadas</h1>
        <p>O robô está ajustando e organizando as fotos no Drive. Você já pode fotografar outro produto.</p>
        {pendentes > 0 && <p className="vazio">{pendentes} foto(s) ainda saindo do celular. Mantenha o app aberto até acabar.</p>}
        {foraDaFila.map((m) => <p key={m} className="erro">{m}</p>)}
        <Link className="botao" href="/capturar/novo" style={{ marginRight: 10 }}>Novo produto</Link>
        <Link className="botao claro" href="/produtos">Ver produtos</Link>
      </>
    );
  }

  const pose = sequencia[ordem - 1];
  const info = POSES[produto.tipo][pose];
  return (
    <>
      <p className="vazio" style={{ padding: 0 }}>{produto.codigo} · {produto.cor}</p>
      <h1>Foto {ordem} de {sequencia.length} · {info?.titulo ?? pose}</h1>
      <div className="dica"><ExemploPose tipo={produto.tipo} posicao={pose} /><p>{info?.dica}</p></div>
      {avisos.length > 0 && pendente ? (
        <div role="alert">
          {avisos.map((a) => <p key={a} className="erro">{a}</p>)}
          <button className="botao" style={{ width: '100%', marginBottom: 10 }} onClick={() => { setAvisos([]); setPendente(null); }}>Repetir a foto</button>
          <button className="botao claro" style={{ width: '100%' }} onClick={() => void aceitar(pendente)}>Usar assim mesmo</button>
        </div>
      ) : (
        <CameraQuadrada key={`${ordem}`} aoFotografar={aoFotografarPose} />
      )}
      {foraDaFila.map((m) => <p key={m} className="erro">{m}</p>)}
      {pendentes > 0 && <p className="vazio">{pendentes} foto(s) enviando…</p>}
    </>
  );
}
