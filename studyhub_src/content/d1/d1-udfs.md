---
id: d1-udfs
title: "UDFs: Python, Pandas, SQL e funções no Unity Catalog"
subtitle: "Quando usar cada tipo, custo de serialização, Arrow, registro governado e limitações."
domain: 1
order: 20
objectives: ["1.3"]
course: ["PySpark UDFs", "Pandas UDFs on Groups", "Python UDFs in Unity Catalog"]
classes: [OFICIAL-EXAME, APACHE-SPARK, PLATAFORMA]
tech: [PySpark, Spark SQL, Unity Catalog, Python]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Databricks — User-defined functions (overview)", "https://docs.databricks.com/aws/en/udf/"]
  - ["Databricks — UDFs in Unity Catalog", "https://docs.databricks.com/aws/en/udf/unity-catalog"]
  - ["PySpark — pandas_udf", "https://spark.apache.org/docs/latest/api/python/reference/pyspark.sql/api/pyspark.sql.functions.pandas_udf.html"]
  - ["PySpark — Arrow in PySpark / pandas UDFs", "https://spark.apache.org/docs/latest/api/python/tutorial/sql/arrow_pandas.html"]
  - ["CREATE FUNCTION (SQL and Python)", "https://docs.databricks.com/aws/en/sql/language-manual/sql-ref-syntax-ddl-create-sql-function"]
related: [d6-anonymization, d6-abac, ref-spark-fundamentals]
reflect:
  - q: "Você precisa normalizar telefones (regex simples) em 2 bilhões de linhas por dia. Um colega propôs uma Python UDF. Que alternativas você avaliaria, em que ordem, e por quê?"
    a: "1º **funções nativas** (`regexp_replace`, `substring`, `concat`) — executam no motor (JVM/Photon), sem serialização, com otimização do Catalyst. 2º **SQL UDF** (encapsula a expressão nativa, continua otimizável e governável no UC). 3º **Pandas UDF** se a lógica exigir biblioteca Python (ex.: `phonenumbers`) — vetorizada via Arrow. Python UDF linha-a-linha só como último recurso; ela é opaca ao otimizador e serializa cada linha."
  - q: "Qual a diferença prática entre registrar uma função com `spark.udf.register` e com `CREATE FUNCTION main.sec.mask_email ... LANGUAGE PYTHON`?"
    a: "`spark.udf.register` cria uma função **de sessão**: some ao fim da SparkSession, não é governada nem compartilhável. `CREATE FUNCTION` em catálogo/schema do **Unity Catalog** cria um objeto persistente, descoberto no Catalog Explorer, controlado por `EXECUTE`, reutilizável em SQL warehouses, notebooks e jobs — e pode ser usado como row filter/column mask."
---

## Mapa mental

:::diagram Hierarquia de preferência para lógica customizada
<svg viewBox="0 0 720 210" role="img" aria-label="Ordem de preferência: funções nativas, SQL UDF, Pandas UDF, Python UDF">
<defs><marker id="ah-udf" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="40" width="160" height="80" rx="10" class="bx-g"/><text x="90" y="72" text-anchor="middle" class="t-b">Funções nativas</text><text x="90" y="92" text-anchor="middle" class="t-s">Catalyst + Photon</text><text x="90" y="108" text-anchor="middle" class="t-s">sem serialização</text>
<rect x="190" y="40" width="160" height="80" rx="10" class="bx-g"/><text x="270" y="72" text-anchor="middle" class="t-b">SQL UDF</text><text x="270" y="92" text-anchor="middle" class="t-s">expressão SQL</text><text x="270" y="108" text-anchor="middle" class="t-s">inlined / otimizável</text>
<rect x="370" y="40" width="160" height="80" rx="10" class="bx-y"/><text x="450" y="72" text-anchor="middle" class="t-b">Pandas UDF</text><text x="450" y="92" text-anchor="middle" class="t-s">vetorizada via Arrow</text><text x="450" y="108" text-anchor="middle" class="t-s">batches de linhas</text>
<rect x="550" y="40" width="160" height="80" rx="10" class="bx-a"/><text x="630" y="72" text-anchor="middle" class="t-b">Python UDF</text><text x="630" y="92" text-anchor="middle" class="t-s">linha a linha</text><text x="630" y="108" text-anchor="middle" class="t-s">opaca ao otimizador</text>
<path d="M20 160 L700 160" class="ln" marker-end="url(#ah-udf)"/>
<text x="20" y="185" class="t-s">mais rápido / mais otimizável</text><text x="700" y="185" text-anchor="end" class="t-s">mais flexível / mais custo de serialização</text>
</svg>
:::

