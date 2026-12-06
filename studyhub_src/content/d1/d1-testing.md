---
id: d1-testing
title: "Testes unitários e de integração para DataFrames"
subtitle: "assertDataFrameEqual, assertSchemaEqual, DataFrame.transform, fixtures, organização testável e depuração em notebooks."
domain: 1
order: 100
objectives: ["1.11"]
course: ["Data Pipeline Testing", "Developing Unit Tests", "Organizing Transformations for Testing", "Debugging Code in Databricks Notebooks"]
classes: [OFICIAL-EXAME, APACHE-SPARK, PLATAFORMA]
tech: [PySpark, Python, pytest, Databricks Connect]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["PySpark — Testing PySpark (pyspark.testing)", "https://spark.apache.org/docs/latest/api/python/getting_started/testing_pyspark.html"]
  - ["pyspark.testing.assertDataFrameEqual", "https://spark.apache.org/docs/latest/api/python/reference/api/pyspark.testing.assertDataFrameEqual.html"]
  - ["Databricks — Unit testing for notebooks", "https://docs.databricks.com/aws/en/notebooks/testing"]
  - ["Databricks — Notebook debugger", "https://docs.databricks.com/aws/en/notebooks/debugger"]
  - ["Databricks Connect", "https://docs.databricks.com/aws/en/dev-tools/databricks-connect/"]
related: [d1-python-projects, d8-git-cicd, d3-expectations]
reflect:
  - q: "Um teste compara a saída de uma agregação com o esperado e falha de forma intermitente, embora os valores pareçam iguais. Quais as duas causas mais prováveis e como `assertDataFrameEqual` ajuda?"
    a: "(1) **Ordem das linhas** não determinística após shuffle — `assertDataFrameEqual` ignora a ordem por padrão (`checkRowOrder=False`). (2) **Ponto flutuante** com diferenças mínimas — use as tolerâncias `rtol`/`atol`. Evite comparar `collect()` com listas Python ordenadas manualmente."
  - q: "Qual a diferença entre um teste unitário de transformação e uma expectation de pipeline?"
    a: "Teste unitário roda **antes do deploy** (CI), com dados sintéticos pequenos, verificando que a **lógica** produz o resultado correto. Expectation roda **em produção**, sobre dados reais, verificando que os **dados** atendem a regras de qualidade (warn/drop/fail). São complementares."
---

## Estratégia de testes

| Nível | Objetivo | Dados | Onde roda |
|---|---|---|---|
| **Unitário** | Lógica de uma função de transformação | Pequenos, sintéticos, em memória | CI (Spark local ou Databricks Connect) e notebooks |
| **Integração** | Componentes juntos: leitura, escrita, tabelas, permissões, job/pipeline | Ambiente de dev/staging com dados controlados | Workspace (job de teste implantado por bundle) |
| **Qualidade de dados** (em produção) | Regras sobre dados reais | Produção | Expectations, checks no pipeline, alertas |

:::compare Unit tests vs integration tests
| Critério | Unitário | Integração |
|---|---|---|
| Escopo | Uma função (DataFrame → DataFrame) | Fluxo fim a fim (fonte → tabela) |
| Velocidade | Segundos | Minutos |
| Dependências externas | Nenhuma | Workspace, Unity Catalog, storage |
| Detecta | Erros de lógica, schema, nulls, edge cases | Configuração, permissões, paths, compatibilidade de runtime |
| Frequência | Todo commit/PR | Antes de promover para prod |
:::

## Organizar transformações para teste

Regra de ouro: **separe I/O de lógica**. Funções recebem DataFrames e parâmetros e devolvem DataFrames — sem `spark.read`, `display` ou `write` dentro.

```python title="src/acme_etl/transforms.py" kind="exec" env="Qualquer Spark 3.5+ (open source ou Databricks)"
from pyspark.sql import DataFrame, functions as F

def clean_orders(df: DataFrame) -> DataFrame:
    """Remove pedidos sem id, normaliza país e garante amount >= 0."""
    return (df.filter(F.col("order_id").isNotNull())
              .withColumn("country", F.upper(F.trim("country")))
              .withColumn("amount", F.greatest(F.col("amount"), F.lit(0))))

def add_vat(rate: float):
    """Fábrica de transformação parametrizada (compatível com DataFrame.transform)."""
    def _inner(df: DataFrame) -> DataFrame:
        return df.withColumn("amount_vat", F.round(F.col("amount") * (1 + rate), 2))
    return _inner

# encadeamento legível no job/notebook:
# result = raw.transform(clean_orders).transform(add_vat(0.2))
```

