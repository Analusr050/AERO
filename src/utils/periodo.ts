export type Periodo = "hoje" | "semana" | "mes";

const PERIODOS: Periodo[] = ["hoje", "semana", "mes"];

export function ehPeriodo(valor: string | null): valor is Periodo {
  return valor !== null && PERIODOS.includes(valor as Periodo);
}

export function inicioDoDia(data: Date): Date {
  const copia = new Date(data);
  copia.setHours(0, 0, 0, 0);
  return copia;
}

/** Início do período: hoje à 00:00, 7 dias atrás ou 30 dias atrás. */
export function desdePeriodo(periodo: Periodo): Date {
  const desde = inicioDoDia(new Date());

  if (periodo === "hoje") return desde;

  desde.setDate(desde.getDate() - (periodo === "semana" ? 6 : 29));
  return desde;
}