## Tipos de função e escopo

| Tipo | Origem | Execução | Escopo de registro |
|---|---|---|---|
| Funções nativas (`F.upper`, `regexp_replace`…) | Apache Spark (+ Photon na Databricks) | No motor, vetorizada | — |
| **SQL UDF** (`CREATE FUNCTION … RETURN expr`) | Spark SQL / Databricks | Expressão inlined no plano | Sessão (`TEMPORARY`) ou **Unity Catalog** |
| **Python UDF** (`@udf`) | PySpark | Worker Python, linha a linha (opcionalmente Arrow-otimizada) | Sessão |
| **Pandas UDF** (`@pandas_udf`) | PySpark | Batches via Apache Arrow → `pd.Series`/`pd.DataFrame` | Sessão |
| APIs de grupo/mapa: `applyInPandas`, `mapInPandas`, `mapInArrow` | PySpark | Arrow, por grupo ou por partição | — |
| **Python UDF no Unity Catalog** (`LANGUAGE PYTHON`) | Databricks | Ambiente isolado e seguro | **Unity Catalog** (governada) |
| UDTF (table function) | PySpark / Databricks | Retorna várias linhas por entrada | Sessão ou UC |

:::info Por que Python é mais caro
Os dados vivem na JVM (ou no Photon). Uma Python UDF precisa **serializar** linhas, enviá-las a um processo Python, executar e trazer o resultado de volta. Pandas UDFs reduzem esse custo trocando dados em **batches colunares Apache Arrow**; a doc da Databricks cita ganhos de até 100× sobre Python UDFs linha a linha. Funções nativas e SQL UDFs evitam a viagem.
:::

## Python UDF e Arrow-optimized UDF

```python title="Python UDF de sessão" kind="exec" env="Apache Spark 3.5+ / Databricks Runtime"
from pyspark.sql import functions as F
from pyspark.sql.types import StringType

@F.udf(returnType=StringType())           # tipo de retorno obrigatório (padrão: StringType)
def mask_email(e: str) -> str:
    if e is None:                           # trate NULL explicitamente
        return None
    user, _, domain = e.partition("@")
    return user[:1] + "***@" + domain

# Spark 3.5+: useArrow=True usa Arrow para (de)serialização da UDF escalar
mask_email_arrow = F.udf(mask_email.func, StringType(), useArrow=True)

df = spark.createDataFrame([("ana@acme.com",), (None,)], "email string")
df.select(mask_email("email").alias("masked")).show()
```

:::illus Saída
```text kind="out"
+--------------+
|        masked|
+--------------+
|a***@acme.com |
|          NULL|
+--------------+
```
:::

## Pandas UDFs

| Variante (type hints) | Entrada → saída | Uso típico |
|---|---|---|
| Series → Series | `pd.Series` → `pd.Series` (mesmo tamanho) | Transformação escalar vetorizada |
| Iterator[Series] → Iterator[Series] | Iterador de batches | Inicialização cara uma vez por partição (ex.: carregar modelo) |
| Series → Scalar | `pd.Series` → valor | Agregação (usada em `groupBy().agg` e janelas) |
| `groupBy().applyInPandas(func, schema)` | `pd.DataFrame` do grupo → `pd.DataFrame` | "Pandas UDF on groups": lógica por grupo (o grupo inteiro precisa caber na memória do worker) |
| `mapInPandas(func, schema)` | Iterador de `pd.DataFrame` → iterador | Transformação por partição, pode mudar nº de linhas |

```python title="Pandas UDF escalar e applyInPandas por grupo" kind="exec" env="Apache Spark 3.x / Databricks Runtime (pandas + pyarrow)"
import pandas as pd
from pyspark.sql.functions import pandas_udf

@pandas_udf("double")
def celsius_to_f(c: pd.Series) -> pd.Series:
    return c * 9 / 5 + 32

readings = spark.createDataFrame(
    [("s1", 20.0), ("s1", 22.0), ("s2", 30.0)], "sensor string, temp_c double")

# Pandas UDF on groups: normaliza a temperatura dentro de cada sensor
def zscore(pdf: pd.DataFrame) -> pd.DataFrame:
    std = pdf.temp_c.std(ddof=0) or 1.0
    return pdf.assign(z=(pdf.temp_c - pdf.temp_c.mean()) / std)

out = (readings
       .withColumn("temp_f", celsius_to_f("temp_c"))
       .groupBy("sensor")
       .applyInPandas(zscore, schema="sensor string, temp_c double, temp_f double, z double"))
```

