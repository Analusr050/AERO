// Ana Luíza
// Implementar a estrutura da Máquina de Estados (State Engine) para controlar etapas do chat.

export function sanitizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}
