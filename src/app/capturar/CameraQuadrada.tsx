'use client';
import { useEffect, useRef, useState } from 'react';

// Câmera com moldura quadrada. Se a câmera do navegador não abrir, usa a câmera do celular.
export function CameraQuadrada({ aoFotografar }: { aoFotografar: (foto: Blob) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [pronta, setPronta] = useState(false);
  const [semCamera, setSemCamera] = useState(false);

  useEffect(() => {
    let fluxo: MediaStream | null = null;
    let cancelado = false;
    (async () => {
      try {
        fluxo = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } },
          audio: false,
        });
        if (cancelado) { fluxo.getTracks().forEach((t) => t.stop()); return; }
        if (video.current) { video.current.srcObject = fluxo; await video.current.play(); setPronta(true); }
      } catch {
        setSemCamera(true);
      }
    })();
    return () => { cancelado = true; fluxo?.getTracks().forEach((t) => t.stop()); };
  }, []);

  function tirar() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const lado = Math.min(v.videoWidth, v.videoHeight);
    const saida = Math.min(lado, 2000);
    const c = document.createElement('canvas');
    c.width = c.height = saida;
    c.getContext('2d')!.drawImage(v, (v.videoWidth - lado) / 2, (v.videoHeight - lado) / 2, lado, lado, 0, 0, saida, saida);
    c.toBlob((b) => b && aoFotografar(b), 'image/jpeg', 0.92);
  }

  return (
    <div>
      {!semCamera && (
        <div className="camera">
          <video ref={video} playsInline muted autoPlay />
          <div className="moldura" aria-hidden="true" />
        </div>
      )}
      {semCamera && <p className="erro">Não consegui abrir a câmera aqui. Use o botão abaixo para tirar a foto.</p>}
      {!semCamera && (
        <button type="button" className="botao" disabled={!pronta} onClick={tirar} style={{ width: '100%', marginTop: 12 }}>
          Tirar foto
        </button>
      )}
      <label className="botao claro" style={{ width: '100%', marginTop: 10 }}>
        Usar a câmera do celular
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) aoFotografar(f); e.target.value = ''; }} />
      </label>
    </div>
  );
}
