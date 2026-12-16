import { describe, it, expect, vi } from 'vitest';
import { FilaDeEnvio, ErroPermanente, type ItemFila, type Armazem } from '@/lib/filaEnvio';

function armazemEmMemoria(): Armazem & { mem: Map<string, ItemFila> } {
  const mem = new Map<string, ItemFila>();
  return {
    mem,
    listar: async () => [...mem.values()].sort((a, b) => a.criadoEm - b.criadoEm),
    salvar: async (i) => { mem.set(i.id, i); },
    remover: async (id) => { mem.delete(id); },
  };
}
const item = (id: string, t: number): ItemFila => ({ id, criadoEm: t, payload: { id } });

describe('fila de envio no celular', () => {
  it('envia na ordem e esvazia a fila', async () => {
    const arm = armazemEmMemoria();
    const enviados: string[] = [];
    const fila = new FilaDeEnvio(arm, async (i) => { enviados.push(i.id); });
    await fila.adicionar(item('b', 2));
    await fila.adicionar(item('a', 1));
    const r = await fila.processar();
    expect(enviados).toEqual(['a', 'b']);
    expect(r).toEqual({ enviados: 2, pendentes: 0 });
    expect(arm.mem.size).toBe(0);
  });
  it('sem sinal a foto não se perde e o envio recomeça depois', async () => {
    const arm = armazemEmMemoria();
    let sinal = false;
    const fila = new FilaDeEnvio(arm, async () => { if (!sinal) throw new Error('Failed to fetch'); });
    await fila.adicionar(item('a', 1));
    expect(await fila.processar()).toEqual({ enviados: 0, pendentes: 1 });
    expect(arm.mem.has('a')).toBe(true);
    sinal = true;
    expect(await fila.processar()).toEqual({ enviados: 1, pendentes: 0 });
  });
  it('se o navegador fechar, uma fila nova enxerga as fotos pendentes', async () => {
    const arm = armazemEmMemoria();
    const antes = new FilaDeEnvio(arm, async () => { throw new Error('offline'); });
    await antes.adicionar(item('a', 1));
    await antes.processar();
    const depois = new FilaDeEnvio(arm, async () => {});
    expect(await depois.processar()).toEqual({ enviados: 1, pendentes: 0 });
  });
  it('falha de rede para na primeira foto e mantém a ordem', async () => {
    const arm = armazemEmMemoria();
    const enviar = vi.fn(async () => { throw new Error('offline'); });
    const fila = new FilaDeEnvio(arm, enviar);
    await fila.adicionar(item('a', 1));
    await fila.adicionar(item('b', 2));
    await fila.processar();
    expect(enviar).toHaveBeenCalledTimes(1);
  });
  it('o mesmo id adicionado duas vezes não duplica', async () => {
    const arm = armazemEmMemoria();
    const fila = new FilaDeEnvio(arm, async () => {});
    await fila.adicionar(item('a', 1));
    await fila.adicionar(item('a', 5));
    expect(arm.mem.size).toBe(1);
  });
  it('recusa definitiva do servidor tira a foto da fila, avisa e segue para a próxima', async () => {
    const arm = armazemEmMemoria();
    const falhas: string[] = [];
    const enviados: string[] = [];
    const fila = new FilaDeEnvio(
      arm,
      async (i) => { if (i.id === 'a') throw new ErroPermanente('foto inválida'); enviados.push(i.id); },
      (i, motivo) => falhas.push(`${i.id}:${motivo}`),
    );
    await fila.adicionar(item('a', 1));
    await fila.adicionar(item('b', 2));
    const r = await fila.processar();
    expect(falhas).toEqual(['a:foto inválida']);
    expect(enviados).toEqual(['b']);
    expect(r).toEqual({ enviados: 1, pendentes: 0 });
  });
  it('duas chamadas ao mesmo tempo não enviam a mesma foto duas vezes', async () => {
    const arm = armazemEmMemoria();
    const enviar = vi.fn(async () => { await new Promise((r) => setTimeout(r, 10)); });
    const fila = new FilaDeEnvio(arm, enviar);
    await fila.adicionar(item('a', 1));
    await Promise.all([fila.processar(), fila.processar()]);
    expect(enviar).toHaveBeenCalledTimes(1);
  });
});
