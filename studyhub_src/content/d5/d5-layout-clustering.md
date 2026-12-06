---
id: d5-layout-clustering
title: "Layout de arquivos: Liquid Clustering, particionamento, ZORDER e OPTIMIZE"
subtitle: "Data skipping, file pruning, estatísticas e como escolher a técnica certa para cada padrão de acesso."
domain: 5
order: 20
objectives: ["5.2", "5.6"]
course: ["Partitioning Delta Lake Tables", "Optimizing Data File Layout", "Force Reclustering", "Auto Optimize"]
classes: [OFICIAL-EXAME, DELTA-LAKE, PLATAFORMA]
tech: [Delta Lake, Liquid Clustering, Spark SQL]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Use liquid clustering for tables", "https://docs.databricks.com/aws/en/delta/clustering"]
  - ["Automatic liquid clustering (CLUSTER BY AUTO)", "https://docs.databricks.com/aws/en/tables/automatic-liquid-clustering"]
  - ["Data skipping", "https://docs.databricks.com/aws/en/delta/data-skipping"]
  - ["When to partition tables", "https://docs.databricks.com/aws/en/tables/partitions"]
  - ["OPTIMIZE", "https://docs.databricks.com/aws/en/sql/language-manual/delta-optimize"]
related: [d5-managed-po, d5-deletion-vectors, d9-layout, d5-query-profile, ref-delta-lake]
reflect:
  - q: "Tabela de eventos com 40 TB, filtrada quase sempre por `customer_id` (alta cardinalidade) e às vezes por `event_date`. Hoje é particionada por `customer_id` e tem milhões de arquivos minúsculos. Qual layout você proporia e por quê?"
    a: "Particionar por coluna de alta cardinalidade cria **partições demais e arquivos pequenos** (overhead de metadados e listagem). A proposta é **Liquid Clustering** com `CLUSTER BY (customer_id, event_date)` — suporta alta cardinalidade, agrupa dados por proximidade das chaves, mantém arquivos de tamanho saudável e permite mudar chaves depois. Migrar (DBR 18.1+: `REPLACE PARTITIONED BY WITH CLUSTER BY`, ou recriar com CTAS) e rodar `OPTIMIZE` (ou `OPTIMIZE FULL` para reclusterizar tudo). Se for UC managed com PO, avaliar `CLUSTER BY AUTO`."
  - q: "Por que um filtro `WHERE upper(region) = 'SUL'` pode não se beneficiar de data skipping mesmo com `region` como chave de clustering?"
    a: "Data skipping usa estatísticas **min/max por arquivo** da coluna; aplicando uma função sobre a coluna, o otimizador nem sempre consegue traduzir o predicado para os limites da coluna original. Prefira filtrar pela coluna 'crua' (normalizando na escrita) ou usar colunas geradas."
---

## Como o Delta evita ler arquivos

1. **Partition pruning**: em tabelas particionadas, filtros na coluna de partição eliminam diretórios inteiros.
2. **Data skipping (file pruning)**: o transaction log guarda **estatísticas por arquivo** (min, max, nulos) das primeiras colunas (por padrão **32**; configurável via `delta.dataSkippingNumIndexedCols` ou `delta.dataSkippingStatsColumns`). Arquivos cujo intervalo não satisfaz o filtro não são lidos.
3. **Clustering** (Liquid ou ZORDER) torna os intervalos min/max **estreitos**, aumentando o número de arquivos podados.

