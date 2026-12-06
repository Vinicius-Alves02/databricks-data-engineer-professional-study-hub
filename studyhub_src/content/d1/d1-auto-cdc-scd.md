---
id: d1-auto-cdc-scd
title: "CDC com AUTO CDC: SCD Type 1 e Type 2"
subtitle: "Chaves, sequenciamento, deletes, eventos fora de ordem, histórico — e quando escrever MERGE manualmente."
domain: 1
order: 50
objectives: ["1.7"]
course: ["Slowly Changing Dimensions", "Type 2 SCD", "Change Data Capture", "Processing CDC Feed", "AUTO CDC APIs"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Pipelines, Spark SQL, Python, Delta Lake]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["The AUTO CDC APIs", "https://docs.databricks.com/aws/en/ldp/cdc"]
  - ["AUTO CDC — Python reference (create_auto_cdc_flow)", "https://docs.databricks.com/aws/en/ldp/developer/ldp-python-ref-apply-changes"]
  - ["MERGE INTO (Delta Lake)", "https://docs.databricks.com/aws/en/sql/language-manual/delta-merge-into"]
related: [d2-cdc-incremental, d5-cdf, d9-dimensional, d1-lakeflow-pipelines]
reflect:
  - q: "O feed CDC entrega, para o cliente 7, primeiro um UPDATE com `seq=12` e depois um UPDATE com `seq=10` (chegada fora de ordem). Como o AUTO CDC lida com isso e o que aconteceria com um MERGE ingênuo por micro-batch?"
    a: "O AUTO CDC usa `SEQUENCE BY` para ordenar eventos por chave e mantém o estado necessário: o registro com `seq=10` é mais antigo e não sobrescreve o de `seq=12` (em SCD2, entra na posição correta do histórico). Um MERGE ingênuo aplicaria o último evento **recebido**, regredindo o cliente para a versão antiga — seria preciso deduplicar por chave dentro do batch e comparar a sequência com a do alvo na condição do MERGE."
  - q: "Quando você escolheria SCD Type 1 em vez de Type 2 para uma dimensão de clientes?"
    a: "Type 1 quando o histórico de atributos **não** tem valor analítico (ex.: correção de digitação do nome, telefone atual) e se quer simplicidade e menor volume. Type 2 quando fatos precisam ser analisados com o atributo vigente **na época** (ex.: segmento ou região do cliente no momento da venda). Também é possível SCD2 rastreando histórico só de algumas colunas (`TRACK HISTORY ON`)."
---

## Conceitos

- **CDC (Change Data Capture)**: captura de inserts, updates e deletes de um sistema de origem como um **feed de eventos**. Cada evento traz chave, operação, dados e um **número de sequência/timestamp** que ordena as mudanças.
- **SCD (Slowly Changing Dimension)**: estratégia para refletir mudanças de atributos de dimensão.
  - **Type 1**: sobrescreve — mantém só o valor atual.
  - **Type 2**: versiona — cada mudança gera nova linha com período de validade.

:::legacy Nomenclatura
**AUTO CDC** (`CREATE FLOW … AS AUTO CDC INTO`, `dp.create_auto_cdc_flow`) é o nome atual de **APPLY CHANGES** (`APPLY CHANGES INTO`, `dlt.apply_changes`). Mesma sintaxe e semântica; APPLY CHANGES continua disponível, mas a Databricks recomenda AUTO CDC. Recurso **exclusivo Databricks** (não faz parte do Apache Spark Declarative Pipelines).
:::

## Dataset de exemplo

Feed CDC de clientes (`customers_cdc`), já ingerido no bronze:

| customer_id | name | city | operation | seq |
|---|---|---|---|---|
| 1 | Ana | Recife | INSERT | 1 |
| 2 | Bruno | Porto Alegre | INSERT | 2 |
| 1 | Ana | Curitiba | UPDATE | 4 |
| 2 | Bruno | Porto Alegre | DELETE | 5 |
| 1 | Ana | São Paulo | UPDATE | 3 |

A ordem das linhas é a ordem de **chegada**. O evento `seq=3` do cliente 1 chega por último, embora seja **mais antigo** que `seq=4` — um caso clássico de evento fora de ordem.

