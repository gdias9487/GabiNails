# GabiNails

Protótipo funcional de agendamento para **Gabi Barros Nails**, com área pública para clientes e painel administrativo. Dados mockados em `localStorage`, prontos para evolução com API + PostgreSQL.

## Requisitos

- Node.js 20+ (recomendado)
- npm 10+

## Como instalar

```bash
npm install
```

## Como executar

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Outros comandos

```bash
npm run lint
npm run test
npm run build
```

## Painel administrativo

Acesse `/admin` diretamente — nesta versão do protótipo **não há login** (e-mail/senha desabilitados). A autenticação real pode ser adicionada depois.

## Estrutura do projeto

```text
src/
├── app/                  # Rotas App Router (pública + admin)
├── components/
│   ├── admin/            # Shell, agenda, formulários do painel
│   ├── booking/          # (fluxo embutido em /agendar)
│   └── ui/               # Componentes estilo shadcn/ui
├── data/seed.ts          # Dados iniciais do protótipo
├── hooks/                # useAppData, auth, pricing
├── lib/
│   ├── availability/     # Regras de horários + testes Vitest
│   ├── brand.ts          # Identidade visual centralizada
│   ├── formatters/
│   ├── repositories/     # Camada de acesso aos dados
│   ├── storage/          # Abstração do localStorage
│   └── utils.ts
├── schemas/              # Zod + React Hook Form
└── types/                # Tipos TypeScript do domínio
```

## Funcionalidades implementadas

### Área pública

- Landing page com serviços, como funciona, sinal, política, endereço e horários
- Fluxo de agendamento em 6 etapas (serviço → adicionais → data/hora → dados → revisão → Pix)
- Resumo de preço/duração em tempo real
- Disponibilidade considerando duração, buffer, almoço, bloqueios e agendamentos
- Pix simulado com QR Code, copia e cola, cronômetro e botões de aprovação/cancelamento/expiração
- Tela de confirmação com ICS e WhatsApp

### Painel administrativo

- Login fictício (desabilitado nesta versão — acesso direto ao painel)
- Resumo do dia e indicadores
- Agenda (dia / semana / lista)
- Criar, editar, confirmar, concluir, no-show e cancelar agendamentos
- Bloqueios manuais
- CRUD de serviços e adicionais
- Lista de clientes com histórico
- Configurações da agenda (refletidas na área pública)
- Restaurar dados iniciais do protótipo
- Notificações simuladas (toast)

### Persistência

Tudo é salvo no `localStorage` via `dataStore` (`src/lib/repositories/data-store.ts`). Recarregar a página mantém os dados.

## Limitações do protótipo

- Sem Supabase / banco real
- Sem Mercado Pago / Pix real
- Sem WhatsApp API / e-mail real
- Sem autenticação real
- Sem webhooks ou reembolso
- Agenda sem biblioteca de calendário externa (visão própria)
- Conflitos de edição concorrente não se aplicam (single-browser)

## Como substituir os mocks por uma API

1. Manter os tipos em `src/types`.
2. Trocar `dataStore` por implementações HTTP (ex.: `fetch('/api/appointments')`) preservando a mesma interface pública.
3. Mover regras de disponibilidade (`src/lib/availability`) para o backend, reutilizando os testes.
4. Persistência: PostgreSQL (tabelas `services`, `service_options`, `customers`, `appointments`, `blocked_periods`, `settings`).
5. Pagamentos: criar reserva `pending_payment`, integrar Mercado Pago Pix e webhook para `confirmed` / `expired`.
6. Auth: substituir sessão fictícia por cookies/JWT (ex.: NextAuth ou Supabase Auth).

O ponto único de troca recomendado é `src/lib/repositories/data-store.ts`.

## Identidade visual

Nome do negócio: **Gabi Barros Nails**. Cores, tipografia e textos de marca ficam em `src/lib/brand.ts` e variáveis CSS em `src/app/globals.css`.

## Decisões de simplificação

- Formulário de agendamento público vive em uma página client (`/agendar`) com etapas locais, em vez de rotas por step.
- Buffer do serviço é aplicado ao final dos agendamentos existentes na geração de slots.
- Datas dos mocks de ocupação são relativas a “hoje/amanhã” para o protótipo permanecer demonstrável em qualquer dia.