:::diagram Por que clustering melhora data skipping
<svg viewBox="0 0 760 250" role="img" aria-label="Arquivos com intervalos largos versus estreitos">
<text x="180" y="22" text-anchor="middle" class="t-b">Sem clustering</text>
<text x="560" y="22" text-anchor="middle" class="t-b">Com clustering por customer_id</text>
<g><rect x="30" y="40" width="300" height="30" rx="5" class="bx"/><text x="40" y="60" class="t-s">arquivo 1 · min=3 · max=9870</text>
<rect x="30" y="80" width="300" height="30" rx="5" class="bx"/><text x="40" y="100" class="t-s">arquivo 2 · min=11 · max=9990</text>
<rect x="30" y="120" width="300" height="30" rx="5" class="bx"/><text x="40" y="140" class="t-s">arquivo 3 · min=1 · max=9502</text>
<rect x="30" y="160" width="300" height="30" rx="5" class="bx"/><text x="40" y="180" class="t-s">arquivo 4 · min=7 · max=9999</text></g>
<text x="180" y="222" text-anchor="middle" class="t-s">WHERE customer_id = 4242 → lê 4 de 4</text>
<g><rect x="410" y="40" width="300" height="30" rx="5" class="bx"/><text x="420" y="60" class="t-s">arquivo A · min=1 · max=2500</text>
<rect x="410" y="80" width="300" height="30" rx="5" class="bx-g"/><text x="420" y="100" class="t-s">arquivo B · min=2501 · max=5000 ✓</text>
<rect x="410" y="120" width="300" height="30" rx="5" class="bx"/><text x="420" y="140" class="t-s">arquivo C · min=5001 · max=7500</text>
<rect x="410" y="160" width="300" height="30" rx="5" class="bx"/><text x="420" y="180" class="t-s">arquivo D · min=7501 · max=9999</text></g>
<text x="560" y="222" text-anchor="middle" class="t-s">mesmo filtro → lê 1 de 4</text>
</svg>
:::

## Particionamento tradicional

`PARTITIONED BY (col)` grava um diretório por valor. Funciona bem quando:

- a coluna tem **baixa cardinalidade** e cada partição terá **≥ ~1 GB** de dados;
- quase todas as consultas filtram por ela (ex.: `event_date` em tabelas muito grandes);
- é útil para operações por partição (ex.: sobrescrever uma data com `replaceWhere`).

Problemas: alta cardinalidade → arquivos pequenos e metadados excessivos; chaves fixas (mudar exige reescrita); skew entre partições. Para tabelas abaixo de ~1 TB, a Databricks recomenda **não particionar**.

## ZORDER (técnica legada / comparativa)

`OPTIMIZE t ZORDER BY (c1, c2)` reescreve arquivos co-localizando valores próximos em várias dimensões (curva Z). Limitações: não é incremental (cada execução reescreve os dados do escopo), precisa ser repetido, perde eficácia com muitas colunas, e **não é executado pela Predictive Optimization**.

## Liquid Clustering

`CLUSTER BY (cols)` substitui particionamento e ZORDER em tabelas novas (recomendação da Databricks para **todas** as tabelas novas, inclusive streaming tables e MVs).

| Característica | Detalhe (doc conferida em 06/12/2026) |
|---|---|
| Chaves | Até **4** colunas; podem ser alteradas com `ALTER TABLE … CLUSTER BY (…)` sem reescrever dados existentes |
| Incremental | `OPTIMIZE` clusteriza apenas o necessário (dados novos/não clusterizados) |
| Reclusterizar tudo | `OPTIMIZE t FULL` (DBR 16.0+) — força reescrita de dados ainda não clusterizados com as chaves atuais; DBR 18.1+ aceita `FULL WHERE <predicado>` |
| Compatibilidade | **Incompatível** com particionamento e ZORDER na mesma tabela |
| Migração | Usar colunas de partição/ZORDER como chaves; DBR 18.1+: `REPLACE PARTITIONED BY WITH CLUSTER BY` |
| Disponibilidade | GA para Delta em DBR 15.4 LTS+; managed Iceberg em DBR 16.4 LTS+ |
| Remover | `ALTER TABLE t CLUSTER BY NONE` |
| Bom para | Alta cardinalidade, skew, crescimento rápido, escritas concorrentes, padrões de acesso que mudam |

### Automatic liquid clustering (`CLUSTER BY AUTO`)

A plataforma **escolhe e ajusta as chaves** com base no histórico de queries. Requisitos: **UC managed table** + **Predictive Optimization habilitada** (Delta: DBR 15.4 LTS+). As chaves só mudam quando a economia prevista supera o custo; tabelas pequenas ou pouco consultadas podem ficar sem chaves.

