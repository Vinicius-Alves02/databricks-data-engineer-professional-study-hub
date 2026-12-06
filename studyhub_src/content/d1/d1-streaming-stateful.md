---
id: d1-streaming-stateful
title: "Structured Streaming com estado: watermarks, output modes, foreachBatch e checkpoints"
subtitle: "Semântica de tempo, gestão de estado, deduplicação, joins de streaming, triggers e garantias de exactly-once (e suas condições)."
domain: 1
order: 60
objectives: ["1.12"]
course: ["Streaming Deduplication", "dropDuplicatesWithinWatermark", "Stream-Stream Joins", "Stream-Static Join", "Custom Stateful Processing", "Streaming from Multiplex Bronze"]
classes: [OFICIAL-EXAME, APACHE-SPARK, PLATAFORMA]
tech: [Structured Streaming, PySpark, Delta Lake]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Structured Streaming Programming Guide (Apache Spark)", "https://spark.apache.org/docs/latest/streaming/index.html"]
  - ["Databricks — Structured Streaming concepts", "https://docs.databricks.com/aws/en/structured-streaming/concepts"]
  - ["Databricks — Watermarks", "https://docs.databricks.com/aws/en/structured-streaming/watermarks"]
  - ["Databricks — foreachBatch", "https://docs.databricks.com/aws/en/structured-streaming/foreach"]
  - ["Databricks — Checkpoints", "https://docs.databricks.com/aws/en/structured-streaming/checkpoints"]
  - ["Databricks — Custom stateful applications (transformWithState)", "https://docs.databricks.com/aws/en/stateful-applications"]
related: [d1-streaming-vs-pipelines, d2-auto-loader, d1-auto-cdc-scd, ref-spark-fundamentals]
reflect:
  - q: "Um job de streaming agrega cliques por janela de 10 minutos com `outputMode('append')` e watermark de 1 hora. O time de negócio reclama que os números só aparecem com mais de uma hora de atraso. Explique por que, e que alternativas existem."
    a: "Em **append**, uma janela só é emitida quando é **finalizada**, isto é, quando o watermark (max event time − 1h) ultrapassa o fim da janela — por isso o atraso ≈ duração da janela + atraso do watermark. Alternativas: reduzir o atraso tolerado (perdendo mais eventos tardios), usar **update** mode para emitir resultados parciais a cada micro-batch (o sink precisa suportar upsert, ex.: foreachBatch + MERGE), ou separar camada de baixa latência (parcial) da camada consolidada."
  - q: "Você mudou o `groupBy` de uma query de streaming (adicionou uma coluna de agrupamento) e reiniciou com o mesmo checkpoint. O que pode acontecer e qual o procedimento correto?"
    a: "Mudanças no **schema do estado** (chaves de agrupamento, tipo de agregação) são incompatíveis com o checkpoint existente: o restart tende a falhar com erro de incompatibilidade de estado (ou produzir resultados incorretos em casos não detectados). O procedimento é iniciar com **novo checkpoint** e planejar reprocessamento (ex.: reler a fonte desde o início/de um ponto, ou backfill) e, se necessário, reconstruir a tabela de destino."
---

## Modelo mental

Structured Streaming (**Apache Spark**) executa a mesma lógica DataFrame de forma **incremental**, normalmente em **micro-batches**. Cada micro-batch: (1) lê novos offsets da fonte, (2) aplica transformações, possivelmente consultando/atualizando **estado**, (3) escreve no sink, (4) registra o progresso no **checkpoint**.

