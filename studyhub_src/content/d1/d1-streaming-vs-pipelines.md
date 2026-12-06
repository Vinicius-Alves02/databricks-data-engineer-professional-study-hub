---
id: d1-streaming-vs-pipelines
title: "Structured Streaming ou Declarative Pipelines?"
subtitle: "Critérios de escolha: abstração, controle, estado, operação, qualidade e governança."
domain: 1
order: 70
objectives: ["1.8"]
course: ["Lakeflow Spark Declarative Pipelines"]
classes: [OFICIAL-EXAME, PLATAFORMA, APACHE-SPARK]
tech: [Structured Streaming, Lakeflow Pipelines]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Spark Declarative Pipelines on Lakeflow", "https://docs.databricks.com/aws/en/ldp/"]
  - ["Structured Streaming on Databricks", "https://docs.databricks.com/aws/en/structured-streaming/"]
  - ["Apache Spark Declarative Pipelines", "https://spark.apache.org/docs/latest/declarative-pipelines-programming-guide.html"]
related: [d1-lakeflow-pipelines, d1-streaming-stateful, d1-lakeflow-jobs]
reflect:
  - q: "Uma equipe pequena precisa manter 40 tabelas bronze/silver com regras de qualidade e lineage, e quer minimizar código de infraestrutura. Outra equipe precisa de uma máquina de estados customizada com timers por dispositivo e escrita em um sistema externo via API. Qual abordagem para cada uma?"
    a: "Primeira: **Lakeflow pipelines** — dependências automáticas, checkpoints gerenciados, expectations, event log e lineage reduzem o código operacional. Segunda: **Structured Streaming** (em um job) com `transformWithState` e `foreachBatch`/sink customizado — exige controle fino que o modelo declarativo não cobre tão diretamente (embora pipelines tenham sinks e foreach_batch_sink, a lógica stateful customizada e efeitos colaterais costumam ficar mais claros em streaming imperativo)."
---

## A pergunta central

Ambos executam **Structured Streaming** por baixo. A diferença é **quem gerencia o quê**.

:::compare Structured Streaming vs Lakeflow Pipelines
| Dimensão | Structured Streaming (imperativo) | Lakeflow pipelines (declarativo) |
|---|---|---|
| Origem | Apache Spark | Databricks (base open source: Spark Declarative Pipelines, Spark 4.1+) |
| Você declara | Cada `readStream`/`writeStream`, checkpoint, trigger | Datasets (ST/MV/views) e flows |
| Dependências entre tabelas | Você orquestra (jobs, ordem de tasks) | **Inferidas** do grafo de queries |
| Checkpoints / schema location | Você define e gerencia | **Gerenciados** |
| Qualidade de dados | Código próprio | **Expectations** nativas com métricas |
| CDC / SCD | MERGE em foreachBatch (manual) | **AUTO CDC** (SCD1/2) |
| Observabilidade | StreamingQueryListener, Spark UI, métricas próprias | **Event log**, UI do pipeline, lineage |
| Retries / recuperação | Configurar no job | Automáticos em production mode |
| Full refresh / reprocessamento | Manual (novo checkpoint, limpar destino) | Botão/API (tabela ou pipeline inteiro) |
| Controle fino (estado customizado, sinks arbitrários, efeitos colaterais) | **Máximo** | Menor (há sinks e `foreach_batch_sink`, mas o modelo é declarativo) |
| Materialized views com refresh incremental | Não existe | Sim (serverless) |
| Portabilidade | Qualquer Spark | Lakeflow (Databricks); subset em Apache Spark 4.1+ |
:::

## Critérios de decisão

Escolha **Lakeflow pipelines** quando:

- Há muitas tabelas encadeadas (medalhão) e você quer **dependências automáticas**.
- Qualidade de dados declarativa e métricas no event log são requisito.
- CDC/SCD com AUTO CDC atende.
- O time quer reduzir código operacional (checkpoints, retries, compute).

Escolha **Structured Streaming** quando:

- Precisa de **estado customizado** (`transformWithState`), sinks e lógica de efeito colateral muito específicos.
- Precisa de controle exato sobre checkpoints, triggers e particionamento de saída.
- A carga precisa rodar fora do runtime de pipelines (ex.: dentro de uma aplicação/job existente).

:::trap Pegadinha
"Pipelines declarativos não são streaming" — falso. Streaming tables **são** streaming (incremental, com checkpoint). E "Structured Streaming não pode rodar agendado" — falso: `trigger(availableNow=True)` em um job agendado é o padrão de batch incremental.
:::

:::exam Foco na certificação
Questões apresentam um cenário (nº de tabelas, requisitos de qualidade, necessidade de estado customizado, equipe, SLA) e pedem a ferramenta adequada. Use a tabela acima: **gestão automática e qualidade** → pipelines; **controle fino e lógica customizada** → Structured Streaming.
:::
