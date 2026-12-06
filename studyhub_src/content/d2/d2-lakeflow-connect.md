---
id: d2-lakeflow-connect
title: "Lakeflow Connect: CDC de SQL Server, MySQL e PostgreSQL"
subtitle: "Conectores gerenciados de banco: connection, ingestion gateway, staging, ingestion pipeline e pré-requisitos na origem."
domain: 2
order: 40
objectives: ["2.3"]
course: []
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakeflow Connect, Lakeflow Pipelines, Unity Catalog]
priority: "Muito alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Lakeflow Connect", "https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/"]
  - ["Database connectors — CDC overview", "https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/cdc-overview/"]
  - ["Configure PostgreSQL for ingestion", "https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/postgresql-source-setup"]
  - ["Configure MySQL for ingestion", "https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/mysql-source-setup"]
  - ["SQL Server connector", "https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/sql-server-overview"]
related: [d2-cdc-incremental, d2-federation, d1-auto-cdc-scd]
reflect:
  - q: "O pipeline de ingestão do Lakeflow Connect para SQL Server rodou só uma vez por dia, mas a fatura mostra compute ligado o dia todo. Por quê?"
    a: "O **ingestion gateway** roda **continuamente** em compute clássico para capturar as mudanças antes que a origem trunque seus logs; ele é cobrado mesmo quando o pipeline de ingestão (serverless) está ocioso. O agendamento afeta só o pipeline que move dados do staging para o destino."
---

## Quando usar

Lakeflow Connect oferece **conectores gerenciados** (Databricks) para ingerir de bancos relacionais e aplicações SaaS para tabelas governadas no Unity Catalog, sem escrever código de CDC. Para bancos, o objetivo do exame cita **SQL Server, MySQL e PostgreSQL** (a doc também lista Oracle).

:::diagram Arquitetura dos conectores de banco
<svg viewBox="0 0 760 210" role="img" aria-label="Gateway, staging e pipeline de ingestão">
<defs><marker id="ah-lc" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="70" width="130" height="60" rx="8" class="bx"/><text x="75" y="96" text-anchor="middle" class="t-b">Banco origem</text><text x="75" y="114" text-anchor="middle" class="t-s">SQL Server/MySQL/PG</text>
<rect x="180" y="60" width="160" height="80" rx="8" class="bx-y"/><text x="260" y="88" text-anchor="middle" class="t-b">Ingestion gateway</text><text x="260" y="106" text-anchor="middle" class="t-s">compute clássico, contínuo</text><text x="260" y="122" text-anchor="middle" class="t-s">snapshot + change log</text>
<rect x="380" y="60" width="140" height="80" rx="8" class="bx-p"/><text x="450" y="88" text-anchor="middle" class="t-b">Staging</text><text x="450" y="106" text-anchor="middle" class="t-s">UC volume</text><text x="450" y="122" text-anchor="middle" class="t-s">purga após 30 dias</text>
<rect x="560" y="60" width="190" height="80" rx="8" class="bx-g"/><text x="655" y="88" text-anchor="middle" class="t-b">Ingestion pipeline</text><text x="655" y="106" text-anchor="middle" class="t-s">serverless, agendável</text><text x="655" y="122" text-anchor="middle" class="t-s">→ streaming tables (UC)</text>
<path d="M140 100 L180 100" class="ln" marker-end="url(#ah-lc)"/><path d="M340 100 L380 100" class="ln" marker-end="url(#ah-lc)"/><path d="M520 100 L560 100" class="ln" marker-end="url(#ah-lc)"/>
<text x="75" y="160" text-anchor="middle" class="t-s">credenciais em uma</text><text x="75" y="175" text-anchor="middle" class="t-s">UC connection</text>
</svg>
:::

| Componente | Papel (doc conferida em 06/12/2026) |
|---|---|
| **Connection** (Unity Catalog) | Objeto securable que guarda host e credenciais da origem |
| **Ingestion gateway** | Roda **continuamente** em compute **clássico** na sua VPC/VNet; extrai snapshot, change logs e metadados antes que a origem trunque os logs. **Cobrado mesmo com o pipeline ocioso** |
| **Staging** | Volume do UC criado com o gateway; desacopla captura e aplicação, ajuda na recuperação; dados purgados após **30 dias** |
| **Ingestion pipeline** | Pipeline **serverless** que aplica dados do staging nas **streaming tables** de destino; pode ser agendado |

## Pré-requisitos na origem (visão geral)

| Origem | Mecanismo de captura | Preparação típica |
|---|---|---|
| **SQL Server** | **CDC** do SQL Server ou **change tracking** (conforme tabela/versão), ou snapshot completo | Habilitar CDC/change tracking no banco e tabelas; usuário com permissões adequadas |
| **MySQL** | **Binary log** (binlog) em formato de linha | Binlog habilitado (`ROW`), retenção suficiente, usuário de replicação |
| **PostgreSQL** | **Logical replication** (replication slot + publication) | `wal_level = logical`, publicação das tabelas, usuário com privilégio de replicação |

:::warn Valide na documentação do conector
Requisitos exatos (versões suportadas, permissões, parâmetros) variam por conector e mudam com frequência. Use as páginas de *source setup* de cada conector como fonte de verdade.
:::

## Criação

Via UI (*Data ingestion*), REST API/CLI ou **Declarative Automation Bundles** (recursos de pipeline com `ingestion_definition` e gateway). Escolhas típicas: tabelas/schemas a incluir, catálogo/schema de destino, **histórico SCD Type 1 ou Type 2** para as tabelas de destino (conforme suporte do conector), agendamento do pipeline.

## Federation, Connect ou Spark JDBC?

| Necessidade | Ferramenta |
|---|---|
| Consultar dados atuais no banco, sem copiar, volume moderado | **Lakehouse Federation** |
| Replicar continuamente com CDC, alto volume, baixa latência | **Lakeflow Connect** (recomendação da doc quando performance em volume e latência importam) |
| Fonte não suportada ou necessidade de escrita | Spark data sources (JDBC) |

:::exam Foco na certificação
- Componentes: **connection → gateway (clássico, contínuo) → staging (volume) → ingestion pipeline (serverless) → streaming tables**.
- Mecanismos de origem: SQL Server CDC/change tracking, MySQL binlog, PostgreSQL logical replication.
- Federation ≠ ingestão: federação consulta remotamente, Connect copia incrementalmente.
:::
