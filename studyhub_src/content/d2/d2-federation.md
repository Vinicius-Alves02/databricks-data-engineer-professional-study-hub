---
id: d2-federation
title: "Lakehouse Federation: conexões, foreign catalogs e credenciais"
subtitle: "Query federation vs catalog federation, sintaxe SQL, privilégios e trade-offs frente a ingestão e compartilhamento."
domain: 2
order: 60
objectives: ["2.5"]
course: ["Lakehouse Federation", "Lakehouse Federation SQL Syntax"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Lakehouse Federation, Unity Catalog]
priority: "Muito alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["What is Lakehouse Federation?", "https://docs.databricks.com/aws/en/query-federation/"]
  - ["CREATE CONNECTION", "https://docs.databricks.com/aws/en/sql/language-manual/sql-ref-syntax-ddl-create-connection"]
  - ["CREATE FOREIGN CATALOG", "https://docs.databricks.com/aws/en/sql/language-manual/sql-ref-syntax-ddl-create-foreign-catalog"]
  - ["Manage connections for Lakehouse Federation", "https://docs.databricks.com/aws/en/query-federation/connections"]
related: [d2-lakeflow-connect, d2-sharing, d6-least-privilege]
reflect:
  - q: "Por que as credenciais do banco externo ficam na connection e não com cada usuário? Que implicação isso tem para governança?"
    a: "A connection é um objeto securable do Unity Catalog que guarda **uma** credencial de serviço; os usuários nunca a veem. O acesso de cada usuário é controlado por **grants do UC** no foreign catalog (USE CATALOG, USE SCHEMA, SELECT). Implicação: a credencial precisa de privilégios mínimos na origem, e o UC passa a ser o ponto de controle e auditoria (lineage e audit logs); quem tem `USE CONNECTION` pode criar foreign catalogs com ela, então esse privilégio deve ser restrito."
---

## O que é

**Lakehouse Federation** (*Databricks*) dá **acesso governado e somente leitura** a dados externos por meio de **foreign catalogs** no Unity Catalog, sem copiar os dados.

| Tipo | Como funciona | Fontes (doc 06/12/2026) | Uso |
|---|---|---|---|
| **Query federation** | Query empurrada (**pushdown**) ao banco externo via JDBC | MySQL, PostgreSQL, SQL Server, Oracle, Teradata, Redshift, Snowflake, Synapse, BigQuery, Salesforce Data 360, Databricks | Relatórios ad hoc, POCs, acesso a dados operacionais |
| **Catalog federation** | Lê direto do object storage com compute Databricks, usando metadados do catálogo externo | Hive metastore (legado/externo), AWS Glue, Snowflake, Salesforce Data 360, Palantir Foundry, Workday Data Connect | Migração incremental, ambientes híbridos — mais barato e performático que query federation |

## Sintaxe

```sql title="Connection + foreign catalog (query federation PostgreSQL)" kind="exec" env="Databricks SQL / DBR com Unity Catalog; privilégios: CREATE CONNECTION e CREATE FOREIGN CATALOG"
-- 1) Connection: guarda host e credenciais (use secrets, nunca texto puro)
CREATE CONNECTION pg_sales TYPE postgresql
OPTIONS (
  host 'pg-prod.internal.example.com',
  port '5432',
  user secret('federation', 'pg_user'),
  password secret('federation', 'pg_password')
);

-- 2) Foreign catalog: espelha um database da origem
CREATE FOREIGN CATALOG pg_sales_cat USING CONNECTION pg_sales
OPTIONS (database 'sales');

-- 3) Governança no UC
GRANT USE CATALOG ON CATALOG pg_sales_cat TO `analysts`;
GRANT USE SCHEMA, SELECT ON SCHEMA pg_sales_cat.public TO `analysts`;

-- 4) Consulta (filtros/projeções/agregações suportadas são empurradas para o PostgreSQL)
SELECT region, sum(amount) FROM pg_sales_cat.public.orders
WHERE order_date >= '2026-11-01' GROUP BY region;
```

| Privilégio | Necessário para |
|---|---|
| `CREATE CONNECTION` (metastore) | Criar connections |
| `USE CONNECTION` (ou ownership) na connection + `CREATE FOREIGN CATALOG` (metastore) | Criar foreign catalog com a connection |
| `USE CATALOG`, `USE SCHEMA`, `SELECT` | Consultar tabelas federadas |

## Trade-offs

:::compare Ingestão (cópia) vs compartilhamento vs consulta federada
| Critério | Ingestão (Lakeflow Connect/Auto Loader) | OpenSharing | Federation |
|---|---|---|---|
| Dados copiados | Sim | Não | Não |
| Latência de dados | Depende do pipeline | Atual (versão do provider) | Atual (consulta a origem) |
| Performance em volume | Alta (dados locais, otimizados) | Alta (leitura direta do storage) | Limitada pela origem e pela rede (query federation) |
| Carga na origem | Captura de mudanças | Nenhuma no OLTP | Cada consulta atinge a origem |
| Escrita | — | Não | **Não** (somente leitura) |
| Governança | UC no destino | UC do provider + recipient | UC (grants no foreign catalog) |
| Quando usar | Analytics recorrente, alto volume, histórico | Disponibilizar dados a terceiros | Acesso exploratório, baixo volume, migração |
:::

:::warn Limitações típicas
- **Read-only**: não há escrita na origem via federation.
- Nem todas as funções/operações são empurradas; consultas complexas podem trazer muitos dados para a Databricks.
- Consultas concorrentes impactam o banco de produção — use réplicas de leitura quando possível.
- Dados federados não se beneficiam de Delta (data skipping, disk cache, time travel).
:::

:::exam Foco na certificação
- Ordem: **connection** (credenciais) → **foreign catalog** → **grants**.
- Credenciais vivem **na connection** (nível de conexão), não com os usuários.
- Doc: para volume alto e baixa latência, **Lakeflow Connect** em vez de federation.
:::
