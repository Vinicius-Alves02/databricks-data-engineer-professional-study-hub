---
id: d2-cdc-incremental
title: "Pipelines CDC incrementais com destino Delta ou Iceberg"
subtitle: "Do feed de mudanças à tabela de destino: snapshot inicial, ordenação, deletes, idempotência e escolha do formato."
domain: 2
order: 30
objectives: ["2.2"]
course: ["Change Data Capture", "Processing CDC Feed"]
classes: [OFICIAL-EXAME, PLATAFORMA, DELTA-LAKE]
tech: [Lakeflow Pipelines, Delta Lake, Iceberg, Structured Streaming]
priority: "Muito alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["The AUTO CDC APIs", "https://docs.databricks.com/aws/en/ldp/cdc"]
  - ["What is Apache Iceberg in Databricks?", "https://docs.databricks.com/aws/en/iceberg/"]
  - ["MERGE INTO", "https://docs.databricks.com/aws/en/sql/language-manual/delta-merge-into"]
  - ["Change data capture with Lakeflow Connect", "https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/cdc-overview/"]
related: [d1-auto-cdc-scd, d2-lakeflow-connect, d5-cdf, d9-layout]
reflect:
  - q: "Seu pipeline CDC precisa: (a) carga inicial de 2 bilhões de linhas, (b) depois só mudanças, (c) sem duplicar se o job for reexecutado. Quais elementos de desenho garantem (c)?"
    a: "Idempotência por: **checkpoint** do stream (não reprocessa offsets já confirmados); escrita **transacional** (Delta/Iceberg); aplicação por **chave + sequência** (AUTO CDC `KEYS`/`SEQUENCE BY` ou MERGE com condição `s.seq > t.seq`), de modo que reaplicar um evento antigo não altera o resultado; em foreachBatch, `txnAppId`/`txnVersion`. O snapshot inicial deve carregar com a mesma lógica de sequência (ex.: sequência 0) para não sobrescrever mudanças posteriores."
---

## Anatomia de um pipeline CDC

:::diagram CDC: da origem à tabela de destino
<svg viewBox="0 0 760 200" role="img" aria-label="Pipeline CDC">
<defs><marker id="ah-cdc" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="70" width="120" height="60" rx="8" class="bx"/><text x="70" y="96" text-anchor="middle" class="t-b">Banco OLTP</text><text x="70" y="114" text-anchor="middle" class="t-s">log de transações</text>
<rect x="160" y="70" width="130" height="60" rx="8" class="bx-b"/><text x="225" y="96" text-anchor="middle" class="t-b">Captura</text><text x="225" y="114" text-anchor="middle" class="t-s">Lakeflow Connect / Debezium</text>
<rect x="320" y="70" width="120" height="60" rx="8" class="bronze"/><text x="380" y="96" text-anchor="middle" class="t-b">Bronze</text><text x="380" y="114" text-anchor="middle" class="t-s">eventos (op, seq)</text>
<rect x="470" y="70" width="130" height="60" rx="8" class="bx-y"/><text x="535" y="96" text-anchor="middle" class="t-b">Aplicação</text><text x="535" y="114" text-anchor="middle" class="t-s">AUTO CDC / MERGE</text>
<rect x="630" y="40" width="120" height="50" rx="8" class="silver"/><text x="690" y="62" text-anchor="middle" class="t-b">Delta</text><text x="690" y="78" text-anchor="middle" class="t-s">SCD1 / SCD2</text>
<rect x="630" y="110" width="120" height="50" rx="8" class="silver"/><text x="690" y="132" text-anchor="middle" class="t-b">Iceberg (managed)</text><text x="690" y="148" text-anchor="middle" class="t-s">MERGE</text>
<path d="M130 100 L160 100" class="ln" marker-end="url(#ah-cdc)"/><path d="M290 100 L320 100" class="ln" marker-end="url(#ah-cdc)"/><path d="M440 100 L470 100" class="ln" marker-end="url(#ah-cdc)"/>
<path d="M600 90 L630 70" class="ln" marker-end="url(#ah-cdc)"/><path d="M600 110 L630 132" class="ln" marker-end="url(#ah-cdc)"/>
</svg>
:::

