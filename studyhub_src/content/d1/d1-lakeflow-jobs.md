---
id: d1-lakeflow-jobs
title: "Lakeflow Jobs: automação de ETL, If/Else e For Each"
subtitle: "Tasks, DAG, dependências condicionais, parâmetros, task values, triggers, retries e criação via UI, API e CLI."
domain: 1
order: 80
objectives: ["1.5", "1.9"]
course: ["Lakeflow Jobs", "Advanced Jobs Configurations", "Orchestrating Lakeflow Pipelines"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Jobs, REST API, Databricks CLI, Declarative Automation Bundles]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Lakeflow Jobs", "https://docs.databricks.com/aws/en/jobs/"]
  - ["If/else condition task", "https://docs.databricks.com/aws/en/jobs/if-else"]
  - ["For each task", "https://docs.databricks.com/aws/en/jobs/for-each"]
  - ["Run if dependencies", "https://docs.databricks.com/aws/en/jobs/run-if"]
  - ["Dynamic value references", "https://docs.databricks.com/aws/en/jobs/dynamic-value-references"]
  - ["Task values", "https://docs.databricks.com/aws/en/jobs/task-values"]
  - ["Jobs REST API", "https://docs.databricks.com/api/workspace/jobs"]
related: [d8-repair-runs, d4-jobs-monitoring, d1-compute, d8-bundles-deploy, d1-lakeflow-pipelines]
reflect:
  - q: "Você precisa processar 30 tabelas de origem com o mesmo notebook parametrizado, no máximo 5 em paralelo, e só depois rodar uma task de consolidação — mesmo que algumas tabelas falhem, a consolidação deve rodar para as que deram certo. Como modelar?"
    a: "Uma task **For each** com *inputs* = lista das 30 tabelas (JSON, job parameter ou task value de uma task anterior), **concurrency = 5**, e a task aninhada sendo o notebook com `{{input}}`. A task de consolidação depende do For each com **Run if = All done** (ou *At least one succeeded*) para rodar mesmo com falhas parciais. Depois, *repair run* reexecuta só as iterações/tasks que falharam."
  - q: "Qual a diferença entre um job parameter e um task value?"
    a: "**Job parameter** é definido no job (ou sobrescrito no run/repair) e é visível a todas as tasks via `{{job.parameters.nome}}`. **Task value** é produzido **em tempo de execução** por uma task (`dbutils.jobs.taskValues.set`) e consumido por tasks a jusante (`{{tasks.<task>.values.<chave>}}` ou `taskValues.get`). Um é configuração; o outro é dado gerado durante o run."
---

## O que é

**Lakeflow Jobs** (antes *Databricks Workflows*) é o orquestrador da Databricks: um **job** é um DAG de **tasks** (notebook, Python script, Python wheel, SQL, pipeline, dbt, JAR, *Run Job*, If/Else, For each, entre outras), com agendamento/triggers, parâmetros, compute, notificações, retries e histórico de runs.

:::diagram DAG de job com If/Else, For each e Run if
<svg viewBox="0 0 760 260" role="img" aria-label="DAG de job">
<defs><marker id="ah-job" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="100" width="120" height="50" rx="8" class="bx-b"/><text x="70" y="122" text-anchor="middle" class="t-b">ingest</text><text x="70" y="139" text-anchor="middle" class="t-s">pipeline task</text>
<rect x="170" y="100" width="130" height="50" rx="8" class="bx"/><text x="235" y="122" text-anchor="middle" class="t-b">check_rows</text><text x="235" y="139" text-anchor="middle" class="t-s">notebook → task value</text>
<path d="M370 95 L420 125 L370 155 L320 125 Z" class="bx-y"/><text x="370" y="129" text-anchor="middle" class="t-s">If/Else</text>
<rect x="450" y="40" width="150" height="50" rx="8" class="bx-g"/><text x="525" y="62" text-anchor="middle" class="t-b">for_each_table</text><text x="525" y="79" text-anchor="middle" class="t-s">concurrency 5</text>
<rect x="450" y="165" width="150" height="50" rx="8" class="bx-a"/><text x="525" y="187" text-anchor="middle" class="t-b">notify_empty</text><text x="525" y="204" text-anchor="middle" class="t-s">ramo false</text>
<rect x="630" y="40" width="120" height="50" rx="8" class="bx"/><text x="690" y="62" text-anchor="middle" class="t-b">consolidate</text><text x="690" y="79" text-anchor="middle" class="t-s">Run if: All done</text>
<path d="M130 125 L170 125" class="ln" marker-end="url(#ah-job)"/><path d="M300 125 L320 125" class="ln" marker-end="url(#ah-job)"/>
<path d="M410 115 L450 70" class="ln-g" marker-end="url(#ah-job)"/><text x="418" y="88" class="t-s">true</text>
<path d="M410 135 L450 185" class="ln-r" marker-end="url(#ah-job)"/><text x="418" y="172" class="t-s">false</text>
<path d="M600 65 L630 65" class="ln" marker-end="url(#ah-job)"/>
</svg>
:::

