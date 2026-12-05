# DEPLOY — AERO

Roteiro para publicar o AERO (Next.js 16 + Prisma + PostgreSQL) na Vercel, conectar o
WhatsApp Cloud API e verificar que está tudo funcionando.

> Repositório: `https://github.com/Analusr050/AERO`
> Stack: Next.js 16 (App Router) · React 19 · Prisma 6 · PostgreSQL
> Área pública: `/`, `/api/health`, `/api/webhook`
> Área administrativa (Basic Auth): `/dashboard`, `/historico` e as APIs de dados

---

## 0. Arquitetura em produção

```
WhatsApp do cliente
      │  webhook (POST /api/webhook, assinado com X-Hub-Signature-256)
      ▼
Vercel (Next.js)  ──►  PostgreSQL gerenciado (com pooler)
      │                     ▲
      │  Graph API          │  Prisma
      ▼                     │
WhatsApp do proprietário ───┘

Painel (/dashboard, /historico) ── Basic Auth ── dados do banco
```

---

## 1. Antes de subir (checklist local)

Rode tudo a partir da raiz do projeto. Nada aqui altera dados: `npm ci` reinstala
`node_modules`, `npm run build` gera `.next`.

```bash
# 1.1 Instalação reprodutível (o package.json já tem postinstall: prisma generate)
rm -rf node_modules .next
npm ci

# 1.2 Lint
npm run lint

# 1.3 Build de produção — o teste mais importante
npm run build
#    ✅ esperado: "Compiled successfully", lista de rotas e "ƒ Proxy (Middleware)"
#    ❌ se aparecer "Failed to type check", a instalação está incompleta: repita 1.1

# 1.4 Banco e migrations
npx prisma validate
npx prisma migrate status          # deve dizer "Database schema is up to date"
git status --short prisma/migrations   # as migrations precisam estar commitadas

# 1.5 Testes de integração (com o servidor em outro terminal)
npm run dev &
sleep 15
node tests/bot-engine.test.mjs     # FSM, timeout, botão, pedido
npm run test:historico             # persistência e deduplicação
npm run verificar                  # totais no banco
kill %1

# 1.6 Segredos
git ls-files | grep -i "\.env$" || echo "ok: nenhum .env versionado"
grep -rniE "(WHATSAPP_TOKEN|APP_SECRET|postgres://[^\"']*:[^\"']*@)" src scripts tests prisma \
  | grep -v "process.env" || echo "ok: nenhum segredo no código"
```

Cuidado com o comando `npm run dev &` + `kill %1`: o Next pode deixar um processo
filho (`next-server`) vivo. Se a porta 3000 ficar ocupada depois, use
`pkill -f "next dev"; pkill -f "next-server"`.

---

## 2. GitHub

```bash
git status --short                 # revise o que vai entrar
git diff --stat

git add -A
git status --short                 # confirme que .env NAO aparece

git commit -m "feat: modelo completo, dashboard, HMAC, rate limit e exportacao"
git checkout -b feat/sprint4-5
git push -u origin feat/sprint4-5
```

Abra o Pull Request no GitHub e faça o merge só depois que o item 1 passar.
As migrations **precisam** estar no repositório: sem elas o deploy não cria as
tabelas.

---

## 3. Banco de dados gerenciado

O PostgreSQL local (`aero_dev`) não serve para produção. Escolha um provedor com
**connection pooling** (obrigatório em ambiente serverless) e backups automáticos.
Neon, Supabase e Railway são opções comuns — confirme preço e região antes.

A `DATABASE_URL` de produção deve ser a **URL com pooler**:

```bash
# Neon (host com sufixo -pooler)
postgresql://usuario:senha@ep-xxxx-pooler.regiao.aws.neon.tech/neondb?sslmode=require

# Supabase (porta 6543 + pgbouncer)
postgresql://usuario:senha@host:6543/postgres?pgbouncer=true&connection_limit=1
```

Crie as tabelas **apontando para o banco de produção** (nunca use `migrate dev`
em produção — ele pode resetar dados):

```bash
export DATABASE_URL="postgresql://...pooler..."
npx prisma migrate deploy
DATABASE_URL="$DATABASE_URL" npm run seed   # plano, estabelecimento e configuração do bot
```

Se o provedor exigir uma URL separada para migrations, adicione no
`prisma/schema.prisma`:

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

`DIRECT_URL` recebe a conexão sem pooler; a aplicação continua usando
`DATABASE_URL`.

---

## 4. Vercel

1. **Add New Project** → importe o repositório do GitHub.
2. Framework: **Next.js** (detectado automaticamente).
3. O `package.json` já declara `engines.node >= 20` e `postinstall: prisma generate`,
   então o Prisma Client é gerado no build. Se preferir sobrescrever, use o build
   command `prisma generate && next build`.
4. **Environment Variables** (Production e Preview):

| Variável | Exemplo / observação |
|---|---|
| `DATABASE_URL` | URL **com pooler** do item 3 |
| `VERIFY_TOKEN` | mesmo valor configurado na Meta |
| `WHATSAPP_TOKEN` | token permanente do app Meta |
| `WHATSAPP_PHONE_ID` | id do número no WhatsApp Cloud API |
| `WHATSAPP_APP_SECRET` | App Secret; **ativa** a validação HMAC |
| `WHATSAPP_MOCK` | `false` em produção |
| `LINK_CARDAPIO` | URL pública do cardápio |
| `TELEFONE_PROPRIETARIO` | número que recebe a notificação de pedido |
| `ESTABELECIMENTO_ID` | id criado pelo seed (normalmente `1`) |
| `RATE_LIMIT_MAX` | `120` (requisições por IP na janela) |
| `RATE_LIMIT_JANELA_MS` | `60000` |
| `DASHBOARD_USER` | usuário do Basic Auth (ASCII) |
| `DASHBOARD_PASSWORD` | senha do Basic Auth (ASCII) |

