---
id: d5-managed-po
title: "Managed tables, Predictive Optimization e manutenção automática"
subtitle: "Como tabelas gerenciadas do Unity Catalog reduzem o esforço operacional — e quando external tables ainda fazem sentido."
domain: 5
order: 10
objectives: ["5.1"]
course: ["Predictive Optimization", "Auto Optimize"]
classes: [OFICIAL-EXAME, PLATAFORMA, DELTA-LAKE]
tech: [Unity Catalog, Delta Lake, Predictive Optimization]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Predictive optimization for Unity Catalog managed tables", "https://docs.databricks.com/aws/en/optimizations/predictive-optimization"]
  - ["Unity Catalog managed tables", "https://docs.databricks.com/aws/en/tables/managed"]
  - ["Configure Delta Lake to control data file size (auto compaction / optimized writes)", "https://docs.databricks.com/aws/en/delta/tune-file-size"]
  - ["Automatic liquid clustering", "https://docs.databricks.com/aws/en/tables/automatic-liquid-clustering"]
related: [d5-layout-clustering, d6-purging, d9-layout, ref-delta-lake]
reflect:
  - q: "Uma equipe agenda um job semanal com `OPTIMIZE` e `VACUUM` para 300 tabelas gerenciadas do Unity Catalog. O que você proporia e qual evidência usaria para validar a mudança?"
    a: "Habilitar/confirmar **Predictive Optimization** (no catálogo/schema ou herdado da conta) e remover a manutenção manual: a plataforma decide **quando** e **em quais tabelas** rodar OPTIMIZE/VACUUM/ANALYZE com base no uso, evitando custo em tabelas que não precisam. Validar com `system.storage.predictive_optimization_operations_history` (operações executadas, custo) e com métricas de queries (tempo, bytes lidos/arquivos podados)."
  - q: "Cite dois motivos legítimos para manter uma tabela como external table em vez de managed."
    a: "(1) Os arquivos precisam ser lidos/escritos **diretamente** por outros sistemas fora do Unity Catalog no mesmo caminho (interoperabilidade de path). (2) Requisitos de localização/ciclo de vida do storage controlados externamente (ex.: dados que devem sobreviver ao `DROP TABLE`, ou migração gradual de um data lake existente). Em troca, perde-se Predictive Optimization e outras otimizações exclusivas de managed tables."
---

## Managed vs. external tables

No Unity Catalog, uma **managed table** tem dados e metadados gerenciados pela plataforma (armazenados no *managed storage location* do metastore/catálogo/schema). Uma **external table** registra no catálogo dados que vivem em um caminho externo (external location) cujo ciclo de vida você controla.

:::compare Managed tables vs External tables
| Critério | Managed (UC) | External |
|---|---|---|
| Local dos dados | Managed storage do UC (path gerenciado) | Caminho definido por você (external location) |
| `DROP TABLE` | Remove metadados; dados excluídos após período de retenção (recuperável com `UNDROP` dentro da janela) | Remove só metadados; arquivos permanecem |
| Predictive Optimization | **Sim** | **Não** |
| Tuning automático de tamanho de arquivo | Sim | Ajuste manual recomendado |
| Acesso por outros motores via path | Não recomendado (acesso via catálogo/APIs abertas) | Sim |
| Formato | Delta ou Iceberg (managed) | Delta, Parquet, CSV, JSON… |
| Recomendação Databricks | **Padrão** para novas tabelas | Quando precisa de interoperabilidade por path ou controle do storage |
:::

## Predictive Optimization

**O que faz** (doc conferida em 06/12/2026): executa automaticamente `OPTIMIZE` (inclusive clustering incremental de Liquid Clustering), `VACUUM` e `ANALYZE` (estatísticas), e atualiza índices de busca full-text. **Não** roda `ZORDER`.

| Aspecto | Detalhe |
|---|---|
| Escopo | **Somente** tabelas gerenciadas do Unity Catalog (Delta e Iceberg). Não atua em external tables nem em tabelas recebidas via OpenSharing |
| Padrão | Habilitado por padrão (configurável no account console) |
| Herança | Conta → catálogo → schema → tabela, com `ENABLE` / `DISABLE` / `INHERIT` |
| Compute / custo | Serverless jobs (SKU de serverless jobs) |
| Requisitos | Plano Premium+, região suportada; SQL warehouse ou DBR 12.2 LTS+ |
| Observabilidade | `system.storage.predictive_optimization_operations_history`; `DESCRIBE TABLE EXTENDED … AS JSON`; aba History no Catalog Explorer |

```sql title="Controle explícito por nível" kind="exec" env="Databricks SQL / DBR com Unity Catalog"
ALTER CATALOG main ENABLE PREDICTIVE OPTIMIZATION;
ALTER SCHEMA main.staging DISABLE PREDICTIVE OPTIMIZATION;   -- ex.: schema de cargas temporárias
ALTER TABLE main.sales.orders INHERIT PREDICTIVE OPTIMIZATION;

-- O que foi executado e quanto custou?
SELECT table_name, operation_type, operation_status, start_time, usage_quantity
FROM system.storage.predictive_optimization_operations_history
WHERE catalog_name = 'main'
ORDER BY start_time DESC
LIMIT 50;
```

:::compare Predictive Optimization vs manutenção manual
| Critério | Predictive Optimization | Manutenção manual (jobs com OPTIMIZE/VACUUM) |
|---|---|---|
| Decisão de quando/onde | Baseada em uso e benefício estimado | Agenda fixa definida por você |
| Tabelas cobertas | UC managed | Qualquer Delta (inclusive external) |
| Risco de custo desnecessário | Baixo (evita tabelas sem benefício) | Alto (roda mesmo sem necessidade) |
| Risco de esquecer tabelas | Baixo | Alto |
| Controle fino (janelas, parâmetros) | Menor | Total |
| Liquid clustering automático (`CLUSTER BY AUTO`) | Requer PO | Não disponível |
:::

## Auto compaction e optimized writes

Recursos da Databricks que atuam **durante a escrita** para evitar arquivos pequenos:

| Recurso | Propriedade de tabela | O que faz |
|---|---|---|
| **Optimized writes** | `delta.autoOptimize.optimizeWrite` | Reorganiza (shuffle) os dados antes de escrever para produzir menos arquivos e maiores |
| **Auto compaction** | `delta.autoOptimize.autoCompact` (`auto` recomendado) | Após uma escrita bem-sucedida, compacta arquivos pequenos ainda não compactados, no mesmo cluster |

- Ambos ficam **sempre ativos para MERGE, UPDATE e DELETE**.
- Em **UC managed tables** (SQL warehouse ou DBR 11.3 LTS+), o tamanho de arquivo é **ajustado automaticamente** — recomendações de tuning manual não se aplicam; `delta.targetFileSize` é respeitado apenas pelo `OPTIMIZE`.
- Autotuning por tamanho da tabela: < 2,56 TB → alvo 256 MB; 2,56–10 TB → cresce linearmente até 1 GB; > 10 TB → 1 GB.

:::trap Pegadinha
"Auto Optimize" (curso) = optimized writes + auto compaction. **Não** é o mesmo que Predictive Optimization: o primeiro atua na escrita, no cluster do writer; o segundo roda operações de manutenção assíncronas em serverless.
:::

:::exam Foco na certificação
- Reduzir manutenção → **UC managed tables + Predictive Optimization + Liquid Clustering** (o trio citado no objetivo 5.1).
- PO **não** cobre external tables.
- Automatic liquid clustering (`CLUSTER BY AUTO`) **exige** PO.
:::
