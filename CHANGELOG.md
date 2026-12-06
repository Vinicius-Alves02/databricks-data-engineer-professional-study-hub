# CHANGELOG — Databricks DE Professional Study Hub

## [1.0.0] — 2026-12-06
### Adicionado
- Conteúdo dos domínios 2 (6 tópicos), 3 (4), 4 (5), 6 (5), 7 (2), 8 (4) e 9 (2).
- Tópicos de referência: Delta Lake essencial, Arquitetura medallion, Plataforma Databricks (além de Fundamentos de Spark).
- Glossário com 45 termos (nome atual, nome anterior, domínio, tópicos) e API reference com 34 entradas (sintaxe, parâmetros, compatibilidade, exemplos).
- Comparativos obrigatórios: RBAC vs ABAC, row filters vs column masks, anonimização vs pseudonimização, retry vs repair, bundles vs deploy manual, development vs production, MV vs metric views, star vs snowflake, managed vs external.
- Documentos de controle: CURRICULUM_MAP.md, CONTENT_COVERAGE.md, SOURCE_REGISTER.md.
### Corrigido
- `ai_mask`: classificadores em maiúsculas (`NAME`, `EMAIL_ADDRESS`…) conforme a doc.
- Repair run: escopo (falhas, puladas, canceladas), uso das configurações atuais, limite de 2+ tasks.
- ABAC: requisitos e cláusulas conferidos na doc; removida afirmação não verificada sobre conflitos de políticas.
- Metric views: `fields` (1.1) com `dimensions` como sinônimo.
- Diagrama de herança: texto que extrapolava a caixa.
### Verificado
- 45/45 objetivos cobertos; 0 avisos no build; 68 rotas sem falha; 0 erros JS; 0 requisições externas (file://).

## [1.0.0-dev] — 2026-12-06
### Adicionado
- Estrutura de fontes `studyhub_src/` e `build.py` que gera o HTML único autocontido.
- Shell da aplicação: sidebar por domínios com progresso, dashboard, Exam Blueprint com rastreabilidade, trilha Udemy, páginas de tópico com sumário (scrollspy), busca global com sugestões e página de filtros, glossário, catálogo de APIs, comparativos, diagramas, referências, favoritos/revisão, progresso e dados locais (export/import/reset), tema claro/escuro, responsivo, acessível (skip link, foco visível, aria, teclado `/`).
- Blueprint dos 9 domínios e 45 objetivos (Exam Guide 9 out. 2026).
- Mapeamento do curso Udemy (blocos A–H) e lista de lacunas.
- Tabela de nomenclatura (Lakeflow Jobs, Lakeflow pipelines/DLT, AUTO CDC/APPLY CHANGES, Declarative Automation Bundles/DABs, OpenSharing/Delta Sharing, Git folders/Repos, disk cache/Delta cache, Liquid Clustering).
- Conteúdo: Fundamentos de Spark; Domínio 1 completo (10 tópicos); Domínio 5 completo (6 tópicos).
