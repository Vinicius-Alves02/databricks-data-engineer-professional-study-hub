---
id: d6-least-privilege
title: "Menor privilégio no Unity Catalog e no workspace"
subtitle: "Modelo de objetos securables, privilégios essenciais, ownership, grupos, service principals e ACLs de workspace."
domain: 6
order: 10
objectives: ["6.1"]
course: ["Unity Catalog", "Fine-Grained Access Control"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Unity Catalog, Databricks SQL]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Manage privileges in Unity Catalog", "https://docs.databricks.com/aws/en/data-governance/unity-catalog/manage-privileges/"]
  - ["Unity Catalog privileges and securable objects", "https://docs.databricks.com/aws/en/data-governance/unity-catalog/manage-privileges/privileges"]
  - ["Access control lists (workspace objects)", "https://docs.databricks.com/aws/en/security/auth/access-control/"]
related: [d7-inheritance, d6-abac, ref-platform, d8-bundles-deploy]
reflect:
  - q: "Um time de BI precisa apenas ler as tabelas gold do schema main.sales. Quais GRANTs mínimos são necessários?"
    a: "`USE CATALOG` em `main`, `USE SCHEMA` em `main.sales` e `SELECT` nas tabelas (ou no schema, se todas as tabelas futuras também devem ser legíveis). Concedidos a um **grupo** (ex.: `bi_readers`), nunca a usuários individuais. Para consultar via SQL warehouse, também precisam de permissão **CAN USE** no warehouse (ACL de workspace)."
---

## Dois planos de permissão

| Plano | Objetos | Como controla |
|---|---|---|
| **Unity Catalog** (dados e IA) | metastore, catalog, schema, table, view, volume, function, model, connection, external location, storage credential, share… | `GRANT`/`REVOKE`, ownership, row filters/column masks, ABAC |
| **Workspace** (ativos operacionais) | notebooks, pastas, Git folders, jobs, pipelines, clusters, SQL warehouses, dashboards, alertas | **ACLs** (`CAN VIEW`, `CAN RUN`, `CAN EDIT`, `CAN MANAGE`, `CAN USE`, `IS OWNER`…) |

## Privilégios essenciais (UC)

| Privilégio | Para quê |
|---|---|
| `USE CATALOG` / `USE SCHEMA` | **Atravessar** o namespace — pré-requisito para acessar qualquer objeto filho |
| `SELECT` / `MODIFY` | Ler / escrever (INSERT, UPDATE, DELETE, MERGE) em tabelas |
| `CREATE TABLE`, `CREATE SCHEMA`, `CREATE FUNCTION`, `CREATE VOLUME`… | Criar objetos filhos |
| `READ VOLUME` / `WRITE VOLUME` | Arquivos em volumes |
| `EXECUTE` | Executar funções/UDFs e modelos |
| `BROWSE` | Ver metadados (descoberta) sem ler dados |
| `MANAGE` | Gerenciar privilégios e objeto sem ser owner |
| `ALL PRIVILEGES` | Todos os aplicáveis — **evite** fora de casos administrativos |

```sql title="Leitura mínima para um grupo de BI" kind="exec" env="Databricks SQL (Unity Catalog)"
GRANT USE CATALOG ON CATALOG main TO `bi_readers`;
GRANT USE SCHEMA  ON SCHEMA  main.sales TO `bi_readers`;
GRANT SELECT      ON SCHEMA  main.sales TO `bi_readers`;   -- herdado por tabelas atuais e futuras

SHOW GRANTS `bi_readers` ON SCHEMA main.sales;
```

## Boas práticas

- Conceda a **grupos** (sincronizados do IdP), não a usuários.
- Jobs de produção rodam como **service principal** (`run_as`), com privilégios só do que escrevem/lêem.
- **Ownership**: o owner tem controle total; transfira objetos de produção para um grupo ou SP (`ALTER ... OWNER TO`).
- Separe catálogos por ambiente (`dev`, `prod`) e use **workspace-catalog binding** para restringir quais workspaces veem um catálogo.
- Prefira conceder no nível mais alto **que faça sentido** (schema) para reduzir sprawl, mas sem abrir mais do que o necessário (catálogo inteiro raramente).
- Revise com `SHOW GRANTS`, `information_schema.*_privileges` e `system.access.audit`.

:::exam Foco na certificação
- Acesso a uma tabela exige `USE CATALOG` + `USE SCHEMA` + `SELECT`.
- Diferenciar ACLs de workspace (jobs, clusters, warehouses) de privilégios UC (dados).
- Service principals para produção; grupos para pessoas.
:::
