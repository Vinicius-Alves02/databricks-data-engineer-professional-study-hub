---
id: d4-api-monitoring
title: "Monitorar jobs e pipelines com REST API, CLI e SDK"
subtitle: "Endpoints de Jobs e Pipelines, comandos do Databricks CLI, Databricks SDK para Python, autenticação e permissões mínimas."
domain: 4
order: 20
objectives: ["4.2"]
course: ["REST API", "Pipelines REST API", "Databricks CLI"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [REST API, Databricks CLI, Databricks SDK]
priority: "Alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Jobs API reference", "https://docs.databricks.com/api/workspace/jobs"]
  - ["Pipelines API reference", "https://docs.databricks.com/api/workspace/pipelines"]
  - ["Databricks CLI commands", "https://docs.databricks.com/aws/en/dev-tools/cli/commands"]
  - ["Databricks SDK for Python", "https://docs.databricks.com/aws/en/dev-tools/sdk-python"]
  - ["Authentication for Databricks automation (OAuth M2M)", "https://docs.databricks.com/aws/en/dev-tools/auth/"]
related: [d1-lakeflow-jobs, d4-jobs-monitoring, d4-event-logs, d8-repair-runs]
reflect:
  - q: "Um orquestrador externo precisa iniciar um job e esperar o término para decidir o próximo passo. Que chamadas faria e com qual identidade?"
    a: "Autenticar como **service principal** com OAuth M2M; dar ao SP a permissão **CAN MANAGE RUN** no job. Chamar `POST /api/2.2/jobs/run-now` (recebe `run_id`), depois consultar `GET /api/2.2/jobs/runs/get?run_id=…` até `state.life_cycle_state` ser terminal e ler `state.result_state` (ou `status` nas versões novas). Com SDK: `w.jobs.run_now(...).result()` faz o polling."
---

## Superfícies de automação

| Ferramenta | O que é | Bom para |
|---|---|---|
| **REST API** | Endpoints HTTP (`/api/2.2/jobs/...`, `/api/2.0/pipelines/...`) | Integração com qualquer linguagem/orquestrador |
| **Databricks CLI** (`databricks …`) | CLI oficial (Go) que envolve a API; inclui `bundle` | Scripts, CI/CD, operação manual |
| **Databricks SDK** (Python, Java, Go…) | Cliente tipado com paginação, retries e *waiters* | Automação em código, ferramentas internas |

## Jobs: monitoramento

| Ação | REST (Jobs API 2.2) | CLI |
|---|---|---|
| Listar jobs | `GET /api/2.2/jobs/list` | `databricks jobs list` |
| Detalhes do job | `GET /api/2.2/jobs/get?job_id=` | `databricks jobs get <job_id>` |
| Executar | `POST /api/2.2/jobs/run-now` | `databricks jobs run-now <job_id>` |
| Listar runs | `GET /api/2.2/jobs/runs/list?job_id=` | `databricks jobs list-runs --job-id <id>` |
| Estado de um run | `GET /api/2.2/jobs/runs/get?run_id=` | `databricks jobs get-run <run_id>` |
| Saída de uma task | `GET /api/2.2/jobs/runs/get-output?run_id=<task_run_id>` | `databricks jobs get-run-output <run_id>` |
| Cancelar | `POST /api/2.2/jobs/runs/cancel` | `databricks jobs cancel-run <run_id>` |
| Reparar | `POST /api/2.2/jobs/runs/repair` | `databricks jobs repair-run <run_id>` |

Estados importantes de um run: ciclo de vida (`PENDING`, `QUEUED`, `RUNNING`, `TERMINATING`, `TERMINATED`, `SKIPPED`, `INTERNAL_ERROR`) e resultado (`SUCCESS`, `FAILED`, `TIMEDOUT`, `CANCELED`…). Versões recentes da API também expõem um objeto `status` com `state` e `termination_details`.

## Pipelines: monitoramento

| Ação | REST (Pipelines API) | CLI |
|---|---|---|
| Listar pipelines | `GET /api/2.0/pipelines` | `databricks pipelines list-pipelines` |
| Estado/configuração | `GET /api/2.0/pipelines/{id}` | `databricks pipelines get <id>` |
| Iniciar atualização (opcional full refresh) | `POST /api/2.0/pipelines/{id}/updates` | `databricks pipelines start-update <id> [--full-refresh]` |
| Listar atualizações | `GET /api/2.0/pipelines/{id}/updates` | `databricks pipelines list-updates <id>` |
| Detalhe de atualização | `GET /api/2.0/pipelines/{id}/updates/{update_id}` | `databricks pipelines get-update <id> <update_id>` |
| Eventos | `GET /api/2.0/pipelines/{id}/events` | `databricks pipelines list-pipeline-events <id>` |
| Parar | `POST /api/2.0/pipelines/{id}/stop` | `databricks pipelines stop <id>` |

## SDK para Python

```python title="Disparar e aguardar um job; listar eventos de pipeline" kind="exec" env="pip install databricks-sdk; auth via perfil/variáveis de ambiente"
from databricks.sdk import WorkspaceClient

w = WorkspaceClient()   # usa DATABRICKS_HOST + OAuth (ex.: service principal) ou perfil do .databrickscfg

run = w.jobs.run_now(job_id=123456, job_parameters={"run_date": "2026-12-01"}).result()  # aguarda término
print(run.state.result_state, run.run_page_url)

for r in w.jobs.list_runs(job_id=123456, limit=5):
    print(r.run_id, r.state.life_cycle_state, r.state.result_state)

for ev in w.pipelines.list_pipeline_events(pipeline_id="abcd-1234", max_results=20):
    print(ev.timestamp, ev.event_type, ev.level, ev.message)
```

## Autenticação e permissões mínimas

- Prefira **OAuth** (U2M para pessoas, **M2M para service principals**) a tokens pessoais de longa duração.
- Permissões de job: `CAN VIEW` (ver runs), `CAN MANAGE RUN` (executar/cancelar/reparar), `CAN MANAGE`, `IS OWNER`.
- Permissões de pipeline: `CAN VIEW`, `CAN RUN`, `CAN MANAGE`, `IS OWNER`.
- Para monitoramento puro, conceda só **visualização**; para orquestração, `CAN MANAGE RUN`/`CAN RUN`.

:::compare REST API vs CLI vs SDK
| Critério | REST API | CLI | SDK |
|---|---|---|---|
| Linguagem | Qualquer (HTTP) | Shell | Python/Java/Go… |
| Paginação/retries | Você implementa | Embutido | Embutido |
| Esperar término | Polling manual | Flags/polling em scripts | `.result()` / waiters |
| Bundles | — | `databricks bundle …` | — |
| Melhor uso | Integrações heterogêneas | CI/CD e operação | Ferramentas e automações em código |
:::

:::exam Foco na certificação
Associe tarefa → endpoint/comando: iniciar (`run-now`, `start-update`), acompanhar (`runs/get`, `get-update`, eventos), reparar (`runs/repair`). Autenticação com **service principal**.
:::
