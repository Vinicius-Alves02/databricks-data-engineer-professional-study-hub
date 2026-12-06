# CURRICULUM_MAP — Exam Guide (9 out. 2026) × tópicos × curso Udemy

**Atualizado:** 2026-12-06 · gerado a partir de `studyhub_src/` (blueprint.yaml, course.yaml, front matter dos tópicos).

## Domínio 1 — Desenvolvimento de código para processamento de dados com Python e SQL (23%)

| Objetivo | Descrição | Tópicos no Study Hub | Aulas Udemy relacionadas |
|---|---|---|---|
| 1.1 | Estruturar projetos Python para Declarative Automation Bundles, favorecendo modularidade e CI/CD. | `d1-python-projects` | Databricks Asset Bundles · DAB Important Commands; Relative Imports; Installing Wheels from UC Volumes |
| 1.2 | Diagnosticar falhas de instalação/dependência de bibliotecas externas em serverless, pipelines e recursos implantados por bundle. | `d1-python-projects` | Databricks Asset Bundles · DAB Important Commands; Relative Imports; Installing Wheels from UC Volumes |
| 1.3 | Desenvolver UDFs em Pandas, Python e SQL, incluindo funções registradas no Unity Catalog. | `d1-udfs` | PySpark UDFs · Pandas UDFs on Groups; Python UDFs in Unity Catalog |
| 1.4 | Construir pipelines de streaming de produção com Lakeflow Pipelines e Auto Loader. | `d1-lakeflow-pipelines`, `d2-auto-loader` | Auto Loader for Reliable Ingestion; Lakeflow Spark Declarative Pipelines |
| 1.5 | Automatizar ETL com Lakeflow Jobs via UI, REST API e CLI. | `d1-lakeflow-jobs` | Lakeflow Jobs · Advanced Jobs Configurations; Orchestrating Lakeflow Pipelines |
| 1.6 | Escolher entre streaming table e materialized view considerando latência, custo e necessidade de refresh. | `d1-st-vs-mv` | Materialized Gold Tables; Incremental Refresh for Materialized Views |
| 1.7 | Implementar CDC com as AUTO CDC APIs, incluindo SCD Type 1 e Type 2. | `d1-auto-cdc-scd` | Slowly Changing Dimensions · Type 2 SCD; Change Data Capture · Processing CDC Feed; AUTO CDC APIs |
| 1.8 | Escolher entre Structured Streaming e Declarative Pipelines para ETL escalável. | `d1-streaming-vs-pipelines` | Lakeflow Spark Declarative Pipelines |
| 1.9 | Construir Lakeflow Jobs com condições If/Else e laços For Each. | `d1-lakeflow-jobs` | Lakeflow Jobs · Advanced Jobs Configurations; Orchestrating Lakeflow Pipelines |
| 1.10 | Escolher configuração de compute e dependências: serverless, tasks de alta memória e auto-optimization. | `d1-compute` | Lakeflow Jobs · Advanced Jobs Configurations; Cluster Best Practices · Cluster Monitoring |
| 1.11 | Escrever testes unitários e de integração para verificar a correção de DataFrames. | `d1-testing` | Data Pipeline Testing · Developing Unit Tests · Organizing Transformations for Testing; Debugging Code in Databricks Notebooks |
| 1.12 | Aplicar semântica de streaming com estado: watermarks, output modes, foreachBatch e checkpoints. | `d1-streaming-stateful` | Streaming from Multiplex Bronze; Streaming Deduplication · dropDuplicatesWithinWatermark; Stream-Stream Joins · Stream-Static Join; Custom Stateful Processing |

## Domínio 2 — Ingestão e aquisição de dados (12%)

| Objetivo | Descrição | Tópicos no Study Hub | Aulas Udemy relacionadas |
|---|---|---|---|
| 2.1 | Ingerir múltiplos formatos e fontes (Delta, Parquet, JSON, Iceberg, CSV, binário), de message buses e cloud storage. | `d2-auto-loader`, `d2-formats-sources` | Bronze Ingestion Patterns; Multiplex Bronze; Auto Loader for Reliable Ingestion; Streaming from Multiplex Bronze |
| 2.2 | Configurar pipelines CDC incrementais com destino Delta ou Iceberg. | `d2-cdc-incremental` | Change Data Capture · Processing CDC Feed |
| 2.3 | Configurar ingestão CDC de SQL Server, MySQL e PostgreSQL com Lakeflow Connect. | `d2-lakeflow-connect` | — |
| 2.4 | Implementar OpenSharing (Databricks-to-Databricks e Databricks-to-Open) e Clean Rooms. | `d2-sharing` | Delta Sharing · OpenSharing · Databricks Clean Rooms |
| 2.5 | Configurar Lakehouse Federation com governança e credenciais no nível da conexão. | `d2-federation` | Lakehouse Federation · Lakehouse Federation SQL Syntax |