```sql title="Liquid Clustering na prática" kind="exec" env="Databricks Runtime 15.4 LTS+ / Databricks SQL"
-- nova tabela com chaves explícitas
CREATE TABLE main.sales.orders (
  order_id BIGINT, customer_id BIGINT, order_date DATE, amount DECIMAL(12,2)
) CLUSTER BY (customer_id, order_date);

-- mudar chaves (dados antigos permanecem como estão até OPTIMIZE)
ALTER TABLE main.sales.orders CLUSTER BY (order_date);

-- clustering incremental / forçar reclustering de tudo
OPTIMIZE main.sales.orders;
OPTIMIZE main.sales.orders FULL;          -- DBR 16.0+

-- deixar a plataforma escolher (UC managed + Predictive Optimization)
ALTER TABLE main.sales.orders CLUSTER BY AUTO;

-- atenção: CREATE OR REPLACE sem CLUSTER BY AUTO desliga o clustering automático
CREATE OR REPLACE TABLE main.sales.orders CLUSTER BY AUTO AS SELECT * FROM main.sales.orders_stage;
```

:::compare Liquid Clustering vs particionamento vs ZORDER
| Critério | Particionamento | ZORDER | Liquid Clustering |
|---|---|---|---|
| Mecanismo | Diretório por valor | Reescrita com curva Z (em `OPTIMIZE`) | Clustering incremental gerenciado |
| Cardinalidade ideal | Baixa | Média/alta | Qualquer (inclusive alta) |
| Mudar colunas | Reescrever tabela | Próximo OPTIMIZE (reescreve) | `ALTER TABLE … CLUSTER BY` (sem reescrita imediata) |
| Incremental | — | Não | Sim |
| Arquivos pequenos | Risco alto com muitas partições | Mitiga no OPTIMIZE | Mitiga |
| Escritas concorrentes | Conflitos entre partições distintas são evitados | — | Bom suporte (row-level concurrency) |
| Predictive Optimization | — | Não executa ZORDER | Executa clustering; `CLUSTER BY AUTO` |
| Combinação | Pode combinar com ZORDER | Com partição | **Não** combina com os outros dois |
| Recomendação | Tabelas enormes com filtro dominante de baixa cardinalidade (legado) | Legado | **Padrão para tabelas novas** |
:::

## OPTIMIZE, compaction e tamanho de arquivos

- **Small files problem**: milhares de arquivos pequenos aumentam custo de listagem, metadados e overhead de tasks.
- `OPTIMIZE` compacta (bin-packing) e, em tabelas com clustering, clusteriza. É **idempotente** (rodar de novo sem mudanças não reescreve).
- Optimized writes e auto compaction previnem arquivos pequenos na escrita ([detalhes](#/topic/d5-managed-po)).
- `ANALYZE TABLE t COMPUTE STATISTICS FOR ALL COLUMNS` alimenta o otimizador baseado em custo (a Predictive Optimization roda ANALYZE automaticamente em UC managed).

## Escolhendo por padrão de acesso

| Padrão de acesso | Técnica sugerida |
|---|---|
| Filtros variados por colunas de alta cardinalidade | Liquid Clustering nessas colunas (ou `AUTO`) |
| Tabela UC managed com padrões que mudam | `CLUSTER BY AUTO` |
| Tabela pequena (< 1 TB) | Sem partição; clustering opcional; deixe PO cuidar |
| Muitos UPDATE/DELETE/MERGE pontuais | Deletion vectors + clustering pelas chaves do MERGE ([DVs](#/topic/d5-deletion-vectors)) |
| Leituras repetidas dos mesmos dados | Disk cache ([detalhes](#/topic/d5-disk-cache)) |
| Consumo incremental de mudanças | Change Data Feed ([detalhes](#/topic/d5-cdf)) |
| Sobrescrita periódica de um intervalo (ex.: dia) | `replaceWhere` (com ou sem partição) |

:::exam Foco na certificação
- **Alta cardinalidade** + particionamento = anti-padrão → Liquid Clustering.
- LC é **incompatível** com partição e ZORDER; máx. **4** chaves; mudar chaves não reescreve dados antigos.
- `OPTIMIZE … FULL` = *force reclustering*.
- `CLUSTER BY AUTO` exige **PO** (e UC managed).
:::
