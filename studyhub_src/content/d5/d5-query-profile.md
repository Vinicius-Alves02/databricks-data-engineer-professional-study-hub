---
id: d5-query-profile
title: "Query Profile: encontrar gargalos de performance"
subtitle: "Ler operadores e métricas, identificar falta de pruning, explosão de joins, skew, spill e shuffle — e um método sistemático de otimização."
domain: 5
order: 60
objectives: ["5.5"]
course: ["Query Profile"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Databricks SQL, Query Profile, Photon, Spark UI]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Query profile", "https://docs.databricks.com/aws/en/sql/user/queries/query-profile"]
  - ["Query history", "https://docs.databricks.com/aws/en/sql/user/queries/query-history"]
  - ["Spark SQL Performance Tuning", "https://spark.apache.org/docs/latest/sql-performance-tuning.html"]
  - ["Diagnose cost and performance issues using the Spark UI", "https://docs.databricks.com/aws/en/optimizations/spark-ui-guide/"]
related: [d5-layout-clustering, d8-troubleshooting, ref-spark-fundamentals, d4-system-tables]
reflect:
  - q: "No Query Profile, o scan de uma tabela de 5 TB mostra 'files read: 48.000 de 48.010' para uma consulta que filtra um único cliente. Qual o diagnóstico e quais ações você testaria?"
    a: "Data skipping quase nulo: o filtro não está podando arquivos. Causas prováveis: a coluna do filtro não tem estatísticas úteis (fora das colunas indexadas, ou função aplicada no predicado) e/ou os dados não estão clusterizados por ela (intervalos min/max largos). Ações: aplicar **Liquid Clustering** pela coluna (ou CLUSTER BY AUTO), rodar `OPTIMIZE`, garantir estatísticas na coluna, reescrever o predicado sem funções sobre a coluna. Medir de novo: arquivos lidos e bytes lidos devem cair."
---

## O que é

O **Query Profile** (*Databricks*) é a visualização detalhada da execução de uma query em SQL warehouses e em compute serverless (notebooks/jobs): **árvore/DAG de operadores** com métricas por operador (tempo, linhas, bytes, memória, spill) e métricas agregadas da query. Acesso: *Query History* → selecionar a query → *See query profile*. Pode ser **baixado/compartilhado em JSON**.

## Métricas que importam

| Métrica / sinal | Onde olhar | Interpretação |
|---|---|---|
| **Tempo total vs. tempo de tasks** | Resumo | Muito tempo em fila/compilação/agendamento vs. execução |
| **Bytes lidos / arquivos lidos vs. podados** | Operador de scan | Pruning ineficiente → layout/estatísticas |
| **Linhas de saída por operador** | Joins/aggregations | **Explosão** de linhas em join (chave não única, join cartesiano acidental) |
| **Spill (disk)** | Operadores de join/sort/agg | Memória insuficiente por task, partições grandes, skew |
| **Shuffle (bytes escritos/lidos)** | Exchange | Volume de dados redistribuído; candidatos a broadcast/filtro antecipado |
| **Tempo máximo vs. médio por task** | Detalhe do operador / Spark UI | **Skew** |
| **% em Photon** | Resumo/operadores | Operadores não suportados pelo Photon caem para execução padrão |
| **Cache** | Resumo | Bytes lidos do disk cache / resultados de cache |

## Padrões de problema → causa → ação

| Sintoma no profile | Causa provável | Ação |
|---|---|---|
| Scan lê quase todos os arquivos com filtro seletivo | Sem clustering/estatísticas úteis; função no predicado | Liquid Clustering / OPTIMIZE; predicado na coluna crua |
| Join produz muito mais linhas que as entradas | Chave duplicada / condição incompleta | Corrigir chave, deduplicar dimensão |
| Spill alto em sort/agg/join | Partições grandes, skew | AQE (padrão), mais memória, filtrar antes, ajustar partições |
| Uma task demora muito mais que as outras | Skew de chave | AQE skew join; salting; tratar chave dominante separadamente |
| Shuffle enorme em join com tabela pequena | Broadcast não aplicado | Hint `BROADCAST`, estatísticas atualizadas (`ANALYZE`) |
| Muitos arquivos pequenos lidos | Small files | OPTIMIZE / auto compaction / optimized writes |
| Tempo dominado por fila | Warehouse saturado | Escalonar warehouse (clusters/tamanho), isolar cargas |

```sql title="Exemplos de correção" kind="exec" env="Databricks SQL"
-- forçar broadcast da dimensão pequena
SELECT /*+ BROADCAST(c) */ o.*, c.segment
FROM main.sales.orders o JOIN main.sales.customers c ON o.customer_id = c.id;

-- estatísticas para o otimizador baseado em custo
ANALYZE TABLE main.sales.customers COMPUTE STATISTICS FOR ALL COLUMNS;

-- melhorar pruning pela coluna filtrada
ALTER TABLE main.sales.orders CLUSTER BY (customer_id);
OPTIMIZE main.sales.orders;
```

## Método sistemático

1. **Medir**: capture o profile e métricas-base (tempo, bytes lidos, arquivos podados, spill, shuffle).
2. **Hipótese**: identifique o operador dominante e a causa provável.
3. **Alterar uma coisa**: layout, query, estatísticas, compute.
4. **Validar**: compare métricas (não só o tempo — cache e concorrência distorcem).
5. **Evitar otimização prematura**: mude o que a evidência aponta; considere custo (ex.: OPTIMIZE frequente custa compute).

:::compare Spark UI vs Query Profile vs System Tables vs Pipeline Event Logs
| Ferramenta | Escopo | Melhor para | Limitações |
|---|---|---|---|
| **Spark UI** | Aplicação Spark em compute clássico (jobs, stages, tasks, executors, SQL tab) | Skew, spill, GC, falhas de executor, detalhes de stages | Menos disponível/útil em serverless; efêmero após término do cluster (logs entregues ajudam) |
| **Query Profile** | Uma query (SQL warehouse, serverless) | Gargalos por operador, pruning, joins, Photon | Visão de uma query, não do workload |
| **System tables** | Conta/workspace (histórico) | Custo, uso, auditoria, tendências, query history (`system.query.history`) | Não detalha operadores; latência de ingestão |
| **Pipeline event log** | Um pipeline Lakeflow | Saúde do pipeline, data quality, lineage, planejamento de refresh | Específico de pipelines |
:::

:::exam Foco na certificação
Cenários mostram um trecho do profile (arquivos lidos, spill, linhas por operador) e pedem a causa/ação. Ligue: **pruning ruim → layout**, **explosão de linhas → join**, **spill/skew → memória/partições/AQE**, **shuffle grande com tabela pequena → broadcast**.
:::
