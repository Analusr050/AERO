import Link from "next/link";
import PainelDashboard from "./painel-dashboard";

export const metadata = {
  title: "AERO — Dashboard de gestão",
  description: "Atendimentos, pedidos e volume de mensagens do assistente em tempo real.",
};

export default function DashboardPage() {
  return (
    <main className="pagina" id="conteudo">
      <header className="cabecalho">
        <div>
          <Link className="voltar" href="/">
            ← AERO
          </Link>
          <h1>Dashboard de gestão</h1>
          <p>Atendimentos, pedidos e volume de mensagens atualizados em tempo real.</p>
        </div>
        <div className="filtros">
          <Link className="botao" href="/historico">
            Histórico de conversas
          </Link>
        </div>
      </header>

      <PainelDashboard />
    </main>
  );
}
