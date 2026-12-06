---
id: d4-alerts
title: "Alertas: métricas, qualidade, custo, queries, segurança, AI agents e branching de jobs"
subtitle: "Databricks SQL alerts, anomaly detection de qualidade, notificações de jobs/pipelines e alert task com ramificação."
domain: 4
order: 40
objectives: ["4.4"]
course: ["Managing Alerts", "Job Notifications"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Databricks SQL, Lakeflow Jobs, Data Quality Monitoring, System Tables]
priority: "Alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Databricks SQL alerts", "https://docs.databricks.com/aws/en/sql/user/alerts/"]
  - ["SQL alert task for jobs", "https://docs.databricks.com/aws/en/jobs/alert"]
  - ["Anomaly detection (data quality monitoring)", "https://docs.databricks.com/aws/en/lakehouse-monitoring/anomaly-detection"]
  - ["Notification destinations", "https://docs.databricks.com/aws/en/admin/workspace-settings/notification-destinations"]
related: [d4-system-tables, d4-event-logs, d4-jobs-monitoring, d1-lakeflow-jobs]
reflect:
  - q: "Um alerta de custo dispara todos os dias e ninguém age. O que está errado no desenho e como corrigir?"
    a: "Alerta sem **ação operacional** vira ruído. Corrigir: limiar baseado em linha de base (ex.: +30% sobre a média de 7 dias por job/tag) em vez de valor absoluto; agregar por responsável (tags) e rotear para o **dono** do workload; incluir no payload o que investigar (job, SKU, variação); revisar periodicamente alertas sem ação e remover duplicados."
---

## Mapa de mecanismos

| Necessidade | Mecanismo |
|---|---|
| Métrica de negócio / KPI governado | **SQL alert** sobre query (inclusive sobre **metric views**) |
| Qualidade de dados (freshness, completeness) | **Anomaly detection** (data quality monitoring) por schema + alertas; expectations + SQL alert sobre o event log |
| Custo / uso | SQL alert sobre `system.billing.usage` (e *budgets*) |
| Saúde de warehouses e queries | SQL alert sobre `system.query.history` / `system.compute.warehouse_events` |
| Segurança / auditoria | SQL alert sobre `system.access.audit` |
| Qualidade de AI agents | SQL alert sobre métricas de avaliação/monitoramento de agentes |
| Falha/atraso de job ou pipeline | **Notificações** de jobs/pipelines (start, success, failure, duration, streaming backlog) |
| Decisão no fluxo | **Alert task** em Lakeflow Jobs + ramificação (If/Else) pelo estado |

## Databricks SQL alerts

- Rodam uma **query própria** em um **agendamento**, avaliam uma **condição** sobre o resultado (coluna, operador, limiar) e **notificam** em mudanças de estado (e-mail, Slack, Teams, PagerDuty, webhook via *notification destinations*).
- Estados: **`OK`**, **`TRIGGERED`**, **`ERROR`** (o `UNKNOWN` das alertas legadas não existe na nova experiência). Histórico de avaliações disponível.

```sql title="Query de alerta: falhas de expectation > 1% na última hora" kind="illus" env="Databricks SQL (event log publicado no UC)"
SELECT max(failed * 1.0 / nullif(passed + failed, 0)) AS worst_failure_ratio
FROM (
  SELECT e.passed_records AS passed, e.failed_records AS failed
  FROM main.ops.orders_pipeline_event_log
  LATERAL VIEW explode(from_json(details:flow_progress:data_quality:expectations,
     'array<struct<name:string,dataset:string,passed_records:bigint,failed_records:bigint>>')) x AS e
  WHERE event_type = 'flow_progress' AND timestamp >= current_timestamp() - INTERVAL 1 HOUR
);
-- condição do alerta: worst_failure_ratio > 0.01
```

## Alert task e branching em jobs

Um **SQL alert** pode ser uma **task** de Lakeflow Job: a condição é avaliada quando o job roda, e tasks a jusante **ramificam** pelo resultado, por exemplo com uma If/Else sobre `{{tasks.<alert_task>.output.alert_state}}` (`OK`/`TRIGGERED`…).

```yaml title="Ramificar pelo estado do alerta" kind="illus" env="Declarative Automation Bundles"
- task_key: check_freshness_alert          # task do tipo SQL alert
  # ...
- task_key: is_triggered
  depends_on: [{ task_key: check_freshness_alert }]
  condition_task:
    op: EQUAL_TO
    left: "{{tasks.check_freshness_alert.output.alert_state}}"
    right: "TRIGGERED"
- task_key: rebuild_and_notify
  depends_on: [{ task_key: is_triggered, outcome: "true" }]
```

## Anomaly detection (qualidade)

Habilitada por **schema** (ou até 50 schemas a partir do catálogo); monitora todas as tabelas quanto a **freshness** (quão recente foi a última atualização) e **completeness** (linhas nas últimas 24 h vs. faixa prevista), com base no histórico. Resultados no Catalog Explorer, na UI de Data Quality Monitoring e em `system.data_quality_monitoring.table_results`; alertas configuráveis com informação de causa raiz. Requer UC + serverless e `MANAGE` no schema/catálogo para habilitar.

## Boas práticas

- Cada alerta deve ter **dono**, **ação esperada** e **destino** certo.
- Limiar relativo (linha de base) > limiar absoluto quando há sazonalidade.
- Evite alertas redundantes (mesma causa disparando em vários níveis).
- Combine: notificações de job (falha) + alertas de dados (resultado errado mas job "verde").

:::exam Foco na certificação
- Escolher o mecanismo pelo tipo de sinal (tabela acima).
- SQL alerts: query + condição + agenda + destino; estados OK/TRIGGERED/ERROR.
- Alert task + If/Else = **branching** de jobs por resultado de alerta.
:::
