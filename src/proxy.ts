import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// Next.js 16: o antigo `middleware.ts` foi renomeado para `proxy.ts`.
// Esta camada protege a área administrativa e as APIs que expõem dados de
// clientes. O webhook (/api/webhook) e o health check seguem públicos.

function compararTempoConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;

  let diferenca = 0;
  for (let indice = 0; indice < a.length; indice += 1) {
    diferenca |= a.charCodeAt(indice) ^ b.charCodeAt(indice);
  }
  return diferenca === 0;
}

function credenciaisValidas(request: NextRequest, usuario: string, senha: string): boolean {
  const cabecalho = request.headers.get("authorization");

  if (!cabecalho?.startsWith("Basic ")) return false;

  // Usuário e senha devem ser ASCII (btoa não aceita caracteres fora de Latin-1).
  const esperado = btoa(`${usuario}:${senha}`);
  const recebido = cabecalho.slice("Basic ".length).trim();

  return compararTempoConstante(recebido, esperado);
}

export function proxy(request: NextRequest) {
  const usuario = process.env.DASHBOARD_USER;
  const senha = process.env.DASHBOARD_PASSWORD;

  if (!usuario || !senha) {
    // Fail-closed: em produção sem credenciais, a área administrativa não abre.
    if (process.env.NODE_ENV === "production") {
      return new NextResponse(
        "Área administrativa indisponível: defina DASHBOARD_USER e DASHBOARD_PASSWORD.",
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    console.warn(
      "[AERO] DASHBOARD_USER/DASHBOARD_PASSWORD não definidos — área administrativa liberada em desenvolvimento.",
    );
    return NextResponse.next();
  }

  if (credenciaisValidas(request, usuario, senha)) {
    return NextResponse.next();
  }

  return new NextResponse("Autenticação necessária", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="AERO", charset="UTF-8"',
      "Cache-Control": "no-store",
    },
  });
}

export const config = {
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    "/historico",
    "/historico/:path*",
    "/api/conversas",
    "/api/conversas/:path*",
    "/api/dashboard/:path*",
    "/api/pedidos/:path*",
    "/api/relatorios/:path*",
  ],
};
