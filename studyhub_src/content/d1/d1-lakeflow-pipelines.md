---
id: d1-lakeflow-pipelines
title: "Pipelines de produção com Lakeflow Pipelines e Auto Loader"
subtitle: "Datasets declarativos, flows, modos de execução, Auto Loader como fonte e arquitetura medalhão em um pipeline."
domain: 1
order: 30
objectives: ["1.4"]
course: ["Lakeflow Spark Declarative Pipelines", "Auto Loader for Reliable Ingestion", "Orchestrating Lakeflow Pipelines"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Pipelines, Auto Loader, Python, Spark SQL, Delta Lake]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Spark Declarative Pipelines on Lakeflow (overview)", "https://docs.databricks.com/aws/en/ldp/"]
  - ["Where is DLT? (nomenclatura e migração dp/dlt)", "https://docs.databricks.com/aws/en/ldp/concepts/where-is-dlt"]
  - ["Pipeline Python reference", "https://docs.databricks.com/aws/en/ldp/developer/python-ref"]
  - ["Auto Loader", "https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader/"]
  - ["read_files table-valued function", "https://docs.databricks.com/aws/en/sql/language-manual/functions/read_files"]
related: [d1-st-vs-mv, d2-auto-loader, d3-expectations, d1-auto-cdc-scd, d1-streaming-vs-pipelines, d4-event-logs, ref-medallion]
reflect:
  - q: "Seu pipeline tem bronze (streaming table via Auto Loader), silver (streaming table com expectations) e gold (materialized view com agregação diária). Um analista pede 'reprocessar tudo desde o início' porque uma regra de limpeza mudou. O que acontece em cada camada se você fizer full refresh do pipeline inteiro, e qual risco existe no bronze?"
    a: "Full refresh **trunca e recalcula** as streaming tables a partir das fontes e recomputa as materialized views. No bronze, o Auto Loader relê os arquivos ainda existentes no storage: se a origem tiver política de retenção que já apagou arquivos antigos, **esses dados se perdem**. Por isso é comum proteger o bronze (ex.: `pipelines.reset.allowed = false` na tabela) e fazer full refresh seletivo só das tabelas silver/gold afetadas."
  - q: "Por que o pipeline declarativo consegue inferir a ordem de execução das tabelas sem que você defina um DAG manualmente?"
    a: "Porque cada dataset é definido por uma **query declarativa** que referencia outros datasets; o mecanismo analisa essas referências, monta o grafo de dependências e decide ordem, paralelismo, checkpoints e retries. Em Jobs, ao contrário, as dependências entre tasks são declaradas explicitamente."
---

## O que é e onde se encaixa

**Lakeflow pipelines** (doc atual: *Spark Declarative Pipelines on Lakeflow*) são um framework **declarativo** para ETL batch e streaming: você declara **datasets** (streaming tables, materialized views, views temporárias) e **flows**; a plataforma resolve dependências, orquestra a execução, gerencia checkpoints, infraestrutura, retries e qualidade de dados.

:::legacy Nomenclatura (conferida em 06/12/2026)
Delta Live Tables (DLT) → Lakeflow Declarative Pipelines → *Lakeflow Spark Declarative Pipelines* (nome do curso) → doc atual "Lakeflow pipelines / Spark Declarative Pipelines on Lakeflow". São o **mesmo produto**. O módulo Python recomendado é `from pyspark import pipelines as dp`; `import dlt` continua funcionando. A base open source é o **Apache Spark Declarative Pipelines** (Spark 4.1+); recursos como `create_auto_cdc_flow` e expectations são **exclusivos da Databricks**.
:::

## Arquitetura

