---
id: d3-expectations
title: "Expectations: warn, drop, fail e quarentena"
subtitle: "Qualidade declarativa em Lakeflow pipelines, métricas no event log e padrões para isolar registros inválidos."
domain: 3
order: 40
objectives: ["3.4"]
course: ["Quality Enforcement", "Data Quality Expectations"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Pipelines, Spark SQL, Python]
priority: "Muito alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Manage data quality with pipeline expectations", "https://docs.databricks.com/aws/en/ldp/expectations"]
  - ["Expectation recommendations and advanced patterns", "https://docs.databricks.com/aws/en/ldp/expectation-patterns"]
  - ["Pipeline event log", "https://docs.databricks.com/aws/en/ldp/monitor-event-logs"]
related: [d1-lakeflow-pipelines, d4-event-logs, d1-testing, d6-pii-pipelines]
reflect:
  - q: "Registros com `amount <= 0` não podem ir para a silver, mas o time financeiro precisa investigá-los depois. `ON VIOLATION DROP ROW` resolve?"
    a: "Não sozinho: DROP descarta os registros (só ficam as **métricas** de quantos foram descartados). Para investigação, implemente **quarentena**: uma tabela recebe os válidos (expectation com DROP ou filtro) e outra recebe os inválidos (filtro com a condição invertida), ambas lendo da mesma fonte; ou marque com uma coluna `is_quarantined` e particione o consumo."
---

## Sintaxe

| Ação | SQL | Python (`dp`) | Efeito |
|---|---|---|---|
| **Warn** (padrão) | `CONSTRAINT c EXPECT (cond)` | `@dp.expect("c", "cond")` | Registro inválido **é gravado**; métricas registradas |
| **Drop** | `… ON VIOLATION DROP ROW` | `@dp.expect_or_drop("c", "cond")` | Registro inválido **descartado** antes do destino; métricas registradas |
| **Fail** | `… ON VIOLATION FAIL UPDATE` | `@dp.expect_or_fail("c", "cond")` | **Falha a atualização**; transação revertida; sem métricas (a atualização falha) |
| Várias regras | — | `@dp.expect_all({...})`, `expect_all_or_drop`, `expect_all_or_fail` | Dicionário nome → condição |

```python title="Regras reutilizáveis e agrupadas" kind="exec" env="Lakeflow pipeline (Python)"
from pyspark import pipelines as dp

RULES = {
    "valid_id": "order_id IS NOT NULL",
    "positive_amount": "amount > 0",
    "known_currency": "currency IN ('BRL','USD','EUR')",
}

@dp.table(comment="Pedidos válidos")
@dp.expect_all_or_drop(RULES)
def orders_clean():
    return spark.readStream.table("orders_bronze")
```

## Padrão de quarentena

```python title="Válidos e inválidos a partir da mesma fonte" kind="exec" env="Lakeflow pipeline (Python)"
from pyspark import pipelines as dp
from pyspark.sql import functions as F

RULES = {"valid_id": "order_id IS NOT NULL", "positive_amount": "amount > 0"}
QUARANTINE_COND = "NOT ({})".format(" AND ".join(f"({c})" for c in RULES.values()))

@dp.temporary_view
def orders_flagged():
    return (spark.readStream.table("orders_bronze")
            .withColumn("is_quarantined", F.expr(QUARANTINE_COND)))

@dp.table
@dp.expect_all(RULES)                       # warn: mantém métricas de violação
def orders_valid():
    return spark.readStream.table("orders_flagged").filter("NOT is_quarantined").drop("is_quarantined")

@dp.table
def orders_quarantine():
    return spark.readStream.table("orders_flagged").filter("is_quarantined")
```

:::warn Nulls nas condições
Se a condição avaliar **NULL** (ex.: `amount > 0` com amount nulo), o resultado não é TRUE — trate nulos explicitamente (`amount IS NOT NULL AND amount > 0`). No filtro de quarentena, `NOT(NULL)` também é NULL; use `coalesce(cond, false)` se necessário.
:::

## Onde ver as métricas

- **UI do pipeline** → aba *Data quality* (warn e drop).
- **Event log**: eventos `flow_progress` com `details:flow_progress.data_quality.expectations` (nome, dataset, `passed_records`, `failed_records`). É a única opção para pipelines só em SQL sem a aba da UI. Ver [Event logs](#/topic/d4-event-logs).

:::compare Rejeitar vs quarentena vs corrigir
| Estratégia | Como | Quando |
|---|---|---|
| **Fail** | `ON VIOLATION FAIL UPDATE` | Violação indica erro sistêmico (schema quebrado, chave nula em dimensão crítica) — melhor parar que propagar |
| **Drop** | `ON VIOLATION DROP ROW` | Registros inválidos são ruído sem valor de análise |
| **Quarentena** | Tabelas válidos/inválidos | Precisa investigar/reprocessar os inválidos |
| **Warn + flag** | Expectation sem ação + coluna de status | Consumidores decidem; monitorar tendências |
| **Corrigir** | Transformações (coalesce, padronização) antes da regra | Erros previsíveis e corrigíveis |
:::

:::exam Foco na certificação
- Padrão = **warn** (grava e mede). DROP = descarta e mede. FAIL = para e **reverte**.
- Quarentena **não** é uma ação nativa de expectation: é um **padrão** com duas saídas.
- Métricas no **event log** (`flow_progress`).
:::
