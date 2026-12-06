# SOURCE_REGISTER — fontes consultadas

**Atualizado:** 2026-12-06

## Fonte primária do escopo

| Documento | URL | Situação |
|---|---|---|
| Exam Guide — Data Engineer Professional (9 Oct 2026) | https://www.databricks.com/sites/default/files/2026-10/Databricks-Certified-Data-Engineer-Professional-Exam-Guide-9-Oct-2026.pdf | **Vigente** — base do blueprint (9 domínios, 45 objetivos, 60 questões, 120 min, USD 200, validade 2 anos) |
| Exam Guide — tradução PT (Oct 2026) | https://www.databricks.com/br/sites/default/files/2026-11/Databricks-Certified-Data-Engineer-Professional-Exam-Guide-Oct-2026_PT.pdf | Conferida; usada só para terminologia em português |
| Exam Guide "Oct 2026" (pasta 2026-09) | (versão anterior publicada no site) | Substituída pela de 9-Oct-2026 |
| Exam Guide — Jul 3 2026 | (versão anterior) | Obsoleta |
| Página da certificação | https://www.databricks.com/learn/certification/data-engineer-professional | Conferida em 06/12/2026 |

## Documentação técnica

- **Databricks** — docs.databricks.com/aws/en/… (Lakeflow Jobs, Lakeflow pipelines, Auto Loader, Lakeflow Connect, OpenSharing, Federation, Unity Catalog/ABAC, system tables, SQL alerts, bundles, Git folders, Delta/Iceberg, metric views, AI Functions). Cada tópico do Study Hub lista as páginas usadas no campo `refs` (visível em "Referências oficiais").
- **Apache Spark** — spark.apache.org/docs/latest (Structured Streaming, SQL tuning/AQE, PySpark testing, Spark Declarative Pipelines).
- **Delta Lake** — docs.delta.io e o PROTOCOL.md do repositório delta-io/delta.
- **Curso Udemy** do usuário — usado só para mapear aulas a objetivos (course.yaml); nenhum conteúdo copiado.

## Verificações pontuais registradas (06/12/2026)

| Fato | Fonte | Uso |
|---|---|---|
| Sintaxe `CREATE POLICY` (ROW FILTER / COLUMN MASK, WHEN, MATCH COLUMNS, ON COLUMN, USING COLUMNS), DBR 16.4+/serverless | abac/policies | d6-abac, api |
| Repair run: falhas/puladas/canceladas + dependentes; configurações atuais; jobs com 2+ tasks; overrides | jobs/repair-job-failures | d8-repair-runs |
| `ai_mask` (classificadores `NAME`, `EMAIL_ADDRESS`…; DBR 15.4 LTS+) | functions/ai_mask | d3, d6, api |
| Metric views YAML 1.1 (`fields` ≈ `dimensions`, `joins` com `on`/`using`) | metric-views/yaml-ref | d9-dimensional |
| Deployment modes development/production | bundles/deployment-modes | d8-bundles-deploy |
| Serverless performance modes, limitações, high memory | compute/serverless/* | d1-compute |
| Liquid clustering, `CLUSTER BY AUTO`, `OPTIMIZE FULL` | delta/clustering | d5, d9 |
| Event log, schema, `event_log()` | ldp/monitor-event-logs | d4-event-logs |
| SQL alerts (OK/TRIGGERED/ERROR), alert task | sql/user/alerts, jobs/alert | d4-alerts |
| Anomaly detection (freshness/completeness) | lakehouse-monitoring/anomaly-detection | d4-alerts |

## Divergências de nomenclatura (nome atual × anterior)

Lakeflow Jobs × Workflows · Lakeflow Spark Declarative Pipelines × DLT · AUTO CDC × APPLY CHANGES · Declarative Automation Bundles × Databricks Asset Bundles · OpenSharing × Delta Sharing · Git folders × Repos · disk cache × Delta cache. O Exam Guide e a doc atual usam os nomes novos; o curso Udemy pode usar os antigos.

## Inconsistências conhecidas na documentação

- Informações de planejamento de refresh de MVs aparecem como `event_type = 'planning_information'` numa página e em `details` em outra — registrado no tópico d4-event-logs.

## Limitação de verificação

A checagem automática de status HTTP de todas as 180 URLs não pôde ser executada (proxy do ambiente de build nega conexões diretas). As páginas foram consultadas individualmente durante a pesquisa; recomenda-se abrir as referências de cada tópico ao estudá-lo.
