---
id: d3-variant
title: "Dados semiestruturados com VARIANT"
subtitle: "parse_json, sintaxe de caminho, variant_get, schema_of_variant, variant_explode — e quando preferir STRUCT, MAP ou STRING JSON."
domain: 3
order: 20
objectives: ["3.2"]
course: ["VARIANT Data Type"]
classes: [OFICIAL-EXAME, PLATAFORMA, APACHE-SPARK]
tech: [Spark SQL, PySpark, Delta Lake]
priority: "Muito alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Query variant data", "https://docs.databricks.com/aws/en/semi-structured/variant"]
  - ["VARIANT type", "https://docs.databricks.com/aws/en/sql/language-manual/data-types/variant-type"]
  - ["variant_get function", "https://docs.databricks.com/aws/en/sql/language-manual/functions/variant_get"]
  - ["Ingest data as semi-structured variant type", "https://docs.databricks.com/aws/en/ingestion/variant"]
related: [d2-formats-sources, d3-windows-joins, d2-auto-loader]
reflect:
  - q: "Eventos de 30 tipos diferentes chegam em JSON, com campos que mudam toda semana. Por que VARIANT costuma ser melhor que STRUCT inferido e que STRING JSON no bronze/silver?"
    a: "STRUCT exige schema fixo — mudanças frequentes geram evolução de schema constante ou perda de campos; um STRUCT 'união' de 30 tipos fica enorme e esparso. STRING JSON é flexível, mas cada consulta re-parseia o texto (lento) e não há validação. VARIANT guarda o dado em **formato binário semiestruturado**, flexível como JSON mas muito mais eficiente para consultar caminhos, e permite extrair/castear campos sob demanda (`:`/`::`, `variant_get`)."
---

## O que é

`VARIANT` é um tipo de dado para **dados semiestruturados** (objetos, arrays, escalares de tipos mistos) armazenados em **codificação binária** eficiente. Disponível no **Databricks Runtime 15.4+** (e no Apache Spark 4.0+, que introduziu o tipo). A Databricks recomenda VARIANT em vez de **strings JSON**.

## Criar e consultar

```sql title="Criação e acesso por caminho" kind="exec" env="Databricks Runtime 15.4+ / Databricks SQL"
CREATE TABLE main.iot.events (id BIGINT, payload VARIANT);

INSERT INTO main.iot.events
SELECT 1, parse_json('{"device":{"id":"d-7","fw":"2.1"},"readings":[{"t":21.5},{"t":22.0}],"alert":null}');

SELECT
  payload:device.id                       AS device_id_variant,   -- ainda VARIANT
  payload:device.id::string               AS device_id,           -- cast com ::
  payload:readings[0].t::double           AS first_temp,          -- índice 0-based
  variant_get(payload, '$.device.fw', 'string')   AS fw,          -- extração + cast
  try_variant_get(payload, '$.device.fw', 'int')  AS fw_int,      -- NULL se cast falhar
  is_variant_null(payload:alert)          AS alert_is_json_null   -- null JSON vs NULL SQL
FROM main.iot.events;
```

:::illus Resultado ilustrativo
| device_id_variant | device_id | first_temp | fw | fw_int | alert_is_json_null |
|---|---|---|---|---|---|
| "d-7" | d-7 | 21.5 | 2.1 | NULL | true |
:::

| Recurso | Função / sintaxe |
|---|---|
| Converter JSON → VARIANT | `parse_json(str)` (`try_parse_json` retorna NULL em JSON inválido) |
| Navegar | `col:campo`, `col:a.b`, `col:['nome com espaço']`, `col:arr[0]` (nomes **case-sensitive**) |
| Extrair + tipar | `::tipo`, `cast(...)`, `variant_get(v, path, type)`, `try_variant_get` |
| Descobrir schema | `schema_of_variant(v)`, `schema_of_variant_agg(v)` (agregado) |
| Achatar | `variant_explode(v)` / `variant_explode_outer` (TVF) |
| Voltar para JSON | `to_json(v)` |
| Python | `VariantVal` (`toJson()`, `toPython()`) |

```sql title="Explodir array dentro do VARIANT" kind="exec" env="Databricks Runtime 15.4+"
SELECT e.id, r.pos, r.value:t::double AS temp
FROM main.iot.events e,
LATERAL variant_explode(e.payload:readings) AS r;
```

## Ingestão em VARIANT

- `parse_json` sobre coluna string na silver.
- Auto Loader / `read_files` podem ingerir JSON diretamente como VARIANT (ex.: opção de coluna única variant) — confira a página *Ingest data as semi-structured variant type*.
- Em multiplex bronze, guardar o `value` do Kafka como VARIANT facilita consultar tipos diferentes.

## Limitações (doc conferida em 06/12/2026)

- **Não** pode ser chave de **clustering**, **partição** ou **ZORDER**.
- **Não** suporta comparação, `GROUP BY`, `ORDER BY` ou operações de conjunto diretamente — extraia e faça cast antes.
- Para filtros frequentes e data skipping, **promova** campos quentes para colunas tipadas.

:::compare VARIANT vs STRING JSON vs STRUCT vs MAP
| Critério | VARIANT | STRING (JSON) | STRUCT | MAP |
|---|---|---|---|---|
| Schema | Flexível, por valor | Nenhum (texto) | Fixo, declarado | Chaves dinâmicas, **valores de um tipo** |
| Performance de leitura de campos | Boa (binário) | Ruim (parse a cada consulta) | Ótima (colunar) | Boa |
| Evolução | Sem alteração de schema | Sem alteração | Exige evolução de schema | Sem alteração |
| Tipos mistos/aninhamento | Sim | Sim | Sim, mas fixos | Não (valor homogêneo) |
| Data skipping / clustering | Não (promova campos) | Não | Sim nos campos | Limitado |
| Quando usar | Payloads heterogêneos/voláteis | Arquivamento bruto, compatibilidade | Schema estável e conhecido | Atributos chave→valor homogêneos (tags) |
:::

:::exam Foco na certificação
- Sintaxe `:` para navegar e `::` para cast; arrays 0-based; nomes case-sensitive.
- `variant_get` vs `try_variant_get` (NULL em falha de cast).
- VARIANT não pode ser clustering/partition key nem ser usado em GROUP BY/ORDER BY.
:::
