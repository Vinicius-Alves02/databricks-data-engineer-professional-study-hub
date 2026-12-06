---
id: d3-ai-functions
title: "AI Functions em pipelines: ai_query e funções de tarefa"
subtitle: "Enriquecimento e classificação com LLMs em SQL/pipelines — tipos, erros, custo, latência e governança."
domain: 3
order: 30
objectives: ["3.3"]
course: ["Data Manipulation with AI"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Databricks SQL, Lakeflow Pipelines, Model Serving]
priority: "Muito alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["ai_query function", "https://docs.databricks.com/aws/en/sql/language-manual/functions/ai_query"]
  - ["AI Functions on Databricks", "https://docs.databricks.com/aws/en/large-language-models/ai-functions"]
  - ["Deploy batch inference pipelines", "https://docs.databricks.com/aws/en/large-language-models/batch-inference-pipelines"]
related: [d3-expectations, d6-pii-pipelines, d1-lakeflow-pipelines]
reflect:
  - q: "Você vai classificar 50 milhões de avaliações de clientes com `ai_query` em um pipeline. Que decisões de desenho evitam que uma falha em poucas linhas derrube a atualização inteira e que o custo exploda em reprocessamentos?"
    a: "Usar `failOnError => false` e tratar o STRUCT (`response`, `errorMessage`) — linhas com erro vão para quarentena e podem ser retentadas. Processar **incrementalmente** (streaming table: cada linha é enviada ao modelo uma vez; evitar materialized view que recomputa tudo em full refresh), filtrar/deduplicar antes de chamar o modelo, fixar `returnType`/`responseFormat` para saída estruturada, limitar `max_tokens`, e monitorar custo nas system tables de billing."
---

## Panorama

**AI Functions** (*Databricks*) permitem chamar modelos (LLMs e modelos customizados servidos no Model Serving) diretamente de **SQL** e **PySpark** (`expr`), inclusive dentro de **Lakeflow pipelines** e jobs.

| Tipo | Exemplos | Quando usar |
|---|---|---|
| **Uso geral** | `ai_query(endpoint, request, …)` | Qualquer modelo/endpoint; prompts próprios; saída estruturada |
| **Funções de tarefa** | `ai_classify`, `ai_extract`, `ai_analyze_sentiment`, `ai_summarize`, `ai_translate`, `ai_mask`, `ai_fix_grammar`, `ai_similarity`, `ai_gen`, `ai_parse_document` | Tarefas comuns sem escrever prompt/escolher endpoint |

:::info Disponibilidade
Lista e status das funções de tarefa mudam com frequência; confira a página *AI Functions on Databricks* antes de usar uma função específica em produção.
:::

## ai_query — assinatura (doc conferida em 06/12/2026)

| Argumento | Descrição |
|---|---|
| `endpoint` | Nome (STRING literal) de um endpoint de Foundation Model, modelo externo ou customizado no mesmo workspace; requer `CAN QUERY` |
| `request` | STRING (LLMs) ou coluna/STRUCT (modelos customizados) |
| `returnType` | Tipo esperado (opcional a partir do DBR 15.2) |
| `failOnError` | Padrão `true`. Se `false`, retorna STRUCT `{response, errorMessage}` (DBR 15.3+) |
| `modelParameters` | STRUCT constante, ex.: `max_tokens`, `temperature` (DBR 15.3+) |
| `responseFormat` | `text`, `json_object`, `json_schema` para modelos de chat (DBR 15.4 LTS+) |
| `files` | Conteúdo binário de imagem (JPEG/PNG) para requisições multimodais |

Requisitos: **DBR 15.4 LTS+** (a doc avisa que 17.3 LTS+ será exigido no futuro; 18.2+ recomendado para performance); **não disponível em Databricks SQL Classic**; região com Model Serving.

## Exemplo em pipeline

```sql title="Classificação incremental de tickets com quarentena de erros" kind="exec" env="Lakeflow pipeline (SQL) em região com Model Serving"
CREATE OR REFRESH STREAMING TABLE tickets_enriched AS
SELECT t.*,
       ai_query(
         'databricks-meta-llama-3-3-70b-instruct',          -- exemplo de endpoint; use um existente no seu workspace
         concat('Classifique o ticket em BILLING, BUG ou OTHER. Responda só a categoria.\n', t.body),
         failOnError => false,
         modelParameters => named_struct('max_tokens', 10, 'temperature', 0.0)
       ) AS ai
FROM STREAM(tickets_silver) t;

CREATE OR REFRESH STREAMING TABLE tickets_classified
  (CONSTRAINT ai_ok EXPECT (ai.errorMessage IS NULL) ON VIOLATION DROP ROW)
AS SELECT ticket_id, body, upper(trim(ai.response)) AS category
FROM STREAM(tickets_enriched);

CREATE OR REFRESH STREAMING TABLE tickets_ai_errors
AS SELECT ticket_id, ai.errorMessage FROM STREAM(tickets_enriched) WHERE ai.errorMessage IS NOT NULL;
```

```sql title="Funções de tarefa" kind="illus" env="Databricks SQL (região suportada)"
SELECT review_id,
       ai_analyze_sentiment(text)                             AS sentiment,
       ai_classify(text, ARRAY('entrega', 'produto', 'atendimento')) AS topic,
       ai_mask(text, ARRAY('NAME', 'EMAIL_ADDRESS', 'PHONE_NUMBER'))       AS text_masked
FROM main.cx.reviews;
```

## Considerações de produção

| Tema | Recomendação |
|---|---|
| **Custo** | Cada linha é uma inferência paga: deduplique, filtre e processe **incrementalmente**; acompanhe em `system.billing.usage` |
| **Latência/escala** | Batch inference escala com o endpoint; não use em caminhos de latência ultrabaixa |
| **Falhas** | `failOnError => false` + quarentena; retries controlados |
| **Determinismo** | `temperature` baixa, `responseFormat` com JSON schema; resultados ainda podem variar — trate como não determinístico (afeta refresh incremental de MVs) |
| **Qualidade** | Avalie com amostras rotuladas; expectations sobre o formato da resposta |
| **Privacidade** | Avalie se dados sensíveis podem ir ao endpoint; mascare PII antes (`ai_mask` ou regras determinísticas); governança via UC e permissões no endpoint |
| **Quando não usar** | Regras determinísticas simples (regex, lookup), requisitos de auditabilidade estrita, volumes enormes sem orçamento |

:::exam Foco na certificação
- `ai_query(endpoint, request, …)` em SQL/pipelines; `failOnError => false` → STRUCT com `response` e `errorMessage`.
- Use streaming tables para não reprocessar inferências; trate custo, latência e PII.
:::
