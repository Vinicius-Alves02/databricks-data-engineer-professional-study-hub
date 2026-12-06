---
id: d9-dimensional
title: "Modelagem dimensional com materialized views e metric views"
subtitle: "Fatos, dimensões, SCD, star vs snowflake, MVs para tabelas gold e metric views como camada semântica governada."
domain: 9
order: 20
objectives: ["9.2"]
course: ["Slowly Changing Dimensions · Type 2 SCD", "Materialized Gold Tables"]
classes: [OFICIAL-EXAME, CONCEITO, PLATAFORMA]
tech: [Databricks SQL, Lakeflow Pipelines, Unity Catalog]
priority: "Alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Unity Catalog metric views", "https://docs.databricks.com/aws/en/metric-views/"]
  - ["Metric view YAML syntax", "https://docs.databricks.com/aws/en/metric-views/yaml-ref"]
  - ["Materialized views in Databricks SQL", "https://docs.databricks.com/aws/en/views/materialized"]
  - ["Data modeling (dimensional) on Databricks", "https://docs.databricks.com/aws/en/transform/data-modeling"]
related: [d1-st-vs-mv, d1-auto-cdc-scd, d9-layout, ref-medallion]
reflect:
  - q: "Três dashboards calculam 'receita líquida' de formas diferentes. Como metric views resolvem isso e onde entram as materialized views?"
    a: "A **metric view** define uma vez, no UC, as medidas (ex.: `receita_liquida = SUM(valor) - SUM(devolucao)`) e dimensões sobre a fato e suas junções; todos os consumidores consultam com `MEASURE(receita_liquida)` agrupando por qualquer dimensão, com a mesma lógica e governança. **Materialized views** pré-computam tabelas gold (fato agregada, dimensões conformadas) para desempenho; a metric view pode ficar por cima delas."
---

## Conceitos

| Elemento | Descrição |
|---|---|
| **Fato** | Eventos/medidas numéricas no grão definido (1 linha por item de pedido) |
| **Dimensão** | Contexto descritivo (cliente, produto, data) com chave substituta |
| **Grão** | O que uma linha da fato representa — defina antes de tudo |
| **SCD tipo 1** | Sobrescreve atributos (sem histórico) |
| **SCD tipo 2** | Nova linha por mudança com vigência (`__START_AT`/`__END_AT` no AUTO CDC) |
| **Dimensão conformada** | Compartilhada por várias fatos (ex.: `dim_date`) |

:::compare Star vs snowflake
| Critério | Star schema | Snowflake schema |
|---|---|---|
| Dimensões | Desnormalizadas (uma tabela por dimensão) | Normalizadas em sub-dimensões |
| Joins | Poucos (fato ↔ dimensões) | Mais (dimensão ↔ sub-dimensão) |
| Desempenho de consulta | Geralmente melhor | Mais joins |
| Redundância | Maior | Menor |
| Uso no lakehouse | Padrão recomendado para gold/BI | Quando hierarquias grandes/compartilhadas justificam |
:::

## Materialized views para a camada gold

```sql title="Fato agregada como MV" kind="exec" env="Databricks SQL (serverless) ou Lakeflow pipeline"
CREATE OR REPLACE MATERIALIZED VIEW main.gold.fct_sales_daily
SCHEDULE EVERY 1 HOUR
AS SELECT d.date_key, p.category, c.region,
          SUM(f.amount) AS revenue, COUNT(DISTINCT f.order_id) AS orders
   FROM main.silver.order_items f
   JOIN main.gold.dim_date d     ON f.order_date = d.date
   JOIN main.gold.dim_product p  ON f.product_id = p.product_id
   JOIN main.gold.dim_customer c ON f.customer_id = c.customer_id AND c.__END_AT IS NULL
   GROUP BY ALL;
```

MVs são recalculadas **incrementalmente** quando possível (serverless), garantindo resultado igual ao recálculo completo. Constraints `PRIMARY KEY`/`FOREIGN KEY` (informativas) documentam o modelo e ajudam o otimizador e ferramentas de BI.

## Metric views (camada semântica)

**Metric views** do Unity Catalog definem **medidas e dimensões** (`fields`) em YAML sobre uma fonte (tabela, view, metric view ou query) com joins estrela/snowflake (`joins` com `name`, `source`, `on`/`using`), filtro global opcional (`filter`) e materialização opcional; são consultadas com `MEASURE()` e agregam corretamente em qualquer combinação de dimensões (inclusive razões e contagens distintas, que não podem ser somadas de agregados).

```sql title="Criar e consultar metric view" kind="exec" env="Databricks SQL (Unity Catalog)"
CREATE OR REPLACE VIEW main.gold.sales_metrics
WITH METRICS LANGUAGE YAML AS $$
version: 1.1
source: main.silver.order_items
joins:
  - name: product
    source: main.gold.dim_product
    on: source.product_id = product.product_id
fields:                      # em 1.1; 'dimensions' é aceito como sinônimo
  - name: order_month
    expr: DATE_TRUNC('MONTH', order_date)
  - name: category
    expr: product.category
measures:
  - name: revenue
    expr: SUM(amount)
  - name: orders
    expr: COUNT(DISTINCT order_id)
  - name: avg_ticket
    expr: SUM(amount) / COUNT(DISTINCT order_id)
$$;

SELECT order_month, category, MEASURE(revenue), MEASURE(avg_ticket)
FROM main.gold.sales_metrics GROUP BY ALL;
```

:::compare Materialized views vs metric views
| Critério | Materialized view | Metric view |
|---|---|---|
| Natureza | Resultado **pré-computado** e armazenado | Definição **semântica** (medidas + dimensões), calculada na consulta |
| Objetivo | Desempenho, tabelas gold | Consistência de KPIs e governança |
| Flexibilidade de agrupamento | Fixa no grão da MV | Qualquer combinação de dimensões declaradas |
| Consulta | `SELECT` normal | `MEASURE(<medida>)` com `GROUP BY` |
| Atualização | Refresh agendado/incremental | Sempre reflete a fonte (pode apontar para MV) |
:::

:::exam Foco na certificação
- Definir grão; fatos vs dimensões; SCD1 vs SCD2 (AUTO CDC).
- Star (padrão) vs snowflake.
- MV = performance; metric view = semântica governada; usados juntos.
:::
