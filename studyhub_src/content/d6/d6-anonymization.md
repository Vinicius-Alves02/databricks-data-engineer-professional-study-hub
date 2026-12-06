---
id: d6-anonymization
title: "Anonimização e pseudonimização"
subtitle: "Hashing, tokenização, mascaramento, generalização e supressão — e quando cada técnica mantém ou remove a re-identificação."
domain: 6
order: 30
objectives: ["6.3"]
course: ["PII Data Security"]
classes: [OFICIAL-EXAME, CONCEITO]
tech: [Spark SQL, Unity Catalog]
priority: "Alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Built-in functions: sha2, aes_encrypt, aes_decrypt", "https://docs.databricks.com/aws/en/sql/language-manual/functions/sha2"]
  - ["aes_encrypt function", "https://docs.databricks.com/aws/en/sql/language-manual/functions/aes_encrypt"]
  - ["ai_mask function", "https://docs.databricks.com/aws/en/sql/language-manual/functions/ai_mask"]
related: [d6-abac, d6-pii-pipelines, d6-purging]
reflect:
  - q: "Você precisa juntar eventos de um mesmo cliente entre tabelas sem expor o CPF, e o jurídico exige que o dado seja re-identificável apenas pelo time antifraude. Que técnica usar?"
    a: "**Pseudonimização** reversível sob controle: tokenização (tabela de mapeamento token↔CPF em schema restrito) ou criptografia (`aes_encrypt` com chave em secret scope restrito). Para joins, um **hash com sal/segredo** (HMAC) dá chave estável. Só o grupo antifraude acessa a tabela de tokens/chave. Hash simples sem sal de CPF é fraco (espaço pequeno, ataque de dicionário)."
---

## Conceitos

| Termo | Definição | Re-identificável? |
|---|---|---|
| **Anonimização** | Transformação irreversível; o indivíduo não pode mais ser identificado nem combinando dados | Não (dado deixa de ser pessoal) |
| **Pseudonimização** | Substitui identificadores por pseudônimos; reidentificação possível com informação adicional guardada à parte | Sim, com a chave/mapa |

## Técnicas

| Técnica | Tipo | Exemplo no Databricks |
|---|---|---|
| Hash com sal/segredo | Pseudonimização (estável, irreversível sem dicionário) | `sha2(concat(cpf, secret('kv','salt')), 256)` |
| Criptografia | Pseudonimização (reversível com chave) | `aes_encrypt(cpf, key)` / `aes_decrypt` |
| Tokenização | Pseudonimização (mapa em tabela restrita) | Tabela `token ↔ valor` em schema com acesso mínimo |
| Mascaramento | Exibição parcial (geralmente em consulta) | Column mask: `***.***.123-**` |
| Generalização | Anonimização (reduz granularidade) | idade → faixa etária; CEP → 3 primeiros dígitos; data → mês |
| Supressão | Anonimização | Remover coluna ou linhas raras (outliers identificáveis) |
| Agregação | Anonimização | Publicar só contagens com k mínimo |

```sql title="Pseudonimização e generalização" kind="exec" env="Databricks SQL / DBR"
SELECT
  sha2(concat(cpf, secret('pii-scope', 'cpf-salt')), 256)  AS customer_key,   -- estável para joins
  base64(aes_encrypt(email, secret('pii-scope', 'aes-key'))) AS email_enc,    -- reversível
  floor(datediff(current_date(), birth_date) / 365.25 / 10) * 10 AS age_band, -- generalização
  substr(cep, 1, 3) AS cep_prefix
FROM main.bronze.customers_raw;
```

:::warn Armadilhas
- Hash **sem sal** de identificador de baixa cardinalidade (CPF, telefone) é reversível por força bruta.
- Pseudonimizado **ainda é dado pessoal** (LGPD/GDPR) e continua sujeito a retenção e exclusão.
- Combinação de quase-identificadores (CEP + data de nascimento + sexo) pode re-identificar dados "anonimizados".
- `secret()` lê de secret scopes; o valor é redigido na saída, mas quem pode executar a consulta pode usá-lo — restrinja o escopo.
:::

:::compare Anonimização vs pseudonimização
| Critério | Anonimização | Pseudonimização |
|---|---|---|
| Reversível | Não | Sim, com chave/mapa |
| Utilidade analítica | Menor (perde granularidade) | Alta (joins por chave estável) |
| Status legal | Deixa de ser dado pessoal (se robusta) | Continua dado pessoal |
| Técnicas | Generalização, supressão, agregação | Hash com sal, criptografia, tokenização |
| Uso típico | Datasets públicos/compartilhados | Analytics interno com reidentificação controlada |
:::

:::exam Foco na certificação
- Distinguir as duas e reconhecer técnicas pelo efeito (reversível? estável para join?).
- Mascaramento dinâmico (column mask) ≠ anonimização: o dado original continua armazenado.
:::