:::diagram Componentes de uma query de streaming
<svg viewBox="0 0 760 230" role="img" aria-label="Source, transformações, estado, sink e checkpoint">
<defs><marker id="ah-ss" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="60" width="130" height="60" rx="8" class="bx"/><text x="75" y="86" text-anchor="middle" class="t-b">Source</text><text x="75" y="104" text-anchor="middle" class="t-s">offsets replayable</text>
<rect x="180" y="60" width="170" height="60" rx="8" class="bx-b"/><text x="265" y="86" text-anchor="middle" class="t-b">Transformações</text><text x="265" y="104" text-anchor="middle" class="t-s">stateless / stateful</text>
<rect x="390" y="60" width="150" height="60" rx="8" class="bx"/><text x="465" y="86" text-anchor="middle" class="t-b">Sink</text><text x="465" y="104" text-anchor="middle" class="t-s">idempotente (Delta)</text>
<rect x="180" y="150" width="170" height="54" rx="8" class="bx-y"/><text x="265" y="174" text-anchor="middle" class="t-b">State store</text><text x="265" y="191" text-anchor="middle" class="t-s">RocksDB · por chave</text>
<rect x="580" y="40" width="170" height="160" rx="10" class="bx-p"/><text x="665" y="66" text-anchor="middle" class="t-b">Checkpoint</text>
<text x="665" y="92" text-anchor="middle" class="t-s">offsets/ (planejado)</text><text x="665" y="112" text-anchor="middle" class="t-s">commits/ (concluído)</text><text x="665" y="132" text-anchor="middle" class="t-s">state/ (snapshots)</text><text x="665" y="152" text-anchor="middle" class="t-s">metadata (id da query)</text><text x="665" y="178" text-anchor="middle" class="t-s">1 checkpoint por query</text>
<path d="M140 90 L180 90" class="ln" marker-end="url(#ah-ss)"/><path d="M350 90 L390 90" class="ln" marker-end="url(#ah-ss)"/>
<path d="M265 120 L265 150" class="ln-d"/><path d="M540 90 L580 90" class="ln-d" marker-end="url(#ah-ss)"/>
</svg>
:::

## Tempo de evento, watermark e dados tardios

- **Event time**: quando o evento ocorreu (coluna no dado). **Processing time**: quando o Spark processa.
- **Watermark** = `max(event_time observado) − atraso tolerado`. Indica até onde o sistema considera que os dados estão "completos". Serve para: **(1)** finalizar janelas em append mode, **(2)** **limpar estado** antigo, **(3)** descartar eventos que chegam atrasados demais.

```python title="Agregação por janela com watermark" kind="exec" env="Apache Spark 3.x / Databricks Runtime"
from pyspark.sql import functions as F

clicks = spark.readStream.table("main.web.clicks_bronze")   # colunas: user_id, url, event_ts

per_window = (clicks
    .withWatermark("event_ts", "30 minutes")                     # atraso tolerado
    .groupBy(F.window("event_ts", "10 minutes"), "url")
    .agg(F.count("*").alias("clicks")))

(per_window.writeStream
    .outputMode("append")                                         # emite janelas finalizadas
    .option("checkpointLocation", "/Volumes/main/web/chk/clicks_10m")
    .trigger(availableNow=True)                                   # processa o backlog e para
    .toTable("main.web.clicks_10m"))
```

:::diagram Watermark e eventos tardios (janela 12:00–12:10, atraso de 30 min)
<svg viewBox="0 0 760 210" role="img" aria-label="Linha do tempo de watermark">
<path d="M40 110 L730 110" class="ln"/>
<g class="t-s"><text x="60" y="132">12:00</text><text x="200" y="132">12:10</text><text x="340" y="132">12:20</text><text x="480" y="132">12:30</text><text x="620" y="132">12:40</text></g>
<rect x="60" y="80" width="140" height="22" rx="4" class="bx-b"/><text x="130" y="96" text-anchor="middle" class="t-s">janela 12:00–12:10</text>
<circle cx="640" cy="60" r="7" class="bx-a"/><text x="652" y="50" class="t-s">max event time 12:41</text>
<path d="M332 40 L332 170" class="ln-r"/><text x="338" y="35" class="t-s">watermark 12:11 (12:41 − 30 min)</text>
<circle cx="120" cy="160" r="6" class="bx-g"/><text x="132" y="164" class="t-s">evento 12:05 chega agora → janela já finalizada? sim (12:10 &lt; 12:11) → descartado</text>
<circle cx="360" cy="190" r="6" class="bx-y"/><text x="372" y="194" class="t-s">evento 12:15 chega agora → acima do watermark → aceito</text>
</svg>
:::

:::warn Precisão sobre descarte
O watermark garante que eventos **dentro** do atraso tolerado são agregados; eventos mais atrasados **podem** ser descartados (não há garantia de que serão sempre descartados imediatamente). Não prometa "descarte exato" em respostas.
:::

## Output modes

| Modo | O que escreve | Suporte típico |
|---|---|---|
| **append** (padrão) | Só linhas **novas e finais** | Stateless; agregações com watermark (após finalizar a janela); stream-stream joins |
| **update** | Linhas **alteradas** desde o último trigger | Agregações (resultados parciais); requer sink com upsert para ser útil (foreachBatch + MERGE) |
| **complete** | **Tabela de resultado inteira** a cada trigger | Só agregações; estado cresce sem limite se sem watermark/limpeza |

## Triggers

