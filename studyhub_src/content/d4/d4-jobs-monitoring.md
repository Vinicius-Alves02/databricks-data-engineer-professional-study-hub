---
id: d4-jobs-monitoring
title: "Monitorar Lakeflow Jobs pela UI e pela Jobs API"
subtitle: "Runs, matriz de execução, durações, notificações, thresholds, histórico e relação com SLOs."
domain: 4
order: 50
objectives: ["4.5"]
course: ["Job Notifications", "Lakeflow Jobs"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Jobs, REST API, System Tables]
priority: "Alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Monitoring and observability for Lakeflow Jobs", "https://docs.databricks.com/aws/en/jobs/monitor"]
  - ["Add notifications on a job", "https://docs.databricks.com/aws/en/jobs/notifications"]
  - ["Jobs API — runs/list, runs/get", "https://docs.databricks.com/api/workspace/jobs"]
related: [d4-api-monitoring, d4-system-tables, d8-repair-runs, d4-alerts]
reflect:
  - q: "Um job diário costuma levar 20 minutos, mas hoje está rodando há 2 horas sem falhar. Como você teria sido avisado e como investigaria?"
    a: "Configurando um **duration warning threshold** (ex.: 40 min) com notificação, e/ou **timeout** da task. Investigação: matriz de runs (qual task está lenta), Spark UI/Query Profile da task, `system.lakeflow.job_task_run_timeline` para comparar durações históricas, e métricas do compute (`node_timeline`) para ver se há subutilização/espera."
---

## UI de Jobs

| Visão | O que mostra |
|---|---|
| **Jobs & Pipelines** (lista) | Jobs, último status, dono, agendamento |
| **Runs** de um job | Histórico com status, duração, trigger, parâmetros |
| **Matriz de runs** | Grade tasks × runs com cor por estado e duração — identifica tasks instáveis/lentas |
| **Run individual** | DAG com estado de cada task, logs/saída, link para Spark UI/Query Profile, parâmetros, *Repair run* |
| **Job runs (workspace)** | Visão consolidada de runs de vários jobs, com filtros |

## Notificações e limites

| Configuração | Opções |
|---|---|
| Eventos | Start, Success, Failure, **Duration warning**, **Streaming backlog** (thresholds) |
| Destinos | E-mail; *notification destinations* (Slack, Microsoft Teams, PagerDuty, webhooks) |
| Escopo | Job e/ou task |
| Filtros | Silenciar notificações de runs pulados/cancelados; notificar só a última tentativa |
| Limites | **Timeout** (job/task), **duration threshold** (alerta), **streaming backlog threshold** (bytes/registros/segundos/arquivos) |

## Monitorar via API e system tables

```python title="Duração média e falhas dos últimos 20 runs" kind="exec" env="Databricks SDK para Python"
from databricks.sdk import WorkspaceClient
from statistics import mean

w = WorkspaceClient()
runs = list(w.jobs.list_runs(job_id=123456, completed_only=True, limit=20))
durs = [(r.end_time - r.start_time) / 60000 for r in runs if r.end_time and r.start_time]
fails = [r.run_id for r in runs if r.state and str(r.state.result_state).endswith("FAILED")]
print(f"duração média: {mean(durs):.1f} min · falhas: {fails}")
```

```sql title="Tendência de duração por task (system tables)" kind="exec" env="Databricks SQL"
SELECT task_key, date(period_start_time) AS dia,
       avg(timestampdiff(SECOND, period_start_time, period_end_time)) / 60 AS minutos
FROM system.lakeflow.job_task_run_timeline
WHERE job_id = '123456' AND period_start_time >= current_date() - 30
GROUP BY ALL ORDER BY dia;
```

:::compare Job retry vs repair run
| Critério | Retry (política da task) | Repair run |
|---|---|---|
| Quando | Automaticamente, durante o run, após falha da task | Manual/API, **depois** que o run terminou com falha |
| Escopo | A task que falhou | Tasks falhas e dependentes (ou selecionadas) |
| Parâmetros | Os mesmos | Pode **sobrescrever parâmetros** |
| Uso típico | Falhas transitórias (rede, spot) | Correção de código/dado/config e reexecução seletiva |
| Custo | Reexecuta só a task | Não reexecuta tasks bem-sucedidas |
:::

## Observabilidade e SLOs

- Defina **SLOs** por job (ex.: "terminar até 6h em 99% dos dias"), e derive alertas de **duração**, **freshness** das tabelas de saída e **taxa de falhas**.
- Use **tags** nos jobs para agrupar por domínio/equipe nas system tables.
- Diferencie **job verde com dado errado** (alertas de qualidade) de **job vermelho** (notificações de falha).

:::exam Foco na certificação
- Onde ver: matriz de runs (UI), `runs/list`/`runs/get` (API), `system.lakeflow.*` (histórico).
- Notificações: failure, duration warning e streaming backlog thresholds.
- Retry ≠ repair.
:::
