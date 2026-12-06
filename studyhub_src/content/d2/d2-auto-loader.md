---
id: d2-auto-loader
title: "Auto Loader em profundidade"
subtitle: "Detecção de arquivos, inferência e evolução de schema, dados resgatados, checkpoint e garantias."
domain: 2
order: 20
objectives: ["2.1", "1.4"]
course: ["Auto Loader for Reliable Ingestion", "Bronze Ingestion Patterns"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Auto Loader, Structured Streaming, Lakeflow Pipelines]
priority: "Muito alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["What is Auto Loader?", "https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader/"]
  - ["Configure schema inference and evolution in Auto Loader", "https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader/schema"]
  - ["Auto Loader options", "https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader/options"]
  - ["File detection modes", "https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader/file-detection-modes"]
related: [d1-lakeflow-pipelines, d2-formats-sources, d3-expectations]
reflect:
  - q: "Um produtor começou a enviar uma coluna nova `coupon_code` nos JSONs. Com `addNewColumns` (padrão), o que acontece com o stream, e o que muda se o modo for `rescue`?"
    a: "Em `addNewColumns`, o Auto Loader detecta a coluna nova, **atualiza o schema** no schema location e o stream **falha** propositalmente; ao reiniciar (job com retry, ou pipeline), segue com a coluna nova. Em `rescue`, o schema **não** evolui e o stream não falha: os valores da coluna nova vão para `_rescued_data` (JSON), preservando o dado para tratamento posterior."
---

## O que é

**Auto Loader** (*Databricks*) é a fonte de Structured Streaming **`cloudFiles`** que descobre e processa **incrementalmente** arquivos novos em cloud storage (S3, ADLS, GCS) e **Unity Catalog Volumes**. Formatos: JSON, CSV, XML, Parquet, Avro, ORC, Text e BinaryFile.

:::diagram Fluxo do Auto Loader
<svg viewBox="0 0 760 220" role="img" aria-label="Auto Loader: storage, descoberta, schema, checkpoint, Delta">
<defs><marker id="ah-al" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="70" width="140" height="60" rx="8" class="bx"/><text x="80" y="96" text-anchor="middle" class="t-b">Cloud storage</text><text x="80" y="114" text-anchor="middle" class="t-s">/Volumes/…/landing</text>
<rect x="190" y="30" width="170" height="54" rx="8" class="bx-b"/><text x="275" y="54" text-anchor="middle" class="t-b">Descoberta</text><text x="275" y="72" text-anchor="middle" class="t-s">listing ou file events</text>
<rect x="190" y="110" width="170" height="54" rx="8" class="bx-y"/><text x="275" y="134" text-anchor="middle" class="t-b">Schema</text><text x="275" y="152" text-anchor="middle" class="t-s">inferência · hints · evolução</text>
<rect x="400" y="70" width="150" height="60" rx="8" class="bx-g"/><text x="475" y="96" text-anchor="middle" class="t-b">Micro-batch</text><text x="475" y="114" text-anchor="middle" class="t-s">+ _rescued_data</text>
<rect x="590" y="70" width="160" height="60" rx="8" class="bronze"/><text x="670" y="96" text-anchor="middle" class="t-b">Bronze Delta</text><text x="670" y="114" text-anchor="middle" class="t-s">exactly-once</text>
<rect x="400" y="160" width="150" height="46" rx="8" class="bx-p"/><text x="475" y="180" text-anchor="middle" class="t-s">checkpoint (RocksDB:</text><text x="475" y="195" text-anchor="middle" class="t-s">arquivos já vistos)</text>
<path d="M150 90 L190 60" class="ln" marker-end="url(#ah-al)"/><path d="M150 110 L190 135" class="ln" marker-end="url(#ah-al)"/>
<path d="M360 57 L400 90" class="ln" marker-end="url(#ah-al)"/><path d="M360 137 L400 110" class="ln" marker-end="url(#ah-al)"/>
<path d="M550 100 L590 100" class="ln" marker-end="url(#ah-al)"/><path d="M475 130 L475 160" class="ln-d"/>
</svg>
:::

## Modos de detecção de arquivos

| Modo | Como funciona | Quando usar |
|---|---|---|
| **Directory listing** (padrão) | Lista o diretório a cada micro-batch (com otimizações incrementais) | Volumes moderados, setup zero |
| **File notification com file events** (recomendado pela doc para a maioria das cargas) | Usa eventos de arquivo do storage (gerenciados via external location com file events) em vez de listar | Diretórios grandes, alta taxa de chegada, menor custo de listagem |
| File notification legado | Auto Loader cria filas/assinaturas na nuvem (SNS/SQS, Event Grid, Pub/Sub) | Legado — exige permissões de cloud para criar recursos |

