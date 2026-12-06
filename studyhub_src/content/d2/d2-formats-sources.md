---
id: d2-formats-sources
title: "Formatos e fontes: arquivos, message buses e padrões Bronze"
subtitle: "Delta, Parquet, JSON, CSV, Iceberg e binário; Kafka/Kinesis/Pub/Sub; ingestão append-only e Multiplex Bronze."
domain: 2
order: 10
objectives: ["2.1"]
course: ["Bronze Ingestion Patterns", "Multiplex Bronze", "Streaming from Multiplex Bronze"]
classes: [OFICIAL-EXAME, APACHE-SPARK, PLATAFORMA]
tech: [Auto Loader, Structured Streaming, Kafka, Delta Lake, Iceberg]
priority: "Muito alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["read_files table-valued function", "https://docs.databricks.com/aws/en/sql/language-manual/functions/read_files"]
  - ["Stream processing with Apache Kafka and Databricks", "https://docs.databricks.com/aws/en/connect/streaming/kafka"]
  - ["Data format options", "https://docs.databricks.com/aws/en/query/formats/"]
  - ["Apache Iceberg on Databricks", "https://docs.databricks.com/aws/en/iceberg/"]
  - ["Structured Streaming + Kafka Integration Guide (Apache Spark)", "https://spark.apache.org/docs/latest/streaming/structured-streaming-kafka-integration.html"]
related: [d2-auto-loader, ref-medallion, d1-streaming-stateful, d3-variant]
reflect:
  - q: "Um tópico Kafka único carrega 15 tipos de evento diferentes. Quais são as vantagens e riscos de gravar tudo em uma única tabela bronze (multiplex) antes de separar por tipo na silver?"
    a: "Vantagens: um único stream/checkpoint para ingerir, bronze fiel à fonte (replay barato), menos jobs e menos custo de conexão. Riscos/cuidados: tabela grande com payloads heterogêneos (usar `STRING`/`BINARY`/`VARIANT` para o valor), consumidores precisam filtrar por tipo (clustering pela coluna `topic`/tipo ajuda), e cada stream silver por tipo terá seu próprio checkpoint; falhas de schema de um tipo não podem bloquear os demais."
---

## Formatos: o que o exame espera