## Domínio 3 — Manipulação de dados (12%)

| Objetivo | Descrição | Tópicos no Study Hub | Aulas Udemy relacionadas |
|---|---|---|---|
| 3.1 | Aplicar window functions, joins e agregações em Spark SQL e PySpark. | `d3-windows-joins` | Window Functions · Window Frames |
| 3.2 | Modelar e consultar dados semiestruturados com o tipo VARIANT. | `d3-variant` | VARIANT Data Type |
| 3.3 | Usar AI Functions (ex.: ai_query) dentro de pipelines. | `d3-ai-functions` | Data Manipulation with AI |
| 3.4 | Aplicar expectations de qualidade para colocar em quarentena, descartar ou falhar registros inválidos. | `d3-expectations` | Quality Enforcement; Data Quality Expectations |

## Domínio 4 — Monitoramento e alertas (10%)

| Objetivo | Descrição | Tópicos no Study Hub | Aulas Udemy relacionadas |
|---|---|---|---|
| 4.1 | Usar system tables para custo, auditoria e monitoramento de workloads. | `d4-system-tables` | System Tables Permissions · Compute System Tables |
| 4.2 | Usar REST API, CLI e SDK para monitorar jobs e pipelines. | `d4-api-monitoring` | REST API · Pipelines REST API; Databricks CLI · Databricks CLI for Git Folders |
| 4.3 | Usar o event log de pipelines para monitorar saúde e qualidade de dados. | `d4-event-logs` | — |
| 4.4 | Usar alertas (métricas, qualidade, custo, saúde de queries, segurança, AI agents e branching de jobs). | `d4-alerts` | Job Notifications; Managing Alerts |
| 4.5 | Usar a UI e a API de Lakeflow Jobs para monitorar status e performance. | `d4-jobs-monitoring` | Job Notifications |

## Domínio 5 — Otimização de custo e performance (15%)

| Objetivo | Descrição | Tópicos no Study Hub | Aulas Udemy relacionadas |
|---|---|---|---|
| 5.1 | Explicar como managed tables, Predictive Optimization e Liquid Clustering reduzem esforço de manutenção. | `d5-managed-po` | Predictive Optimization |
| 5.2 | Escolher a técnica de otimização Delta adequada a um padrão de acesso. | `d5-deletion-vectors`, `d5-layout-clustering` | Partitioning Delta Lake Tables; Optimizing Data File Layout · Force Reclustering; Auto Optimize; Deletion Vectors |
| 5.3 | Explicar como o disk cache (Delta cache) acelera leituras repetidas. | `d5-disk-cache` | Disk Caching |
| 5.4 | Usar Change Data Feed para processamento incremental em nível de linha. | `d5-cdf` | Delta Lake CDF; Propagating Deletes |
| 5.5 | Usar o Query Profile para identificar gargalos. | `d5-query-profile` | Query Profile |
| 5.6 | Comparar Liquid Clustering com particionamento e ZORDER. | `d5-layout-clustering` | Partitioning Delta Lake Tables; Optimizing Data File Layout · Force Reclustering; Auto Optimize |

## Domínio 6 — Segurança e conformidade (8%)

| Objetivo | Descrição | Tópicos no Study Hub | Aulas Udemy relacionadas |
|---|---|---|---|
| 6.1 | Aplicar ACLs de menor privilégio a objetos do Unity Catalog e do workspace. | `d6-least-privilege` | Unity Catalog |
| 6.2 | Aplicar políticas ABAC com governed tags para row filters e column masks. | `d6-abac` | Fine-Grained Access Control |
| 6.3 | Aplicar métodos de anonimização e pseudonimização. | `d6-anonymization` | PII Data Security |
| 6.4 | Construir pipelines conformes que detectam e mascaram PII em batch e streaming. | `d6-pii-pipelines` | PII Data Security |
| 6.5 | Implementar expurgo de dados para políticas de retenção e exclusão. | `d6-purging` | Propagating Deletes |

