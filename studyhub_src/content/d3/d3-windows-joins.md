---
id: d3-windows-joins
title: "Window functions, joins e agregações em Spark SQL e PySpark"
subtitle: "Frames ROWS vs RANGE, ranking, deduplicação, tipos de join, agregações avançadas e equivalência SQL ↔ PySpark."
domain: 3
order: 10
objectives: ["3.1"]
course: ["Window Functions", "Window Frames"]
classes: [OFICIAL-EXAME, APACHE-SPARK]
tech: [PySpark, Spark SQL]
priority: "Muito alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Window functions (Databricks SQL)", "https://docs.databricks.com/aws/en/sql/language-manual/sql-ref-window-functions"]
  - ["PySpark Window", "https://spark.apache.org/docs/latest/api/python/reference/pyspark.sql/window.html"]
  - ["JOIN (Databricks SQL)", "https://docs.databricks.com/aws/en/sql/language-manual/sql-ref-syntax-qry-select-join"]
  - ["GROUP BY (GROUPING SETS, ROLLUP, CUBE)", "https://docs.databricks.com/aws/en/sql/language-manual/sql-ref-syntax-qry-select-groupby"]
related: [ref-spark-fundamentals, d1-auto-cdc-scd, d5-query-profile]
reflect:
  - q: "Para uma soma acumulada por cliente ordenada por data, duas linhas têm a mesma data. Por que `RANGE` e `ROWS` produzem resultados diferentes nessas linhas?"
    a: "`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` conta **linhas físicas** — a primeira linha empatada não inclui a segunda. `RANGE` considera **valores** da chave de ordenação — linhas com a mesma data são *peers* e entram juntas no frame, então ambas mostram a soma incluindo as duas. O frame padrão quando há `ORDER BY` é `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, o que surpreende quem espera ROWS."
  - q: "Qual a diferença de resultado entre `left_semi` e `inner` join quando a tabela da direita tem duplicatas da chave?"
    a: "`inner` multiplica linhas da esquerda por cada correspondência à direita (e traz colunas da direita). `left_semi` retorna cada linha da esquerda **no máximo uma vez** se houver correspondência, só com colunas da esquerda — funciona como `WHERE EXISTS`."
---

## Window functions

Uma *window function* calcula um valor para cada linha usando um conjunto de linhas relacionadas (a **janela**), **sem colapsar** linhas como o `GROUP BY`.

Componentes: `PARTITION BY` (grupos independentes) · `ORDER BY` (ordem dentro do grupo) · **frame** (subconjunto relativo à linha atual).

| Categoria | Funções |
|---|---|
| Ranking | `row_number`, `rank`, `dense_rank`, `percent_rank`, `ntile` |
| Analíticas / deslocamento | `lag`, `lead`, `first_value`/`first`, `last_value`/`last`, `nth_value` |
| Agregadas em janela | `sum`, `avg`, `min`, `max`, `count` com `OVER (...)` |

### Frames: ROWS vs RANGE

| Frame | Semântica |
|---|---|
| `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` | 3 linhas físicas (média móvel de 3 linhas) |
| `RANGE BETWEEN INTERVAL 7 DAYS PRECEDING AND CURRENT ROW` | Linhas cujo **valor** de ordenação está nos últimos 7 dias |
| `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` | Partição inteira (útil para `last_value` correto) |
| (padrão com `ORDER BY`) | `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` |
| (padrão sem `ORDER BY`) | Partição inteira |