| Formato | Natureza | Pontos de atenção |
|---|---|---|
| **Delta Lake** | Tabela transacional (Parquet + transaction log) | Formato padrão de tabelas Databricks; ACID, time travel, CDF |
| **Apache Iceberg** | Formato aberto de tabela | Databricks suporta **managed Iceberg tables** no UC e leitura de Iceberg externo; Liquid Clustering e PO disponíveis para managed Iceberg |
| **Parquet** | Colunar, comprimido, com schema | Ótimo para leitura; sem transações/log por si só |
| **JSON** | Semiestruturado, schema por registro | Inferência custosa; considere `schemaHints`, `VARIANT` ([D3](#/topic/d3-variant)) |
| **CSV** | Texto delimitado | Header, delimitador, escape, tipos inferidos; dados corrompidos → `_rescued_data` / `badRecordsPath` |
| **Binary (`binaryFile`)** | Arquivo inteiro como bytes + metadados (path, length, modificationTime) | Imagens, PDFs, documentos para IA/OCR |
| ORC, Avro, XML, Text | Suportados pelo Auto Loader/Spark | Complementares (Avro comum em Kafka) |

```sql title="Leitura batch de arquivos com read_files (SQL)" kind="exec" env="Databricks SQL / DBR 13.3 LTS+"
SELECT * FROM read_files(
  '/Volumes/main/landing/customers/*.csv',
  format => 'csv', header => true,
  schemaHints => 'customer_id BIGINT, signup_date DATE');

-- arquivos binários (ex.: PDFs) com metadados
SELECT path, length, modificationTime
FROM read_files('/Volumes/main/landing/contracts/', format => 'binaryFile');
```

## Message buses

Structured Streaming lê **Kafka** (Apache Spark) e, na Databricks, também **Amazon Kinesis**, **Google Pub/Sub** e **Azure Event Hubs** (endpoint compatível com Kafka). Ponto comum: o payload chega como **bytes** (`key`, `value`) + metadados (tópico, partição, offset, timestamp) e precisa ser desserializado.

```python title="Kafka → Bronze (append-only, payload bruto)" kind="exec" env="Databricks Runtime; credenciais em secret scope"
from pyspark.sql import functions as F

raw = (spark.readStream.format("kafka")
       .option("kafka.bootstrap.servers", dbutils.secrets.get("kafka", "bootstrap"))
       .option("subscribe", "orders,payments,refunds")      # vários tópicos → multiplex
       .option("startingOffsets", "earliest")
       .load())

bronze = raw.select(
    F.col("topic"), F.col("partition"), F.col("offset"),
    F.col("timestamp").alias("kafka_ts"),
    F.col("key").cast("string").alias("key"),
    F.col("value").cast("string").alias("value"),            # payload bruto (JSON)
    F.current_timestamp().alias("ingested_at"))

(bronze.writeStream
   .option("checkpointLocation", "/Volumes/main/bronze/chk/kafka_multiplex")
   .trigger(processingTime="30 seconds")
   .toTable("main.bronze.events_multiplex"))
```

:::warn Retenção da fonte
Message buses retêm dados por tempo limitado (ex.: 7 dias). O bronze **append-only** é o seu registro durável e replayable. Perder o checkpoint ou fazer full refresh depois da retenção = perda de dados.
:::

## Padrões de Bronze

| Padrão | Descrição | Quando usar |
|---|---|---|
| **Append-only bruto** | Grava exatamente o que chegou + metadados (arquivo, offset, horário) | Padrão. Permite reprocessar silver/gold sem voltar à fonte |
| **Singleplex** | Uma tabela bronze por fonte/tópico/tipo | Poucos tipos, schemas estáveis, isolamento |
| **Multiplex** | Vários tópicos/tipos em uma tabela bronze, com coluna discriminadora | Muitos tipos de evento, um só stream de ingestão |
| Bronze com CDC | Feed de mudanças como eventos (op, before/after, sequência) | Fonte transacional → AUTO CDC na silver |

```python title="Streaming from Multiplex Bronze → Silver por tipo" kind="exec" env="Databricks Runtime"
from pyspark.sql import functions as F

orders_schema = "order_id BIGINT, customer_id BIGINT, amount DECIMAL(12,2), order_ts TIMESTAMP"

orders = (spark.readStream.table("main.bronze.events_multiplex")
          .filter("topic = 'orders'")                                   # demultiplexa
          .select(F.from_json("value", orders_schema).alias("v"), "kafka_ts")
          .select("v.*", "kafka_ts")
          .withWatermark("order_ts", "1 hour")
          .dropDuplicatesWithinWatermark(["order_id"]))                  # dedupe na silver

(orders.writeStream
   .option("checkpointLocation", "/Volumes/main/silver/chk/orders")      # 1 checkpoint por stream
   .toTable("main.silver.orders"))
```

:::compare Append-only ingestion vs CDC
| Critério | Append-only | CDC |
|---|---|---|
| Fonte | Eventos imutáveis (logs, cliques, IoT) | Entidades que mudam (clientes, pedidos) |
| Operações | Só inserts | Insert, update, delete |
| Destino silver | Streaming table / append | AUTO CDC (SCD1/2) ou MERGE |
| Ordenação | Pouco crítica | Crítica (`SEQUENCE BY`) |
| Deduplicação | Por id do evento | Por chave + sequência |
:::

:::compare Batch vs Streaming
| Critério | Batch | Streaming (incl. availableNow) |
|---|---|---|
| Processamento | Tudo do escopo a cada execução | Apenas dados novos desde o checkpoint |
| Estado | Nenhum entre execuções | Checkpoint (offsets e estado) |
| Latência | Agenda | Segundos a minutos (ou agendado com availableNow) |
| Idempotência | Sobrescrever partição/`replaceWhere`/MERGE | Exactly-once com fonte replayable + sink Delta |
| Custo | Reprocessa histórico | Proporcional ao incremento |
:::

:::exam Foco na certificação
- Escolher a forma de ingestão pelo **formato e pela fonte** (arquivos → Auto Loader/`read_files`; bus → Kafka/Kinesis/Pub/Sub; banco → Lakeflow Connect).
- Bronze **append-only** e fiel à fonte; desserialização e regras na silver.
- `binaryFile` para documentos; Iceberg como formato suportado de tabela.
:::