## Domínio 7 — Governança de dados (5%)

| Objetivo | Descrição | Tópicos no Study Hub | Aulas Udemy relacionadas |
|---|---|---|---|
| 7.1 | Usar tags e comentários do Unity Catalog para descoberta (discoverability). | `d7-tags-comments` | Managing Comments |
| 7.2 | Entender a herança de permissões no Unity Catalog. | `d7-inheritance` | Privilege Inheritance |

## Domínio 8 — Depuração e implantação (10%)

| Objetivo | Descrição | Tópicos no Study Hub | Aulas Udemy relacionadas |
|---|---|---|---|
| 8.1 | Usar Spark UI, logs, system tables e Query Profile para troubleshooting. | `d8-troubleshooting` | Troubleshooting Jobs Failures; Debugging Code in Databricks Notebooks; Cluster Best Practices · Cluster Monitoring |
| 8.2 | Reparar execuções de jobs com falha e aplicar overrides de parâmetros. | `d8-repair-runs` | Troubleshooting Jobs Failures |
| 8.3 | Implantar recursos com Declarative Automation Bundles. | `d8-bundles-deploy` | Databricks Asset Bundles · DAB Important Commands |
| 8.4 | Configurar CI/CD baseado em Git com Git folders. | `d8-git-cicd` | Databricks CLI · Databricks CLI for Git Folders |

## Domínio 9 — Modelagem de dados (5%)

| Objetivo | Descrição | Tópicos no Study Hub | Aulas Udemy relacionadas |
|---|---|---|---|
| 9.1 | Projetar layouts escaláveis de tabelas Delta/Iceberg com particionamento, clustering e compactação. | `d9-layout` | Partitioning Delta Lake Tables |
| 9.2 | Projetar modelos dimensionais com materialized views e Unity Catalog metric views. | `d9-dimensional` | Slowly Changing Dimensions · Type 2 SCD; Materialized Gold Tables |

## Tópicos de referência transversal

- `ref-delta-lake` — Delta Lake essencial: transaction log, ACID, time travel e MERGE
- `ref-medallion` — Arquitetura medallion (bronze, silver, gold)
- `ref-platform` — Plataforma Databricks: Unity Catalog, compute e nomes atuais
- `ref-spark-fundamentals` — Fundamentos de Apache Spark para o nível Professional

## Lacunas do curso Udemy (cobertas pelo Study Hub)

| Objetivo | Lacuna | Tópico |
|---|---|---|
| 1.2 | Troubleshooting de dependências em serverless/pipelines/bundles aparece só indiretamente (wheels em Volumes). | `d1-python-projects` |
| 1.9 | If/Else e For Each em Lakeflow Jobs — sem aula dedicada identificável na ementa. | `d1-lakeflow-jobs` |
| 1.10 | Serverless environments, high-memory tasks e performance mode. | `d1-compute` |
| 2.2 | CDC com destino Iceberg. | `d2-cdc-incremental` |
| 2.3 | Lakeflow Connect para SQL Server, MySQL e PostgreSQL. | `d2-lakeflow-connect` |
| 3.3 | ai_query em pipelines (a aula 'Data Manipulation with AI' é de encerramento; profundidade a confirmar). | `d3-ai-functions` |
| 4.3 | Event log de pipelines como fonte de saúde e qualidade. | `d4-event-logs` |
| 4.4 | Alertas para custo, saúde de queries, segurança, AI agents e branching de jobs. | `d4-alerts` |
| 6.2 | ABAC com governed tags e CREATE POLICY. | `d6-abac` |
| 6.3 | Anonimização vs pseudonimização (técnicas). | `d6-anonymization` |
| 6.5 | Expurgo para retenção (VACUUM, retenção de histórico, CDF). | `d6-purging` |
| 8.4 | CI/CD baseado em Git com Git folders (além do CLI). | `d8-git-cicd` |
| 9.2 | Unity Catalog metric views. | `d9-dimensional` |
| 9.1 | Layouts com Iceberg (managed Iceberg tables). | `d9-layout` |
