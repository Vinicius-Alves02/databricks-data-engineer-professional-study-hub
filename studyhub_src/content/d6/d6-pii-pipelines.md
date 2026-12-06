---
id: d6-pii-pipelines
title: "Pipelines conformes: detectar e mascarar PII em batch e streaming"
subtitle: "Classificação de dados, detecção por regras e por IA, mascaramento na ingestão e separação de dados sensíveis."
domain: 6
order: 40
objectives: ["6.4"]
course: ["PII Data Security"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Pipelines, Structured Streaming, Unity Catalog, AI Functions]
priority: "Alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Data classification", "https://docs.databricks.com/aws/en/data-governance/unity-catalog/data-classification"]
  - ["ai_mask function", "https://docs.databricks.com/aws/en/sql/language-manual/functions/ai_mask"]
  - ["Expectations in pipelines", "https://docs.databricks.com/aws/en/ldp/expectations"]
related: [d6-anonymization, d6-abac, d3-ai-functions, d3-expectations, d6-purging]
reflect:
  - q: "Um campo livre de 'observações' em um stream de tickets às vezes contém CPF e e-mail. Como impedir que isso chegue à silver sem perder o restante do texto?"
    a: "Na transformação bronze→silver aplicar detecção/mascaramento: regex para padrões estruturados (CPF, e-mail) com `regexp_replace`, e opcionalmente `ai_mask(texto, array('NAME','EMAIL_ADDRESS','PHONE_NUMBER'))` para entidades livres. Manter o bruto em bronze com acesso muito restrito (ou não persistir o campo bruto) e expectations/monitoração para medir resíduos. Tudo funciona igual em batch e streaming porque são transformações linha a linha."
---

## Padrão de arquitetura

:::diagram Fluxo de PII em camadas
<svg viewBox="0 0 760 220" role="img" aria-label="Fluxo PII">
<defs><marker id="ah-pii" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="80" width="120" height="60" rx="8" class="bx"/><text x="70" y="106" text-anchor="middle" class="t-b">Fonte</text><text x="70" y="124" text-anchor="middle" class="t-s">batch / stream</text>
<rect x="170" y="80" width="150" height="60" rx="8" class="bronze"/><text x="245" y="106" text-anchor="middle" class="t-b">Bronze restrita</text><text x="245" y="124" text-anchor="middle" class="t-s">bruto, acesso mínimo</text>
<rect x="360" y="80" width="170" height="60" rx="8" class="silver"/><text x="445" y="102" text-anchor="middle" class="t-b">Silver</text><text x="445" y="118" text-anchor="middle" class="t-s">detectar + mascarar/</text><text x="445" y="132" text-anchor="middle" class="t-s">pseudonimizar</text>
<rect x="570" y="20" width="180" height="55" rx="8" class="gold"/><text x="660" y="45" text-anchor="middle" class="t-b">Gold analítica</text><text x="660" y="62" text-anchor="middle" class="t-s">sem PII direta</text>
<rect x="570" y="145" width="180" height="55" rx="8" class="bx-p"/><text x="660" y="170" text-anchor="middle" class="t-b">Cofre PII</text><text x="660" y="187" text-anchor="middle" class="t-s">token ↔ valor, restrito</text>
<path d="M130 110 L170 110" class="ln" marker-end="url(#ah-pii)"/><path d="M320 110 L360 110" class="ln" marker-end="url(#ah-pii)"/>
<path d="M530 100 L570 50" class="ln" marker-end="url(#ah-pii)"/><path d="M530 120 L570 172" class="ln-d" marker-end="url(#ah-pii)"/>
</svg>
:::

## Detectar PII

| Abordagem | Como | Observação |
|---|---|---|
| **Data classification** (UC) | Varredura automática que identifica colunas sensíveis e sugere/aplica tags | Integra com ABAC: tag aplicada → política protege |
| Regras (regex) | `rlike`, `regexp_extract`, `regexp_replace` | Determinístico, barato; bom para formatos fixos |
| IA | `ai_mask(texto [, classificadores])`, `ai_extract` | Texto livre; DBR 15.4 LTS+ e região com AI Functions; custo por chamada |
| Expectations | Regra `NOT rlike '<padrão CPF>'` com `warn`/`drop` | Mede/impede vazamento residual |

## Mascarar na transformação

```python title="Silver sem PII direta (funciona em batch e streaming)" kind="exec" env="Lakeflow Spark Declarative Pipelines (Python)"
from pyspark import pipelines as dp
from pyspark.sql import functions as F

CPF = r"\d{3}\.?\d{3}\.?\d{3}-?\d{2}"
EMAIL = r"[\w.+-]+@[\w-]+\.[\w.]+"

@dp.table(name="silver_tickets", comment="Tickets sem PII direta")
@dp.expect_or_drop("sem_cpf_residual", f"NOT notes_clean rlike '{CPF}'")
def silver_tickets():
    salt = spark.conf.get("pii.salt")          # injetado por configuração do pipeline / secret
    return (spark.readStream.table("bronze_tickets")
            .withColumn("customer_key", F.sha2(F.concat("cpf", F.lit(salt)), 256))
            .withColumn("notes_clean",
                        F.regexp_replace(F.regexp_replace("notes", CPF, "[CPF]"), EMAIL, "[EMAIL]"))
            .drop("cpf", "notes", "email"))
```

:::tip Batch e streaming
Transformações linha a linha (regex, hash, `ai_mask`) são iguais em batch e streaming. Em streaming, cuidado com custo/latência de funções de IA e com reprocessamento (checkpoint) quando a regra mudar.
:::

:::exam Foco na certificação
- PII deve ser tratada **o mais cedo possível** (bronze restrita → silver protegida).
- Combinar detecção (classificação/regex/IA) + proteção (pseudonimização/máscara) + governança (tags/ABAC) + verificação (expectations).
:::
