---
id: d1-st-vs-mv
title: "Streaming table ou materialized view?"
subtitle: "Critérios de latência, custo e semântica de refresh — incluindo refresh incremental de materialized views."
domain: 1
order: 40
objectives: ["1.6"]
course: ["Materialized Gold Tables", "Incremental Refresh for Materialized Views"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Pipelines, Databricks SQL, Delta Lake]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Incremental refresh for materialized views", "https://docs.databricks.com/aws/en/ldp/incremental-refresh"]
  - ["Streaming tables", "https://docs.databricks.com/aws/en/ldp/streaming-tables"]
  - ["Materialized views", "https://docs.databricks.com/aws/en/ldp/materialized-views"]
  - ["Serverless performance modes", "https://docs.databricks.com/aws/en/compute/serverless/performance-modes"]
related: [d1-lakeflow-pipelines, d9-dimensional, d4-event-logs]
reflect:
  - q: "Uma tabela gold faz `SUM(amount)` por cliente a partir de uma silver que recebe UPDATEs e DELETEs (correções de pedidos). Um colega a definiu como streaming table. Qual o problema e qual a correção?"
    a: "Streaming tables assumem fonte **append-only**: cada linha é processada uma vez e mudanças posteriores na fonte não são refletidas (e updates/deletes na fonte podem até quebrar a leitura de streaming, exigindo `skipChangeCommits`). A agregação ficaria incorreta. A correção é usar uma **materialized view**, cujo refresh garante consistência com a fonte (incremental quando elegível, senão recomputação)."
  - q: "Por que uma materialized view com `SUM` sobre coluna DOUBLE pode sempre fazer full recompute, e o que mudar?"
    a: "Agregados de ponto flutuante (SUM/AVG em FLOAT/DOUBLE) podem impedir a incrementalização porque somas incrementais de float não são exatamente reprodutíveis. Fazer `CAST` para `DECIMAL` torna a query elegível. Confirme no event log (`planning_information`)."
---

## A decisão em uma frase

**Streaming table** = processamento **incremental de cada registro uma única vez**, ideal para ingestão e transformações linha-a-linha sobre fontes append-only, com baixa latência. **Materialized view** = **resultado pré-computado de uma query** que é mantido consistente com as fontes a cada refresh (incremental quando possível), ideal para agregações, joins e fontes que sofrem updates/deletes.

:::compare Streaming table vs Materialized view
| Critério | Streaming table | Materialized view |
|---|---|---|
| Modelo | Append incremental; cada linha da fonte processada **uma vez** | Resultado da query sempre **correto** em relação às fontes no momento do refresh |
| Fonte ideal | Append-only (Auto Loader, Kafka, outra streaming table) | Qualquer tabela, inclusive com UPDATE/DELETE |
| Mudanças na fonte já processada | **Não** são refletidas | Refletidas no próximo refresh |
| Joins / agregações | Stateful streaming (watermark obrigatório para limitar estado em muitos casos) | Naturais; refresh incremental para muitas formas |
| Latência | Baixa (pode rodar contínuo) | Depende da frequência de refresh |
| Custo | Proporcional aos **dados novos** | Incremental (barato) ou **full recompute** (caro) |
| Estado | Checkpoint de streaming | Gerenciado pelo mecanismo de refresh |
| Mudar a lógica | Afeta só registros futuros (full refresh para reprocessar) | Próximo refresh aplica a nova lógica a tudo |
| Uso típico | Bronze/Silver de ingestão, CDC (destino de AUTO CDC) | Gold, tabelas de serving, dimensões agregadas |
:::

## Refresh incremental de materialized views

Pontos verificados na documentação (06/12/2026):

- Só existe em **compute serverless**. Em compute clássico, MVs sempre fazem **full recompute**.
- Algumas técnicas exigem **row tracking** nas tabelas-fonte; **deletion vectors** são recomendados (performance). No DBR 19+, row tracking também habilita CDF automático.
- Suportado: `SELECT`, `WHERE/HAVING`, `GROUP BY`, CTEs, `UNION ALL`, joins inner/left/right/full outer, semi/anti joins com igualdade, window functions **com `PARTITION BY`**, `QUALIFY`, expectations.
- Força full recompute: `WITH RECURSIVE`; agregados em FLOAT/DOUBLE (use `DECIMAL`); `current_date()`/`current_timestamp()` fora de um `WHERE` direto sobre uma tabela de entrada; fontes que são volumes, external locations ou foreign catalogs.

