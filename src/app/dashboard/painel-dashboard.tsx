"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Periodo = "hoje" | "semana" | "mes";

const PERIODOS: { id: Periodo; rotulo: string }[] = [
  { id: "hoje", rotulo: "Hoje" },
  { id: "semana", rotulo: "Últimos 7 dias" },
  { id: "mes", rotulo: "Últimos 30 dias" },
];

const STATUS_PEDIDO = [
  "PENDENTE",
  "EM_PREPARO",
  "SAIU_PARA_ENTREGA",
  "ENTREGUE",
  "CANCELADO",
] as const;

const ROTULO_STATUS: Record<string, string> = {
  PENDENTE: "Pendente",
  EM_PREPARO: "Em preparo",
  SAIU_PARA_ENTREGA: "Saiu para entrega",
  ENTREGUE: "Entregue",
  CANCELADO: "Cancelado",
};

const ROTULO_ESTADO: Record<string, string> = {
  INICIAL: "Inicial",
  INICIO: "Inicial",
  LINK_ENVIADO: "Link enviado",
  SELECAO: "Link enviado",
  PEDIDO_CONFIRMADO: "Pedido confirmado",
  CONFIRMACAO: "Pedido confirmado",
};

interface PontoSerie {
  rotulo: string;
  recebidas: number;
  enviadas: number;
}

interface PedidoResumo {
  id: number;
  telefoneCliente: string;
  status: string;
  confirmadoEm: string;
}

interface ConversaResumo {
  telefoneCliente: string;
  estadoAtual: string;
  ultimaInteracao: string;
}

interface RespostaMetricas {
  periodo: Periodo;
  desde: string;
  kpis: {
    atendimentos: number;
    conversasAtivas: number;
    recebidas: number;
    enviadas: number;
    pedidos: number;
    pendentes: number;
  };
  serie: PontoSerie[];
  pedidos: PedidoResumo[];
  conversas: ConversaResumo[];
  tempoExpiracaoMinutos: number;
  atualizadoEm: string;
}

const INTERVALO_ATUALIZACAO = 5000;

function formatarTelefone(telefone: string): string {
  const digitos = telefone.replace(/\D/g, "");

  if (digitos.length === 13) {
    return `+${digitos.slice(0, 2)} (${digitos.slice(2, 4)}) ${digitos.slice(4, 9)}-${digitos.slice(9)}`;
  }
  if (digitos.length === 12) {
    return `+${digitos.slice(0, 2)} (${digitos.slice(2, 4)}) ${digitos.slice(4, 8)}-${digitos.slice(8)}`;
  }
  return telefone;
}

