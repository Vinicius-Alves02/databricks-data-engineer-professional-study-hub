---
id: d5-cdf
title: "Change Data Feed: processamento incremental em nível de linha"
subtitle: "Habilitar, ler (batch e streaming), interpretar _change_type, propagar deletes e entender retenção — inclusive o CDF automático."
domain: 5
order: 50
objectives: ["5.4"]
course: ["Delta Lake CDF", "Propagating Deletes"]
classes: [OFICIAL-EXAME, DELTA-LAKE, PLATAFORMA]
tech: [Delta Lake, Structured Streaming, Spark SQL]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Use Delta Lake change data feed on Databricks", "https://docs.databricks.com/aws/en/delta/delta-change-data-feed"]
  - ["table_changes function", "https://docs.databricks.com/aws/en/sql/language-manual/functions/table_changes"]
  - ["Delta Lake — Change data feed (open source)", "https://docs.delta.io/latest/delta-change-data-feed.html"]
related: [d1-auto-cdc-scd, d2-cdc-incremental, d6-purging, d1-streaming-stateful]
reflect:
  - q: "Uma tabela silver de clientes sofre UPDATEs e DELETEs. Uma gold de 'clientes ativos por região' é recalculada inteira toda noite (3 h). Como CDF ajudaria e o que precisa ser tratado com cuidado?"
    a: "Habilitar CDF na silver e ler só as mudanças desde a última versão processada (streaming com `readChangeFeed` ou batch com `startingVersion`), aplicando-as na gold via MERGE em foreachBatch. Cuidados: usar `update_postimage` (ignorar preimage) e tratar `delete`; deduplicar várias mudanças da mesma chave no mesmo batch pela maior `_commit_version`; respeitar retenção (VACUUM apaga change files); e mudanças de schema não aditivas interrompem a leitura."
  - q: "Qual a diferença entre o CDF de uma tabela Delta e um feed CDC de um banco de origem?"
    a: "O **CDC da origem** descreve mudanças em um sistema externo (ex.: SQL Server) e é *entrada* do lakehouse (processado com AUTO CDC/MERGE). O **CDF** descreve mudanças que já aconteceram **em uma tabela Delta** e serve para propagar essas mudanças *dentro* do lakehouse para tabelas/consumidores a jusante."
---

## O que é

**Change Data Feed (CDF)** registra, para cada commit numa tabela Delta, as linhas **inseridas, atualizadas (antes/depois) e excluídas**, permitindo que consumidores leiam **apenas as mudanças** em vez de reprocessar a tabela inteira. Recurso do **Delta Lake** (open source), com extensões na Databricks (CDF automático).

## Habilitar

```sql title="CDF clássico (legacy) — por tabela" kind="exec" env="Delta Lake / Databricks Runtime"
CREATE TABLE main.crm.customers (id BIGINT, name STRING, region STRING)
TBLPROPERTIES (delta.enableChangeDataFeed = true);

ALTER TABLE main.crm.customers_old SET TBLPROPERTIES (delta.enableChangeDataFeed = true);
```

:::compat CDF automático (Databricks)
Em tabelas **registradas no Unity Catalog** com **DBR 19+**, o **CDF automático** dispensa a propriedade por tabela: as mudanças são calculadas **na leitura** a partir de metadados de *row tracking* (Delta) ou *row lineage* (Iceberg v3), reduzindo custo de escrita e storage. Não suporta tabelas com row filters/column masks. (Doc conferida em 06/12/2026.)
:::

:::warn Só a partir da habilitação
O CDF **não** registra mudanças anteriores à sua habilitação; ler versões anteriores gera erro.
:::

## Ler mudanças

```sql title="SQL — table_changes" kind="exec" env="Databricks SQL / DBR"
-- da versão 5 até a mais recente
SELECT * FROM table_changes('main.crm.customers', 5);
-- intervalo por timestamp
SELECT * FROM table_changes('main.crm.customers', '2026-12-01', '2026-12-02 23:59:59');
```

```python title="PySpark — batch e streaming" kind="exec" env="Delta Lake / Databricks Runtime"
# batch: intervalo de versões
changes = (spark.read
           .option("readChangeFeed", "true")
           .option("startingVersion", 5)
           .option("endingVersion", 10)
           .table("main.crm.customers"))

# streaming: primeira execução entrega o snapshot atual como inserts, depois só mudanças
stream = (spark.readStream
          .option("readChangeFeed", "true")
          .table("main.crm.customers"))
```