## Implementação SQL

```sql title="SCD Type 2 com AUTO CDC" kind="exec" env="Lakeflow pipeline (Databricks)"
CREATE OR REFRESH STREAMING TABLE customers_scd2;

CREATE FLOW customers_scd2_flow AS AUTO CDC INTO customers_scd2
FROM STREAM(customers_cdc)
KEYS (customer_id)
APPLY AS DELETE WHEN operation = 'DELETE'
SEQUENCE BY seq
COLUMNS * EXCEPT (operation, seq)
STORED AS SCD TYPE 2;
```

Para SCD Type 1, troque a última linha por `STORED AS SCD TYPE 1` (é o padrão se omitida).

## Implementação Python

```python title="SCD Type 1 e Type 2 com create_auto_cdc_flow" kind="exec" env="Lakeflow pipeline; from pyspark import pipelines as dp"
from pyspark import pipelines as dp
from pyspark.sql.functions import col, expr

@dp.temporary_view
def customers_cdc_clean():
    return spark.readStream.table("customers_cdc")

# Tipo 1: estado atual
dp.create_streaming_table("customers_current")
dp.create_auto_cdc_flow(
    target="customers_current",
    source="customers_cdc_clean",
    keys=["customer_id"],
    sequence_by=col("seq"),
    apply_as_deletes=expr("operation = 'DELETE'"),
    except_column_list=["operation", "seq"],
    stored_as_scd_type=1,
)

# Tipo 2: histórico, rastreando mudanças apenas de 'city'
dp.create_streaming_table("customers_history")
dp.create_auto_cdc_flow(
    target="customers_history",
    source="customers_cdc_clean",
    keys=["customer_id"],
    sequence_by=col("seq"),
    apply_as_deletes=expr("operation = 'DELETE'"),
    except_column_list=["operation", "seq"],
    stored_as_scd_type="2",
    track_history_column_list=["city"],    # alternativa: track_history_except_column_list
)
```

## Resultado esperado

:::illus Resultado ilustrativo previamente definido (não executado)
**SCD Type 1 — `customers_current`** (o DELETE remove o cliente 2; o evento tardio `seq=3` é mais antigo que `seq=4` e **não sobrescreve** Curitiba):

| customer_id | name | city |
|---|---|---|
| 1 | Ana | Curitiba |

**SCD Type 2 — `customers_history`** (colunas `__START_AT`/`__END_AT` recebem valores de `SEQUENCE BY`; `__END_AT` nulo = versão vigente):

| customer_id | name | city | __START_AT | __END_AT |
|---|---|---|---|---|
| 1 | Ana | Recife | 1 | 3 |
| 1 | Ana | São Paulo | 3 | 4 |
| 1 | Ana | Curitiba | 4 | NULL |
| 2 | Bruno | Porto Alegre | 2 | 5 |
:::

**Interpretação**: a ordenação é feita **por chave** usando `SEQUENCE BY`, não pela ordem de chegada. Em SCD1 o evento tardio é ignorado porque já existe versão mais nova; em SCD2 ele é **encaixado** na posição correta do histórico (São Paulo entre 3 e 4). O DELETE do cliente 2, em SCD2, **fecha** a versão vigente (preenche `__END_AT`) em vez de apagar o histórico.

## Parâmetros essenciais

| SQL | Python | Função |
|---|---|---|
| `KEYS (…)` | `keys=[…]` | Identifica unicamente o registro na origem |
| `SEQUENCE BY col` | `sequence_by=col(...)` | Ordena eventos; precisa ser **monotonicamente crescente** por chave e sortável. Pode ser um STRUCT para desempate por várias colunas |
| `APPLY AS DELETE WHEN cond` | `apply_as_deletes=expr(...)` | Quais eventos são deletes |
| `APPLY AS TRUNCATE WHEN cond` | `apply_as_truncates=expr(...)` | Trunca a tabela (só SCD1) |
| `COLUMNS * EXCEPT (…)` | `except_column_list=[…]` / `column_list=[…]` | Colunas gravadas no destino |
| `STORED AS SCD TYPE 1 \| 2` | `stored_as_scd_type=1 \| "2"` | Estratégia |
| `TRACK HISTORY ON …` | `track_history_column_list` / `track_history_except_column_list` | SCD2 só versiona mudanças nessas colunas |
| `IGNORE NULL UPDATES` | `ignore_null_updates=True` | Updates parciais: NULL não sobrescreve valor existente |