function formatarDataHora(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function classeDoStatus(status: string): string {
  return `chip ${status.toLowerCase()}`;
}

function GraficoVolume({ serie }: { serie: PontoSerie[] }) {
  const largura = 760;
  const altura = 240;
  const margem = { topo: 16, direita: 12, baixo: 32, esquerda: 36 };

  const maximo = Math.max(1, ...serie.flatMap((ponto) => [ponto.recebidas, ponto.enviadas]));
  const areaLargura = largura - margem.esquerda - margem.direita;
  const areaAltura = altura - margem.topo - margem.baixo;
  const passo = areaLargura / Math.max(serie.length, 1);
  const larguraBarra = Math.min(16, Math.max(4, passo * 0.3));
  const intervaloRotulo = serie.length > 14 ? Math.ceil(serie.length / 8) : 1;

  return (
    <>
      <svg
        className="grafico"
        viewBox={`0 0 ${largura} ${altura}`}
        role="img"
        aria-label={`Volume de mensagens por intervalo no período selecionado. Recebidas e enviadas somam ${serie.reduce(
          (total, ponto) => total + ponto.recebidas + ponto.enviadas,
          0,
        )} mensagens.`}
      >
        {[0, 0.5, 1].map((fracao) => {
          const y = margem.topo + areaAltura * (1 - fracao);
          return (
            <g key={fracao}>
              <line
                x1={margem.esquerda}
                x2={largura - margem.direita}
                y1={y}
                y2={y}
                stroke="var(--mn-100)"
                strokeWidth="1"
              />
              <text
                x={margem.esquerda - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--mn-700)"
              >
                {Math.round(maximo * fracao)}
              </text>
            </g>
          );
        })}

        {serie.map((ponto, indice) => {
          const centroX = margem.esquerda + passo * indice + passo / 2;
          const alturaRecebidas = (ponto.recebidas / maximo) * areaAltura;
          const alturaEnviadas = (ponto.enviadas / maximo) * areaAltura;
          const baseY = margem.topo + areaAltura;

          return (
            <g key={ponto.rotulo}>
              <title>
                {`${ponto.rotulo}: ${ponto.recebidas} recebida(s), ${ponto.enviadas} enviada(s)`}
              </title>
              <rect
                x={centroX - larguraBarra - 1}
                y={baseY - alturaRecebidas}
                width={larguraBarra}
                height={Math.max(alturaRecebidas, ponto.recebidas > 0 ? 2 : 0)}
                rx="2"
                fill="var(--primary-100)"
              />
              <rect
                x={centroX + 1}
                y={baseY - alturaEnviadas}
                width={larguraBarra}
                height={Math.max(alturaEnviadas, ponto.enviadas > 0 ? 2 : 0)}
                rx="2"
                fill="var(--accent-register)"
              />
              {indice % intervaloRotulo === 0 && (
                <text
                  x={centroX}
                  y={altura - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--mn-700)"
                >
                  {ponto.rotulo}
                </text>
              )}
            </g>
          );
        })}

        <line
          x1={margem.esquerda}
          x2={largura - margem.direita}
          y1={margem.topo + areaAltura}
          y2={margem.topo + areaAltura}
          stroke="var(--mn-300)"
          strokeWidth="1"
        />
      </svg>

      <div className="legenda">
        <span>
          <span
            className="amostra"
            style={{ background: "var(--primary-100)" }}
            aria-hidden="true"
          />
          Recebidas
        </span>
        <span>
          <span
            className="amostra"
            style={{ background: "var(--accent-register)" }}
            aria-hidden="true"
          />
          Enviadas
        </span>
      </div>
    </>
  );
}

export default function PainelDashboard() {
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  const [dados, setDados] = useState<RespostaMetricas | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [rascunhos, setRascunhos] = useState<Record<number, string>>({});

  const carregar = useCallback(async () => {
    try {
      const resposta = await fetch(`/api/dashboard/metricas?periodo=${periodo}`, {
        cache: "no-store",
      });

      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);

      setDados((await resposta.json()) as RespostaMetricas);
      setErro(null);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Falha desconhecida");
    }
  }, [periodo]);

  useEffect(() => {
    void carregar();
    const intervalo = window.setInterval(() => {
      void carregar();
    }, INTERVALO_ATUALIZACAO);

    return () => window.clearInterval(intervalo);
  }, [carregar]);

  const resumoPedidos = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const pedido of dados?.pedidos ?? []) {
      mapa.set(pedido.status, (mapa.get(pedido.status) ?? 0) + 1);
    }
    return [...mapa.entries()];
  }, [dados]);

  async function alterarStatus(pedidoId: number) {
    const status = rascunhos[pedidoId];
    if (!status) return;

    setOcupado(true);
    setAviso(null);

    try {
      const resposta = await fetch(`/api/pedidos/${pedidoId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const corpo = (await resposta.json().catch(() => null)) as { erro?: string } | null;

      if (!resposta.ok) throw new Error(corpo?.erro ?? `HTTP ${resposta.status}`);

      setRascunhos((anterior) => {
        const copia = { ...anterior };
        delete copia[pedidoId];
        return copia;
      });
      setAviso(
        `Pedido #${pedidoId} atualizado para ${ROTULO_STATUS[status] ?? status}. Cliente notificado.`,
      );
      await carregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Falha ao atualizar o pedido");
    } finally {
      setOcupado(false);
    }
  }

  async function reiniciarSessao(telefone: string) {
    setOcupado(true);
    setAviso(null);

    try {
      const resposta = await fetch(`/api/conversas/${telefone}/reiniciar`, { method: "POST" });
      const corpo = (await resposta.json().catch(() => null)) as {
        erro?: string;
        mensagem?: string;
      } | null;

      if (!resposta.ok) throw new Error(corpo?.erro ?? `HTTP ${resposta.status}`);

      setAviso(
        corpo?.mensagem ??
          `Sessão de ${formatarTelefone(telefone)} reiniciada para o estado inicial.`,
      );
      await carregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Falha ao reiniciar a sessão");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <section className="filtros" aria-label="Período das métricas">
        {PERIODOS.map((opcao) => (
          <button
            type="button"
            key={opcao.id}
            className="filtro"
            aria-pressed={periodo === opcao.id}
            onClick={() => setPeriodo(opcao.id)}
          >
            {opcao.rotulo}
          </button>
        ))}
        <span className="atualizado">
          {dados
            ? `Atualizado às ${new Date(dados.atualizadoEm).toLocaleTimeString("pt-BR")} · a cada 5s`
            : "Carregando métricas…"}
        </span>
      </section>

      {erro && (
        <div className="alerta" role="alert">
          Não foi possível carregar as métricas ({erro}). Nova tentativa em instantes…
        </div>
      )}

      {aviso && (
        <div className="aviso-sucesso" role="status">
          {aviso}
        </div>
      )}

      <section className="kpi-grid" aria-label="Indicadores do período">
        <article className="kpi">
          <span className="rotulo">Atendimentos</span>
          <strong className="valor">{dados?.kpis.atendimentos ?? 0}</strong>
          <span className="nota">conversas com atividade no período</span>
        </article>
        <article className="kpi">
          <span className="rotulo">Conversas ativas</span>
          <strong className="valor">{dados?.kpis.conversasAtivas ?? 0}</strong>
          <span className="nota">
            em atendimento nos últimos {dados?.tempoExpiracaoMinutos ?? 60} min
          </span>
        </article>
        <article className="kpi">
          <span className="rotulo">Pedidos</span>
          <strong className="valor">{dados?.kpis.pedidos ?? 0}</strong>
          <span className="nota">{dados?.kpis.pendentes ?? 0} aguardando conclusão</span>
        </article>
        <article className="kpi">
          <span className="rotulo">Mensagens</span>
          <strong className="valor">
            {(dados?.kpis.recebidas ?? 0) + (dados?.kpis.enviadas ?? 0)}
          </strong>
          <span className="nota">
            {dados?.kpis.recebidas ?? 0} recebidas · {dados?.kpis.enviadas ?? 0} enviadas
          </span>
        </article>
      </section>

      <section className="secao" aria-labelledby="titulo-grafico">
        <div className="secao-topo">
          <h2 id="titulo-grafico">Volume de mensagens</h2>
          <a
            className="botao compacto"
            href={`/api/relatorios/exportar?tipo=mensagens&periodo=${periodo}`}
          >
            Exportar mensagens (CSV)
          </a>
        </div>
        <div className="cartao">
          {dados ? (
            <GraficoVolume serie={dados.serie} />
          ) : (
            <p className="vazio-linha">Carregando série de mensagens…</p>
          )}
        </div>
      </section>

      <section className="secao" aria-labelledby="titulo-pedidos">
        <div className="secao-topo">
          <h2 id="titulo-pedidos">Pedidos recentes</h2>
          <a
            className="botao compacto"
            href={`/api/relatorios/exportar?tipo=pedidos&periodo=${periodo}`}
          >
            Exportar pedidos (CSV)
          </a>
        </div>
        <div className="cartao">
          {dados && dados.pedidos.length > 0 ? (
            <table className="tabela">
              <caption className="visualmente-oculto">
                Pedidos confirmados no período, com alteração de status
              </caption>
              <thead>
                <tr>
                  <th scope="col">Pedido</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Confirmado em</th>
                  <th scope="col">Status</th>
                  <th scope="col">Alterar para</th>
                  <th scope="col">Ação</th>
                </tr>
              </thead>
              <tbody>
                {dados.pedidos.map((pedido) => (
                  <tr key={pedido.id}>
                    <td>#{pedido.id}</td>
                    <td>{formatarTelefone(pedido.telefoneCliente)}</td>
                    <td>{formatarDataHora(pedido.confirmadoEm)}</td>
                    <td>
                      <span className={classeDoStatus(pedido.status)}>
                        {ROTULO_STATUS[pedido.status] ?? pedido.status}
                      </span>
                    </td>
                    <td>
                      <label className="visualmente-oculto" htmlFor={`status-${pedido.id}`}>
                        Novo status do pedido {pedido.id}
                      </label>
                      <select
                        id={`status-${pedido.id}`}
                        className="seletor"
                        value={rascunhos[pedido.id] ?? pedido.status}
                        onChange={(evento) =>
                          setRascunhos((anterior) => ({
                            ...anterior,
                            [pedido.id]: evento.target.value,
                          }))
                        }
                      >
                        {STATUS_PEDIDO.map((status) => (
                          <option key={status} value={status}>
                            {ROTULO_STATUS[status]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="botao compacto primario"
                        disabled={ocupado || !rascunhos[pedido.id]}
                        onClick={() => void alterarStatus(pedido.id)}
                      >
                        Atualizar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="vazio-linha">Nenhum pedido confirmado neste período.</p>
          )}

          {resumoPedidos.length > 0 && (
            <p className="resumo-status">
              {resumoPedidos
                .map(([status, total]) => `${total} ${ROTULO_STATUS[status] ?? status}`)
                .join(" · ")}
            </p>
          )}
        </div>
      </section>

      <section className="secao" aria-labelledby="titulo-conversas">
        <div className="secao-topo">
          <h2 id="titulo-conversas">Conversas</h2>
          <a
            className="botao compacto"
            href={`/api/relatorios/exportar?tipo=conversas&periodo=${periodo}`}
          >
            Exportar conversas (CSV)
          </a>
        </div>
        <div className="cartao">
          {dados && dados.conversas.length > 0 ? (
            <table className="tabela">
              <caption className="visualmente-oculto">
                Conversas com atividade no período e respectivo estado da máquina de estados
              </caption>
              <thead>
                <tr>
                  <th scope="col">Cliente</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Última interação</th>
                  <th scope="col">Ação</th>
                </tr>
              </thead>
              <tbody>
                {dados.conversas.map((conversa) => (
                  <tr key={conversa.telefoneCliente}>
                    <td>{formatarTelefone(conversa.telefoneCliente)}</td>
                    <td>
                      <span className="chip">
                        {ROTULO_ESTADO[conversa.estadoAtual] ?? conversa.estadoAtual}
                      </span>
                    </td>
                    <td>{formatarDataHora(conversa.ultimaInteracao)}</td>
                    <td>
                      <button
                        type="button"
                        className="botao compacto"
                        disabled={ocupado}
                        onClick={() => void reiniciarSessao(conversa.telefoneCliente)}
                      >
                        Reiniciar sessão
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="vazio-linha">Nenhuma conversa com atividade neste período.</p>
          )}
        </div>
      </section>
    </>
  );
}
