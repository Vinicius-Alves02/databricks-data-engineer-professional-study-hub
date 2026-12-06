---
id: d6-abac
title: "ABAC com governed tags, row filters e column masks"
subtitle: "Do controle tabela a tabela (row filters/column masks) às políticas baseadas em atributos que escalam por tags."
domain: 6
order: 20
objectives: ["6.2"]
course: ["Fine-Grained Access Control", "Dynamic Views"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Unity Catalog, Databricks SQL]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["Unity Catalog attribute-based access control (ABAC)", "https://docs.databricks.com/aws/en/data-governance/unity-catalog/abac/"]
  - ["Create and manage ABAC policies", "https://docs.databricks.com/aws/en/data-governance/unity-catalog/abac/policies"]
  - ["Row filters and column masks", "https://docs.databricks.com/aws/en/data-governance/unity-catalog/filters-and-masks/"]
  - ["Governed tags", "https://docs.databricks.com/aws/en/admin/governed-tags/"]
related: [d6-least-privilege, d6-anonymization, d7-tags-comments, d7-inheritance]
reflect:
  - q: "Existem 400 tabelas com coluna de CPF espalhadas em 30 schemas. Por que ABAC é melhor que aplicar column masks tabela a tabela?"
    a: "Com ABAC, você marca as colunas com uma **governed tag** (ex.: `pii = cpf`) e cria **uma** política no catálogo que aplica a máscara a toda coluna com essa tag, para os principais definidos (com exceções). Novas tabelas ficam protegidas assim que a coluna é tagueada; não há 400 `ALTER TABLE` para manter e o risco de esquecer uma tabela cai."
---

## Row filters e column masks (por tabela)

São **UDFs SQL** associadas a uma tabela: o *row filter* retorna `BOOLEAN` (linha visível ou não); a *column mask* retorna o valor a exibir no lugar do original. Avaliadas **em tempo de consulta**, para todos os consumidores.

```sql title="Row filter e column mask manuais" kind="exec" env="Databricks SQL (Unity Catalog)"
CREATE OR REPLACE FUNCTION main.gov.region_filter(region STRING)
RETURN is_account_group_member('admins') OR region = 'BR';

CREATE OR REPLACE FUNCTION main.gov.mask_email(email STRING)
RETURN CASE WHEN is_account_group_member('pii_readers') THEN email
            ELSE concat('***@', split_part(email, '@', 2)) END;

ALTER TABLE main.sales.customers SET ROW FILTER main.gov.region_filter ON (region);
ALTER TABLE main.sales.customers ALTER COLUMN email SET MASK main.gov.mask_email;
```

## ABAC: políticas por atributos

**Attribute-Based Access Control** aplica row filters e column masks **com base em governed tags** em catálogos, schemas, tabelas e colunas. A política é criada uma vez num nível alto (catálogo/schema) e vale para todos os objetos que casam com as condições de tag — inclusive os criados depois.

| Peça | Papel |
|---|---|
| **Governed tags** | Tags com chaves/valores controlados pela conta (quem pode atribuir é governado) |
| **UDF** | Lógica do filtro ou da máscara (igual ao modelo manual) |
| **Política** (`CREATE POLICY`) | Liga UDF + condição de tag + principais (`TO … EXCEPT …`) em um escopo |

```sql title="Política de column mask por tag" kind="exec" env="Databricks SQL (UC, DBR 16.4+ / serverless)"
CREATE POLICY mask_pii_email
ON CATALOG main
COMMENT 'Mascara e-mails marcados como PII'
COLUMN MASK main.gov.mask_email
TO `account users` EXCEPT `pii_readers`
FOR TABLES
MATCH COLUMNS has_tag_value('pii', 'email') AS e
ON COLUMN e;
```

```sql title="Política de row filter por tag" kind="exec" env="Databricks SQL (UC, DBR 16.4+ / serverless)"
CREATE POLICY only_br_rows
ON SCHEMA main.sales
ROW FILTER main.gov.region_filter
TO `analysts`
FOR TABLES
WHEN has_tag_value('sensitivity', 'regional')
MATCH COLUMNS has_tag('region') AS r
USING COLUMNS (r);
```

:::warn Requisitos e limites (doc conferida em 06/12/2026)
- Compute: **serverless** ou **DBR 16.4+**.
- Criar política: `MANAGE` (ou ownership) no objeto de escopo e `EXECUTE` na UDF; as governed tags precisam estar aplicadas aos objetos-alvo.
- `WHEN` seleciona tabelas por tag (padrão `TRUE`); `MATCH COLUMNS` aceita até 6 expressões em row filters e até 3 em column masks; escopo pode ser `METASTORE`, `CATALOG`, `SCHEMA` ou `TABLE`.
- Evite políticas sobrepostas sobre a mesma coluna/tabela para os mesmos principais: o resultado é ambíguo — confira as regras de conflito na doc vigente.
:::

:::compare RBAC vs ABAC
| Critério | RBAC (GRANTs, row filters/masks por tabela) | ABAC (políticas por tag) |
|---|---|---|
| Unidade de decisão | Papel/grupo + objeto específico | Atributos (tags) do dado + grupo |
| Escala | Cresce com o nº de tabelas | Uma política cobre muitas tabelas |
| Objetos novos | Exige novo GRANT/ALTER | Protegidos ao receber a tag |
| Bom para | Permissões de acesso (SELECT, MODIFY) | Filtros e máscaras consistentes em escala |
| Combinação | Ambos coexistem: GRANT decide **se** acessa; ABAC decide **o que** vê | |
:::

:::compare Row filters vs column masks
| Critério | Row filter | Column mask |
|---|---|---|
| Atua em | Linhas | Valores de uma coluna |
| Retorno da UDF | `BOOLEAN` | Mesmo tipo da coluna |
| Exemplo | Analista só vê região BR | E-mail mascarado para não autorizados |
| Quantidade | Um por tabela | Uma por coluna |
:::

:::exam Foco na certificação
- Saber ler um `CREATE POLICY`: escopo (`ON CATALOG/SCHEMA`), tipo (`ROW FILTER`/`COLUMN MASK`), principais (`TO … EXCEPT`), condição (`has_tag_value`, `has_tag`).
- ABAC escala via governed tags; row filters/masks manuais servem para casos pontuais.
- Dynamic views são a abordagem antiga; prefira filters/masks/ABAC.
:::