:::diagram Pipeline declarativo: fontes, datasets, flows e destino governado
<svg viewBox="0 0 760 270" role="img" aria-label="Fluxo de pipeline declarativo">
<defs><marker id="ah-ldp" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="40" width="130" height="50" rx="8" class="bx"/><text x="75" y="62" text-anchor="middle" class="t-b">Cloud storage</text><text x="75" y="79" text-anchor="middle" class="t-s">JSON/CSV/Parquet</text>
<rect x="10" y="110" width="130" height="50" rx="8" class="bx"/><text x="75" y="132" text-anchor="middle" class="t-b">Kafka / Kinesis</text><text x="75" y="149" text-anchor="middle" class="t-s">message bus</text>
<rect x="10" y="180" width="130" height="50" rx="8" class="bx"/><text x="75" y="202" text-anchor="middle" class="t-b">CDC feed</text><text x="75" y="219" text-anchor="middle" class="t-s">Lakeflow Connect…</text>
<rect x="190" y="70" width="150" height="70" rx="10" class="bronze"/><text x="265" y="98" text-anchor="middle" class="t-b">Bronze</text><text x="265" y="116" text-anchor="middle" class="t-s">streaming table</text><text x="265" y="131" text-anchor="middle" class="t-s">Auto Loader (append)</text>
<rect x="390" y="70" width="150" height="70" rx="10" class="silver"/><text x="465" y="98" text-anchor="middle" class="t-b">Silver</text><text x="465" y="116" text-anchor="middle" class="t-s">streaming table</text><text x="465" y="131" text-anchor="middle" class="t-s">expectations · AUTO CDC</text>
<rect x="590" y="70" width="160" height="70" rx="10" class="gold"/><text x="670" y="98" text-anchor="middle" class="t-b">Gold</text><text x="670" y="116" text-anchor="middle" class="t-s">materialized view</text><text x="670" y="131" text-anchor="middle" class="t-s">agregações / joins</text>
<path d="M140 65 L190 95" class="ln" marker-end="url(#ah-ldp)"/><path d="M140 135 L190 110" class="ln" marker-end="url(#ah-ldp)"/><path d="M140 205 L190 125" class="ln" marker-end="url(#ah-ldp)"/>
<path d="M340 105 L390 105" class="ln" marker-end="url(#ah-ldp)"/><path d="M540 105 L590 105" class="ln" marker-end="url(#ah-ldp)"/>
<rect x="190" y="185" width="560" height="60" rx="10" class="bx-p"/>
<text x="470" y="208" text-anchor="middle" class="t-b">Gerenciado pela plataforma</text>
<text x="470" y="228" text-anchor="middle" class="t-s">grafo de dependências · checkpoints · retries · compute (serverless) · event log · Unity Catalog</text>
</svg>
:::

### Tipos de dataset

| Dataset | Semântica | Fonte típica | SQL | Python (`dp`) |
|---|---|---|---|---|
| **Streaming table** | Processa cada registro **uma vez** (append incremental, estado em checkpoint) | Fontes append-only: Auto Loader, Kafka, outra streaming table | `CREATE OR REFRESH STREAMING TABLE` | `@dp.table` (retornando DataFrame de streaming) / `dp.create_streaming_table` |
| **Materialized view** | Resultado **sempre consistente** com a query; refresh incremental quando possível | Qualquer tabela (batch); joins/agregações | `CREATE OR REFRESH MATERIALIZED VIEW` | `@dp.materialized_view` |
| **View temporária** | Só existe no pipeline; não publicada | Passos intermediários | `CREATE TEMPORARY VIEW` | `@dp.temporary_view` |
| **Flow** | Unidade de processamento que escreve num destino | Várias fontes → mesmo destino | `CREATE FLOW … AS INSERT INTO …` / `AUTO CDC INTO` | `@dp.append_flow`, `dp.create_auto_cdc_flow` |
| **Sink** | Destino externo (ex.: Kafka, tabela externa) | — | — | `dp.create_sink`, `@dp.foreach_batch_sink` |

## Exemplo completo (SQL)

Cenário: arquivos JSON de pedidos chegam em um Volume. Queremos bronze bruto, silver validado e gold diário.

```sql title="pipeline_orders.sql" kind="exec" env="Lakeflow pipeline (serverless ou clássico) com Unity Catalog"
-- BRONZE: ingestão incremental com Auto Loader via read_files em modo STREAM
CREATE OR REFRESH STREAMING TABLE orders_bronze
COMMENT 'Pedidos brutos, append-only'
AS SELECT *, _metadata.file_path AS source_file, current_timestamp() AS ingested_at
FROM STREAM read_files(
  '/Volumes/main/landing/orders/',
  format => 'json',
  schemaHints => 'order_id BIGINT, amount DECIMAL(12,2), order_ts TIMESTAMP'
);

-- SILVER: limpeza + qualidade (expectations)
CREATE OR REFRESH STREAMING TABLE orders_silver (
  CONSTRAINT valid_id     EXPECT (order_id IS NOT NULL) ON VIOLATION DROP ROW,
  CONSTRAINT positive_amt EXPECT (amount > 0)
)
AS SELECT order_id, customer_id, CAST(amount AS DECIMAL(12,2)) AS amount, order_ts
FROM STREAM(orders_bronze);

-- GOLD: agregação sempre consistente com a silver
CREATE OR REFRESH MATERIALIZED VIEW orders_daily
AS SELECT date_trunc('DAY', order_ts) AS order_day,
          count(*) AS orders, sum(amount) AS revenue
FROM orders_silver
GROUP BY ALL;
```

