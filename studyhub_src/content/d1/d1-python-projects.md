---
id: d1-python-projects
title: "Projetos Python para bundles e gestão de dependências"
subtitle: "Estrutura modular, imports, wheels e troubleshooting de bibliotecas em serverless, pipelines e recursos implantados por bundle."
domain: 1
order: 10
objectives: ["1.1", "1.2"]
course: ["Databricks Asset Bundles", "Relative Imports", "Installing Wheels from UC Volumes"]
classes: [OFICIAL-EXAME, PLATAFORMA]
tech: [Python, Declarative Automation Bundles, Serverless, Lakeflow Jobs]
priority: "Crítica"
level: "Profundo"
validated: 2026-12-06
refs:
  - ["What are Declarative Automation Bundles?", "https://docs.databricks.com/aws/en/dev-tools/bundles/"]
  - ["Bundles — library dependencies", "https://docs.databricks.com/aws/en/dev-tools/bundles/library-dependencies"]
  - ["Configure the serverless environment (dependencies)", "https://docs.databricks.com/aws/en/compute/serverless/dependencies"]
  - ["Work with Python modules in Git folders / workspace files", "https://docs.databricks.com/aws/en/files/workspace-modules"]
  - ["Install libraries", "https://docs.databricks.com/aws/en/libraries/"]
related: [d8-bundles-deploy, d1-compute, d1-testing, d8-git-cicd]
reflect:
  - q: "Um job serverless implantado por bundle falha com `ModuleNotFoundError: No module named 'acme_etl'`, mas o notebook roda quando aberto manualmente a partir da Git folder. Liste três causas possíveis e como confirmar cada uma."
    a: "(1) O wheel não foi declarado como dependência do **environment** da task serverless (ou a task não aponta o `environment_key` certo) — conferir o YAML do job implantado. (2) O notebook dependia do **diretório corrente / sys.path** da Git folder (imports relativos ao repositório), mas o job roda a partir do caminho implantado pelo bundle (`${workspace.file_path}`), onde a estrutura difere — conferir caminhos e `sys.path`. (3) O artefato não foi construído/enviado no `bundle deploy` (bloco `artifacts`) ou o caminho do `.whl` no Volume está errado — conferir a saída do deploy e o caminho no Volume. Bônus: arquitetura do wheel (serverless pode ser aarch64 ou x86_64) para pacotes com binários nativos."
  - q: "Por que separar lógica de transformação (funções puras sobre DataFrames) de código de orquestração (leitura/escrita, widgets, parâmetros) melhora tanto o deploy quanto os testes?"
    a: "Funções puras podem ser empacotadas em um módulo/wheel versionado, importadas por notebooks, jobs e pipelines, e testadas com `pytest` usando DataFrames pequenos, sem acessar tabelas de produção. A camada de orquestração fica fina e específica do ambiente (parametrizada por targets do bundle). Isso reduz acoplamento, permite CI rodar testes unitários antes do deploy e evita duplicação entre ambientes."
---

## Por que isso cai no exame

O guia de 2026 dá ao Domínio 1 o maior peso (23%) e abre com **estrutura de projetos Python para Declarative Automation Bundles** e **troubleshooting de dependências**. O foco é Professional: não basta saber criar um notebook; é preciso organizar código para **reuso, testes e CI/CD**, e diagnosticar por que uma biblioteca não está disponível em um tipo específico de compute.

:::legacy Nomenclatura
**Declarative Automation Bundles** é o nome atual de **Databricks Asset Bundles (DABs)**. A renomeação é não disruptiva: o arquivo continua `databricks.yml` e os comandos continuam `databricks bundle …`. (Conferido na FAQ oficial em 06/12/2026.)
:::

## Estrutura recomendada de projeto