> Sem `DASHBOARD_USER`/`DASHBOARD_PASSWORD` em produção, a área administrativa
> responde **503** por segurança (fail-closed) — é intencional.

5. Escolha a **região da função próxima do banco** (ex.: `gru1` com banco em São
   Paulo). Cada salto de região aparece na latência do webhook.
6. Deploy → abra `https://SEU-APP.vercel.app/api/health` e confirme `{"status":"ok"}`.

---

## 5. Domínio e SSL

Vercel → **Settings → Domains** → adicione o domínio.

- Subdomínio (`app.seusite.com`): CNAME para `cname.vercel-dns.com`
- Domínio raiz (`seusite.com`): registros A `76.76.21.21` (confirme o alvo no
  painel da Vercel, ele muda)
- SSL é emitido automaticamente; aguarde **Valid Configuration** antes de apontar
  o webhook da Meta para o domínio.

---

## 6. Meta / WhatsApp Cloud API

1. developers.facebook.com → seu App → **WhatsApp → Configuration**.
2. **Webhook**: URL `https://SEU-DOMINIO/api/webhook` e o Verify Token igual a
   `VERIFY_TOKEN`.
3. Clique **Verify and save** (a Meta chama o `GET`, que devolve o `hub.challenge`).
4. **Subscribe** no campo `messages`.
5. Copie o **App Secret** para `WHATSAPP_APP_SECRET` na Vercel e faça redeploy.
   A partir daí o `POST` só aceita requisições com `X-Hub-Signature-256` válido.
6. Adicione seu número em *To* (número de teste) e valide o fluxo real.

---

## 7. Smoke test pós-deploy

```bash
BASE="https://SEU-DOMINIO"

curl -s "$BASE/api/health"                       # {"status":"ok",...}
curl -s -o /dev/null -w "%{http_code}\n" "$BASE/dashboard"          # 401
curl -s -o /dev/null -w "%{http_code}\n" -u "USUARIO:SENHA" "$BASE/dashboard"  # 200
curl -s -o /dev/null -w "%{http_code}\n" "$BASE/api/conversas"      # 401
curl -s -o /dev/null -w "%{http_code}\n" -u "USUARIO:SENHA" "$BASE/api/conversas"  # 200
curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST -H "Content-Type: application/json" -d '{}' "$BASE/api/webhook"   # 401 (HMAC)
```

Pelo WhatsApp real: envie “oi” → saudação com botões → toque em **Confirmar
pedido** → mensagem de confirmação → o número do proprietário recebe o aviso de
novo pedido → responda “status” → status vindo de `PEDIDOS`.

No painel: veja a conversa, altere o status de um pedido (o cliente recebe a
atualização) e baixe um CSV.

---

## 8. Operação

- **Uptime**: monitore `GET /api/health` (UptimeRobot, BetterStack), intervalo de 5 min.
- **Erros**: a tabela `LogErro` guarda falha de HMAC, rate limit, JSON inválido e
  exceções das rotas:
  ```sql
  SELECT "origem", "mensagem", "criadoEm"
  FROM "LogErro" ORDER BY "criadoEm" DESC LIMIT 20;
  ```
- **Backups**: ative no provedor e faça um restore de teste antes da defesa.
- **Rollback**: Vercel mantém deploys anteriores (Deployments → Promote). Em caso
  de migration problemática, reverta o código e aplique uma migration corretiva —
  nunca `migrate reset` em produção.

---

## 9. Problemas conhecidos

| Sintoma | Causa provável | Solução |
|---|---|---|
| `Failed to type check` no build local | `node_modules/next` incompleto | `rm -rf node_modules .next && npm ci` |
| `Module not found: @prisma/client` | Prisma Client não gerado | `npx prisma generate` (já no `postinstall`) |
| `Authentication failed against database server` | senha/URL errada ou pooler ausente | revisar `DATABASE_URL` e `sslmode` |
| Webhook responde 401 sempre | `WHATSAPP_APP_SECRET` preenchido, mas a Meta envia outro segredo | conferir o App Secret |
| Webhook responde 429 | rate limit baixo para o volume | ajustar `RATE_LIMIT_MAX` |
| Bot não responde | `WHATSAPP_MOCK=true` ou `TOKEN`/`PHONE_ID` vazios | corrigir variáveis |
| Área administrativa em 503 | `DASHBOARD_USER`/`DASHBOARD_PASSWORD` ausentes | definir e redeployar |
| `Request Entity Too Large` / payload grande | limite de body serverless | manter payload da Meta como recebido |

---

## 10. Limitações atuais (não escondidas)

- **Rate limit em memória**: vale por instância. Com várias instâncias, trocar por
  Redis/Upstash.
- **Basic Auth**: barreira simples para a entrega acadêmica; não tem logout,
  auditoria por usuário nem níveis de permissão. Para evoluir: NextAuth/Auth.js.
- **`Mensagem` não tem vínculo com estabelecimento**: o volume do gráfico soma
  toda a tabela (ok para um tenant).
- **CSV limitado a 5.000 linhas** por arquivo.
- **Sem testes automatizados de HMAC e rate limit** (foram validados manualmente
  com servidor configurado).
- **Deploy, domínio, conta Meta e ngrok** dependem de contas externas — este
  documento descreve os passos, não os executa.
