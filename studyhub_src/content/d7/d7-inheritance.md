---
id: d7-inheritance
title: "Herança de permissões no Unity Catalog"
subtitle: "Privilégios descem pela hierarquia metastore → catalog → schema → objeto; ownership, MANAGE e o papel do USE."
domain: 7
order: 20
objectives: ["7.2"]
course: ["Privilege Inheritance"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Unity Catalog]
priority: "Alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Unity Catalog privileges: inheritance model", "https://docs.databricks.com/aws/en/data-governance/unity-catalog/manage-privileges/#inheritance-model"]
  - ["Manage Unity Catalog object ownership", "https://docs.databricks.com/aws/en/data-governance/unity-catalog/manage-privileges/ownership"]
related: [d6-least-privilege, d6-abac, d7-tags-comments]
reflect:
  - q: "Um grupo tem SELECT no catálogo `main`, mas recebe erro ao consultar `main.sales.orders`. Qual a causa mais provável?"
    a: "Falta **USE CATALOG** em `main` e/ou **USE SCHEMA** em `main.sales`. `SELECT` concedido no catálogo é herdado por todas as tabelas, mas os privilégios `USE` são necessários para atravessar a hierarquia (e também são herdados: `USE SCHEMA` no catálogo vale para todos os schemas)."
---

## Modelo

:::diagram Hierarquia e herança
<svg viewBox="0 0 760 210" role="img" aria-label="Herança UC">
<defs><marker id="ah-inh" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="20" width="160" height="50" rx="8" class="bx"/><text x="90" y="42" text-anchor="middle" class="t-b">Metastore</text><text x="90" y="59" text-anchor="middle" class="t-s">região</text>
<rect x="200" y="20" width="160" height="50" rx="8" class="bx-b"/><text x="280" y="42" text-anchor="middle" class="t-b">Catalog main</text><text x="280" y="59" text-anchor="middle" class="t-s">grants herdados ↓</text>
<rect x="390" y="20" width="160" height="50" rx="8" class="bx-g"/><text x="470" y="42" text-anchor="middle" class="t-b">Schema sales</text><text x="470" y="59" text-anchor="middle" class="t-s">herda + grants próprios</text>
<rect x="580" y="5" width="170" height="40" rx="8" class="bx-y"/><text x="665" y="30" text-anchor="middle" class="t-s">table orders</text>
<rect x="580" y="55" width="170" height="40" rx="8" class="bx-y"/><text x="665" y="80" text-anchor="middle" class="t-s">view / volume / function</text>
<path d="M170 45 L200 45" class="ln" marker-end="url(#ah-inh)"/><path d="M360 45 L390 45" class="ln" marker-end="url(#ah-inh)"/>
<path d="M550 40 L580 25" class="ln" marker-end="url(#ah-inh)"/><path d="M550 50 L580 75" class="ln" marker-end="url(#ah-inh)"/>
<text x="20" y="130" class="t-s">• Privilégios concedidos em um objeto são herdados por todos os filhos atuais e futuros.</text>
<text x="20" y="155" class="t-s">• Não há "DENY": não é possível negar em um filho o que foi concedido no pai — conceda no nível certo.</text>
<text x="20" y="180" class="t-s">• Acesso efetivo = privilégio (no objeto ou herdado) + USE CATALOG + USE SCHEMA.</text>
</svg>
:::

## Regras-chave

| Regra | Consequência |
|---|---|
| Herança para baixo | `SELECT` no schema = SELECT em todas as tabelas/views do schema, inclusive futuras |
| Sem negação explícita | Para restringir uma tabela, **não** conceda no pai; conceda nos filhos certos (ou separe schemas) |
| Owner | Tem todos os privilégios no objeto e pode conceder; owner de catálogo/schema controla filhos |
| `MANAGE` | Permite gerenciar privilégios/objeto sem ser owner; também herdado |
| `BROWSE` | Herdado; permite ver metadados sem ler dados |
| Metastore admin | Gerencia metastore; não lê dados automaticamente sem privilégio (pode se conceder) |
| Views | Leitor precisa de `SELECT` na view; o acesso às tabelas base é verificado pelo **owner da view** |

```sql title="Inspecionar permissões efetivas" kind="exec" env="Databricks SQL (Unity Catalog)"
SHOW GRANTS ON TABLE main.sales.orders;             -- grants diretos
SHOW GRANTS `bi_readers` ON SCHEMA main.sales;
SELECT * FROM main.information_schema.table_privileges
WHERE table_schema = 'sales' AND grantee = 'bi_readers';   -- visão tabular para auditoria
```

:::exam Foco na certificação
- Herança descendente, sem DENY.
- `USE CATALOG`/`USE SCHEMA` sempre necessários.
- Desenhar schemas pensando em grupos de acesso (o que tem a mesma audiência fica junto).
:::
