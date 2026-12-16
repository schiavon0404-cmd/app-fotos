// Fila de envio das fotos no celular. Guarda cada foto até o servidor confirmar.
export type ItemFila = { id: string; criadoEm: number; payload: unknown };

export interface Armazem {
  listar(): Promise<ItemFila[]>;
  salvar(item: ItemFila): Promise<void>;
  remover(id: string): Promise<void>;
}

// O servidor recusou de vez (foto inválida etc.). Tentar de novo não adianta.
export class ErroPermanente extends Error {}

export type Enviar = (item: ItemFila) => Promise<void>;
export type AoFalharDeVez = (item: ItemFila, motivo: string) => void;

export class FilaDeEnvio {
  private emAndamento: Promise<{ enviados: number; pendentes: number }> | null = null;

  constructor(
    private armazem: Armazem,
    private enviar: Enviar,
    private aoFalharDeVez: AoFalharDeVez = () => {},
  ) {}

  async adicionar(item: ItemFila): Promise<void> {
    await this.armazem.salvar(item); // mesmo id substitui, não duplica
  }

  async pendentes(): Promise<number> {
    return (await this.armazem.listar()).length;
  }

  processar(): Promise<{ enviados: number; pendentes: number }> {
    if (!this.emAndamento) {
      this.emAndamento = this.rodar().finally(() => { this.emAndamento = null; });
    }
    return this.emAndamento;
  }

  private async rodar() {
    let enviados = 0;
    for (const item of await this.armazem.listar()) {
      try {
        await this.enviar(item);
        await this.armazem.remover(item.id);
        enviados++;
      } catch (e) {
        if (e instanceof ErroPermanente) {
          await this.armazem.remover(item.id);
          this.aoFalharDeVez(item, e.message);
          continue;
        }
        break; // sem sinal ou servidor fora: mantém a ordem e tenta depois
      }
    }
    return { enviados, pendentes: await this.pendentes() };
  }
}