| `REFRESH POLICY` | Comportamento |
|---|---|
| `AUTO` (padrão) | A plataforma escolhe incremental ou full pelo custo |
| `INCREMENTAL` | Prefere incremental; cai para full em indisponibilidade temporária; **falha** se a query não é elegível |
| `INCREMENTAL STRICT` | Exige incremental; a atualização falha caso contrário |
| `FULL` | Sempre recomputa |

```sql title="Verificar se o refresh foi incremental" kind="exec" env="Databricks SQL / notebook com acesso ao event log"
SELECT timestamp, message
FROM event_log(TABLE(main.sales.orders_daily))
WHERE event_type = 'planning_information'
ORDER BY timestamp DESC;
-- message cita a técnica: ROW_BASED, GROUP_AGGREGATE… (incremental), NO_OP ou FULL_RECOMPUTE
```

:::tip Antes de criar
`EXPLAIN CREATE MATERIALIZED VIEW …` mostra se a query é elegível ao refresh incremental.
:::

## MV e ST fora de pipelines (Databricks SQL)

Materialized views e streaming tables também podem ser criadas diretamente em **Databricks SQL** (`CREATE MATERIALIZED VIEW … SCHEDULE …`), e a plataforma cria um pipeline serverless gerenciado por trás. Refreshes **agendados** de MV/ST usam por padrão o **performance mode standard** (mais barato, inicialização de 4–6 min); jobs e pipelines usam *performance optimized* por padrão.

## Árvore de decisão

:::diagram Decisão: streaming table ou materialized view
<svg viewBox="0 0 720 300" role="img" aria-label="Árvore de decisão">
<defs><marker id="ah-stmv" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="230" y="10" width="260" height="46" rx="8" class="bx"/><text x="360" y="38" text-anchor="middle" class="t-b">A fonte é append-only?</text>
<rect x="20" y="100" width="280" height="56" rx="8" class="bx"/><text x="160" y="124" text-anchor="middle" class="t-b">Precisa de agregação/join que</text><text x="160" y="142" text-anchor="middle" class="t-b">reflita todo o histórico?</text>
<rect x="430" y="100" width="270" height="56" rx="8" class="bx-g"/><text x="565" y="124" text-anchor="middle" class="t-b">Materialized view</text><text x="565" y="142" text-anchor="middle" class="t-s">fonte com updates/deletes</text>
<rect x="20" y="210" width="200" height="60" rx="8" class="bx-g"/><text x="120" y="236" text-anchor="middle" class="t-b">Materialized view</text><text x="120" y="254" text-anchor="middle" class="t-s">gold / serving</text>
<rect x="250" y="210" width="240" height="60" rx="8" class="bx-b"/><text x="370" y="236" text-anchor="middle" class="t-b">Streaming table</text><text x="370" y="254" text-anchor="middle" class="t-s">ingestão / linha a linha / baixa latência</text>
<path d="M300 56 L180 100" class="ln" marker-end="url(#ah-stmv)"/><text x="215" y="76" class="t-s">sim</text>
<path d="M420 56 L540 100" class="ln" marker-end="url(#ah-stmv)"/><text x="490" y="76" class="t-s">não</text>
<path d="M120 156 L120 210" class="ln" marker-end="url(#ah-stmv)"/><text x="128" y="186" class="t-s">sim</text>
<path d="M200 156 L340 210" class="ln" marker-end="url(#ah-stmv)"/><text x="280" y="180" class="t-s">não</text>
</svg>
:::

:::trap Pegadinhas
- "Gold com agregações que precisa refletir correções" → **MV**, não ST.
- "Ingestão de arquivos com mínima latência e custo proporcional aos dados novos" → **ST**.
- Streaming table como destino de **AUTO CDC** é o padrão (o destino recebe upserts/deletes aplicados pelo flow; consumidores downstream não leem esse destino como stream append-only sem cuidados).
:::
