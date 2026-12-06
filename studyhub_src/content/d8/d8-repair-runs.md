---
id: d8-repair-runs
title: "Reparar runs com falha e sobrescrever parâmetros"
subtitle: "Repair run na UI e na API, reexecução seletiva, overrides, retries, idempotência e limites."
domain: 8
order: 20
objectives: ["8.2"]
course: ["Troubleshooting Jobs Failures"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Jobs, REST API, Databricks CLI]
priority: "Alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Troubleshoot and repair job failures", "https://docs.databricks.com/aws/en/jobs/repair-job-failures"]
  - ["Jobs API — Repair a job run", "https://docs.databricks.com/api/workspace/jobs/repairrun"]
  - ["Configure job parameters", "https://docs.databricks.com/aws/en/jobs/job-parameters"]
related: [d4-jobs-monitoring, d8-troubleshooting, d1-lakeflow-jobs]
reflect:
  - q: "Num job de 6 tasks, a task 4 falhou por um bug já corrigido; as tasks 5 e 6 dependem dela. O que o repair reexecuta e por que a idempotência importa?"
    a: "O repair reexecuta a task 4 (falha) e as dependentes 5 e 6 (que não rodaram / ficaram *upstream failed*), sem repetir 1–3 que tiveram sucesso. Se a task 4 chegou a escrever parcialmente antes de falhar, ela precisa ser **idempotente** (MERGE, overwrite de partição, `txnAppId/txnVersion`) para não duplicar dados na nova tentativa."
---

## Repair run

Quando um run termina sem sucesso, **Repair run** reexecuta **apenas as tasks com falha, puladas ou canceladas e suas dependentes** (cada uma desde o início), reaproveitando os resultados das que tiveram sucesso. É possível escolher tasks adicionais e **alterar parâmetros**. Cada repair cria uma nova tentativa no mesmo run (histórico preservado).

| Ponto | Detalhe |
|---|---|
| Onde | UI do run → *Repair run*; API `POST /api/2.2/jobs/runs/repair`; CLI `databricks jobs repair-run` |
| O que reexecuta | Tasks com falha/canceladas e dependentes; opcionalmente outras (`rerun_tasks`, `rerun_all_failed_tasks`, `rerun_dependent_tasks`) |
| Configuração | Usa as configurações **atuais** do job e das tasks (mudanças de caminho de notebook ou cluster valem no repair) |
| Limites | Só para jobs com **2+ tasks** (job de uma task: *Run now*); tasks desabilitadas só com `rerun_tasks`; jobs contínuos em backoff usam *Restart run* |
| Job clusters | Tasks que compartilham job cluster recebem um novo cluster (sufixo `_v1`…) |
| Parâmetros | Overrides de **job parameters** (ou parâmetros de task, conforme o tipo) aplicados só no repair |

```json title="Repair via API com override de parâmetro" kind="illus" env="Jobs API 2.2"
POST /api/2.2/jobs/runs/repair
{
  "run_id": 455644833,
  "rerun_all_failed_tasks": true,
  "rerun_dependent_tasks": true,
  "job_parameters": { "process_date": "2026-12-05" }
}
```

## Overrides de parâmetros no disparo

```bash title="Run now com parâmetros" kind="exec" env="Databricks CLI"
databricks jobs run-now 123456 --json '{"job_parameters": {"process_date": "2026-12-05", "full_refresh": "false"}}'
```

Job parameters são enviados a todas as tasks e lidos, em notebooks, com `dbutils.widgets.get("process_date")`; também podem ser referenciados como `{{job.parameters.process_date}}`.

:::compare Retry vs repair vs run now
| Critério | Retry (task) | Repair run | Run now (novo run) |
|---|---|---|---|
| Disparo | Automático na falha | Manual/API após término | Manual/API/trigger |
| Reaproveita sucesso | n/a | Sim | Não (roda tudo) |
| Parâmetros novos | Não | Sim | Sim |
| Caso típico | Falha transitória | Correção pontual | Reprocessamento completo |
:::

:::warn Idempotência
Repair e retries pressupõem tasks **idempotentes**: escritas com MERGE, `replaceWhere`, overwrite dinâmico de partição ou opções `txnAppId/txnVersion` em `foreachBatch`. Em serverless, a auto-otimização pode repetir tasks — desative-a para trabalho não idempotente.
:::

:::exam Foco na certificação
- Repair = só falhas + dependentes, com overrides possíveis.
- Diferenciar de retry e de novo run.
:::
