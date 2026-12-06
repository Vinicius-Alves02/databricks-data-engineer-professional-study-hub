---
id: d8-troubleshooting
title: "Troubleshooting com Spark UI, logs, system tables e Query Profile"
subtitle: "Roteiro de diagnóstico para falhas e lentidão: onde olhar primeiro conforme o sintoma."
domain: 8
order: 10
objectives: ["8.1"]
course: ["Troubleshooting Jobs Failures", "Debugging Code in Databricks Notebooks", "Cluster Best Practices · Cluster Monitoring"]
classes: [OFICIAL-EXAME, SPARK, PLATAFORMA]
tech: [Spark UI, Query Profile, System Tables, Lakeflow Jobs]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Diagnose cost and performance issues using the Spark UI", "https://docs.databricks.com/aws/en/optimizations/spark-ui-guide/"]
  - ["Query profile", "https://docs.databricks.com/aws/en/sql/user/queries/query-profile"]
  - ["Compute driver and worker logs", "https://docs.databricks.com/aws/en/compute/clusters-manage#driver-logs"]
  - ["Troubleshoot and repair job failures", "https://docs.databricks.com/aws/en/jobs/repair-job-failures"]
related: [d5-query-profile, d4-system-tables, d8-repair-runs, d4-event-logs, ref-spark-fundamentals]
reflect:
  - q: "Um stage tem 200 tasks; 199 terminam em 20 s e 1 leva 25 min. O que é e como confirmar e corrigir?"
    a: "**Data skew**. Confirmar na Spark UI (stage → summary metrics: max ≫ mediana em duration/shuffle read; ou na task lenta) ou no Query Profile (operador de join/aggregate com linhas desbalanceadas). Corrigir: AQE skew join (habilitado por padrão), filtrar/tratar chaves nulas ou dominantes, salting, broadcast da tabela menor ou mudar a chave de agregação."
---

## Por sintoma

| Sintoma | Primeiro lugar a olhar | Ferramenta seguinte |
|---|---|---|
| Task de job falhou | Saída/erro da task no **run** (stack trace) | Logs do driver (stdout/stderr/log4j) |
| `OutOfMemoryError` no driver | `collect()`, `toPandas()`, broadcast grande, muitos arquivos pequenos | Métricas do compute; Spark UI (Storage/Executors) |
| OOM/perda de executor | Spark UI → Executors (falhas, GC), stage com spill | Aumentar memória/partições; rever skew |
| Query SQL lenta | **Query Profile** (operador mais caro, linhas, spill, arquivos lidos/podados) | `system.query.history` para comparar execuções |
| Job lento de forma intermitente | Matriz de runs + `system.lakeflow.job_task_run_timeline` | `system.compute.node_timeline` (CPU/memória) |
| Stream atrasando | Streaming tab (input vs processing rate, batch duration) | Backlog metrics; state store; event log (pipelines) |
| Pipeline Lakeflow falhou | **Event log** (`level='ERROR'`), UI do pipeline | Flow específico; expectations |
| Custo inesperado | `system.billing.usage` por job/tag | Compute config, autoscaling |

## Spark UI: o essencial

- **Jobs → Stages → Tasks**: identifique o stage lento; em *Summary Metrics* compare mediana vs máximo (skew), veja **spill** (memória/disco) e **shuffle read/write**.
- **SQL / DataFrame**: plano físico com métricas por operador (scan, filtros empurrados, tipo de join: BroadcastHash vs SortMerge, AQE).
- **Executors**: tempo de GC, falhas, memória.
- **Storage**: caches (`cache()/persist()`) ocupando memória.
- **Structured Streaming**: taxas de entrada/processamento, duração de batch, state rows.

:::compat Serverless
Em compute serverless não há Spark UI clássica completa; use **Query Profile** (notebooks e SQL), histórico de queries e system tables.
:::

## Logs

| Log | Onde |
|---|---|
| Driver (stdout, stderr, log4j) | Compute → Driver logs; saída da task no run |
| Executores | Spark UI → Executors → logs |
| Entrega de logs | *Cluster log delivery* para um volume/caminho (classic) |
| Pipelines | Event log |
| Auditoria | `system.access.audit` |

```python title="Logging estruturado no notebook/job" kind="exec" env="Databricks Runtime (Python)"
import logging
log = logging.getLogger("orders_job")
log.setLevel(logging.INFO)
log.info("lote processado: linhas=%s versão=%s", 120_345, 87)   # aparece nos logs do driver
```

:::tip Debug em notebooks
O depurador interativo de notebooks Python (breakpoints, variáveis) ajuda em lógica local; para problemas distribuídos, reproduza com amostra (`limit`, `sample`) e leia planos com `df.explain("formatted")`.
:::

:::exam Foco na certificação
- Mapear sintoma → ferramenta (tabela acima).
- Reconhecer skew, spill, shuffle excessivo, broadcast inadequado, small files.
- Query Profile (SQL/serverless) vs Spark UI (classic) vs system tables (histórico) vs event log (pipelines).
:::
