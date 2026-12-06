---
id: d2-sharing
title: "OpenSharing (D2D e Databricks-to-Open) e Clean Rooms"
subtitle: "Compartilhar dados sem copiar, governar shares e recipients, e colaborar com privacidade em clean rooms."
domain: 2
order: 50
objectives: ["2.4"]
course: ["Delta Sharing", "OpenSharing", "Databricks Clean Rooms"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [OpenSharing, Unity Catalog, Clean Rooms]
priority: "Muito alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["What is OpenSharing?", "https://docs.databricks.com/aws/en/opensharing/"]
  - ["Delta Sharing → OpenSharing: what changed (blog oficial)", "https://databricks.com/blog/delta-sharing-opensharing-what-changed-whats-next"]
  - ["What is Databricks Clean Rooms?", "https://docs.databricks.com/aws/en/clean-rooms/"]
  - ["CREATE SHARE / ALTER SHARE", "https://docs.databricks.com/aws/en/sql/language-manual/sql-ref-syntax-ddl-create-share"]
related: [d2-federation, d6-least-privilege, d7-inheritance]
reflect:
  - q: "Um parceiro sem Databricks precisa ler diariamente uma tabela de vendas agregadas, e outro parceiro, que usa Databricks, quer também receber um notebook e um volume. Que modos de compartilhamento você usaria para cada um?"
    a: "Parceiro sem Databricks: **Databricks-to-Open (open sharing)** com recipient autenticado por token *bearer* ou OIDC federation, lendo via conector/cliente compatível (pandas, Spark, Power BI…). Parceiro Databricks: **Databricks-to-Databricks**, recipient identificado pelo *sharing identifier* do metastore dele; D2D suporta também notebooks, volumes, modelos e agent skills, sem token."
  - q: "Quando uma Clean Room é preferível a simplesmente compartilhar uma tabela?"
    a: "Quando nenhuma das partes pode ver os dados brutos da outra, mas ambas querem um resultado conjunto (ex.: sobreposição de clientes). Na clean room, colaboradores veem só schemas; notebooks precisam de aprovação dos demais e rodam no ambiente isolado; somente as saídas aprovadas são entregues."
---

:::legacy Nomenclatura (conferida em 06/12/2026)
**OpenSharing** é a evolução do **Delta Sharing** (anúncio em 10/06/2026, projeto na Linux Foundation AI & Data). É **aditivo e compatível**: clientes Delta Sharing continuam funcionando; o fluxo *Create Share → Create Recipient → Grant* permanece. Amplia os ativos (volumes, modelos, agent skills) e o acesso via clientes Iceberg REST. Questões antigas dirão "Delta Sharing".
:::

## Conceitos

| Objeto | Definição |
|---|---|
| **Share** | Coleção **somente leitura** de ativos (tabelas, partições, views, volumes, notebooks, modelos…) que o provider compartilha |
| **Provider** | Quem compartilha |
| **Recipient** | Quem recebe (com identidade e credenciais próprias) |
| **Zero-copy** | O provider não move dados; o servidor emite **credenciais temporárias e com escopo** e fica fora do caminho dos dados |

## Modos

:::compare Databricks-to-Databricks vs Databricks-to-Open
| Critério | D2D | Databricks-to-Open (open sharing) |
|---|---|---|
| Destinatário | Workspace Databricks com Unity Catalog | Qualquer usuário/plataforma |
| Identificação | *Sharing identifier* do metastore do recipient | Token *bearer* (arquivo de credencial / link de ativação) ou **OIDC federation** |
| Ativos | Tabelas, views, volumes, **notebooks**, modelos, agent skills | Principalmente dados tabulares (conforme cliente) |
| Consumo | Recipient monta um **catálogo** a partir do share e governa no próprio UC | Conectores: Spark, pandas, Power BI, Tableau, clientes Iceberg… |
| Gestão de credenciais | Sem tokens | Rotação/expiração de tokens (ou OIDC) |
:::

```sql title="Provider: criar share, adicionar ativos, conceder" kind="exec" env="Databricks SQL / DBR com Unity Catalog; privilégios CREATE SHARE/RECIPIENT"
CREATE SHARE IF NOT EXISTS sales_share COMMENT 'Vendas agregadas para parceiros';
ALTER SHARE sales_share ADD TABLE main.sales.daily_revenue WITH HISTORY;   -- permite time travel/CDF no consumidor
ALTER SHARE sales_share ADD SCHEMA main.sales_public;                      -- schema inteiro (objetos atuais e futuros)

-- D2D: recipient identificado pelo sharing identifier do metastore dele
CREATE RECIPIENT partner_dbx USING ID 'aws:us-east-1:<uuid-do-metastore>';
-- Open: gera link de ativação/credencial
CREATE RECIPIENT partner_open COMMENT 'Parceiro sem Databricks';

GRANT SELECT ON SHARE sales_share TO RECIPIENT partner_dbx;
GRANT SELECT ON SHARE sales_share TO RECIPIENT partner_open;
```

```sql title="Recipient D2D: montar o share como catálogo" kind="exec" env="Workspace do recipient (Unity Catalog)"
SHOW SHARES IN PROVIDER acme_provider;
CREATE CATALOG acme_sales USING SHARE acme_provider.sales_share;
GRANT USE CATALOG, USE SCHEMA, SELECT ON CATALOG acme_sales TO `analysts`;
```

:::tip Governança
- Compartilhe **views**/subconjuntos e partições em vez de tabelas inteiras quando possível.
- Recipients podem ter **propriedades** usadas em filtros dinâmicos de views/partições compartilhadas.
- Auditoria das ações de sharing em `system.access.audit`.
- Tabelas recebidas via sharing **não** recebem Predictive Optimization no lado do recipient.
:::

## Clean Rooms

Ambiente colaborativo **isolado** (Databricks) para análise conjunta sem expor dados brutos (doc conferida em 06/12/2026):

| Aspecto | Detalhe |
|---|---|
| Base | OpenSharing + compute serverless |
| Colaboradores | Até **10** por clean room; todos precisam de Databricks com Unity Catalog, serverless e OpenSharing habilitados |
| Ativos | Tabelas (Delta ou Iceberg gerenciada), views, volumes, notebooks |
| Visibilidade | Colaboradores **não veem os dados** uns dos outros — só nomes e tipos de colunas |
| Execução | Modelo *no-trust*: todo notebook precisa ser **aprovado** pelos outros colaboradores; só a versão mais recente roda |
| Saídas | Notebooks aprovados gravam **output tables** somente leitura no metastore de um colaborador, retidas por **30 dias** |
| Multi-cloud | Clean room central na cloud/região escolhida pelo criador |

:::compare OpenSharing vs Lakehouse Federation vs Clean Rooms
| Critério | OpenSharing | Lakehouse Federation | Clean Rooms |
|---|---|---|---|
| Objetivo | Dar acesso a **seus** dados a terceiros | Consultar dados em **sistemas externos** a partir da Databricks | Computação conjunta sem expor dados brutos |
| Direção | Provider → recipient | Databricks → fonte externa | Entre colaboradores |
| Cópia de dados | Não (zero-copy) | Não (pushdown / leitura) | Não para dados brutos; saídas aprovadas |
| Quem processa | O consumidor, no compute dele | Databricks (e a fonte, via pushdown) | Compute isolado da clean room |
| Visibilidade dos dados | Recipient vê o que foi compartilhado | Usuários com grants no foreign catalog | Ninguém vê os dados brutos do outro |
| Caso típico | Parceiros, subsidiárias, marketplace | Relatórios sobre banco operacional, migração | Marketing conjunto, sobreposição de clientes |
:::

:::exam Foco na certificação
- D2D usa **sharing identifier**; open sharing usa **token** (ou OIDC).
- Share = somente leitura; o recipient governa o acesso local (catálogo do share).
- Clean room: até 10 colaboradores, notebooks **aprovados**, saídas retidas por 30 dias.
:::
