---
id: d8-bundles-deploy
title: "Implantar com Declarative Automation Bundles"
subtitle: "Estrutura de um bundle, targets, variáveis, modos development/production, comandos da CLI e boas práticas."
domain: 8
order: 30
objectives: ["8.3"]
course: ["Databricks Asset Bundles · DAB Important Commands"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Declarative Automation Bundles, Databricks CLI, Lakeflow Jobs, Lakeflow Pipelines]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["What are Declarative Automation Bundles?", "https://docs.databricks.com/aws/en/dev-tools/bundles/"]
  - ["Bundle configuration", "https://docs.databricks.com/aws/en/dev-tools/bundles/settings"]
  - ["Bundle deployment modes", "https://docs.databricks.com/aws/en/dev-tools/bundles/deployment-modes"]
  - ["Bundle commands (CLI)", "https://docs.databricks.com/aws/en/dev-tools/cli/bundle-commands"]
related: [d8-git-cicd, d1-lakeflow-jobs, d1-python-projects, d6-least-privilege]
reflect:
  - q: "Dois desenvolvedores fazem `bundle deploy -t dev` do mesmo projeto no mesmo workspace. Por que não há conflito? E o que muda em `-t prod`?"
    a: "Em **mode: development**, os recursos recebem prefixo com o nome do usuário (ex.: `[dev fulano]`), são implantados em pasta do usuário e agendamentos ficam pausados — cada dev tem sua cópia. Em **mode: production**, há validações extras (ex.: exige caminho/identidade de produção, sem prefixo, agendamentos ativos), e normalmente o deploy roda via CI com um **service principal** (`run_as`)."
---

:::legacy Nomenclatura
**Declarative Automation Bundles** é o nome atual dos antigos **Databricks Asset Bundles (DABs)**. A renomeação não quebra nada: CLI (`databricks bundle …`) e arquivo `databricks.yml` continuam iguais.
:::

## O que é

Um bundle descreve **como código** (YAML + arquivos-fonte) os recursos de um projeto — jobs, pipelines, dashboards, modelos, apps, schemas, volumes… — e os **targets** (dev, staging, prod) onde serão implantados. A CLI valida, implanta e executa de forma reprodutível.

```yaml title="databricks.yml mínimo com dois targets" kind="cfg" env="Declarative Automation Bundles"
bundle:
  name: orders

include:
  - resources/*.yml

variables:
  catalog:
    description: Catálogo de destino
    default: dev

targets:
  dev:
    mode: development
    default: true
    workspace:
      host: https://adb-1111111111111111.11.azuredatabricks.net
  prod:
    mode: production
    workspace:
      host: https://adb-2222222222222222.22.azuredatabricks.net
      root_path: /Workspace/Shared/.bundle/${bundle.name}/${bundle.target}
    variables:
      catalog: prod
    run_as:
      service_principal_name: 00000000-0000-0000-0000-000000000000
```

```yaml title="resources/orders_job.yml" kind="cfg" env="Declarative Automation Bundles"
resources:
  jobs:
    orders_daily:
      name: orders_daily
      parameters:
        - name: catalog
          default: ${var.catalog}
      tasks:
        - task_key: refresh_pipeline
          pipeline_task:
            pipeline_id: ${resources.pipelines.orders_pipeline.id}
        - task_key: publish
          depends_on: [{ task_key: refresh_pipeline }]
          notebook_task:
            notebook_path: ../src/publish.ipynb
      schedule:
        quartz_cron_expression: "0 0 6 * * ?"
        timezone_id: America/Sao_Paulo
```

## Comandos

| Comando | Faz |
|---|---|
| `databricks bundle init` | Cria projeto a partir de template |
| `databricks bundle validate -t <target>` | Valida configuração e resolve variáveis |
| `databricks bundle deploy -t <target>` | Sobe arquivos e cria/atualiza recursos |
| `databricks bundle run -t <target> <recurso>` | Executa um job/pipeline implantado |
| `databricks bundle summary` | Mostra recursos e URLs |
| `databricks bundle destroy -t <target>` | Remove recursos e arquivos do bundle |
| `databricks bundle generate` | Gera YAML a partir de recurso existente no workspace |
| `databricks bundle deployment bind` | Associa recurso existente ao bundle |

:::compare Deployment modes: development vs production
| Critério | development | production |
|---|---|---|
| Nome dos recursos | Prefixo `[dev ${workspace.current_user.short_name}]` + tag `dev` | Sem prefixo |
| Agendamentos/triggers | Pausados | Ativos |
| Pipelines | `development: true` | Modo produção |
| Outros | Runs concorrentes permitidos, lock de deploy desativado, `--cluster-id` pode sobrescrever clusters | Não permite sobrescrever clusters |
| Validações | Mínimas | Pipelines com `development: false`; branch Git igual ao do target (se definido); sem SP: caminhos não podem apontar para pasta de usuário e `run_as`/`permissions` são obrigatórios |
| Quem implanta | Desenvolvedor | CI/CD com service principal |
:::

:::compare Bundles vs deploy manual
| Critério | Bundles | Manual (UI / scripts ad hoc) |
|---|---|---|
| Reprodutibilidade | Alta (código versionado) | Baixa (drift entre ambientes) |
| Revisão | Pull request | Difícil |
| Promoção dev→prod | Mesmo código, outro target | Recriar/copiar à mão |
| Rollback | Redeploy de commit anterior | Manual |
| Quando usar manual | Protótipos e exploração | — |
:::

:::exam Foco na certificação
- Estrutura: `bundle`, `include`, `variables`, `resources`, `targets`, `run_as`.
- Ciclo `validate → deploy → run`; `destroy` para limpar.
- Modo development vs production.
:::
