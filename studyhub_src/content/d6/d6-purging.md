---
id: d6-purging
title: "Expurgo de dados: retenção e exclusão (direito ao esquecimento)"
subtitle: "DELETE não basta: time travel, VACUUM, deletion vectors, CDF, propagação entre camadas e checkpoints de streaming."
domain: 6
order: 50
objectives: ["6.5"]
course: ["Propagating Deletes", "Delta Lake Transaction Log"]
classes: [OFICIAL-EXAME, DELTA-LAKE, PLATAFORMA]
tech: [Delta Lake, Unity Catalog, Structured Streaming]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Remove unused data files with VACUUM", "https://docs.databricks.com/aws/en/delta/vacuum"]
  - ["GDPR and CCPA compliance with Delta Lake", "https://docs.databricks.com/aws/en/security/privacy/gdpr-delta"]
  - ["REORG TABLE", "https://docs.databricks.com/aws/en/sql/language-manual/delta-reorg-table"]
  - ["Delta table properties reference", "https://docs.databricks.com/aws/en/delta/table-properties"]
related: [d5-deletion-vectors, d5-cdf, d6-pii-pipelines, ref-delta-lake, d5-managed-po]
reflect:
  - q: "Um cliente pediu exclusão. Você executou DELETE na silver. Liste o que ainda pode conter os dados dele."
    a: "Versões anteriores da própria tabela (time travel, arquivos ainda não removidos por VACUUM); arquivos com **deletion vectors** (linha só marcada como excluída até REORG/rewrite); **change data feed** (change files); a **bronze** e outras tabelas a jusante (gold, MVs, extrações); checkpoints/estado de streaming; cópias externas (shares, exports). Solução: propagar o delete (CDF/AUTO CDC), REORG … APPLY (PURGE) quando houver DVs, VACUUM após a janela de retenção e documentar o SLA de exclusão."
---

## Por que DELETE não basta

Delta Lake é **versionado**: um `DELETE` cria uma nova versão, mas os arquivos antigos continuam no storage para **time travel** até serem removidos por `VACUUM`. Com **deletion vectors**, a linha nem é reescrita: só é marcada.

| Camada de retenção | Controlada por | Padrão |
|---|---|---|
| Arquivos de dados removidos logicamente | `delta.deletedFileRetentionDuration` + `VACUUM` | 7 dias |
| Histórico do log (time travel por versão) | `delta.logRetentionDuration` | 30 dias |
| Linhas marcadas por deletion vectors | `REORG TABLE … APPLY (PURGE)` (reescreve arquivos) | — |
| Change files do CDF | Removidos por `VACUUM` com a mesma retenção | — |

## Receita de exclusão

```sql title="Exclusão definitiva de um titular" kind="exec" env="Databricks SQL / Delta Lake"
-- 1) excluir em todas as camadas que contêm o dado (ou propagar via CDF / AUTO CDC)
DELETE FROM main.bronze.customers_raw WHERE customer_id = 42;
DELETE FROM main.silver.customers     WHERE customer_id = 42;

-- 2) materializar a remoção física das linhas marcadas por deletion vectors
REORG TABLE main.silver.customers APPLY (PURGE);

-- 3) após a janela de retenção, remover arquivos antigos
VACUUM main.silver.customers;           -- respeita delta.deletedFileRetentionDuration (7 dias padrão)
```

:::warn Cuidados
- Reduzir a retenção abaixo de 7 dias exige desativar a checagem de segurança e pode **quebrar leitores/streams** ativos e time travel; faça só com consciência.
- Em tabelas **gerenciadas pelo UC com Predictive Optimization**, VACUUM roda automaticamente, mas o SLA de exclusão ainda depende da retenção configurada.
- Streaming lendo uma tabela com DELETEs falha por padrão; use `skipChangeCommits` (ignorar) ou leia via **CDF** para propagar exclusões.
- MVs e STs de pipelines: propague com AUTO CDC (`apply_as_deletes`) ou refresh.
:::

## Propagar exclusões

```python title="Propagar deletes pela CDF" kind="exec" env="Databricks Runtime (Delta Lake)"
deletes = (spark.readStream.option("readChangeFeed", "true")
           .table("main.silver.customers")
           .filter("_change_type = 'delete'")
           .select("customer_id"))

def purge_downstream(batch_df, batch_id):
    batch_df.createOrReplaceTempView("to_delete")
    batch_df.sparkSession.sql("""
      MERGE INTO main.gold.customer_metrics t USING to_delete d
      ON t.customer_id = d.customer_id WHEN MATCHED THEN DELETE""")

(deletes.writeStream.foreachBatch(purge_downstream)
 .option("checkpointLocation", "/Volumes/main/ops/chk/purge_gold")
 .trigger(availableNow=True).start())
```

## Retenção por política

- Tabela de **política de retenção** (ex.: eventos > 5 anos) + job agendado com `DELETE WHERE event_date < …` → REORG/VACUUM.
- Particionamento/clustering por data torna o expurgo barato (arquivos inteiros removidos).
- Documente o SLA: "dados removidos de todas as camadas em até N dias".

:::exam Foco na certificação
- Exclusão completa = DELETE em todas as camadas + (REORG PURGE se DVs) + VACUUM após retenção.
- Saber o efeito de `deletedFileRetentionDuration` e `logRetentionDuration`.
- Streams a jusante: `skipChangeCommits` vs CDF.
:::
