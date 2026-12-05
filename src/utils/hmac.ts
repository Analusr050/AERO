import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Valida a assinatura `X-Hub-Signature-256` enviada pela Meta.
 *
 * O corpo precisa ser o texto bruto da requisição (antes de qualquer parse):
 * qualquer reserialização invalida a assinatura.
 */
export function assinaturaValida(
  corpoBruto: string,
  assinatura: string | null,
  segredo: string,
): boolean {
  if (!assinatura || !segredo) return false;

  const esperado = `sha256=${createHmac("sha256", segredo).update(corpoBruto, "utf8").digest("hex")}`;

  const recebida = Buffer.from(assinatura, "utf8");
  const calculada = Buffer.from(esperado, "utf8");

  // timingSafeEqual exige buffers do mesmo tamanho.
  if (recebida.length !== calculada.length) return false;

  return timingSafeEqual(recebida, calculada);
}
