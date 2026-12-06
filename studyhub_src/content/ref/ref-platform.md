---
id: ref-platform
title: "Plataforma Databricks: Unity Catalog, compute e nomes atuais"
subtitle: "Mapa rápido do namespace de três níveis, tabelas gerenciadas vs externas, volumes e tipos de compute."
section: ref
order: 4
classes: [SUPORTE, PLATAFORMA]
tech: [Unity Catalog, Serverless, Lakeflow]
priority: "Suporte transversal (todos os domínios)"
level: "Básico → intermediário"
validated: 2026-12-06
refs:
  - ["What is Unity Catalog?", "https://docs.databricks.com/aws/en/data-governance/unity-catalog/"]
  - ["Managed vs external tables", "https://docs.databricks.com/aws/en/tables/"]
  - ["What are Unity Catalog volumes?", "https://docs.databricks.com/aws/en/volumes/"]
  - ["Compute", "https://docs.databricks.com/aws/en/compute/"]
related: [d6-least-privilege, d7-inheritance, d1-compute, d5-managed-po]
reflect:
  - q: "Por que a Databricks recomenda tabelas gerenciadas do UC para novos projetos?"
    a: "Porque o UC controla storage e ciclo de vida, o que habilita **Predictive Optimization**, `CLUSTER BY AUTO`, CDF automático, cache/metadata otimizados e limpeza automática no `DROP` (com janela de recuperação via `UNDROP`). Tabelas externas fazem sentido quando outros sistemas precisam escrever diretamente no caminho ou por exigência de localização de dados."
---

## Unity Catalog em uma página

| Conceito | Detalhe |
|---|---|
| Namespace | `catalog.schema.objeto` |
| Objetos de dados | Tabelas (managed/external; Delta/Iceberg), views, MVs, streaming tables, metric views, volumes, funções, modelos |
| Acesso a storage | Storage credential + external location |
| Federação | Connections + foreign catalogs |
| Governança | Privilégios, row filters/masks, ABAC, tags, lineage, audit (system tables) |
| Volumes | Arquivos não tabulares: `/Volumes/<catalog>/<schema>/<volume>/…` (managed ou external) |

:::compare Managed vs external tables
| Critério | Managed | External |
|---|---|---|
| Local dos dados | Storage gerenciado pelo UC | `LOCATION` em external location |
| `DROP TABLE` | Remove dados (após janela de recuperação) | Remove só metadados |
| Otimizações automáticas | Predictive Optimization, `CLUSTER BY AUTO` | Não (manuais) |
| Escrita por outros motores | Via APIs/catálogo | Diretamente no caminho (com cuidado) |
:::

## Compute

| Tipo | Uso |
|---|---|
| **Serverless** (notebooks, jobs, pipelines) | Padrão recomendado; sem gerenciamento de infraestrutura |
| **SQL warehouse** (serverless/pro) | SQL, BI, dashboards, alertas |
| **Classic all-purpose** | Desenvolvimento interativo com controle de configuração |
| **Classic job compute** | Jobs com requisitos específicos (init scripts, GPUs, bibliotecas nativas) |
| Access modes | *Standard* (compartilhado, antes "shared") e *Dedicated* (antes "single user") |

## Nomes atuais

Consulte a tabela de nomenclatura na página inicial: Lakeflow Jobs (Workflows), Lakeflow pipelines (DLT), AUTO CDC (APPLY CHANGES), Declarative Automation Bundles (DABs), OpenSharing (Delta Sharing), Git folders (Repos), disk cache (Delta cache).
