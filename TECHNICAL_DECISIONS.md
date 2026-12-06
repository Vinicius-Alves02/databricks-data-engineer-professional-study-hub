# TECHNICAL_DECISIONS — Databricks DE Professional Study Hub

Registro de decisões arquiteturais (formato ADR resumido). Status: **Aprovada** = alinhada à Spec v2.0 e à solicitação do usuário de 06/12/2026.

| ID | Data | Decisão | Justificativa | Status |
|---|---|---|---|---|
| TD-001 | 2026-12-06 | Entregável único `databricks_data_engineer_professional_study_hub.html` com CSS, JS, dados e SVG embutidos. | Spec §9.1/9.2: arquivo único, offline, `file://`, sem dependências. | Aprovada |
| TD-002 | 2026-12-06 | Conteúdo mantido como **fontes** em `studyhub_src/` (Markdown + YAML) e compilado por `build.py` (Python + PyYAML + Markdown + Pygments, só no build). | Escrever ~50 tópicos diretamente em JS seria frágil (escape de `${}`, aspas, SVG) e difícil de revisar. O HTML final continua 100% autocontido; o build é ferramenta de manutenção, não dependência de execução. | Aprovada |
| TD-003 | 2026-12-06 | Syntax highlighting **pré-renderizado** no build (Pygments → classes CSS), temas claro/escuro via CSS. | Spec §9.5: destaque sem dependência externa; zero custo em runtime. | Aprovada |
| TD-004 | 2026-12-06 | Dados embutidos em `<script type="application/json" id="hub-data">`, com `</` escapado. | Evita `fetch()` (bloqueado em `file://`), parse único e seguro. | Aprovada |
| TD-005 | 2026-12-06 | Roteamento por hash (`#/topic/<id>/<âncora>`), sem History API obrigatória. | Funciona em `file://` em todos os navegadores. | Aprovada |
| TD-006 | 2026-12-06 | Persistência via `localStorage` (chave `dbx-de-pro-study-hub:v1`) com detecção de disponibilidade, fallback em memória, export/import JSON validado e reset em dois cliques (sem `confirm()`). | Spec §11: comportamento de `localStorage` em `file://` varia. | Aprovada |
| TD-007 | 2026-12-06 | Busca local por índice em memória (tópicos, seções, glossário, APIs, objetivos, comparativos, diagramas, nomenclatura), normalização sem acentos, filtros por tipo/domínio/tecnologia/situação. | Spec §10.6. Volume (< 2 MB) dispensa índice invertido. | Aprovada |
| TD-008 | 2026-12-06 | Comparativos e diagramas são escritos **dentro dos tópicos** (`:::compare`, `:::diagram`) e agregados automaticamente nas páginas "Comparativos" e "Diagramas". | Evita duplicação de conteúdo (Spec §16.4) e mantém contexto/rastreabilidade. | Aprovada |
| TD-009 | 2026-12-06 | Questões de reflexão: **1–2 por tópico**, abertas, com "pontos-chave" recolhíveis; sem pontuação, contagem de acertos ou persistência de respostas. O build alerta se houver > 2. | Pedido do usuário (06/12/2026) + Commander §13 (questões curtas de reflexão permitidas) + Spec §1.1 (sem quiz/pontuação). | Aprovada |
| TD-010 | 2026-12-06 | Numeração de objetivos `X.Y` própria do Study Hub (45 objetivos), textos parafraseados em PT; link para o PDF oficial. | Rastreabilidade sem reproduzir literalmente o PDF. | Aprovada |
| TD-011 | 2026-12-06 | O build valida rastreabilidade: objetivos sem tópico, tópicos com objetivo inexistente, links `related` quebrados, aulas mapeadas para tópicos inexistentes, tópicos sem referências e > 2 reflexões. | Spec §13.2 e §16 (nenhum objetivo sem tópico). | Aprovada |
| TD-012 | 2026-12-06 | Classificação de código: `kind="exec"` (executável no ambiente indicado em `env`), `kind="illus"` (ilustrativo), `kind="out"` (saída ilustrativa), `kind="cfg"` (configuração). Saídas sempre marcadas como "resultado ilustrativo previamente definido". | Commander §5.2/§7.5 e Spec §12. | Aprovada |
| TD-013 | 2026-12-06 | Nomenclatura: usar o nome vigente na doc (ex.: "Lakeflow pipelines", AUTO CDC, Declarative Automation Bundles, OpenSharing, Git folders) com callout `:::legacy` indicando nomes anteriores. | Spec §7; nomes conferidos em 06/12/2026. | Aprovada |

## Como reconstruir o HTML

```bash
cd studyhub_src
pip install pyyaml markdown pygments
python3 build.py            # gera ../databricks_data_engineer_professional_study_hub.html
```
