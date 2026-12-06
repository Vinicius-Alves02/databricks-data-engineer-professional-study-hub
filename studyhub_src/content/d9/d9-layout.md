---
id: d9-layout
title: "Layout escalável de tabelas Delta e Iceberg"
subtitle: "Quando particionar, quando usar Liquid Clustering, como compactar e como escolher chaves pelo padrão de acesso."
domain: 9
order: 10
objectives: ["9.1"]
course: ["Partitioning Delta Lake Tables"]
classes: [OFICIAL-EXAME, DELTA-LAKE, PLATAFORMA]
tech: [Delta Lake, Apache Iceberg, Unity Catalog]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["When to partition tables on Databricks", "https://docs.databricks.com/aws/en/tables/partitions"]
  - ["Use liquid clustering for tables", "https://docs.databricks.com/aws/en/delta/clustering"]
  - ["Configure Delta Lake to control data file size", "https://docs.databricks.com/aws/en/delta/tune-file-size"]
  - ["Apache Iceberg tables in Unity Catalog", "https://docs.databricks.com/aws/en/iceberg/"]
related: [d5-layout-clustering, d5-managed-po, ref-delta-lake, d6-purging]
reflect:
  - q: "Uma tabela de eventos de 40 TB é filtrada por `event_date` e às vezes por `customer_id`; está particionada por `customer_id` (2 milhões de valores). Qual o problema e o que propor?"
    a: "Partição de **alta cardinalidade** gera milhões de diretórios e arquivos pequenos, metadados caros e pouca eficiência. Propor **Liquid Clustering** com `CLUSTER BY (event_date, customer_id)` (ou `CLUSTER BY AUTO` em tabela gerenciada do UC com Predictive Optimization), migrando a tabela (CTAS/`REPLACE`), já que clustering e particionamento não convivem."
---

## Decisão de layout

:::diagram Árvore de decisão de layout
<svg viewBox="0 0 760 240" role="img" aria-label="Decisão de layout">
<defs><marker id="ah-lay" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="95" width="160" height="50" rx="8" class="bx-b"/><text x="90" y="117" text-anchor="middle" class="t-b">Tabela nova</text><text x="90" y="134" text-anchor="middle" class="t-s">(Delta ou Iceberg)</text>
<path d="M260 80 L320 120 L260 160 L200 120 Z" class="bx-y"/><text x="260" y="117" text-anchor="middle" class="t-s">UC managed</text><text x="260" y="131" text-anchor="middle" class="t-s">+ PO?</text>
<rect x="370" y="30" width="180" height="50" rx="8" class="bx-g"/><text x="460" y="52" text-anchor="middle" class="t-b">CLUSTER BY AUTO</text><text x="460" y="69" text-anchor="middle" class="t-s">chaves escolhidas pelo uso</text>
<rect x="370" y="160" width="180" height="50" rx="8" class="bx-g"/><text x="460" y="182" text-anchor="middle" class="t-b">CLUSTER BY (até 4)</text><text x="460" y="199" text-anchor="middle" class="t-s">colunas de filtro/join</text>
<rect x="580" y="95" width="170" height="50" rx="8" class="bx-a"/><text x="665" y="115" text-anchor="middle" class="t-b">Partição?</text><text x="665" y="132" text-anchor="middle" class="t-s">só casos específicos</text>
<path d="M170 120 L200 120" class="ln" marker-end="url(#ah-lay)"/>
<path d="M300 100 L370 58" class="ln-g" marker-end="url(#ah-lay)"/><text x="318" y="72" class="t-s">sim</text>
<path d="M300 140 L370 182" class="ln" marker-end="url(#ah-lay)"/><text x="318" y="175" class="t-s">não</text>
<path d="M550 185 L580 130" class="ln-d" marker-end="url(#ah-lay)"/>
</svg>
:::

| Técnica | Use quando | Evite quando |
|---|---|---|
| **Liquid Clustering** | Padrão para tabelas novas; filtros em 1–4 colunas; padrões que mudam (chaves alteráveis sem reescrever) | Precisa de compatibilidade com leitores sem suporte |
| **CLUSTER BY AUTO** | Tabela gerenciada do UC com Predictive Optimization | Tabelas externas |
| **Particionamento** | Tabelas muito grandes (ordem de TB), coluna de baixa cardinalidade (ex.: data) e partições ≥ ~1 GB; necessidade de gestão por partição (expurgo, `replaceWhere`) | Tabelas < 1 TB, colunas de alta cardinalidade |
| **Z-ORDER** (legado) | Tabelas antigas particionadas sem migração | Tabelas novas (prefira clustering); incompatível com clustering |

## Compactação e tamanho de arquivo

| Mecanismo | Faz |
|---|---|
| **Optimized writes** | Reorganiza dados antes de escrever para arquivos maiores |
| **Auto compaction** | Após a escrita, compacta arquivos pequenos da partição/tabela |
| `OPTIMIZE` | Compactação explícita (e clustering incremental) |
| `OPTIMIZE … FULL` | Reclusteriza todos os dados (DBR 16.0+), útil após mudar chaves |
| **Predictive Optimization** | OPTIMIZE/VACUUM/ANALYZE automáticos em tabelas gerenciadas do UC |
| `delta.targetFileSize` / autotune | Ajusta tamanho-alvo de arquivos |

```sql title="Criar e evoluir layout" kind="exec" env="Databricks SQL / DBR (Unity Catalog)"
CREATE TABLE main.events.clicks (event_ts TIMESTAMP, event_date DATE, customer_id BIGINT, url STRING)
CLUSTER BY (event_date, customer_id);

ALTER TABLE main.events.clicks CLUSTER BY (event_date, url);   -- muda chaves; novos dados usam as novas
OPTIMIZE main.events.clicks FULL;                              -- reescreve tudo com as novas chaves

CREATE TABLE main.events.views (event_date DATE, page STRING) CLUSTER BY AUTO;
```

## Delta e Iceberg

- O UC suporta **tabelas Iceberg gerenciadas** e leitura de Delta por clientes Iceberg via **UniForm** / API REST do catálogo Iceberg.
- Liquid Clustering e Predictive Optimization também se aplicam a tabelas Iceberg gerenciadas (verifique a matriz de recursos vigente).
- Escolha o formato pelo ecossistema de leitores/escritores; o layout (clustering, compactação) segue a mesma lógica.

:::exam Foco na certificação
- Particionar só tabelas grandes por coluna de baixa cardinalidade; caso contrário, Liquid Clustering.
- Clustering ≠ partição ≠ Z-ORDER; não se combinam.
- Compactação: optimized writes, auto compaction, OPTIMIZE, Predictive Optimization.
:::
