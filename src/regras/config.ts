// Configuração lida do ambiente. Nomes de modelos e preços nunca ficam no código.
export type Config = {
  openaiApiKey: string;
  modeloVisao: string;
  modeloImagem: string;
  limiteDiarioUsd: number;
  precoImagemUsd: number;
  precoVisaoUsd: number; // por leitura de imagem (conferência e etiqueta); conta no limite diário
  maxRefazer: 2;
};

type Env = Record<string, string | undefined>;

function obrigatoria(env: Env, nome: string): string {
  const valor = env[nome];
  if (!valor || !valor.trim()) throw new Error(`Variável de ambiente ausente: ${nome}`);
  return valor.trim();
}

function numero(env: Env, nome: string): number {
  const n = Number(obrigatoria(env, nome));
  if (!Number.isFinite(n) || n < 0) throw new Error(`Variável ${nome} precisa ser um número maior ou igual a zero`);
  return n;
}

export function carregarConfig(env: Env = process.env): Config {
  return {
    openaiApiKey: obrigatoria(env, 'OPENAI_API_KEY'),
    modeloVisao: obrigatoria(env, 'OPENAI_MODELO_VISAO'),
    modeloImagem: obrigatoria(env, 'OPENAI_MODELO_IMAGEM'),
    limiteDiarioUsd: numero(env, 'LIMITE_DIARIO_USD'),
    precoImagemUsd: numero(env, 'PRECO_IMAGEM_USD'),
    precoVisaoUsd: env.PRECO_VISAO_USD?.trim() ? numero(env, 'PRECO_VISAO_USD') : 0.01,
    maxRefazer: 2,
  };
}
