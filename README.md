# GabiNails

Agendamento da **Gabi Barros Nails**, com o site público e o painel da profissional. Os dados ficam no Postgres.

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

O painel fica em `/admin` e pede a senha da profissional.

## Estrutura do projeto

```text
src/
├── app/                  # Rotas App Router (pública + admin)
├── components/
│   ├── admin/            # Shell, agenda, formulários do painel
│   ├── booking/          # (fluxo embutido em /agendar)
│   └── ui/               # Componentes estilo shadcn/ui
├── data/seed.ts          # Valores padrão quando a configuração ainda não existe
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
- Pix da Efí, com copia e cola e confirmação do pagamento
- Tela de confirmação com ICS e WhatsApp

### Painel administrativo

- Acesso com senha
- Resumo do dia e indicadores
- Agenda (dia / semana / lista)
- Criar, editar, confirmar, concluir, no-show e cancelar agendamentos
- Bloqueios manuais
- CRUD de serviços e adicionais
- Lista de clientes com histórico
- Configurações da agenda (refletidas na área pública)
- Avisos na tela depois de salvar

### Persistência

Os cadastros ficam no Postgres. O painel lê e grava pelo `dataStore` em `src/lib/repositories/data-store.ts`.

## Identidade visual

Nome do negócio: **Gabi Barros Nails**. Cores, tipografia e textos de marca ficam em `src/lib/brand.ts` e variáveis CSS em `src/app/globals.css`.

## Decisões de simplificação

- O formulário público vive em `/agendar`.
- O serviço precisa terminar dentro da faixa do dia.
