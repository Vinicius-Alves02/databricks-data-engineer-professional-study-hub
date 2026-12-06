---
id: ref-delta-lake
title: "Delta Lake essencial: transaction log, ACID, time travel e MERGE"
subtitle: "Base que sustenta D1, D2, D5, D6 e D9: como o log funciona e quais operações você precisa dominar."
section: ref
order: 2
classes: [SUPORTE, DELTA-LAKE]
tech: [Delta Lake, Spark SQL]
priority: "Suporte transversal (D1, D2, D5, D6, D9)"
level: "Intermediário → avançado"
validated: 2026-12-06
refs:
  - ["What is Delta Lake in Databricks?", "https://docs.databricks.com/aws/en/delta/"]
  - ["Delta Lake transaction log protocol", "https://github.com/delta-io/delta/blob/master/PROTOCOL.md"]
  - ["Work with table history (time travel)", "https://docs.databricks.com/aws/en/delta/history"]
  - ["Upsert into a Delta table using MERGE", "https://docs.databricks.com/aws/en/delta/merge"]
  - ["Isolation levels and write conflicts", "https://docs.databricks.com/aws/en/optimizations/isolation-level"]
related: [d5-deletion-vectors, d5-cdf, d6-purging, d9-layout, ref-spark-fundamentals]
reflect:
  - q: "Dois jobs fazem MERGE na mesma tabela ao mesmo tempo e um falha com ConcurrentAppendException. Por que acontece e como mitigar?"
    a: "Delta usa **controle otimista de concorrência**: no commit, verifica se outra transação alterou arquivos que a sua leu. Se ambas tocam os mesmos arquivos/partições, há conflito. Mitigar: condições de MERGE mais seletivas (incluir a coluna de partição/clustering na condição), separar o trabalho por intervalos disjuntos, row-level concurrency (com deletion vectors/liquid clustering), ou serializar os jobs/retentar."
---

## Transaction log

Cada tabela Delta tem um diretório `_delta_log/` com arquivos JSON numerados (`00000000000000000010.json`), um por **commit**, contendo ações (`add`, `remove`, `metaData`, `protocol`, `commitInfo`…). A cada N commits é gravado um **checkpoint** (Parquet) com o estado consolidado, para leitura rápida.

| Propriedade | Como o log garante |
|---|---|
| Atomicidade | Commit = criação atômica do próximo arquivo de log |
| Isolamento | Snapshot isolation para leitores; *WriteSerializable* (padrão) para escritores |
| Concorrência | Otimista: conflito detectado no commit (`ConcurrentAppendException`, etc.) |
| Durabilidade | Arquivos imutáveis no object storage |

## Operações essenciais

```sql title="Histórico, time travel e restore" kind="exec" env="Delta Lake / Databricks Runtime"
DESCRIBE HISTORY main.sales.orders;
SELECT * FROM main.sales.orders VERSION AS OF 42;
SELECT * FROM main.sales.orders TIMESTAMP AS OF '2026-12-01';
RESTORE TABLE main.sales.orders TO VERSION AS OF 42;
DESCRIBE DETAIL main.sales.orders;          -- formato, nº de arquivos, tamanho, clustering
```

```sql title="MERGE (upsert com delete)" kind="exec" env="Delta Lake / Databricks Runtime"
MERGE INTO main.silver.customers t
USING updates s
ON t.customer_id = s.customer_id
WHEN MATCHED AND s.op = 'D' THEN DELETE
WHEN MATCHED THEN UPDATE SET *
WHEN NOT MATCHED AND s.op <> 'D' THEN INSERT *
WHEN NOT MATCHED BY SOURCE AND t.active = false THEN DELETE;
```

| Recurso | Nota |
|---|---|
| Schema enforcement | Escritas incompatíveis falham por padrão |
| Schema evolution | `mergeSchema` / `WITH SCHEMA EVOLUTION` no MERGE |
| Constraints | `NOT NULL`, `CHECK` (impostas); PK/FK informativas (UC) |
| Generated / identity columns | `GENERATED ALWAYS AS (...)`, `GENERATED … AS IDENTITY` |
| Clones | `SHALLOW CLONE` (só metadados) vs `DEEP CLONE` (copia dados) |
| Feature flags / protocolo | Recursos (DVs, column mapping…) elevam a versão de protocolo — leitores antigos podem não ler |

:::compat Delta Lake vs Databricks
Log, ACID, time travel, MERGE, CDF e deletion vectors são do **Delta Lake** open source. Predictive Optimization, Liquid Clustering automático (`CLUSTER BY AUTO`), CDF automático e disk cache são **recursos da plataforma Databricks**.
:::