| Trigger | Comportamento | Uso |
|---|---|---|
| Padrão (não especificado) | Próximo micro-batch assim que o anterior termina | Baixa latência contínua |
| `processingTime="1 minute"` | Micro-batch a cada intervalo fixo | Equilíbrio latência/custo |
| `availableNow=True` | Processa **todo o backlog** (possivelmente em vários batches respeitando limites como `maxFilesPerTrigger`) e **para** | Jobs incrementais agendados ("batch incremental") |
| `once=True` | Um único micro-batch e para | **Deprecated** — prefira `availableNow` |
| `continuous="1 second"` | Processamento contínuo experimental | Casos muito específicos; poucas operações suportadas |

:::compat Específico da Databricks
O **real-time mode** (DBR 17.3 LTS+) oferece latência muito baixa para cargas operacionais; operadores customizados como `transformWithStateInPandas` não são suportados nele (use `transformWithState`). Confira a doc antes de usar.
:::

## Deduplicação em streaming

```python title="dropDuplicates vs dropDuplicatesWithinWatermark" kind="exec" env="Apache Spark 3.5+ / DBR 13.3 LTS+"
events = (spark.readStream.table("main.iot.events_bronze")
          .withWatermark("event_ts", "2 hours"))

# (a) dedup exato por (event_id, event_ts): estado limpo pelo watermark,
#     mas só deduplica se o event_ts for IDÊNTICO nas duplicatas
d1 = events.dropDuplicates(["event_id", "event_ts"])

# (b) dedup por event_id dentro do atraso do watermark, mesmo que as
#     duplicatas tenham event_ts diferentes (ex.: reenvio com timestamp novo)
d2 = events.dropDuplicatesWithinWatermark(["event_id"])
```

| Opção | Estado | Quando usar |
|---|---|---|
| `dropDuplicates(cols)` **sem** watermark | Guarda **todas** as chaves para sempre | Só com cardinalidade limitada — risco de estado infinito |
| `dropDuplicates(cols + [event_time])` com watermark | Limpo pelo watermark | Duplicatas têm o mesmo event time |
| `dropDuplicatesWithinWatermark(cols)` | Limpo pelo watermark | Duplicatas podem ter event times diferentes, dentro do atraso tolerado |
| MERGE com *insert-only* no destino (foreachBatch) | Nenhum (consulta o destino) | Dedup contra **todo** o histórico do destino |

## Joins em streaming

:::compare Stream-static vs stream-stream join
| Aspecto | Stream-static | Stream-stream |
|---|---|---|
| Lado estático | Tabela Delta lida em **cada micro-batch** (versão mais recente) | — |
| Estado | Nenhum (stateless) | Buffer dos dois lados até casar |
| Watermark | Não necessário | Necessário nos dois lados + **restrição de tempo** no join para limitar estado (obrigatório para outer joins) |
| Atualização do lado estático | Mudanças no estático **não** reprocessam linhas já emitidas | — |
| Uso típico | Enriquecer eventos com dimensão | Correlacionar dois fluxos (impressões × cliques) |
:::

```python title="Stream-stream join com restrição de tempo" kind="exec" env="Apache Spark 3.x / Databricks Runtime"
from pyspark.sql import functions as F
imps = spark.readStream.table("ads.impressions").withWatermark("imp_ts", "2 hours")
clks = spark.readStream.table("ads.clicks").withWatermark("click_ts", "3 hours")

joined = imps.join(
    clks,
    F.expr("""
      clk_ad_id = imp_ad_id AND
      click_ts >= imp_ts AND
      click_ts <= imp_ts + interval 1 hour
    """),
    "leftOuter")   # outer join: linhas sem par só são emitidas após o watermark passar
```

:::trap Pegadinha: stream-static
Em stream-static, o lado **estático** é a tabela Delta relida a cada micro-batch. Se a dimensão chegar **depois** do evento, o evento **não** será enriquecido retroativamente. Se isso for requisito, considere stream-stream join ou reprocessamento.
:::

## foreachBatch

`foreachBatch(func)` entrega cada micro-batch como um **DataFrame batch** + `batch_id`, permitindo: MERGE (upserts), escrever em **vários destinos**, usar APIs batch sem suporte em streaming.

