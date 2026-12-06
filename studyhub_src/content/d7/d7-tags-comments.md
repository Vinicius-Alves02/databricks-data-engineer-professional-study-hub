---
id: d7-tags-comments
title: "Tags e comentários para descoberta (discoverability)"
subtitle: "COMMENT, tags (inclusive governed tags), descrições geradas por IA, information_schema e busca no Catalog Explorer."
domain: 7
order: 10
objectives: ["7.1"]
course: ["Managing Comments"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Unity Catalog, Databricks SQL]
priority: "Média"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Apply tags to Unity Catalog securable objects", "https://docs.databricks.com/aws/en/database-objects/tags"]
  - ["Add comments to data and AI assets", "https://docs.databricks.com/aws/en/comments/"]
  - ["Governed tags", "https://docs.databricks.com/aws/en/admin/governed-tags/"]
related: [d6-abac, d7-inheritance, d4-system-tables]
reflect:
  - q: "Qual a diferença prática entre uma tag livre e uma governed tag?"
    a: "Tag livre: qualquer usuário com permissão no objeto atribui qualquer chave/valor — útil para organização, mas inconsistente. **Governed tag**: definida no nível da conta com valores permitidos e controle de **quem pode atribuí-la** (`ASSIGN`); por isso é confiável o bastante para dirigir **políticas ABAC** e relatórios de governança."
---

## Comentários

```sql title="Comentários em tabela e coluna" kind="exec" env="Databricks SQL (Unity Catalog)"
COMMENT ON TABLE main.sales.orders IS 'Pedidos confirmados (silver). Grão: 1 linha por pedido.';
ALTER TABLE main.sales.orders ALTER COLUMN amount COMMENT 'Valor total em BRL, com impostos';

CREATE TABLE main.sales.daily (dt DATE COMMENT 'Data do pedido', revenue DECIMAL(18,2))
COMMENT 'Receita diária (gold)';
```

O Catalog Explorer pode **sugerir descrições geradas por IA** para tabelas e colunas, que o owner revisa e aceita. Comentários alimentam a busca e o assistente.

## Tags

```sql title="Tags em objetos e colunas" kind="exec" env="Databricks SQL (Unity Catalog)"
ALTER TABLE  main.sales.orders SET TAGS ('domain' = 'sales', 'tier' = 'gold');
ALTER TABLE  main.sales.orders ALTER COLUMN email SET TAGS ('pii' = 'email');
ALTER SCHEMA main.sales SET TAGS ('owner_team' = 'revenue-eng');
ALTER TABLE  main.sales.orders UNSET TAGS ('tier');

-- descobrir pelo information_schema
SELECT catalog_name, schema_name, table_name, column_name, tag_value
FROM main.information_schema.column_tags
WHERE tag_name = 'pii';
```

| Recurso | Uso |
|---|---|
| Tags livres | Organização (domínio, time, ambiente, custo) |
| **Governed tags** | Valores controlados; base para **ABAC**; atribuição restrita |
| `information_schema.*_tags` | Consultar tags (catalog/schema/table/column/volume) |
| Catalog Explorer / busca | Encontrar ativos por nome, comentário, tag |
| Tags de compute/jobs | Atribuição de custo em `system.billing.usage.custom_tags` (são outra coisa: tags de recursos de workspace) |

:::tip Convenções
Defina um padrão (ex.: `domain`, `owner_team`, `sensitivity`, `tier`) e automatize a aplicação nos pipelines/bundles; faça checks periódicos de tabelas sem comentário ou sem owner.
:::

:::exam Foco na certificação
- Sintaxe `COMMENT ON` / `ALTER … SET TAGS`, e tags em colunas.
- Governed tags ↔ ABAC; tags ↔ descoberta e custo.
:::
