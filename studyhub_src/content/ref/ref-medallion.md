---
id: ref-medallion
title: "Arquitetura medallion (bronze, silver, gold)"
subtitle: "Responsabilidade de cada camada, padrões de ingestão e onde aplicar qualidade, CDC, PII e modelagem."
section: ref
order: 3
classes: [SUPORTE, CONCEITO]
tech: [Delta Lake, Lakeflow Pipelines, Auto Loader]
priority: "Suporte transversal (D1, D2, D3, D9)"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["What is the medallion lakehouse architecture?", "https://docs.databricks.com/aws/en/lakehouse/medallion"]
related: [d2-auto-loader, d1-lakeflow-pipelines, d3-expectations, d9-dimensional, d6-pii-pipelines]
reflect:
  - q: "Por que a bronze costuma ser append-only e guardar o dado o mais bruto possível?"
    a: "Para permitir **reprocessamento** (bugs, novas regras) sem voltar à fonte, manter **auditoria/linhagem** do que chegou e desacoplar a ingestão (rápida, simples) da limpeza. O custo é armazenar dados brutos — inclusive PII — por isso bronze tem acesso restrito e retenção definida."
---

:::diagram Medallion
<svg viewBox="0 0 760 200" role="img" aria-label="Medallion">
<defs><marker id="ah-med" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="70" width="120" height="60" rx="8" class="bx"/><text x="70" y="96" text-anchor="middle" class="t-b">Fontes</text><text x="70" y="114" text-anchor="middle" class="t-s">arquivos, CDC, Kafka</text>
<rect x="170" y="60" width="160" height="80" rx="8" class="bronze"/><text x="250" y="88" text-anchor="middle" class="t-b">Bronze</text><text x="250" y="106" text-anchor="middle" class="t-s">bruto, append-only</text><text x="250" y="122" text-anchor="middle" class="t-s">+ metadados de ingestão</text>
<rect x="370" y="60" width="170" height="80" rx="8" class="silver"/><text x="455" y="88" text-anchor="middle" class="t-b">Silver</text><text x="455" y="106" text-anchor="middle" class="t-s">limpo, tipado, dedup,</text><text x="455" y="122" text-anchor="middle" class="t-s">CDC aplicado, PII tratada</text>
<rect x="580" y="60" width="170" height="80" rx="8" class="gold"/><text x="665" y="88" text-anchor="middle" class="t-b">Gold</text><text x="665" y="106" text-anchor="middle" class="t-s">modelos de negócio,</text><text x="665" y="122" text-anchor="middle" class="t-s">agregados, métricas</text>
<path d="M130 100 L170 100" class="ln" marker-end="url(#ah-med)"/><path d="M330 100 L370 100" class="ln" marker-end="url(#ah-med)"/><path d="M540 100 L580 100" class="ln" marker-end="url(#ah-med)"/>
</svg>
:::

| Camada | Responsabilidade | Ferramentas típicas | Qualidade |
|---|---|---|---|
| **Bronze** | Cópia fiel da fonte + `_metadata` (arquivo, horário de ingestão) | Auto Loader, Lakeflow Connect, streaming tables | Mínima; `_rescued_data` para não perder registros |
| **Silver** | Limpeza, tipos, deduplicação, CDC (AUTO CDC/MERGE), conformidade, PII | Pipelines declarativos, Structured Streaming, MERGE | Expectations (`drop`/`fail`), quarentena |
| **Gold** | Modelos dimensionais, agregados, features, métricas | Materialized views, metric views | Regras de negócio, reconciliação |

:::tip Não é dogma
Medallion é um **padrão lógico**: algumas fontes pulam camadas, outras têm várias silvers. O que importa é qualidade crescente e responsabilidades claras.
:::