```python title="foreachBatch idempotente escrevendo em dois destinos" kind="exec" env="Databricks Runtime (Delta Lake)"
APP_ID = "orders_fanout_v1"      # identificador estável da aplicação

def fanout(df, batch_id):
    df.persist()   # evita recomputar o micro-batch para cada escrita
    (df.filter("country = 'BR'").write.format("delta")
       .option("txnAppId", APP_ID).option("txnVersion", batch_id)   # escrita idempotente
       .mode("append").saveAsTable("main.sales.orders_br"))
    (df.filter("country <> 'BR'").write.format("delta")
       .option("txnAppId", APP_ID).option("txnVersion", batch_id)
       .mode("append").saveAsTable("main.sales.orders_intl"))
    df.unpersist()

(spark.readStream.table("main.sales.orders_silver")
   .writeStream.foreachBatch(fanout)
   .option("checkpointLocation", "/Volumes/main/sales/chk/orders_fanout")
   .start())
```

:::info Por que txnAppId/txnVersion
Se o micro-batch falhar **depois** de escrever o primeiro destino, ele será reexecutado com o **mesmo `batch_id`**. As opções `txnAppId` + `txnVersion` (Delta Lake) fazem o Delta ignorar a escrita repetida, tornando o foreachBatch idempotente. Sem isso, a garantia de foreachBatch é **at-least-once**.
:::

## Checkpoints e exactly-once

O checkpoint guarda offsets, commits e estado. Regras práticas:

- **Um checkpoint por query** (nunca compartilhe entre queries).
- Guarde em armazenamento durável (ex.: Unity Catalog **Volume** ou local gerenciado); em pipelines declarativos o checkpoint é gerenciado automaticamente.
- Mudanças permitidas sem perder o checkpoint: filtros/projeções simples, configurações de trigger, alguns limites de leitura. Mudanças que **quebram**: alterar fonte, chaves de agrupamento/estado, tipo de operador stateful, número de partições de shuffle de uma query stateful.

:::warn Exactly-once tem condições
Structured Streaming fornece **exactly-once end-to-end** quando: (1) a **fonte é replayable** (offsets reproduzíveis: arquivos, Kafka, Delta), (2) o processamento é determinístico, (3) o **sink é idempotente/transacional** (ex.: Delta), e (4) o **checkpoint** é preservado. foreachBatch, sinks externos e efeitos colaterais (chamadas de API) são **at-least-once** salvo implementação idempotente.
:::

## Estado customizado: transformWithState

Para lógica que agregações prontas não resolvem (sessões, alertas por máquina de estados, deduplicação com regras de negócio), a Databricks recomenda **`transformWithState`** (DBR 16.2+) no lugar dos legados `mapGroupsWithState`/`flatMapGroupsWithState`/`applyInPandasWithState`.

| Elemento | Descrição |
|---|---|
| `StatefulProcessor` | Classe com `init`, `handleInputRows`, `handleExpiredTimer`, `handleInitialState` (opcional), `close` |
| Tipos de estado | `ValueState`, `ListState`, `MapState` (com **TTL** opcional por valor) |
| Time mode | `ProcessingTime`, `EventTime` (timers, sem TTL), `None` |
| APIs Python | `transformWithState` (por linha) e `transformWithStateInPandas` |
| State store | RocksDB (padrão no DBR 17.3 LTS+) |

```python title="Esqueleto de StatefulProcessor (contador por chave)" kind="illus" env="DBR 16.2+ (Python)"
from pyspark.sql.streaming import StatefulProcessor, StatefulProcessorHandle
from pyspark.sql.types import StructType, StructField, LongType
import pandas as pd

class CountPerKey(StatefulProcessor):
    def init(self, handle: StatefulProcessorHandle) -> None:
        self.count = handle.getValueState("count", StructType([StructField("c", LongType())]))

    def handleInputRows(self, key, rows, timerValues):
        c = self.count.get()[0] if self.count.exists() else 0
        for pdf in rows:                      # iterador de pandas DataFrames
            c += len(pdf)
        self.count.update((c,))
        yield pd.DataFrame({"key": [key[0]], "count": [c]})

    def close(self) -> None:
        pass

# events.groupBy("key").transformWithStateInPandas(
#     statefulProcessor=CountPerKey(), outputStructType="key string, count long",
#     outputMode="Update", timeMode="None")
```

:::exam Foco na certificação
- Saiba **qual output mode** é permitido/útil para cada operação e por que append atrasa resultados de janelas.
- Watermark: limita estado e define tolerância a atraso. Sem watermark, dedup/joins acumulam estado indefinidamente.
- `availableNow` é o trigger de "batch incremental"; `once` está deprecated.
- foreachBatch = MERGE/multi-sink; idempotência com `txnAppId`/`txnVersion`.
- Exactly-once **depende** de fonte replayable + sink idempotente + checkpoint.
:::