## Interpretação das colunas

| Coluna | Valores / significado |
|---|---|
| `_change_type` | `insert`, `update_preimage` (antes), `update_postimage` (depois), `delete` |
| `_commit_version` | Versão da tabela que contém a mudança |
| `_commit_timestamp` | Momento do commit |

:::illus Exemplo: versão 6 atualiza a região do cliente 1 e versão 7 exclui o cliente 2
| id | name | region | _change_type | _commit_version |
|---|---|---|---|---|
| 1 | Ana | Sul | update_preimage | 6 |
| 1 | Ana | Sudeste | update_postimage | 6 |
| 2 | Bruno | Norte | delete | 7 |
:::

## Propagar mudanças (inclusive deletes) para a gold

```python title="Aplicar CDF downstream com MERGE (foreachBatch)" kind="exec" env="Databricks Runtime (Delta Lake)"
from delta.tables import DeltaTable
from pyspark.sql import Window, functions as F

def apply_changes(batch, batch_id):
    # descarta preimages e mantém a última mudança por chave no micro-batch
    w = Window.partitionBy("id").orderBy(F.col("_commit_version").desc())
    latest = (batch.filter("_change_type != 'update_preimage'")
                   .withColumn("rn", F.row_number().over(w)).filter("rn = 1"))
    (DeltaTable.forName(spark, "main.crm.customers_gold").alias("t")
       .merge(latest.alias("s"), "t.id = s.id")
       .whenMatchedDelete(condition="s._change_type = 'delete'")
       .whenMatchedUpdate(set={"name": "s.name", "region": "s.region"})
       .whenNotMatchedInsert(condition="s._change_type != 'delete'",
                             values={"id": "s.id", "name": "s.name", "region": "s.region"})
       .execute())

(spark.readStream.option("readChangeFeed", "true").table("main.crm.customers")
   .writeStream.foreachBatch(apply_changes)
   .option("checkpointLocation", "/Volumes/main/crm/chk/customers_gold")
   .trigger(availableNow=True)
   .start())
```

## Retenção e limitações

- CDF é **transitório**: os change files do CDF clássico são removidos pelo **`VACUUM`** junto com as versões antigas; após isso, as mudanças daquele intervalo não podem mais ser lidas.
- Mudanças de schema **não aditivas** (renomear/remover coluna, mudar tipo/nulabilidade) bloqueiam leituras que atravessem esse ponto — divida a leitura.
- Colunas da tabela com nomes iguais às colunas de metadados (`_change_type`…) impedem o CDF.

:::compare Delta CDF vs CDC da fonte
| Critério | CDC da fonte | Delta CDF |
|---|---|---|
| Origem das mudanças | Sistema externo (log do banco, Debezium, Lakeflow Connect) | Commits em uma tabela Delta |
| Papel | **Entrada** do lakehouse | Propagação **dentro** do lakehouse |
| Formato | Varia por ferramenta (op, before/after, LSN…) | Padronizado (`_change_type`, `_commit_version`, `_commit_timestamp`) |
| Processamento típico | AUTO CDC / MERGE | Streaming/batch incremental + MERGE |
:::

:::compare Delta CDF vs leitura incremental tradicional (streaming de tabela Delta)
| Critério | `readStream.table()` (append) | `readChangeFeed` |
|---|---|---|
| Captura updates/deletes | Não (falha ou exige `skipChangeCommits`, que ignora esses commits) | Sim |
| Volume lido | Novos arquivos adicionados | Somente linhas alteradas |
| Requisito | Fonte append-only | CDF habilitado (ou automático) |
:::

:::exam Foco na certificação
- `_change_type` tem **quatro** valores; updates geram **pre** e **post** image.
- Leitura de streaming de uma tabela que sofre UPDATE/DELETE: use **CDF** (ou `skipChangeCommits` se puder ignorar as mudanças).
- **VACUUM** limita até onde se pode ler o CDF.
- Propagar deletes para tabelas derivadas é caso clássico de CDF + MERGE.
:::