## Schema: inferência, hints e evolução

```python title="Auto Loader em Structured Streaming (fora de pipeline)" kind="exec" env="Databricks Runtime"
df = (spark.readStream.format("cloudFiles")
      .option("cloudFiles.format", "json")
      .option("cloudFiles.schemaLocation", "/Volumes/main/bronze/_schemas/orders")  # guarda o schema inferido
      .option("cloudFiles.inferColumnTypes", "true")      # JSON/CSV: inferir tipos (senão tudo STRING)
      .option("cloudFiles.schemaHints", "amount DECIMAL(12,2), order_ts TIMESTAMP")
      .option("cloudFiles.schemaEvolutionMode", "addNewColumns")   # padrão sem schema fornecido
      .load("/Volumes/main/landing/orders/"))

(df.writeStream
   .option("checkpointLocation", "/Volumes/main/bronze/chk/orders")
   .option("mergeSchema", "true")                         # permite ao destino Delta receber colunas novas
   .trigger(availableNow=True)
   .toTable("main.bronze.orders"))
```

| `cloudFiles.schemaEvolutionMode` | Comportamento ao surgir coluna nova |
|---|---|
| `addNewColumns` (padrão se você não fornece schema) | Atualiza o schema e **falha o stream**; ao reiniciar, segue com a nova coluna |
| `rescue` | Não evolui; coluna nova vai para **`_rescued_data`** |
| `failOnNewColumns` | Falha e **não** atualiza o schema até intervenção manual |
| `none` (padrão se você fornece schema) | Ignora colunas novas (não evolui, não resgata — a menos que `rescuedDataColumn` esteja definido) |

**`_rescued_data`**: coluna (JSON) que guarda dados que não se encaixam no schema — colunas desconhecidas, tipos incompatíveis, diferença de maiúsculas/minúsculas. Evita perda silenciosa e permite quarentena.

:::compat Dentro de Lakeflow pipelines
O pipeline gerencia **schema location e checkpoint** automaticamente. Não defina `cloudFiles.schemaLocation` nem `checkpointLocation`. Em SQL, use `STREAM read_files(...)`.
:::

## Garantias e operação

- **Exactly-once** na ingestão: metadados dos arquivos descobertos ficam em um **RocksDB** dentro do checkpoint; com sink Delta, a escrita é exactly-once. Cada arquivo é processado uma vez (mesmo que seja sobrescrito com o mesmo nome, por padrão não é reprocessado — opção `cloudFiles.allowOverwrites`).
- **Sem garantia de ordem** de descoberta/processamento dos arquivos — se ordem importa (CDC), use `SEQUENCE BY` (AUTO CDC) ou comparação de timestamps.
- **Controle de vazão**: `cloudFiles.maxFilesPerTrigger`, `cloudFiles.maxBytesPerTrigger`.
- **Backfill**: `cloudFiles.includeExistingFiles` (padrão `true`) processa o que já existe na primeira execução.

:::compare Auto Loader vs COPY INTO vs read_files batch
| Critério | Auto Loader | `COPY INTO` | `read_files` (batch) |
|---|---|---|---|
| Modelo | Streaming incremental (checkpoint) | SQL idempotente, rastreia arquivos carregados na tabela | Leitura pontual |
| Escala de arquivos | Milhões/bilhões | Milhares | Exploração / cargas pontuais |
| Evolução de schema | Sim (modos + rescued data) | Limitada (`mergeSchema`) | — |
| Onde | Streaming, pipelines (`STREAM read_files`) | SQL warehouses / notebooks | SQL |
| Recomendação | Padrão para ingestão contínua/incremental | Cargas SQL simples e repetíveis | Ad hoc |
:::

:::compare Auto Loader vs Lakeflow Connect
| Critério | Auto Loader | Lakeflow Connect |
|---|---|---|
| Fonte | **Arquivos** em object storage/volumes | **Bancos** (SQL Server, MySQL, PostgreSQL…) e **SaaS** |
| CDC | Não (arquivos novos) | Sim (logs de mudança da origem) |
| Configuração | Código/SQL | Conector gerenciado (UI/API/bundles) |
| Destino | Delta (bronze) | Streaming tables gerenciadas |
:::

:::exam Foco na certificação
- `schemaLocation` é obrigatório para inferência em Structured Streaming puro (não em pipelines).
- `addNewColumns` falha o stream por design; `rescue` → `_rescued_data`.
- Auto Loader ≠ ordem garantida; exactly-once depende de checkpoint + sink Delta.
:::