```text title="Layout típico (inspirado no template default-python)" kind="illus"
acme_etl/
├── databricks.yml              # bundle: nome, variables, targets, includes
├── resources/
│   ├── acme_etl.job.yml        # definição do Lakeflow Job
│   └── acme_etl.pipeline.yml   # definição do pipeline declarativo
├── src/
│   ├── acme_etl/               # pacote Python importável (lógica de negócio)
│   │   ├── __init__.py
│   │   ├── transforms.py       # funções puras: DataFrame -> DataFrame
│   │   └── io.py               # leitura/escrita parametrizada
│   ├── notebooks/ingest.ipynb  # orquestração fina; importa acme_etl
│   └── pipelines/              # código do pipeline (SQL/Python)
├── tests/
│   ├── conftest.py             # fixture SparkSession / Databricks Connect
│   └── test_transforms.py
└── pyproject.toml              # metadados e build do wheel
```

Princípios:

- **Lógica de negócio em pacote** (`src/acme_etl`): funções que recebem e devolvem DataFrames, sem efeitos colaterais — testáveis e reutilizáveis.
- **Configuração separada do código**: catálogo, schema, caminhos e tamanhos de compute vêm de `variables` e `targets` do bundle, não de constantes no código.
- **Recursos declarativos** em `resources/*.yml`, incluídos pelo `databricks.yml`.
- **Testes** em `tests/`, executados no CI antes do `bundle deploy`.

## Imports: módulos vs. notebooks

| Mecanismo | Como funciona | Quando usar |
|---|---|---|
| `import` de arquivos `.py` (workspace files / Git folders) | Em Git folders a raiz do repositório e o diretório do notebook ficam acessíveis no `sys.path` (comportamento depende da versão do DBR; confira a doc de *workspace modules*). Imports **relativos** entre módulos funcionam como em Python comum. | Código compartilhado no mesmo repositório |
| `%run ./outro_notebook` | Executa outro **notebook** no mesmo contexto (variáveis e funções ficam disponíveis) | Legado / notebooks auxiliares; não é import Python e dificulta testes |
| Wheel (`.whl`) instalado | Pacote versionado instalado no ambiente do compute | Reuso entre projetos, jobs e pipelines; versionamento explícito |

```python title="Notebook importando o pacote do projeto" kind="exec" env="Databricks (Git folder ou arquivos implantados pelo bundle)"
# src/notebooks/ingest.ipynb
import sys, os
# Em notebooks de Git folders a raiz do repo já está no sys.path. Se o pacote
# está em src/, adicione o caminho explicitamente (relativo ao notebook):
sys.path.append(os.path.abspath(".."))

from acme_etl.transforms import normalize_orders   # import absoluto do pacote
from acme_etl import io                             # módulo irmão

df = io.read_bronze(spark, catalog=dbutils.widgets.get("catalog"))
display(normalize_orders(df))
```

:::trap Pegadinha
`%run` **não** é equivalente a `import`: ele executa o notebook inteiro no escopo atual. Em questões sobre modularidade/testabilidade, a resposta preferida costuma ser **módulos Python (arquivos `.py`) ou wheels**, não `%run`.
:::

## Dependências externas: onde declarar em cada tipo de compute

:::compare Onde declarar dependências por tipo de execução
| Contexto | Como declarar | Observações |
|---|---|---|
| Notebook em compute **serverless** | Painel **Environment** → *Dependencies* (formato requirements.txt), ou `%pip install` no notebook | Ambiente virtual é **cacheado**; escolha **environment version** explícita para reprodutibilidade |
| **Job** serverless (API/bundle) | `environments[].spec.environment_version` + `dependencies`; cada task referencia `environment_key` | Cada task roda em ambiente isolado |
| Job em compute **clássico** | `libraries:` na task (`whl`, `pypi`, `maven`, `jar`, `requirements`) | Instalação no cluster do job |
| **Pipeline** declarativo (serverless) | `environment: dependencies:` na definição do pipeline | Dependências do `pyproject.toml` ficam em cache no desenvolvimento — declare-as no `environment` do pipeline |
| **UDF Python no Unity Catalog** | Cláusula `ENVIRONMENT (dependencies = …, environment_version = …)` | Ver tópico de UDFs |
:::

