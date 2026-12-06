---
id: d5-disk-cache
title: "Disk cache (Delta cache) e caching em geral"
subtitle: "Como o cache local de arquivos acelera leituras repetidas e como ele difere do cache do Spark e do cache de resultados."
domain: 5
order: 40
objectives: ["5.3"]
course: ["Disk Caching"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Databricks Runtime, Delta Lake, Databricks SQL]
priority: "Alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Optimize performance with caching (disk cache)", "https://docs.databricks.com/aws/en/optimizations/disk-cache"]
  - ["Query caching in Databricks SQL", "https://docs.databricks.com/aws/en/sql/user/queries/query-caching"]
  - ["PySpark DataFrame.cache / persist", "https://spark.apache.org/docs/latest/api/python/reference/pyspark.sql/api/pyspark.sql.DataFrame.persist.html"]
related: [d5-query-profile, d1-compute, ref-spark-fundamentals]
reflect:
  - q: "Analistas rodam dezenas de consultas por hora sobre a mesma tabela Delta de 200 GB em um cluster com instâncias sem SSD local. As consultas ficam lentas na leitura. O que verificar sobre cache?"
    a: "O disk cache é habilitado por padrão **apenas em tipos de instância com SSD local** e usa até metade do SSD. Sem SSD, ele não ajuda. Opções: trocar para instâncias com SSD (storage/cache-optimized) ou usar SQL warehouse (que gerencia cache e também tem cache de resultados de query). `df.cache()` do Spark não é a resposta para leituras de vários usuários/queries diferentes."
---

## O que é

O **disk cache** (antes chamado **Delta cache** / DBIO cache) é um recurso **proprietário da Databricks** (não faz parte do protocolo Delta Lake) que copia arquivos de dados remotos (Parquet, inclusive de tabelas Delta) para o **SSD local** dos workers em um formato intermediário rápido. A primeira leitura popula o cache; leituras seguintes do mesmo arquivo são locais.

| Fato (doc conferida em 06/12/2026) | Detalhe |
|---|---|
| Formatos | Arquivos Parquet (inclui Delta), em S3/ADLS/GCS etc. |
| Ativação | **Automática** em tipos de instância com SSD (recomendados); usa até 50% do SSD |
| Configuração | `spark.databricks.io.cache.enabled`, `…maxDiskUsage`, `…maxMetaDataCache`, `…compression.enabled` |
| Consistência | Detecta arquivos novos/removidos/sobrescritos e invalida automaticamente — **não** é preciso invalidar manualmente |
| `CACHE SELECT` | Ignorado em SQL warehouses e DBR 14.2+ (algoritmo de cache aprimorado) |
| Evicção | LRU, mudança de arquivo ou restart do cluster |

## Comparativo de caches

:::compare Disk cache vs Spark cache/persist vs cache de resultados
| Critério | Disk cache (Databricks) | `cache()`/`persist()` (Apache Spark) | Cache de resultados (Databricks SQL) |
|---|---|---|---|
| O que guarda | Cópia local dos **arquivos** lidos | Resultado de um **DataFrame** (após transformações) | **Resultado** de uma query |
| Onde | SSD local dos workers | Memória/disco dos executors (conforme StorageLevel) | Warehouse (local/remoto) |
| Acionamento | Automático | Código explícito + action | Automático para queries idênticas sem mudança nos dados |
| Escopo | Qualquer leitura daqueles arquivos no cluster | Aquele DataFrame naquela sessão/aplicação | Mesma query |
| Consistência | Invalidação automática | Pode ficar **desatualizado** se a fonte mudar | Invalidado quando dados mudam |
| Autoscaling / perda de worker | Reaquece | Partições perdidas são recomputadas | — |
| Melhor uso | Leituras repetidas de tabelas (BI, exploração, iterações) | Reuso do mesmo DataFrame caro várias vezes no mesmo job | Dashboards e queries repetidas |
:::

:::trap Pegadinhas
- "Delta cache" (guia) = **disk cache** (doc atual).
- `df.cache()` é **lazy** e não ajuda outras queries/usuários; também se comporta diferente em serverless.
- Cache só ajuda **leituras repetidas**; para leitura única, otimize layout/data skipping.
:::

## Quando evitar

- Workloads de leitura única (ETL que lê cada arquivo uma vez).
- Instâncias sem SSD local.
- Usar `persist()` em DataFrames enormes que não cabem na memória e geram spill, sem reuso real.

:::exam Foco na certificação
Pergunta típica: "como o Delta/disk cache melhora leituras repetidas?" → mantém cópias locais (SSD) dos arquivos Parquet remotos, evitando I/O de rede/objeto; é automático em instâncias com SSD e se invalida sozinho quando os arquivos mudam.
:::
