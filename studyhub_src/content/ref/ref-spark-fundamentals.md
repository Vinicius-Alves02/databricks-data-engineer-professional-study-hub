---
id: ref-spark-fundamentals
title: "Fundamentos de Apache Spark para o nível Professional"
subtitle: "Driver, executors, planos, shuffle, AQE e particionamento — o mínimo necessário para raciocinar sobre performance e falhas na Databricks."
section: ref
order: 1
classes: [SUPORTE, APACHE-SPARK]
tech: [Apache Spark, PySpark, Spark SQL]
priority: "Suporte transversal (D1, D5, D8)"
level: "Intermediário → avançado"
validated: 2026-12-06
refs:
  - ["Apache Spark — Cluster Mode Overview", "https://spark.apache.org/docs/latest/cluster-overview.html"]
  - ["Spark SQL Performance Tuning (AQE, joins)", "https://spark.apache.org/docs/latest/sql-performance-tuning.html"]
  - ["PySpark DataFrame API", "https://spark.apache.org/docs/latest/api/python/reference/pyspark.sql/dataframe.html"]
  - ["Databricks — Spark UI / debugging", "https://docs.databricks.com/aws/en/compute/troubleshooting/debugging-spark-ui"]
related: [d5-query-profile, d8-troubleshooting, ref-delta-lake]
reflect:
  - q: "Uma query faz `groupBy` em uma coluna com poucos valores muito frequentes e um estágio fica com 199 tasks rápidas e 1 task que demora 40 minutos. Que mecanismos do Spark/Databricks você investigaria antes de aumentar o cluster?"
    a: "Trata-se de **skew**: a partição do valor dominante concentra dados. Antes de escalar: (1) confirmar no Spark UI/Query Profile a distribuição (max vs. mediana de duração/bytes por task); (2) para joins, o AQE com *skew join* (`spark.sql.adaptive.skewJoin.enabled`) divide partições enviesadas; (3) para agregações, pré-agregação parcial já ocorre, mas chaves extremamente enviesadas podem exigir *salting*; (4) verificar se um broadcast join resolveria. Aumentar o cluster não acelera uma única task."
  - q: "Por que `df.count()` chamado duas vezes no mesmo notebook pode ler os dados duas vezes, e quando isso deixa de acontecer?"
    a: "Por *lazy evaluation*, cada **action** dispara um job que recomputa toda a linhagem a partir da fonte. Só deixa de reler se o resultado intermediário estiver em cache (`cache()/persist()` do Spark, materializado na primeira action) ou se o disk cache da Databricks já tiver os arquivos Parquet locais (o que acelera a leitura, mas não evita recomputar as transformações)."
---

## Visão geral

O Databricks executa Apache Spark (com otimizações proprietárias como o motor **Photon** e o **disk cache**). O exame Professional não cobra Spark "de Associate", mas exige raciocinar sobre **por que** uma query é lenta, **onde** um erro aconteceu e **o que** uma configuração muda. Este tópico consolida os fundamentos usados nos domínios 1, 5 e 8.

:::info Classificação tecnológica
Tudo neste tópico é **Apache Spark** (open source), salvo quando indicado *Databricks*. Photon, disk cache, Predictive Optimization e Query Profile são recursos da plataforma Databricks.
:::

## Arquitetura de execução