```yaml title="resources/acme_etl.job.yml — job serverless com wheel do próprio bundle" kind="cfg" env="Declarative Automation Bundles + Databricks CLI"
resources:
  jobs:
    acme_etl_job:
      name: acme_etl_job
      environments:
        - environment_key: default
          spec:
            environment_version: "4"        # fixe a versão para runs reprodutíveis
            dependencies:
              - ./dist/*.whl                # wheel gerado pelo bloco artifacts no deploy
              - pyyaml==6.0.2               # PyPI com versão fixada
      tasks:
        - task_key: transform
          environment_key: default
          python_wheel_task:
            package_name: acme_etl
            entry_point: main
```

```yaml title="databricks.yml — construção do wheel no deploy" kind="cfg"
artifacts:
  python_artifact:
    type: whl
    build: uv build --wheel     # qualquer comando que gere o .whl (ex.: python -m build)
```

```yaml title="Job em compute clássico — wheel em Unity Catalog Volume" kind="cfg"
tasks:
  - task_key: my_task
    job_cluster_key: etl_cluster
    libraries:
      - whl: /Volumes/main/shared/libs/acme_etl-0.3.1-py3-none-any.whl
      - pypi: { package: "great-expectations==1.3.0" }
```

:::warn DBFS para bibliotecas está obsoleto
Instalar bibliotecas a partir de DBFS é **deprecated** e desabilitado por padrão no DBR 15.1+. Prefira **workspace files**, **Unity Catalog Volumes** ou **repositórios de pacotes**. Em questões, "copiar o wheel para DBFS root" é tipicamente a alternativa errada.
:::

## Troubleshooting de dependências

| Sintoma | Causa provável | Correção |
|---|---|---|
| `ModuleNotFoundError` só no job | Dependência declarada no notebook interativo, mas não no `environment`/`libraries` da task | Declarar no recurso do job (bundle) e reimplantar |
| Sessão serverless reinicia/quebra após instalar pacote | Pacote instala **PySpark** como dependência | Não instalar `pyspark` (nem libs que o puxam) em serverless |
| Wheel com extensão nativa falha em serverless | Arquitetura (`aarch64` vs `x86_64`) não garantida | Usar wheels *pure-Python* ou publicar variantes para as duas arquiteturas |
| Init script ignorado / política não aplicada | Serverless **não suporta** init scripts nem compute policies | Mover para `environment`/`dependencies` ou usar compute clássico |
| Versão diferente em cada run | Dependência sem *pin* e environment version implícita | Fixar versões e `environment_version` |
| Pacote privado não encontrado | Índice privado não configurado | `--index-url`/`--extra-index-url` nas dependências ou repositório padrão definido pelo admin |
| Conflito de versão com libs do runtime | Pacote exige versão incompatível com a pré-instalada | Ajustar *pin*, atualizar environment version ou isolar (ex.: UDF com `STRICT ISOLATION`) |
| Pipeline usa versão antiga após mudar `pyproject.toml` | Cache de dependências do pipeline | Declarar em `environment.dependencies` do pipeline |

:::exam Foco na certificação
Espere cenários do tipo "o código funciona interativamente mas falha no job/pipeline/bundle". A pergunta-chave é **onde aquele tipo de compute lê as dependências** (painel Environment, `environments` do job, `libraries` do cluster, `environment` do pipeline) e **quais limitações do serverless** (sem init scripts, sem instalar PySpark, arquitetura não garantida) se aplicam.
:::

## Boas práticas

- Versione o pacote (`pyproject.toml`) e publique o wheel por pipeline de CI ou pelo bloco `artifacts` do bundle.
- Fixe versões de dependências e a *environment version* em jobs de produção.
- Não coloque segredos em `databricks.yml`; use **secret scopes** (`dbutils.secrets.get`) ou variáveis de CI.
- Mantenha notebooks como "cola" fina; lógica testável vive em módulos.