:::info Snapshots em vez de feed
Se a origem só fornece **snapshots completos** (não eventos), use `dp.create_auto_cdc_from_snapshot_flow` (Python): a plataforma compara snapshots sucessivos e deriva inserts/updates/deletes.
:::

## AUTO CDC vs. MERGE manual

```python title="Equivalente manual (SCD1) com foreachBatch + MERGE" kind="illus" env="Structured Streaming + Delta Lake"
from delta.tables import DeltaTable
from pyspark.sql import Window, functions as F

def upsert(batch_df, batch_id):
    # 1) deduplicar: manter o evento mais recente por chave DENTRO do micro-batch
    w = Window.partitionBy("customer_id").orderBy(F.col("seq").desc())
    latest = batch_df.withColumn("rn", F.row_number().over(w)).filter("rn = 1").drop("rn")
    tgt = DeltaTable.forName(spark, "main.crm.customers_current_manual")
    (tgt.alias("t").merge(latest.alias("s"), "t.customer_id = s.customer_id")
        # 2) proteger contra eventos atrasados: só aplica se seq é mais novo
        .whenMatchedDelete(condition="s.operation = 'DELETE' AND s.seq > t.seq")
        .whenMatchedUpdateAll(condition="s.operation <> 'DELETE' AND s.seq > t.seq")
        .whenNotMatchedInsertAll(condition="s.operation <> 'DELETE'")
        .execute())

(spark.readStream.table("main.crm.customers_cdc")
     .writeStream.foreachBatch(upsert)
     .option("checkpointLocation", "/Volumes/main/crm/chk/customers_manual")
     .start())
```

:::compare AUTO CDC vs CDC customizado (MERGE)
| Critério | AUTO CDC | MERGE manual (foreachBatch) |
|---|---|---|
| Eventos fora de ordem | Tratados via `SEQUENCE BY` | Você implementa dedupe + comparação de sequência |
| Deletes atrasados | Tratados (há estado/tombstones gerenciados) | Delete tardio pode "ressuscitar" registro sem lógica extra |
| SCD2 | Uma opção (`STORED AS SCD TYPE 2`) | Lógica complexa (fechar versão + inserir nova) |
| Ambiente | Somente Lakeflow pipelines | Qualquer Structured Streaming / batch com Delta |
| Controle fino | Menor | Total (condições arbitrárias, múltiplos destinos) |
| Observabilidade | Event log do pipeline | A seu cargo |
| Quando escolher | Padrão para CDC em pipelines | Requisitos fora do modelo (ex.: regras de merge específicas, destino fora do pipeline) |
:::

:::compare SCD Type 1 vs SCD Type 2
| Critério | Type 1 | Type 2 |
|---|---|---|
| Histórico | Não | Sim (uma linha por versão) |
| Volume | Igual ao nº de chaves | Cresce com o nº de mudanças |
| Consulta "valor atual" | Direta | Filtrar `__END_AT IS NULL` |
| Consulta "como era em T" | Impossível | Filtrar pelo intervalo de validade |
| Delete na origem | Remove a linha | Fecha a versão vigente |
| Caso típico | Correções, atributos voláteis sem valor histórico | Atributos que contextualizam fatos (região, segmento) |
:::

:::exam Foco na certificação
- Saiba ler `KEYS`, `SEQUENCE BY`, `APPLY AS DELETE WHEN`, `COLUMNS * EXCEPT`, `STORED AS SCD TYPE 2` e prever o resultado.
- `__START_AT`/`__END_AT` existem em SCD2 e vêm do `SEQUENCE BY`.
- O destino precisa ser criado antes (`CREATE OR REFRESH STREAMING TABLE` / `dp.create_streaming_table`).
- Diferencie **CDC da fonte** (feed de mudanças de um banco) de **Change Data Feed** de uma tabela Delta ([D5](#/topic/d5-cdf)).
:::
