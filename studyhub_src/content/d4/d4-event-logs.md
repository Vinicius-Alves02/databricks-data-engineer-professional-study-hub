---
id: d4-event-logs
title: "Event log de pipelines: saúde, qualidade e lineage"
subtitle: "Onde fica, quem acessa, tipos de evento e consultas para métricas de qualidade, progresso, backlog e refresh incremental."
domain: 4
order: 30
objectives: ["4.3"]
course: ["Lakeflow Spark Declarative Pipelines", "Data Quality Expectations"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Pipelines, Databricks SQL]
priority: "Alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Monitor pipelines with the event log", "https://docs.databricks.com/aws/en/ldp/monitor-event-logs"]
  - ["Pipeline event log schema", "https://docs.databricks.com/aws/en/ldp/monitor-event-log-schema"]
  - ["event_log table-valued function", "https://docs.databricks.com/aws/en/sql/language-manual/functions/event_log"]
related: [d3-expectations, d1-st-vs-mv, d4-alerts, d8-troubleshooting]
reflect:
  - q: "Você quer um alerta quando mais de 1% dos registros de qualquer expectation falharem na última atualização de um pipeline. Qual a fonte de dados e como montar?"
    a: "Fonte: **event log** do pipeline (de preferência publicado em uma tabela do UC), eventos `flow_progress` com `details:flow_progress.data_quality.expectations`. Consulta: explodir as expectations da última `update_id`, calcular `failed/(passed+failed)` por expectation e criar um **SQL alert** com condição > 0,01, com notificação a um destino (e-mail/Slack/webhook)."
---

## O que é

Todo pipeline Lakeflow grava um **event log** — uma tabela Delta com eventos de auditoria, progresso, qualidade de dados, lineage, recursos de compute e erros. É a principal fonte de **observabilidade** de pipelines.

| Aspecto (doc conferida em 06/12/2026) | Detalhe |
|---|---|
| Local padrão | Tabela Delta oculta `event_log_{pipeline_id}`; consulte com a TVF `event_log(...)` |
| Publicar no UC | Configurar *event log location* (catálogo, schema, nome) nas configurações avançadas ou no JSON do pipeline (`event_log`) |
| Quem consulta | Por padrão, o usuário **run-as** do pipeline; compartilhe via **views** sobre a tabela |
| Entre pipelines | System table `pipeline_events` (Beta) |
| Cuidado | Não apague o event log nem o catálogo/schema onde ele é publicado |

## Tipos de evento úteis

| `event_type` | Conteúdo |
|---|---|
| `create_update`, `update_progress` | Início e estados da atualização (`QUEUED`, `RUNNING`, `COMPLETED`, `FAILED`…) |
| `flow_progress` | Estados por flow, **linhas processadas**, **métricas de expectations**, backlog |
| `flow_definition` | Definição dos flows: `input_datasets`, `output_dataset`, schema → **lineage** |
| `operation_progress` | Progresso de operações (ex.: Auto Loader) |
| `cluster_resources`, `autoscale` | Recursos/autoscaling |
| `user_action` | Ações de usuários (start, stop, edição) |
| `planning_information` | Técnica de refresh de materialized views (incremental vs `FULL_RECOMPUTE`) |

Colunas principais: `id`, `sequence`, `origin` (pipeline, update, flow, dataset), `timestamp`, `message`, `level` (`INFO`, `WARN`, `ERROR`, `METRICS`), `event_type`, `details` (JSON) e `error`.

## Consultas

```sql title="View de trabalho e última atualização" kind="exec" env="Databricks SQL / notebook com acesso ao pipeline"
CREATE OR REPLACE TEMPORARY VIEW event_log_raw AS
SELECT * FROM event_log('<pipeline-id>');          -- ou event_log(TABLE(main.sales.orders_daily))

CREATE OR REPLACE TEMPORARY VIEW latest_update AS
SELECT origin.update_id AS update_id
FROM event_log_raw WHERE event_type = 'create_update'
ORDER BY timestamp DESC LIMIT 1;
```

```sql title="Métricas de qualidade (expectations) da última atualização" kind="exec" env="Databricks SQL"
SELECT e.dataset, e.name AS expectation,
       SUM(e.passed_records) AS passed, SUM(e.failed_records) AS failed
FROM (
  SELECT explode(from_json(details:flow_progress:data_quality:expectations,
         'array<struct<name:string,dataset:string,passed_records:bigint,failed_records:bigint>>')) AS e
  FROM event_log_raw, latest_update
  WHERE event_type = 'flow_progress' AND origin.update_id = latest_update.update_id
)
GROUP BY ALL;
```

```sql title="Erros e lineage" kind="exec" env="Databricks SQL"
-- erros recentes
SELECT timestamp, origin.flow_name, message, error
FROM event_log_raw WHERE level = 'ERROR' ORDER BY timestamp DESC LIMIT 20;

-- lineage: entradas e saída de cada flow
SELECT details:flow_definition.output_dataset AS output,
       details:flow_definition.input_datasets  AS inputs
FROM event_log_raw WHERE event_type = 'flow_definition';
```

:::compat Observação
A localização exata de alguns campos (ex.: informações de planejamento de refresh) pode aparecer como `event_type = 'planning_information'` ou em `details:planning_information` conforme a página consultada — confira o *event log schema* da versão vigente.
:::

:::exam Foco na certificação
- Event log = fonte de **saúde** (estados, erros), **qualidade** (`flow_progress.data_quality`) e **lineage** (`flow_definition`) do pipeline.
- Publicar no UC para compartilhar/alertar; acesso padrão restrito ao run-as.
:::
