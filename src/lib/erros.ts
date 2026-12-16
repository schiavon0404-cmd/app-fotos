export class NaoAutorizado extends Error {
  readonly status = 401 as const;
  constructor() {
    super('Faça login para continuar');
    this.name = 'NaoAutorizado';
  }
}

// Erro com mensagem própria para mostrar à pessoa (foto inválida, dado faltando).
export class ErroDeEntrada extends Error {
  readonly status = 400 as const;
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroDeEntrada';
  }
}

// Muitas chamadas em pouco tempo, ou limite de gasto do dia atingido.
export class LimiteExcedido extends Error {
  readonly status = 429 as const;
  constructor(mensagem = 'Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.') {
    super(mensagem);
    this.name = 'LimiteExcedido';
  }
}

export function respostaDeErro(e: unknown): Response {
  if (e instanceof NaoAutorizado) return Response.json({ erro: e.message }, { status: 401 });
  if (e instanceof ErroDeEntrada) return Response.json({ erro: e.message }, { status: 400 });
  if (e instanceof LimiteExcedido) return Response.json({ erro: e.message }, { status: 429 });
  return Response.json({ erro: 'Erro inesperado. Tente de novo.' }, { status: 500 });
}
