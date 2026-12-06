---
id: d5-deletion-vectors
title: "Deletion Vectors: updates e deletes sem reescrever arquivos"
subtitle: "Merge-on-read no Delta Lake, write amplification, compatibilidade de protocolo e expurgo físico."
domain: 5
order: 30
objectives: ["5.2"]
course: ["Deletion Vectors"]
classes: [OFICIAL-EXAME, DELTA-LAKE, PLATAFORMA]
tech: [Delta Lake, Photon]
priority: "Alta"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["What are deletion vectors?", "https://docs.databricks.com/aws/en/delta/deletion-vectors"]
  - ["REORG TABLE", "https://docs.databricks.com/aws/en/sql/language-manual/delta-reorg-table"]
  - ["Delta Lake — Deletion vectors (open source)", "https://docs.delta.io/latest/delta-deletion-vectors.html"]
related: [d5-layout-clustering, d6-purging, ref-delta-lake]
reflect:
  - q: "Após um `DELETE` de dados pessoais numa tabela com deletion vectors e um `VACUUM` com retenção padrão, os dados foram fisicamente removidos? Explique."
    a: "Não necessariamente. Com DVs, o DELETE apenas **marca** as linhas como removidas; os arquivos Parquet originais continuam contendo os dados até serem **reescritos** (OPTIMIZE, auto compaction ou `REORG TABLE … APPLY (PURGE)`). Depois da reescrita, os arquivos antigos ainda ficam referenciados pelo histórico até o `VACUUM` removê-los após o período de retenção. Procedimento de expurgo: DELETE → `REORG … APPLY (PURGE)` → `VACUUM` com retenção adequada."
---

## Problema que resolve

Delta Lake (formato) é imutável no nível de arquivo. Sem DVs, um `UPDATE`/`DELETE`/`MERGE` que afeta **uma linha** reescreve o **arquivo Parquet inteiro** que a contém (*copy-on-write*) — **write amplification**. Com **deletion vectors**, o Delta grava um pequeno arquivo que **marca** as linhas removidas/alteradas; a leitura aplica essa máscara (*merge-on-read*).

:::diagram Copy-on-write vs deletion vectors
<svg viewBox="0 0 760 220" role="img" aria-label="Comparação copy-on-write e deletion vectors">
<defs><marker id="ah-dv" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<text x="180" y="22" text-anchor="middle" class="t-b">Sem DV (copy-on-write)</text>
<rect x="30" y="40" width="120" height="70" rx="6" class="bx"/><text x="90" y="70" text-anchor="middle" class="t-s">part-001.parquet</text><text x="90" y="88" text-anchor="middle" class="t-s">1 GB · 1M linhas</text>
<rect x="210" y="40" width="120" height="70" rx="6" class="bx-a"/><text x="270" y="70" text-anchor="middle" class="t-s">part-001-v2.parquet</text><text x="270" y="88" text-anchor="middle" class="t-s">reescrito (1 GB)</text>
<path d="M150 75 L210 75" class="ln" marker-end="url(#ah-dv)"/><text x="180" y="130" text-anchor="middle" class="t-s">DELETE 1 linha → reescreve 1 GB</text>
<text x="570" y="22" text-anchor="middle" class="t-b">Com deletion vector (merge-on-read)</text>
<rect x="420" y="40" width="120" height="70" rx="6" class="bx"/><text x="480" y="70" text-anchor="middle" class="t-s">part-001.parquet</text><text x="480" y="88" text-anchor="middle" class="t-s">inalterado</text>
<rect x="600" y="50" width="120" height="50" rx="6" class="bx-g"/><text x="660" y="72" text-anchor="middle" class="t-s">deletion_vector.bin</text><text x="660" y="88" text-anchor="middle" class="t-s">bitmap: linha 4711</text>
<path d="M540 75 L600 75" class="ln-d"/><text x="570" y="130" text-anchor="middle" class="t-s">DELETE 1 linha → grava bitmap de poucos KB</text>
<rect x="420" y="150" width="300" height="46" rx="6" class="bx-y"/><text x="570" y="170" text-anchor="middle" class="t-s">Leitura: arquivo − linhas marcadas</text><text x="570" y="186" text-anchor="middle" class="t-s">OPTIMIZE / REORG … APPLY (PURGE) materializa</text>
</svg>
:::

## Fatos de compatibilidade (doc conferida em 06/12/2026)

| Item | Detalhe |
|---|---|
| Operações aceleradas | `DELETE`, `UPDATE`, `MERGE` (Delta e Iceberg) |
| Habilitar | `ALTER TABLE t SET TBLPROPERTIES ('delta.enableDeletionVectors' = true)`; configurações do workspace podem habilitar por padrão em tabelas novas (SQL warehouse ou DBR 14.3 LTS+; varia por região); Iceberg v3 tem DVs por padrão |
| Versões | Escrita com todas as otimizações: DBR 14.3 LTS+. Leitura: DBR 12.2 LTS+. Sem Photon: UPDATE a partir do 14.1, MERGE a partir do 14.3 LTS; com Photon, as três desde 12.2 LTS |
| Protocolo | Habilitar **atualiza o protocolo** da tabela: clientes sem suporte a DV **não leem** a tabela. É possível remover o recurso (DBR 16.4 LTS+, *drop feature*) |
| Materialização | DVs viram reescrita física em `OPTIMIZE`, auto compaction ou `REORG TABLE … APPLY (PURGE)` (compaction não garante aplicar todas as mudanças) |

## Expurgo físico

```sql title="Garantir remoção física após DELETE (ex.: direito ao esquecimento)" kind="exec" env="Databricks Runtime / SQL warehouse"
DELETE FROM main.crm.customers WHERE customer_id = 42;
REORG TABLE main.crm.customers APPLY (PURGE);   -- reescreve arquivos com linhas marcadas
-- após o período de retenção (padrão 7 dias) remove os arquivos antigos do storage:
VACUUM main.crm.customers;
```

:::compare Deletion Vectors vs reescrita de arquivos (copy-on-write)
| Critério | Deletion vectors | Copy-on-write |
|---|---|---|
| Custo de escrita em mudanças pontuais | Baixo | Alto (reescreve arquivos inteiros) |
| Custo de leitura | Pequeno overhead até compactar | Nenhum overhead |
| Concorrência | Melhor (commits menores; habilita row-level concurrency) | Mais conflitos |
| Compatibilidade de clientes | Exige leitor com suporte | Universal |
| Remoção física imediata | Não (precisa PURGE/OPTIMIZE + VACUUM) | Não (precisa VACUUM) |
| Quando preferir | MERGE/UPDATE/DELETE frequentes e pontuais | Leitores externos antigos; tabelas quase só append |
:::

:::exam Foco na certificação
- DVs reduzem **write amplification** em DELETE/UPDATE/MERGE.
- DELETE com DV **não** remove fisicamente; para compliance: `REORG … APPLY (PURGE)` + `VACUUM`.
- Habilitar DV muda o **protocolo** (compatibilidade de leitores).
:::
