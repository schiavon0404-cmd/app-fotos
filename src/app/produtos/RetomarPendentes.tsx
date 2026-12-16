'use client';

import { useEffect } from 'react';

// Ao abrir o painel, pede ao servidor para retomar fotos que ficaram na fila (ex.: adiadas pelo limite diário).
export function RetomarPendentes() {
  useEffect(() => {
    fetch('/api/reprocessar', { method: 'POST' }).catch(() => {});
  }, []);
  return null;
}