:::diagram Arquitetura de execução do Spark: driver, cluster manager e executors
<svg viewBox="0 0 720 300" role="img" aria-label="Driver envia tasks a executors em workers">
<defs><marker id="ah-sp1" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="20" y="100" width="190" height="110" rx="10" class="bx-a"/>
<text x="115" y="125" text-anchor="middle" class="t-b">Driver</text>
<text x="115" y="147" text-anchor="middle" class="t-s">SparkSession · Catalyst</text>
<text x="115" y="164" text-anchor="middle" class="t-s">DAG Scheduler</text>
<text x="115" y="181" text-anchor="middle" class="t-s">Task Scheduler</text>
<rect x="265" y="20" width="160" height="50" rx="10" class="bx"/>
<text x="345" y="50" text-anchor="middle" class="t-b">Cluster manager</text>
<rect x="470" y="20" width="230" height="120" rx="10" class="bx-b"/>
<text x="585" y="42" text-anchor="middle" class="t-b">Worker 1 · Executor</text>
<rect x="485" y="55" width="60" height="30" rx="5" class="bx"/><text x="515" y="75" text-anchor="middle" class="t-s">task</text>
<rect x="555" y="55" width="60" height="30" rx="5" class="bx"/><text x="585" y="75" text-anchor="middle" class="t-s">task</text>
<rect x="625" y="55" width="60" height="30" rx="5" class="bx"/><text x="655" y="75" text-anchor="middle" class="t-s">task</text>
<text x="585" y="115" text-anchor="middle" class="t-s">memória · disco local · cache</text>
<rect x="470" y="165" width="230" height="120" rx="10" class="bx-b"/>
<text x="585" y="187" text-anchor="middle" class="t-b">Worker 2 · Executor</text>
<rect x="485" y="200" width="60" height="30" rx="5" class="bx"/><text x="515" y="220" text-anchor="middle" class="t-s">task</text>
<rect x="555" y="200" width="60" height="30" rx="5" class="bx"/><text x="585" y="220" text-anchor="middle" class="t-s">task</text>
<rect x="625" y="200" width="60" height="30" rx="5" class="bx"/><text x="655" y="220" text-anchor="middle" class="t-s">task</text>
<text x="585" y="260" text-anchor="middle" class="t-s">shuffle files em disco local</text>
<path d="M210 130 L265 55" class="ln" marker-end="url(#ah-sp1)"/>
<path d="M210 150 L470 85" class="ln" marker-end="url(#ah-sp1)"/>
<path d="M210 175 L470 220" class="ln" marker-end="url(#ah-sp1)"/>
<path d="M585 140 L585 165" class="ln-d"/>
<text x="345" y="140" class="t-s" text-anchor="middle">tasks (1 por partição)</text>
<text x="600" y="157" class="t-s">shuffle</text>
</svg>
:::

- **Driver**: processo que mantém a `SparkSession`, converte código em planos, divide o trabalho e agenda tasks. Coletar dados demais para o driver (`collect()`, `toPandas()`) causa *OOM no driver*.
- **Executors**: JVMs nos workers que executam tasks, guardam partições em cache e escrevem arquivos de shuffle. Cada *core* executa uma task por vez.
- **Cluster manager**: aloca recursos. Na Databricks, isso é gerenciado pela plataforma (compute clássico ou serverless).

## Job → Stage → Task

| Conceito | O que é | Quando surge |
|---|---|---|
| **Job** | Execução disparada por uma **action** (`count`, `write`, `collect`, `display`…) | 1 action ≥ 1 job |
| **Stage** | Conjunto de tasks sem shuffle entre si | Uma nova stage começa a cada **fronteira de shuffle** (wide transformation) |
| **Task** | Unidade de trabalho sobre **uma partição** | nº de tasks da stage = nº de partições |

**Lazy evaluation**: transformações (`select`, `filter`, `join`, `groupBy`) apenas constroem o plano. Nada é lido até uma action. Isso permite ao Catalyst otimizar o plano inteiro (ex.: empurrar filtros para a leitura — *predicate pushdown*).

### Narrow vs. wide

:::compare Narrow vs. wide transformations
| Aspecto | Narrow | Wide |
|---|---|---|
| Exemplos | `select`, `filter`, `withColumn`, `map` | `groupBy().agg`, `join` (não-broadcast), `distinct`, `orderBy`, `repartition` |
| Dependência | Cada partição de saída depende de **uma** partição de entrada | Partição de saída depende de **várias** de entrada |
| Shuffle | Não | Sim (escrita + leitura via rede/disco) |
| Efeito no plano | Pipelined na mesma stage | Cria **nova stage** (`Exchange` no plano) |
| Custo típico | Baixo, CPU-bound | Alto: I/O, rede, serialização, risco de skew/spill |
:::

## Catalyst, planos e Photon

1. **Plano lógico não resolvido** → *analysis* (resolve tabelas/colunas no catálogo) → **plano lógico** → *optimization* (regras: pushdown, column pruning, constant folding) → **planos físicos** candidatos → escolha por custo → **código gerado** (*whole-stage codegen*, Tungsten).
2. `df.explain("formatted")` (PySpark) ou `EXPLAIN FORMATTED <query>` (SQL) mostram o plano físico. Procure `Exchange` (shuffle), `BroadcastHashJoin` vs. `SortMergeJoin`, `PushedFilters`, `PartitionFilters`.
3. **Photon** (*Databricks*): motor vetorizado em C++ que executa operadores compatíveis; aparece como operadores `Photon…` no Query Profile. Não muda a semântica, só a execução.