:::trap Pegadinha clássica
`last_value(x) OVER (PARTITION BY k ORDER BY ts)` costuma retornar o **valor da linha atual**, porque o frame padrão termina em `CURRENT ROW`. Para o último da partição, declare `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.
:::

### Dataset e exemplo

| customer | dt | amount |
|---|---|---|
| A | 2026-12-01 | 10 |
| A | 2026-12-01 | 5 |
| A | 2026-12-03 | 20 |
| B | 2026-12-02 | 7 |

```sql title="SQL" kind="exec" env="Spark SQL / Databricks SQL"
SELECT customer, dt, amount,
  row_number() OVER w_ord                                   AS rn,
  rank()       OVER w_ord                                   AS rk,
  sum(amount)  OVER (PARTITION BY customer ORDER BY dt
                     ROWS  BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_rows,
  sum(amount)  OVER (PARTITION BY customer ORDER BY dt)    AS running_range,   -- frame padrão RANGE
  lag(amount)  OVER w_ord                                   AS prev_amount
FROM sales
WINDOW w_ord AS (PARTITION BY customer ORDER BY dt, amount DESC);
```

```python title="PySpark equivalente" kind="exec" env="PySpark 3.x"
from pyspark.sql import Window, functions as F

w_ord   = Window.partitionBy("customer").orderBy("dt", F.col("amount").desc())
w_rows  = Window.partitionBy("customer").orderBy("dt").rowsBetween(Window.unboundedPreceding, Window.currentRow)
w_range = Window.partitionBy("customer").orderBy("dt")            # RANGE padrão

out = (sales
  .withColumn("rn", F.row_number().over(w_ord))
  .withColumn("rk", F.rank().over(w_ord))
  .withColumn("running_rows", F.sum("amount").over(w_rows))
  .withColumn("running_range", F.sum("amount").over(w_range))
  .withColumn("prev_amount", F.lag("amount").over(w_ord)))
```

:::illus Resultado ilustrativo (cliente A)
| dt | amount | rn | rk | running_rows | running_range | prev_amount |
|---|---|---|---|---|---|---|
| 2026-12-01 | 10 | 1 | 1 | 10 | 15 | NULL |
| 2026-12-01 | 5 | 2 | 2 | 15 | 15 | 10 |
| 2026-12-03 | 20 | 3 | 3 | 35 | 35 | 5 |

`running_range` = 15 nas duas primeiras linhas porque têm a mesma `dt` (peers em RANGE). Em `running_rows`, a ordem entre empatados por `dt` não é determinística — a tabela assume a ordem mostrada.
:::

### Deduplicação "última versão por chave"

```sql title="QUALIFY (Databricks SQL / Spark SQL)" kind="exec" env="Databricks SQL / DBR"
SELECT * FROM customers_updates
QUALIFY row_number() OVER (PARTITION BY customer_id ORDER BY updated_at DESC) = 1;
```

## Joins

| Tipo | Retorna | Observação |
|---|---|---|
| `inner` | Pares que casam | Multiplica com chaves duplicadas |
| `left` / `right` / `full outer` | Inclui não casados com NULLs | Cuidado com filtros no `WHERE` que anulam o outer |
| `left_semi` | Linhas da esquerda **com** correspondência (uma vez) | Equivale a `EXISTS` |
| `left_anti` | Linhas da esquerda **sem** correspondência | Equivale a `NOT EXISTS`; ótimo para "novos registros" |
| `cross` | Produto cartesiano | Explosão de linhas |

```python title="Anti join para detectar registros novos" kind="exec" env="PySpark"
new_customers = incoming.join(existing, on="customer_id", how="left_anti")
```

:::warn NULL em chaves de join
`NULL = NULL` é desconhecido: linhas com chave nula **não casam** em equi-joins. Use `<=>` (null-safe equal) em SQL ou `eqNullSafe` em PySpark quando NULL deve casar com NULL.
:::

## Agregações avançadas

| Recurso | Exemplo | Uso |
|---|---|---|
| `GROUP BY ALL` (Databricks SQL) | `SELECT region, sum(x) FROM t GROUP BY ALL` | Agrupa por todas as colunas não agregadas |
| `GROUPING SETS`, `ROLLUP`, `CUBE` | `GROUP BY ROLLUP(region, city)` | Subtotais em uma query |
| `FILTER (WHERE …)` | `count(*) FILTER (WHERE status='OK')` | Agregação condicional |
| `count_if`, `max_by`/`min_by` | `max_by(price, ts)` | Valor associado ao máximo de outra coluna |
| `approx_count_distinct` | — | Cardinalidade aproximada com menos custo |
| `collect_list`/`collect_set` | — | Arrays por grupo (cuidado com memória) |
| `PIVOT` | `PIVOT (sum(amount) FOR month IN (...))` | Linhas → colunas |

:::exam Foco na certificação
- Frame padrão com ORDER BY é **RANGE … CURRENT ROW**.
- `row_number` (sem empates) vs `rank` (pula posições) vs `dense_rank` (não pula).
- semi/anti joins e `QUALIFY` para deduplicação.
- Tradução SQL ↔ PySpark (`Window.partitionBy().orderBy().rowsBetween()`).
:::
