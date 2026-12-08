# Finance Tracker

Frontend Angular do sistema de gerenciamento financeiro pessoal **Finance Tracker**.

Frontend do Finance Tracker. Os dados vêm da API em `../api.nodejs.finance-tracker` (proxy `/api` em dev via `proxy.conf.json`; em produção via rewrite no `vercel.json`). Também roda como PWA e como APK Android (Capacitor). Veja `../DEPLOY.md` para publicar.

## Requisitos

- Node.js 20+
- npm 10+

## Como executar

O Git Bash desta máquina não encontra o `node` porque o nvm não tem versão ativa (`nvm current` = nenhum).

Antes de `ng` ou `npm`, ative o Node:

```bash
export PATH="/c/Users/Amanda Custodio/AppData/Local/nvm/v22.17.1:$PATH"
```

Depois:

```bash
npm install
npm start
```

Ou, no Prompt de Comando / duplo clique:

```bat
dev.cmd
```

Para só o build:

```bash
export PATH="/c/Users/Amanda Custodio/AppData/Local/nvm/v22.17.1:$PATH"
npx ng build
```

A aplicação sobe em `http://localhost:4200`.

## Login mock

- E-mail: `amanda@financeflow.com`
- Senha: `demo1234`

## Scripts

- `npm start` — servidor de desenvolvimento
- `npm run build` — build de produção
- `npm run lint` — ESLint

## Arquitetura

```
src/app/
  core/        models, utils, mocks, repositories, services, guards
  shared/      componentes reutilizáveis
  layout/      sidebar + header
  features/    dashboard, expenses, incomes, banks, credit-cards, categories, transactions, integrations, profile
```

A UI nunca acessa arrays mockados diretamente. Toda leitura/escrita passa pelos services.