1. **Snapshot inicial** (carga completa) + **captura contínua** de mudanças, sem lacuna entre os dois (o conector registra o ponto do log antes do snapshot).
2. **Bronze append-only** do feed (cada evento com operação, chave, payload e **sequência** — LSN, SCN, timestamp de commit).
3. **Aplicação** na silver: AUTO CDC (pipelines) ou MERGE (Structured Streaming/batch), respeitando **chave + sequência** e tratando **deletes**.
4. **Consumo a jusante**: CDF da silver para propagar mudanças ([D5](#/topic/d5-cdf)).

## Destino Delta

Caminho padrão em pipelines: `CREATE OR REFRESH STREAMING TABLE` + `AUTO CDC INTO` ([tópico completo](#/topic/d1-auto-cdc-scd)). Fora de pipelines: `foreachBatch` + `MERGE` com dedupe por chave e comparação de sequência.

## Destino Iceberg

| Opção | Como | Observações (doc conferida em 06/12/2026) |
|---|---|---|
| **Managed Iceberg table** no Unity Catalog | Criar tabela Iceberg gerenciada e aplicar mudanças com `MERGE INTO` | Suporta row-level changes; v3 com deletion vectors. Streaming tables Iceberg a partir de Kafka/object storage em Databricks SQL. Verifique na doc vigente se o seu fluxo (ex.: AUTO CDC em pipeline) suporta destino Iceberg |
| Delta com leitura Iceberg (UniForm / Iceberg REST catalog) | Manter Delta e expor metadados Iceberg para motores externos | Útil quando o requisito é **leitura** por motores Iceberg externos |
| Foreign Iceberg table | Tabela gerenciada por catálogo externo | **Somente leitura** na Databricks — não serve como destino |

```sql title="MERGE de um lote de mudanças em tabela Iceberg gerenciada" kind="illus" env="Databricks SQL / DBR com Unity Catalog (managed Iceberg)"
CREATE TABLE IF NOT EXISTS main.crm.customers_ice (
  customer_id BIGINT, name STRING, city STRING, seq BIGINT
) USING ICEBERG;

MERGE INTO main.crm.customers_ice AS t
USING (
  SELECT * FROM main.bronze.customers_cdc_batch
  QUALIFY row_number() OVER (PARTITION BY customer_id ORDER BY seq DESC) = 1
) AS s
ON t.customer_id = s.customer_id
WHEN MATCHED AND s.op = 'DELETE' AND s.seq > t.seq THEN DELETE
WHEN MATCHED AND s.op <> 'DELETE' AND s.seq > t.seq THEN
  UPDATE SET name = s.name, city = s.city, seq = s.seq
WHEN NOT MATCHED AND s.op <> 'DELETE' THEN
  INSERT (customer_id, name, city, seq) VALUES (s.customer_id, s.name, s.city, s.seq);
```

:::compare Delta vs Iceberg nos contextos do exame
| Critério | Delta Lake | Apache Iceberg (managed no UC) |
|---|---|---|
| Papel na Databricks | Formato padrão; todos os recursos | Suportado como managed table; interoperabilidade com motores Iceberg |
| AUTO CDC / pipelines | Suporte completo | Verificar suporte por recurso na doc vigente |
| Liquid Clustering / PO | Sim | Sim (managed Iceberg; DBR 16.4 LTS+ para LC) |
| Deletion vectors | Opt-in (`delta.enableDeletionVectors`) | Padrão em Iceberg v3 |
| CDF | Legacy CDF ou automático (DBR 19+) | CDF automático limitado (ver doc) |
| Acesso externo | Delta clients, UniForm, OpenSharing | Iceberg REST Catalog (leitura/escrita por motores externos) |
| Quando escolher | Padrão para pipelines Databricks | Requisito de ecossistema Iceberg multi-motor |
:::

## Requisitos de consistência

| Problema | Mitigação |
|---|---|
| Eventos duplicados (reentrega) | Chave + sequência; dedupe no batch |
| Eventos fora de ordem | `SEQUENCE BY` / condição `s.seq > t.seq` |
| Delete chega antes do insert tardio | Tombstones (AUTO CDC mantém estado de deletes por um período) |
| Mudança de schema na origem | Evolução de schema no bronze (`_rescued_data`), revisão na silver |
| Reexecução do job | Checkpoint + escrita transacional + lógica idempotente |
| Falha no meio do snapshot | Conector retoma; destino só reflete commits concluídos |

:::exam Foco na certificação
- Saiba **montar** o fluxo CDC (snapshot + incremental) e **qual mecanismo** aplica as mudanças (AUTO CDC vs MERGE).
- Iceberg na Databricks: managed (leitura/escrita) vs foreign (só leitura).
- Diferencie **CDC da origem** (entrada) de **CDF** (propagação interna).
:::
