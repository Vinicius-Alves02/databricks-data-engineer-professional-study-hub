---
id: d1-compute
title: "Compute e dependências: serverless, alta memória e auto-optimization"
subtitle: "Escolher o compute certo para cada task: serverless vs. clássico, performance mode, high memory, access modes e boas práticas de cluster."
domain: 1
order: 90
objectives: ["1.10"]
course: ["Advanced Jobs Configurations", "Cluster Best Practices", "Cluster Monitoring"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Serverless, Lakeflow Jobs, Compute]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Run Lakeflow Jobs with serverless compute", "https://docs.databricks.com/aws/en/jobs/run-serverless-jobs"]
  - ["Serverless performance modes", "https://docs.databricks.com/aws/en/compute/serverless/performance-modes"]
  - ["Configure the serverless environment", "https://docs.databricks.com/aws/en/compute/serverless/dependencies"]
  - ["Serverless compute limitations", "https://docs.databricks.com/aws/en/compute/serverless/limitations"]
  - ["Compute configuration recommendations", "https://docs.databricks.com/aws/en/compute/cluster-config-best-practices"]
related: [d1-python-projects, d1-lakeflow-jobs, d5-query-profile, d4-system-tables, d8-troubleshooting]
reflect:
  - q: "Um job noturno de backfill roda em serverless em modo performance-optimized e precisa terminar até as 6h; ele leva 40 minutos. O FinOps pede para reduzir custo. O que mudar e qual o trade-off?"
    a: "Mudar para **performance mode standard**: consome menos DBUs (o preço por DBU é o mesmo), com inicialização típica de **4–6 minutos**. Como o job tem folga até as 6h, a latência extra é aceitável. Para jobs com SLA apertado, disparados por arquivo/tabela, ou interativos, manter performance-optimized."
  - q: "Uma task de notebook que faz `toPandas()` de um resultado intermediário grande falha por memória em serverless. Quais opções avaliar, em ordem?"
    a: "1º evitar trazer dados ao driver (manter em Spark, agregar antes, escrever em tabela). 2º se a lógica exige pandas em memória, usar a opção **high memory** do ambiente do notebook (Public Preview; somente notebook tasks). 3º se ainda não bastar ou exigir configuração específica, usar compute clássico com instâncias de memória maior."
---

## Opções de compute para workloads de engenharia

| Opção | O que é | Quando usar |
|---|---|---|
| **Serverless (jobs, notebooks, pipelines)** | Compute gerenciado pela Databricks; inicialização rápida, sem gestão de cluster | Padrão recomendado para a maioria dos jobs e pipelines |
| **Job compute clássico** | Cluster criado para o run e encerrado ao final | Requisitos não suportados no serverless (init scripts, configs Spark arbitrárias, bibliotecas específicas, GPUs específicas, rede customizada) |
| **All-purpose (interativo)** | Cluster compartilhado para desenvolvimento | Desenvolvimento; **evitar** para jobs de produção (custo maior por DBU, contenção) |
| **SQL warehouse (serverless/pro/classic)** | Compute para Databricks SQL | SQL tasks, dashboards, BI, alerts |

## Serverless para jobs — fatos verificados (06/12/2026)

| Recurso | Comportamento |
|---|---|
| **Performance mode** | *Performance optimized* (padrão em jobs e pipelines): pool aquecido, início geralmente < 1 min, **mais DBUs**. *Standard*: início típico de **4–6 min**, **menos DBUs**; mesmo preço por DBU. Refreshes agendados de MV/ST usam standard por padrão. |
| Configurar | UI: desligar *Performance optimized* no painel do job · API: `performance_target: "STANDARD"` · Bundles: `performance_target: STANDARD` (CLI ≥ 0.241.0) |
| **Auto-optimization** | Otimiza o compute e **retenta tasks com falha**; ligada por padrão e recomendada. Desmarque *"Enable serverless auto-optimization (may include additional retries)"* em tasks que devem executar **no máximo uma vez** (não idempotentes). |
| **High memory** | Notebook tasks podem usar memória maior (campo *Memory* no painel Environment). **Public Preview; apenas notebook tasks.** |
| **Ambiente / dependências** | `environment_version` (recomendado fixar) + `dependencies`; cada task referencia `environment_key` |
| **Limitações** | Sem init scripts e sem compute policies; apenas parâmetros Spark específicos são permitidos (em nível de sessão); não instalar PySpark; arquitetura de CPU não garantida |

:::compare Performance optimized vs Standard (serverless)
| Critério | Performance optimized | Standard |
|---|---|---|
| Início | Geralmente < 1 min | 4–6 min |
| Consumo | Mais DBUs | Menos DBUs |
| Preço por DBU | Igual | Igual |
| Indicado para | Interativo, SLAs apertados, triggers de arquivo/tabela, jobs frequentes | Batch noturno/horário com folga, backfills, cargas únicas, refreshes agendados |
:::

## Compute clássico: boas práticas

- **Job clusters** para produção (isolamento e custo menor que all-purpose).
- **Access mode**: *Standard* (antes "Shared"; multiusuário com isolamento, compatível com Unity Catalog) ou *Dedicated* (antes "Single user"; um usuário/grupo; necessário para alguns recursos). Escolha o que suporta os recursos usados (ex.: RDD APIs, ML específicas).
- **Databricks Runtime LTS** para estabilidade; **Photon** para SQL/DataFrame intensivos.
- **Autoscaling** para cargas variáveis; desligar para streaming com carga estável (ou usar autoscaling otimizado de pipelines).
- **Tipos de instância**: memory-optimized para joins/agregações com estado grande ou pandas; compute-optimized para transformações CPU-bound; storage-optimized (SSD local) favorece **disk cache**.
- **Pools** reduzem tempo de início em compute clássico.
- **Cluster policies** padronizam e limitam configurações (custo, tags, runtime).
- Prefira **menos workers maiores** para shuffles pesados (menos tráfego de rede) e **mais workers menores** para paralelismo de I/O — valide no Spark UI.

## Monitorar o compute

- **Métricas do compute** (UI): CPU, memória, rede, uso por worker.
- **Spark UI**: stages com spill, GC alto, tasks lentas (skew).
- **System tables**: `system.compute.clusters`, `system.compute.node_timeline` (utilização por nó), `system.billing.usage` (custo) — ver [D4](#/topic/d4-system-tables).

:::exam Foco na certificação
- "Reduzir custo de job batch sem SLA apertado em serverless" → **performance mode standard**.
- "Task não idempotente executou duas vezes em serverless" → desabilitar **auto-optimization** (retries) nessa task.
- "Notebook task precisa de mais memória em serverless" → **high memory** (só notebook tasks).
- "Precisa de init script" → **não** suportado em serverless → compute clássico.
:::