## Dependências e "Run if"

Por padrão uma task roda quando **todas** as dependências tiveram sucesso. "Run if dependencies" muda isso:

| Opção | Roda quando… | Senão |
|---|---|---|
| **All succeeded** (padrão) | Todas as dependências executaram com sucesso | `Upstream failed` |
| **At least one succeeded** | Ao menos uma teve sucesso | `Upstream failed` |
| **None failed** | Nenhuma falhou e ao menos uma executou | `Upstream failed` |
| **All done** | Todas terminaram, qualquer resultado | — |
| **At least one failed** | Ao menos uma falhou | `Excluded` (pulada) |
| **All failed** | Todas falharam | `Excluded` (pulada) |

*At least one failed* / *All failed* são úteis para tasks de **compensação/limpeza/alerta**.

## If/Else condition task

- Compara dois operandos com `==`, `!=` (comparação como **string**) ou `>`, `>=`, `<`, `<=` (comparação **numérica**).
- Operandos podem ser literais ou **referências dinâmicas**: job/task parameters ou task values (numéricos, string ou booleanos).
- Resultado `true`/`false`; tasks dependentes escolhem o ramo (`check (true)` ou `check (false)`).

```python title="Task 'check_rows' publica um task value" kind="exec" env="Notebook em Lakeflow Job"
n = spark.table("main.sales.orders_bronze").filter("ingest_date = current_date()").count()
dbutils.jobs.taskValues.set(key="new_rows", value=n)
```

```yaml title="If/Else em um bundle (resources/*.yml)" kind="cfg" env="Declarative Automation Bundles"
- task_key: has_data
  depends_on: [{ task_key: check_rows }]
  condition_task:
    op: GREATER_THAN
    left: "{{tasks.check_rows.values.new_rows}}"
    right: "0"
- task_key: for_each_table
  depends_on: [{ task_key: has_data, outcome: "true" }]
  # ...
- task_key: notify_empty
  depends_on: [{ task_key: has_data, outcome: "false" }]
  # ...
```

## For each task

- Executa uma **task aninhada** uma vez por elemento de um array de entradas, opcionalmente em paralelo.
- **Inputs**: array JSON literal (ex.: `[{"table":"sales"},{"table":"orders"}]`), **task value** de task anterior ou **job parameter**.
- Na task aninhada: `{{input}}` (valor) ou `{{input.<chave>}}` (campo de objeto).
- **Concurrency**: nº de iterações em paralelo (padrão **1**).
- Limites documentados: campo *Inputs* até 5.000 caracteres; task value referenciado até 48 KB; job parameter até 10.000 caracteres. Para listas maiores, use uma tabela/arquivo de configuração.
- **Não** é permitido aninhar um For each dentro de outro.

```yaml title="For each em bundle" kind="cfg" env="Declarative Automation Bundles"
- task_key: for_each_table
  for_each_task:
    inputs: '[{"table":"sales"},{"table":"orders"},{"table":"returns"}]'
    concurrency: 2
    task:
      task_key: load_one_table
      notebook_task:
        notebook_path: ../src/notebooks/load_table.ipynb
        base_parameters:
          table: "{{input.table}}"
```

## Parâmetros e referências dinâmicas

