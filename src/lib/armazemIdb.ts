import { createStore, del, entries, set } from 'idb-keyval';
import type { Armazem, ItemFila } from './filaEnvio';

// Guarda a fila no próprio celular (IndexedDB), para sobreviver a sinal ruim e navegador fechado.
export function armazemNoCelular(): Armazem {
  const loja = createStore('zuazen-fotos', 'fila');
  return {
    async listar() {
      const todos = (await entries<string, ItemFila>(loja)).map(([, v]) => v);
      return todos.sort((a, b) => a.criadoEm - b.criadoEm);
    },
    async salvar(item) { await set(item.id, item, loja); },
    async remover(id) { await del(id, loja); },
  };
}