:::warn Limites do applyInPandas
Todos os registros de um grupo são carregados de uma vez na memória do worker Python. Grupos enviesados (uma chave gigante) causam OOM. Não há divisão automática de grupo.
:::

## SQL UDF

```sql title="SQL UDF governada no Unity Catalog" kind="exec" env="Databricks SQL / DBR com Unity Catalog"
CREATE OR REPLACE FUNCTION main.utils.normalize_phone(p STRING)
RETURNS STRING
COMMENT 'Mantém só dígitos; retorna NULL se vazio'
RETURN NULLIF(regexp_replace(p, '[^0-9]', ''), '');

SELECT main.utils.normalize_phone('(11) 98765-4321');   -- 11987654321
```

SQL UDFs são expandidas no plano (como uma macro), mantendo otimizações do Catalyst. São a forma preferida de encapsular expressões reutilizáveis.

## Python UDF no Unity Catalog

```sql title="Python UDF registrada no UC, com dependência" kind="exec" env="Serverless / SQL warehouse pro ou serverless / DBR 13.3 LTS+ (deps: DBR 16.2+)"
CREATE OR REPLACE FUNCTION main.sec.redact_email(email STRING)
RETURNS STRING
LANGUAGE PYTHON
ENVIRONMENT (
  dependencies = '["email-validator==2.2.0"]',
  environment_version = 'None'
)
AS $$
  if email is None:
      return None
  user, _, domain = email.partition("@")
  return user[:1] + "***@" + domain
$$;

GRANT EXECUTE ON FUNCTION main.sec.redact_email TO `analysts`;
```

:::compat Requisitos e limitações (doc conferida em 06/12/2026)
- Compute: serverless, SQL warehouse **pro/serverless**, ou cluster clássico **DBR 13.3 LTS+**. Dependências customizadas: serverless, warehouses pro/serverless ou **DBR 16.2+**. *Batch* Python UDFs (`PARAMETER STYLE PANDAS`): serverless, warehouses ou **DBR 16.3+**.
- `environment_version` é obrigatório quando a cláusula `ENVIRONMENT` existe. O exemplo usa `'None'` (ambiente padrão, como nos exemplos da doc); versões **6+** habilitam recursos como `HANDLER` com setup e `SECRETS` em serverless — confira a doc vigente.
- Execução em ambiente **isolado**: sem acesso ao sistema de arquivos ou serviços internos; rede limitada (portas 80/443/53).
- Permissões: criar exige `USE CATALOG`, `USE SCHEMA` + `CREATE FUNCTION`; executar exige **`EXECUTE`** na função (e uso do catálogo/schema).
- Retorno escalar; trate NULL no código.
:::

## Comparativo de decisão

:::compare Python UDF vs Pandas UDF vs SQL UDF vs funções nativas
| Critério | Funções nativas | SQL UDF | Pandas UDF | Python UDF |
|---|---|---|---|---|
| Performance | Melhor | ≈ nativa (inlined) | Boa (Arrow, vetorizada) | Pior (linha a linha) |
| Otimização Catalyst/Photon | Total | Total | Opaca (caixa-preta) | Opaca |
| Bibliotecas Python | — | — | Sim | Sim |
| Governança UC | — | Sim (`CREATE FUNCTION`) | Não (sessão) | Sim se `LANGUAGE PYTHON` no UC; senão sessão |
| Uso em row filter / column mask | — | Sim | Não | Sim (UC) |
| Quando escolher | Sempre que existir função equivalente | Reuso de expressão SQL | Lógica Python vetorizável, ML, bibliotecas | Lógica não vetorizável, volume moderado |
:::

:::exam Foco na certificação
- "Melhorar performance de uma UDF Python" → primeiro **substituir por funções nativas**; se impossível, **Pandas UDF**.
- "Compartilhar a função com outras equipes, com controle de acesso" → **função no Unity Catalog** + `GRANT EXECUTE`.
- Pandas UDFs exigem **tipo de retorno** declarado e usam **Arrow**.
:::
