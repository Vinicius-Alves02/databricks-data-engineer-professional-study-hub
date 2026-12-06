---
id: d8-git-cicd
title: "CI/CD com Git folders e pipelines de entrega"
subtitle: "Git folders para desenvolvimento, branches e PRs, e automação de testes e deploy com bundles a partir do provedor Git."
domain: 8
order: 40
objectives: ["8.4"]
course: ["Databricks CLI · Databricks CLI for Git Folders"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Git folders, Declarative Automation Bundles, Databricks CLI, GitHub Actions]
priority: "Alta"
level: "Intermediário"
validated: 2026-12-06
refs:
  - ["Git integration for Databricks Git folders", "https://docs.databricks.com/aws/en/repos/"]
  - ["CI/CD on Databricks", "https://docs.databricks.com/aws/en/dev-tools/ci-cd/"]
  - ["Run a CI/CD workflow with a bundle and GitHub Actions", "https://docs.databricks.com/aws/en/dev-tools/bundles/ci-cd-bundles"]
  - ["Use a Git folder in a job (Git source)", "https://docs.databricks.com/aws/en/jobs/configure-task#git"]
related: [d8-bundles-deploy, d1-testing, d1-python-projects]
reflect:
  - q: "Por que é arriscado um job de produção apontar para notebooks dentro da Git folder pessoal de um desenvolvedor?"
    a: "O código muda quando o dev troca de branch ou faz pull, sem revisão; o job depende de permissões e da existência de um usuário. Em produção, use **deploy via bundle** a partir do branch principal (CI) ou **Git source** no job apontando para um branch/tag/commit, rodando como service principal."
---

:::legacy Nomenclatura
**Git folders** é o nome atual dos antigos **Repos**. A CLI ainda expõe o grupo de comandos `databricks repos` para gerenciá-los.
:::

## Git folders

- Clonam um repositório remoto (GitHub, GitLab, Azure DevOps, Bitbucket…) para o workspace; permitem **branch, commit, push, pull, merge/rebase** e resolução de conflitos na UI.
- Notebooks, arquivos `.py`, SQL e configs ficam versionados; notebooks podem ser salvos como **source** ou **ipynb**.
- Credenciais Git por usuário (ou service principal para automação).

## Fluxo recomendado

:::diagram Fluxo de CI/CD
<svg viewBox="0 0 760 200" role="img" aria-label="CI/CD">
<defs><marker id="ah-ci" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="ah"/></marker></defs>
<rect x="10" y="70" width="130" height="60" rx="8" class="bx-b"/><text x="75" y="96" text-anchor="middle" class="t-b">Dev</text><text x="75" y="114" text-anchor="middle" class="t-s">Git folder, branch</text>
<rect x="170" y="70" width="130" height="60" rx="8" class="bx"/><text x="235" y="96" text-anchor="middle" class="t-b">Pull request</text><text x="235" y="114" text-anchor="middle" class="t-s">revisão</text>
<rect x="330" y="70" width="140" height="60" rx="8" class="bx-y"/><text x="400" y="92" text-anchor="middle" class="t-b">CI</text><text x="400" y="108" text-anchor="middle" class="t-s">unit tests + validate</text><text x="400" y="122" text-anchor="middle" class="t-s">deploy -t staging</text>
<rect x="500" y="70" width="110" height="60" rx="8" class="bx-g"/><text x="555" y="96" text-anchor="middle" class="t-b">Merge</text><text x="555" y="114" text-anchor="middle" class="t-s">main</text>
<rect x="640" y="70" width="110" height="60" rx="8" class="bx-a"/><text x="695" y="96" text-anchor="middle" class="t-b">CD</text><text x="695" y="114" text-anchor="middle" class="t-s">deploy -t prod (SP)</text>
<path d="M140 100 L170 100" class="ln" marker-end="url(#ah-ci)"/><path d="M300 100 L330 100" class="ln" marker-end="url(#ah-ci)"/><path d="M470 100 L500 100" class="ln" marker-end="url(#ah-ci)"/><path d="M610 100 L640 100" class="ln" marker-end="url(#ah-ci)"/>
</svg>
:::

```yaml title="GitHub Actions: validar e implantar bundle" kind="illus" env="GitHub Actions + Databricks CLI"
name: deploy-prod
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: databricks/setup-cli@main
      - run: pip install -r requirements-dev.txt && pytest tests/unit
      - run: databricks bundle validate -t prod
      - run: databricks bundle deploy -t prod
        env:
          DATABRICKS_HOST: ${{ secrets.DATABRICKS_HOST }}
          DATABRICKS_CLIENT_ID: ${{ secrets.SP_CLIENT_ID }}
          DATABRICKS_CLIENT_SECRET: ${{ secrets.SP_CLIENT_SECRET }}
```

```bash title="Atualizar uma Git folder compartilhada para um branch (ex.: staging)" kind="exec" env="Databricks CLI"
databricks repos update /Workspace/Shared/orders-staging --branch release-2026-12
```

## Alternativas de origem do código em jobs

| Opção | Quando |
|---|---|
| **Bundle** implantado pela CI | Padrão recomendado: código + configuração de recursos versionados juntos |
| **Git source** no job (branch/tag/commit) | Job lê o código direto do repositório remoto em cada run |
| Git folder compartilhada atualizada pela CI | Legado/simples; menos controle sobre recursos |

:::exam Foco na certificação
- Git folders = desenvolvimento colaborativo no workspace; CI/CD = testes + bundles disparados pelo provedor Git.
- Autenticação de automação com **service principal** (OAuth M2M).
- Promover o **mesmo artefato** entre ambientes via targets.
:::