:::info Leitura de streaming vs. batch
`FROM STREAM(orders_bronze)` lê a tabela **incrementalmente** (só registros novos). `FROM orders_silver` sem `STREAM` faz leitura **batch** completa — adequado para a materialized view, que decide se recalcula de forma incremental ou completa.
:::

## O mesmo pipeline em Python

```python title="pipeline_orders.py" kind="exec" env="Lakeflow pipeline; módulo pyspark.pipelines"
from pyspark import pipelines as dp
from pyspark.sql import functions as F

@dp.table(comment="Pedidos brutos, append-only")
def orders_bronze():
    return (spark.readStream.format("cloudFiles")          # Auto Loader
            .option("cloudFiles.format", "json")
            .option("cloudFiles.schemaHints", "order_id BIGINT, amount DECIMAL(12,2), order_ts TIMESTAMP")
            .load("/Volumes/main/landing/orders/")
            .withColumn("source_file", F.col("_metadata.file_path"))
            .withColumn("ingested_at", F.current_timestamp()))

@dp.table
@dp.expect_or_drop("valid_id", "order_id IS NOT NULL")
@dp.expect("positive_amt", "amount > 0")
def orders_silver():
    return (spark.readStream.table("orders_bronze")
            .select("order_id", "customer_id", "amount", "order_ts"))

@dp.materialized_view
def orders_daily():
    return (spark.read.table("orders_silver")
            .groupBy(F.date_trunc("DAY", "order_ts").alias("order_day"))
            .agg(F.count("*").alias("orders"), F.sum("amount").alias("revenue")))
```

:::compat Pré-requisitos
- Pipeline publicado em **Unity Catalog** (catálogo/schema de destino definidos nas configurações do pipeline).
- Em pipelines, o *schema location* e o *checkpoint* do Auto Loader são **gerenciados automaticamente** — não configure `cloudFiles.schemaLocation` nem `checkpointLocation` como faria em Structured Streaming puro.
- Código com `import dlt` e `@dlt.table` continua válido; em `dlt`, o tipo do DataFrame retornado (streaming ou batch) decidia entre streaming table e materialized view.
:::

## Execução e operação

| Configuração | Opções | Efeito |
|---|---|---|
| **Pipeline mode** | *Triggered* / *Continuous* | Triggered processa o que há e para (agendado por job/trigger). Continuous mantém o pipeline processando com baixa latência (compute sempre ligado). |
| **Development vs. production** | Toggle no pipeline | Development reutiliza o compute e não faz retries automáticos (iteração rápida). Production reinicia/retenta em falhas recuperáveis. |
| **Compute** | Serverless (recomendado) ou clássico | Serverless habilita refresh incremental de MVs e *performance mode*. |
| **Refresh** | Update normal / **full refresh** (tudo ou tabelas selecionadas) | Full refresh trunca streaming tables e reprocessa as fontes; MVs são recomputadas. |
| **Canal** | Current / Preview | Versão do runtime do pipeline. |

:::warn Full refresh em bronze
Se a fonte não retém todo o histórico (ex.: arquivos expiram, tópico Kafka com retenção de 7 dias), um full refresh do bronze **perde dados**. Proteja tabelas com a propriedade `pipelines.reset.allowed = false` e faça full refresh seletivo.
:::

## Orquestração

Pipelines podem ser disparados por: agendamento do próprio pipeline, **pipeline task** dentro de um Lakeflow Job (para encadear com notebooks, SQL, If/Else etc.), triggers de chegada de arquivo/atualização de tabela no job, ou API/CLI (`databricks pipelines start-update <pipeline-id>`). Ver [Lakeflow Jobs](#/topic/d1-lakeflow-jobs) e [API e CLI](#/topic/d4-api-monitoring).

:::exam Foco na certificação
- Identifique **qual dataset** usar: fonte append-only + baixa latência → streaming table; agregação/join que precisa refletir updates/deletes da fonte → materialized view ([detalhes](#/topic/d1-st-vs-mv)).
- Auto Loader dentro de pipeline: **sem** `schemaLocation`/`checkpointLocation` manuais.
- Saiba diferenciar **modo triggered vs continuous** e **development vs production**.
- Monitoramento e qualidade vêm do **event log** do pipeline ([D4](#/topic/d4-event-logs)).
:::