| Referência | Significado |
|---|---|
| `{{job.parameters.<nome>}}` | Parâmetro do job (sobrescrevível em *Run now with different parameters* e em *repair*) |
| `{{job.id}}`, `{{job.run_id}}`, `{{job.repair_count}}` | Identificação do job/run |
| `{{job.start_time.iso_date}}` | Data de início (UTC) |
| `{{job.trigger.type}}`, `{{job.trigger.file_arrival.location}}` | Informações do trigger |
| `{{task.name}}`, `{{task.run_id}}`, `{{task.execution_count}}` | Task corrente |
| `{{tasks.<t>.values.<k>}}` | Task value produzido pela task `t` |
| `{{tasks.<t>.result_state}}` | `success`, `failed`, `excluded`, `canceled`, `timedout`, `upstream_failed`… |
| `{{tasks.<t>.output.first_row.<col>}}` | Saída de SQL task (até 1.000 linhas / 48 KB, retida por 7 dias) |
| `{{workspace.id}}`, `{{workspace.url}}` | Workspace |

:::info Job parameters vs. task parameters
Desde a introdução de **job parameters**, eles são propagados para todas as tasks e têm precedência sobre `base_parameters` de mesmo nome. Em notebooks, leia com `dbutils.widgets.get("nome")`.
:::

## Triggers e agendamento

| Trigger | Uso |
|---|---|
| **Scheduled** (cron / intervalo) | Execução periódica |
| **File arrival** | Dispara quando chegam arquivos em um local monitorado (UC volume/external location) |
| **Table update** | Dispara quando tabelas monitoradas são atualizadas |
| **Continuous** | Mantém sempre um run ativo (novo run ao terminar o anterior) |
| Manual / API (`run-now`) | Sob demanda ou orquestração externa |

## Confiabilidade: retries, timeouts, concorrência

- **Retries por task**: nº de tentativas, intervalo, *retry on timeout*. Em **serverless**, a *auto-optimization* (ligada por padrão) pode adicionar retries — desative-a em tasks **não idempotentes** que devem rodar no máximo uma vez.
- **Timeout** por task e por job; **thresholds** de duração e de backlog de streaming geram alertas.
- **Max concurrent runs** do job (padrão 1): evita runs sobrepostos.
- **Queueing**: runs que excedem a concorrência entram em fila em vez de serem pulados.
- **Notificações**: e-mail, webhooks e destinos (Slack, Teams, PagerDuty) para start, success, failure, duration warning, streaming backlog ([D4](#/topic/d4-jobs-monitoring)).

## Criar e executar: UI, API e CLI

```bash title="Databricks CLI" kind="exec" env="Databricks CLI (v0.2xx) autenticado"
# criar a partir de uma especificação JSON (mesmo formato da Jobs API)
databricks jobs create --json @job.json
# executar agora, com override de job parameter
databricks jobs run-now 123456 --json '{"job_parameters": {"run_date": "2026-12-01"}}'
# acompanhar
databricks jobs get-run 987654321
databricks jobs list-runs --job-id 123456
```

```bash title="REST API (Jobs API 2.2)" kind="illus" env="Token/OAuth com permissão no job"
curl -s -X POST "$DATABRICKS_HOST/api/2.2/jobs/run-now" \
  -H "Authorization: Bearer $DATABRICKS_TOKEN" \
  -d '{"job_id": 123456, "job_parameters": {"run_date": "2026-12-01"}}'
```

:::tip Boa prática: jobs como código
Em produção, defina jobs em **Declarative Automation Bundles** (YAML versionado) e implante por CI/CD; evite editar o job de produção na UI (cria *drift*). Ver [Deploy com bundles](#/topic/d8-bundles-deploy).
:::

:::compare Lakeflow Jobs vs Lakeflow pipelines
| Critério | Jobs | Pipelines declarativos |
|---|---|---|
| Unidade | Task (código arbitrário) | Dataset/flow (query) |
| Dependências | Declaradas explicitamente (DAG) | Inferidas das queries |
| Incrementalidade | Responsabilidade do código | Nativa (ST/MV) |
| Controle de fluxo | If/Else, For each, Run if, Run Job | Não (é um grafo de dados) |
| Uso conjunto | Pipeline task dentro de um job | — |
:::

:::exam Foco na certificação
- **If/Else**: `==`/`!=` comparam strings; `>`, `<`… numéricos. Ramo escolhido por `outcome`.
- **For each**: concorrência padrão 1; sem For each aninhado; `{{input}}`.
- **Run if** para tasks de limpeza/alerta (*At least one failed*, *All done*).
- Auto-optimization do serverless pode **retentar**: desligue para cargas não idempotentes.
:::
