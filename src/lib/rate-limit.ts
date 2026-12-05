export interface ResultadoLimite {
  permitido: boolean;
  restante: number;
  retryAfterSegundos: number;
}

interface Balde {
  contagem: number;
  expiraEm: number;
}

const globalForLimite = globalThis as unknown as {
  baldesRateLimit?: Map<string, Balde>;
};

const baldes = globalForLimite.baldesRateLimit ?? new Map<string, Balde>();

if (process.env.NODE_ENV !== "production") {
  globalForLimite.baldesRateLimit = baldes;
}

/**
 * Limitador de janela fixa em memória. Serve para conter rajadas e abuso básico
 * no processo atual; em múltiplas instâncias cada uma mantém seu próprio balde
 * (para produção distribuída, o passo seguinte é um Redis).
 */
export function consumirLimite(
  chave: string,
  maximo: number,
  janelaMs: number,
  agora = Date.now(),
): ResultadoLimite {
  const atual = baldes.get(chave);
  const janelaSegundos = Math.ceil(janelaMs / 1000);

  if (!atual || atual.expiraEm <= agora) {
    baldes.set(chave, { contagem: 1, expiraEm: agora + janelaMs });
    limparExpirados(agora);
    return {
      permitido: true,
      restante: Math.max(maximo - 1, 0),
      retryAfterSegundos: janelaSegundos,
    };
  }

  if (atual.contagem >= maximo) {
    return {
      permitido: false,
      restante: 0,
      retryAfterSegundos: Math.max(Math.ceil((atual.expiraEm - agora) / 1000), 1),
    };
  }

  atual.contagem += 1;
  return {
    permitido: true,
    restante: Math.max(maximo - atual.contagem, 0),
    retryAfterSegundos: Math.ceil((atual.expiraEm - agora) / 1000),
  };
}

function limparExpirados(agora: number): void {
  if (baldes.size < 500) return;

  for (const [chave, balde] of baldes) {
    if (balde.expiraEm <= agora) baldes.delete(chave);
  }
}

/** Usado pelos testes para começar com o balde limpo. */
export function limparLimites(): void {
  baldes.clear();
}