```python title="Inspecionar o plano físico" kind="exec" env="Apache Spark 3.x+ ou Databricks Runtime"
from pyspark.sql import functions as F

orders = spark.read.table("main.sales.orders")          # tabela UC (Databricks) ou qualquer fonte
result = (orders
          .filter(F.col("order_date") >= "2026-01-01")   # candidato a pushdown / data skipping
          .groupBy("customer_id")
          .agg(F.sum("amount").alias("total")))

result.explain("formatted")   # procure: Exchange hashpartitioning(customer_id, ...)
```

## Shuffle, partições e AQE

- `spark.sql.shuffle.partitions` define o nº de partições após um shuffle (padrão open source: **200**). Partições demais → muitas tasks minúsculas; de menos → tasks gigantes e *spill* para disco.
- **AQE — Adaptive Query Execution** (ativado por padrão desde Spark 3.2 e na Databricks) reotimiza o plano **em tempo de execução**, usando estatísticas reais das stages já concluídas:
  - **coalesce de partições** de shuffle pequenas;
  - **troca de estratégia de join** (sort-merge → broadcast) quando um lado se revela pequeno;
  - **skew join**: divide partições enviesadas em sub-partições.
- `repartition(n)` faz shuffle completo (pode aumentar ou reduzir partições, balanceia). `coalesce(n)` apenas **reduz** partições juntando-as, sem shuffle completo — mais barato, mas pode desbalancear.

:::compare repartition vs. coalesce
| | `repartition(n, *cols)` | `coalesce(n)` |
|---|---|---|
| Shuffle | Sim (completo) | Não (merge local de partições) |
| Aumenta partições? | Sim | Não |
| Balanceamento | Bom (hash/round-robin) | Pode gerar partições desiguais |
| Uso típico | Antes de join/escrita por coluna; corrigir skew leve | Reduzir nº de arquivos na escrita após filtro forte |
:::

## Estratégias de join

| Estratégia | Quando o Spark escolhe | Observação |
|---|---|---|
| **Broadcast hash join** | Um lado menor que `spark.sql.autoBroadcastJoinThreshold` (padrão OSS 10 MB) ou com *hint* `broadcast()` | Sem shuffle do lado grande; lado pequeno copiado para todos os executors. Muito grande → OOM. |
| **Sort-merge join** | Padrão para dois lados grandes com equi-join | Shuffle + sort dos dois lados. Sensível a skew. |
| **Shuffle hash join** | Quando preferível ao sort (configurável/AQE) | Constrói hash por partição. |
| **Broadcast nested loop / cartesian** | Joins sem igualdade | Potencialmente caríssimo — investigar. |

```python title="Hint de broadcast" kind="exec" env="Apache Spark / Databricks"
from pyspark.sql.functions import broadcast
enriched = facts.join(broadcast(dim_country), "country_code", "left")
```

## Memória, spill e skew

- **Spill**: quando os dados de uma task não cabem na memória de execução, o Spark grava em disco. Aparece no Spark UI ("Spill (Memory/Disk)") e no Query Profile. Sintoma de partições grandes demais ou skew.
- **Skew**: poucas chaves concentram muitos dados. Diagnóstico: na stage, compare *max* vs. *median* de duração e bytes lidos por task.
- **Data skipping / pruning** (Delta, *Delta Lake + Databricks*) reduz o volume lido antes mesmo do Spark processar — ver [Layout e Liquid Clustering](#/topic/d5-layout-clustering).

## Cache do Spark vs. disk cache da Databricks

`df.cache()` / `persist()` (**Apache Spark**) guardam o resultado de um DataFrame na memória/disco dos executors, materializado na primeira action, e valem para aquela sessão/cluster. O **disk cache** (*Databricks*) guarda cópias locais de arquivos Parquet/Delta remotos em SSD automaticamente. Detalhes e comparação em [Disk cache](#/topic/d5-disk-cache).

:::trap Pegadinha frequente
`cache()` é **lazy**. Chamar `df.cache()` sem uma action depois não armazena nada. E cache em compute **serverless** tem restrições — prefira materializar resultados intermediários em tabelas quando reutilizados entre tasks/jobs.
:::

## Structured Streaming em uma frase

Structured Streaming trata um stream como uma **tabela ilimitada** à qual linhas são anexadas; a mesma API DataFrame é executada de forma **incremental** em micro-batches, com **checkpoint** guardando offsets e estado. Aprofundamento em [Streaming com estado](#/topic/d1-streaming-stateful).