## Testes com pytest e pyspark.testing

```python title="tests/conftest.py" kind="exec" env="pytest + pyspark local, ou Databricks Connect"
import pytest
from pyspark.sql import SparkSession

@pytest.fixture(scope="session")
def spark():
    # Local: SparkSession mínima. Com Databricks Connect, use:
    #   from databricks.connect import DatabricksSession
    #   return DatabricksSession.builder.getOrCreate()
    return (SparkSession.builder.master("local[2]")
            .config("spark.sql.shuffle.partitions", "2")   # testes rápidos
            .getOrCreate())
```

```python title="tests/test_transforms.py" kind="exec" env="pyspark >= 3.5 (pyspark.testing)"
from pyspark.sql import Row
from pyspark.testing import assertDataFrameEqual, assertSchemaEqual
from pyspark.sql.types import StructType, StructField, LongType, StringType, DoubleType
from acme_etl.transforms import clean_orders, add_vat

def test_clean_orders_removes_null_ids_and_normalizes(spark):
    src = spark.createDataFrame(
        [(1, " br ", 10.0), (None, "us", 5.0), (2, "Us", -3.0)],
        "order_id long, country string, amount double")
    expected = spark.createDataFrame(
        [(2, "US", 0.0), (1, "BR", 10.0)],                 # ordem diferente de propósito
        "order_id long, country string, amount double")
    assertDataFrameEqual(clean_orders(src), expected)     # ignora ordem das linhas por padrão

def test_add_vat_schema_and_values(spark):
    src = spark.createDataFrame([(1, "BR", 100.0)], "order_id long, country string, amount double")
    out = src.transform(add_vat(0.1))
    assertSchemaEqual(out.schema, StructType([
        StructField("order_id", LongType()), StructField("country", StringType()),
        StructField("amount", DoubleType()), StructField("amount_vat", DoubleType())]))
    assertDataFrameEqual(out.select("amount_vat"), [Row(amount_vat=110.0)], rtol=1e-6)
```

| Função (`pyspark.testing`, Spark 3.5+) | Verifica | Parâmetros úteis |
|---|---|---|
| `assertDataFrameEqual(actual, expected, …)` | Schema **e** dados; aceita DataFrame ou lista de `Row` | `checkRowOrder=False` (padrão), `rtol`, `atol`; em Spark 4.x também `ignoreNullable`, `ignoreColumnOrder`, `ignoreColumnName`, `ignoreColumnType`, `showOnlyDiff` |
| `assertSchemaEqual(actual, expected)` | Apenas schema (tipos, nomes, nulabilidade) | opções de ignorar nulabilidade/ordem em Spark 4.x |

:::illus Saída de falha (formato ilustrativo)
```text kind="out"
PySparkAssertionError: [DIFFERENT_ROWS] Results do not match:
*** actual ***
! Row(order_id=2, country='Us', amount=0.0)
*** expected ***
! Row(order_id=2, country='US', amount=0.0)
```
:::

## Testes de streaming

- Teste a **lógica** como batch: a mesma função aplicada a um DataFrame estático.
- Para a parte de streaming (watermark/estado), use fontes controladas: tabela Delta temporária + `trigger(availableNow=True)` + verificação do destino; ou a fonte `rate`/memória em testes locais.
- Em pipelines declarativos, valide com um **pipeline de desenvolvimento** apontando para dados de amostra (catálogo/schema de dev via targets do bundle).

## Depuração em notebooks Databricks

- **Debugger interativo** de notebooks Python (breakpoints, inspeção de variáveis, step) — em compute compatível.
- **Variable explorer** e `display()` para inspecionar DataFrames intermediários.
- `df.explain()` e o Spark UI para problemas de performance; logs do driver/executors para exceções.
- **Databricks Connect** permite rodar/depurar código PySpark na IDE local contra compute remoto.

:::exam Foco na certificação
- `assertDataFrameEqual` ignora a **ordem das linhas** por padrão e aceita tolerância numérica.
- `DataFrame.transform(func)` para encadear funções testáveis.
- Separar lógica de I/O é a resposta para "como tornar este notebook testável".
- Testes não devem depender de **dados de produção**.
:::
