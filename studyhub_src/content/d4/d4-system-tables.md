---
id: d4-system-tables
title: "System tables: custo, auditoria e monitoramento de workloads"
subtitle: "Schemas billing, access, compute, lakeflow, query e storage; permissões, retenção e consultas de atribuição de custo."
domain: 4
order: 10
objectives: ["4.1"]
course: ["System Tables Permissions", "Compute System Tables"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [System Tables, Unity Catalog, Databricks SQL]
priority: "Alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Monitor account activity with system tables", "https://docs.databricks.com/aws/en/admin/system-tables/"]
  - ["Billable usage system table reference", "https://docs.databricks.com/aws/en/admin/system-tables/billing"]
  - ["Jobs system table reference (lakeflow schema)", "https://docs.databricks.com/aws/en/admin/system-tables/jobs"]
  - ["Audit log system table reference", "https://docs.databricks.com/aws/en/admin/system-tables/audit-logs"]
related: [d4-alerts, d4-jobs-monitoring, d8-troubleshooting, d6-least-privilege]
reflect:
  - q: "Um engenheiro de dados (não admin) precisa montar um dashboard de custo por job. O que um admin precisa conceder e qual o cuidado de governança?"
    a: "Um **metastore/account admin** concede `USE CATALOG` no catálogo `system`, `USE SCHEMA` nos schemas necessários (ex.: `billing`, `lakeflow`) e `SELECT` nas tabelas. Cuidado: system tables contêm dados de **toda a conta** (ex.: audit com e-mails/IPs); conceda só os schemas necessários ou exponha **views** filtradas em outro catálogo."
---

## O que são

**System tables** (*Databricks*) são tabelas **somente leitura**, mantidas pela plataforma no catálogo **`system`** do Unity Catalog, com dados operacionais da conta: uso faturável, preços, auditoria, lineage, compute, jobs, pipelines, query history, otimizações e mais.

| Schema.tabela (seleção) | Conteúdo | Retenção gratuita* |
|---|---|---|
| `system.billing.usage` | Consumo faturável (SKU, DBUs, `usage_metadata` com job/pipeline/warehouse, `custom_tags`) | Indefinida |
| `system.billing.list_prices` | Preços de lista por SKU ao longo do tempo | Indefinida |
| `system.access.audit` | Eventos de auditoria (quem fez o quê, onde) — *Public Preview* | 395 dias |
| `system.access.table_lineage` / `column_lineage` | Lineage de leitura/escrita | 395 dias |
| `system.compute.clusters` | Configurações de clusters (histórico de mudanças) | Indefinida |
| `system.compute.node_timeline` | Utilização (CPU, memória, rede) por nó, por minuto | 395 dias |
| `system.compute.warehouse_events` | Eventos de SQL warehouses (start/stop/scale) | 395 dias |
| `system.lakeflow.jobs`, `job_tasks` | Metadados de jobs/tasks | 395 dias |
| `system.lakeflow.job_run_timeline`, `job_task_run_timeline` | Execuções, estados, durações | 395 dias |
| `system.lakeflow.pipelines`, `pipeline_update_timeline` | Pipelines e atualizações | Indefinida / 395 dias |
| `system.query.history` | Histórico de queries (warehouses e serverless) | 395 dias |
| `system.storage.predictive_optimization_operations_history` | Operações da Predictive Optimization — *Public Preview* | 395 dias |

\* Doc conferida em 06/12/2026: retenção padrão de **395 dias** configurável pelo account admin entre 30 e 3.650 dias (acima de 395 gera cobrança de storage). Tabelas com retenção indefinida não são afetadas.

## Acesso e permissões

- Requer workspace com **Unity Catalog**; tabelas são **read-only**.
- Por padrão, só quem é **account admin e metastore admin** acessa.
- Outros usuários: um admin concede `USE CATALOG` em `system` + `USE SCHEMA` e `SELECT` nos schemas/tabelas.

```sql title="Conceder acesso mínimo para FinOps" kind="exec" env="Databricks SQL (metastore admin)"
GRANT USE CATALOG ON CATALOG system TO `finops`;
GRANT USE SCHEMA ON SCHEMA system.billing TO `finops`;
GRANT SELECT ON SCHEMA system.billing TO `finops`;
```

## Consultas essenciais

```sql title="Custo estimado por job nos últimos 30 dias" kind="exec" env="Databricks SQL"
SELECT u.usage_metadata.job_id                          AS job_id,
       j.name                                           AS job_name,
       SUM(u.usage_quantity * p.pricing.default)        AS est_cost_list_price
FROM system.billing.usage u
JOIN system.billing.list_prices p
  ON u.sku_name = p.sku_name
 AND u.usage_start_time >= p.price_start_time
 AND (p.price_end_time IS NULL OR u.usage_start_time < p.price_end_time)
LEFT JOIN (
  SELECT workspace_id, job_id, name
  FROM system.lakeflow.jobs
  QUALIFY row_number() OVER (PARTITION BY workspace_id, job_id ORDER BY change_time DESC) = 1
) j ON u.workspace_id = j.workspace_id AND u.usage_metadata.job_id = j.job_id
WHERE u.usage_date >= date_sub(current_date(), 30)
  AND u.usage_metadata.job_id IS NOT NULL
GROUP BY ALL
ORDER BY est_cost_list_price DESC;
```

```sql title="Jobs com falha recente" kind="exec" env="Databricks SQL"
SELECT workspace_id, job_id, run_id, result_state, period_start_time, period_end_time
FROM system.lakeflow.job_run_timeline
WHERE period_start_time >= current_timestamp() - INTERVAL 1 DAY
  AND result_state IN ('FAILED', 'TIMED_OUT', 'ERROR')
ORDER BY period_start_time DESC;
```

```sql title="Quem alterou permissões em uma tabela (auditoria)" kind="exec" env="Databricks SQL"
SELECT event_time, user_identity.email, action_name, request_params
FROM system.access.audit
WHERE service_name = 'unityCatalog'
  AND action_name IN ('updatePermissions')
  AND event_date >= current_date() - 7
ORDER BY event_time DESC;
```

:::info Atribuição de custos
Use **tags** em jobs/clusters/pipelines/warehouses (`custom_tags` em `system.billing.usage`) e políticas de compute para atribuir custo por equipe/projeto. Para serverless, há *budget policies* que adicionam tags ao uso serverless.
:::

:::warn Nomes de colunas e estados
Os exemplos seguem a referência pública das tabelas; colunas e valores de estado evoluem. Use `DESCRIBE TABLE system.<schema>.<tabela>` para confirmar no seu workspace.
:::

:::exam Foco na certificação
- Saiba **qual tabela** responde a cada pergunta: custo → `billing.usage` (+ `list_prices`); auditoria → `access.audit`; jobs → `lakeflow.*`; queries → `query.history`; utilização de nós → `compute.node_timeline`.
- Permissões: admin concede `USE CATALOG`/`USE SCHEMA`/`SELECT`; tabelas são read-only.
:::
