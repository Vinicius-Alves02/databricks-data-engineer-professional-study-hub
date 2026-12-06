# DATABRICKS DATA ENGINEER PROFESSIONAL STUDY HUB
## Especificação Funcional, Técnica e Pedagógica

| Propriedade | Definição |
|---|---|
| Produto | Databricks Data Engineer Professional Study Hub |
| Versão da especificação | 2.0 |
| Certificação-alvo | Databricks Certified Data Engineer Professional |
| Guia oficial de referência | Exam Guide publicado em 9 de outubro de 2026 |
| Plataforma de referência | Databricks Data + AI Platform |
| Tecnologias centrais | Python, PySpark, Spark SQL, Delta Lake, Lakeflow e Unity Catalog |
| Linguagem do conteúdo | Português brasileiro, preservando nomes técnicos oficiais em inglês |
| Formato | Aplicação educacional OnePage / SPA |
| Entrega | Arquivo HTML único e autocontido |
| Execução | Local, por `file://`, sem servidor ou backend |
| Público | Profissionais de engenharia de dados em preparação para o nível Professional |

---

# 1. OBJETIVO E ESCOPO DO PRODUTO

Desenvolver uma aplicação educacional interativa, em formato OnePage, para apoiar o estudo aprofundado dos conhecimentos exigidos pela certificação **Databricks Certified Data Engineer Professional**.

A aplicação deverá funcionar como um Study Hub técnico e organizado por objetivos do exame. Não deverá ser apenas uma coleção de resumos: deverá explicar conceitos, arquitetura, decisões de engenharia, trade-offs, implementação, operação e troubleshooting de soluções de dados em produção na plataforma Databricks.

O produto deverá permitir que o estudante:

- Compreenda os nove domínios do exame e a importância relativa de cada um.
- Estude os objetivos oficiais na mesma estrutura e ordem do Exam Guide vigente.
- Aprenda a projetar, implementar, testar, monitorar, otimizar, proteger e implantar pipelines de dados de nível produtivo.
- Entenda como Python, PySpark, Spark SQL, Delta Lake, Lakeflow e Unity Catalog se integram.
- Compare alternativas arquiteturais e escolha a abordagem adequada a cenários concretos.
- Consulte APIs, comandos, configurações, sintaxes e conceitos.
- Analise exemplos completos de pipelines batch, streaming, CDC, ingestão e transformação.
- Entenda implicações de custo, latência, confiabilidade, governança e segurança.
- Utilize diagramas, tabelas comparativas, exemplos comentados e fluxos de decisão.
- Consulte referências oficiais e identifique a versão/plataforma à qual cada comportamento se aplica.

## 1.1. Fora do escopo

**Não desenvolver simulados, provas práticas de múltipla escolha, bancos de questões, quizzes, flashcards, cronômetros, pontuação, ranking ou mecanismos de avaliação.**

O usuário já possui um curso Udemy para questões e preparação em formato de prova. O Study Hub será complementar: deverá concentrar-se em explicação técnica, consulta, exemplos, entendimento de cenários e referência rápida.

Não criar uma implementação real de um workspace Databricks dentro do navegador. A aplicação é uma ferramenta educacional offline; não substitui um ambiente Databricks para prática real.

---

# 2. FONTES, AUTORIDADE E CONTROLE DE VERSÃO

## 2.1. Hierarquia de fontes

A produção e validação do conteúdo deverá respeitar esta ordem:

1. **Databricks Certified Data Engineer Professional Exam Guide vigente na data do exame** — autoridade para escopo, domínios, pesos e objetivos avaliáveis.
2. Documentação oficial Databricks — autoridade para APIs, sintaxe, configuração, disponibilidade, limitações e comportamento atual da plataforma.
3. Documentação oficial Apache Spark — autoridade para funcionalidades do projeto Apache Spark, quando aplicável.
4. Documentação oficial Delta Lake — autoridade para funcionalidades do formato/projeto Delta Lake.
5. Curso Udemy informado pelo usuário — trilha didática complementar e referência para a organização dos assuntos.
6. Outras fontes técnicas confiáveis — somente para esclarecer lacunas, sempre identificadas como complementares.

Não utilizar material de terceiros como substituto do Exam Guide oficial.

## 2.2. Referências principais

**Certificação e Exam Guide**

- Página oficial: https://www.databricks.com/learn/certification/data-engineer-professional
- Exam Guide de 9 de outubro de 2026: https://www.databricks.com/sites/default/files/2026-10/Databricks-Certified-Data-Engineer-Professional-Exam-Guide-9-Oct-2026.pdf

**Documentação Databricks**

- https://docs.databricks.com/
- Lakeflow: https://docs.databricks.com/aws/en/ldp/
- Lakeflow Jobs: https://docs.databricks.com/aws/en/jobs/
- Auto Loader: https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader/
- Unity Catalog: https://docs.databricks.com/aws/en/data-governance/unity-catalog/
- Delta Lake: https://docs.databricks.com/aws/en/delta/
- Declarative Automation Bundles: https://docs.databricks.com/aws/en/dev-tools/bundles/
- Databricks CLI: https://docs.databricks.com/aws/en/dev-tools/cli/
- System Tables: https://docs.databricks.com/aws/en/admin/system-tables/
- Lakehouse Federation: https://docs.databricks.com/aws/en/query-federation/
- OpenSharing / Delta Sharing: validar a documentação vigente na produção de cada tópico.

**Documentação Apache Spark**

- https://spark.apache.org/docs/latest/
- https://spark.apache.org/docs/latest/api/python/
- https://spark.apache.org/docs/latest/sql-programming-guide.html
- https://spark.apache.org/docs/latest/streaming/index.html

**Curso Udemy de referência**

- https://www.udemy.com/course/databricks-certified-data-engineer-professional/?couponCode=KEEPLEARNING

## 2.3. Regra de atualização

O Exam Guide pode mudar. A especificação deverá identificar claramente a versão usada e não misturar objetivos de versões diferentes.

Antes da conclusão do Study Hub e antes de uma revisão importante:

- Conferir a página oficial e o PDF do Exam Guide.
- Comparar data de publicação/efetividade e pesos dos domínios.
- Registrar mudanças de terminologia, objetivos, pesos ou formato.
- Atualizar a matriz de cobertura e os conteúdos afetados.
- Não apagar conteúdos úteis do curso; reclassificá-los como complementares quando deixarem de constar explicitamente no guia.

Quando uma página geral da certificação e o PDF específico do Exam Guide apresentarem informações divergentes, registrar a divergência e priorizar o PDF vigente para objetivos e estrutura do exame; para idioma, agendamento e disponibilidade operacional, orientar a confirmação no portal oficial de inscrição.

## 2.4. Precisão técnica

Não inventar APIs, parâmetros, valores padrão, comandos, opções, limitações ou comportamentos.

Validar, conforme aplicável:

- Assinatura e namespace do método.
- Argumentos obrigatórios e opcionais.
- Tipos de entrada e retorno.
- Escopo de execução: Spark open source, Databricks Runtime, SQL Warehouse, serverless ou Lakeflow.
- Disponibilidade por região, cloud, runtime, compute e tipo de pipeline.
- Pré-requisitos e permissões.
- Semântica de batch, streaming, incrementalidade e CDC.
- Garantias reais de entrega, consistência e recuperação.
- Custo operacional e impacto de performance.
- Recursos em preview, experimentais, legados ou deprecated.

Todo tópico dependente de ambiente deverá possuir uma nota de compatibilidade. Não apresentar um recurso Databricks como recurso Apache Spark genérico.

---

# 3. PERFIL DA CERTIFICAÇÃO E MATRIZ OFICIAL DO EXAME

A certificação valida competências avançadas para construir, otimizar e manter soluções de engenharia de dados prontas para produção na plataforma Databricks.

O candidato deverá demonstrar capacidade de projetar pipelines ETL seguros, confiáveis e econômicos; processar dados complexos com Python e SQL; aplicar schema management, observabilidade, governança e otimização; implementar streaming; orquestrar workloads; trabalhar com DevOps/CI-CD; e implantar recursos usando CLI, REST API e Declarative Automation Bundles.

## 3.1. Formato informado pelo Exam Guide de 09/10/2026

| Característica | Referência |
|---|---|
| Questões pontuadas | 60 |
| Tipo | Múltipla escolha |
| Tempo | 120 minutos |
| Questões não pontuadas | Podem existir, sem identificação; não afetam a nota |
| Materiais de consulta | Não permitidos |
| Pré-requisito formal | Nenhum |
| Experiência recomendada | Um ano de experiência prática nas tarefas do guia |
| Validade | 2 anos |
| Idioma no PDF vigente | Inglês; confirmar disponibilidade efetiva no portal de inscrição |

A aplicação não deverá criar uma nota de aprovação presumida. A Databricks não publica necessariamente um percentual fixo de aprovação.

## 3.2. Pesos oficiais dos nove domínios

| # | Domínio oficial | Peso | Prioridade de estudo |
|---:|---|---:|---|
| 1 | Developing Code for Data Processing using Python and SQL | 23% | Crítica |
| 2 | Data Ingestion & Acquisition | 12% | Muito alta |
| 3 | Data Manipulation | 12% | Muito alta |
| 4 | Monitoring and Alerting | 10% | Alta |
| 5 | Cost & Performance Optimization | 15% | Crítica |
| 6 | Ensuring Data Security and Compliance | 8% | Alta |
| 7 | Data Governance | 5% | Média |
| 8 | Debugging and Deploying | 10% | Alta |
| 9 | Data Modeling | 5% | Média |
| | **Total** | **100%** | |

A profundidade e o tempo dedicado aos módulos deverão considerar os pesos, mas não serão distribuídos apenas de forma proporcional. Assuntos transversais, pré-requisitos técnicos e dependências entre objetivos também devem influenciar a organização.

Os domínios 1 e 5 devem receber profundidade elevada. Os domínios menores também exigem cobertura integral de todos os objetivos explicitamente listados no guia.

## 3.3. Nível de profundidade esperado

O conteúdo deverá refletir o nível Professional, e não apenas o nível Associate.

Isso significa:

- Priorizar decisões de arquitetura e seleção de ferramentas em cenários.
- Explicar trade-offs entre alternativas tecnicamente válidas.
- Cobrir configuração, operação, falhas, recuperação e manutenção.
- Relacionar performance a custo, volume, cardinalidade, latência e padrão de acesso.
- Abordar segurança e governança como requisitos de projeto.
- Demonstrar integração entre componentes da plataforma.
- Ir além da memorização de sintaxe isolada.

---

# 4. CURSO UDEMY COMO TRILHA COMPLEMENTAR

O curso adquirido pelo usuário possui aproximadamente 12 seções, 89 aulas e 6h07 de duração, com conteúdos sobre ingestão Bronze, Auto Loader, streaming, CDC, SCD, Delta Lake, performance, Lakeflow Jobs, Lakeflow Pipelines, Declarative Automation Bundles, Unity Catalog, compartilhamento, testes e troubleshooting.

O curso será utilizado como trilha de organização e apoio. **A ordem e a nomenclatura dos objetivos oficiais do exame sempre prevalecem sobre a organização do curso.**

## 4.1. Regras de mapeamento

- Preservar os assuntos e a intenção das aulas do curso.
- Mapear cada aula para um ou mais domínios oficiais.
- Permitir que uma aula contribua para vários objetivos.
- Identificar objetivos oficiais que não estejam suficientemente cobertos pelo curso.
- Incluir conteúdo adicional necessário para completar a cobertura do Exam Guide.
- Não declarar que uma aula cobre um objetivo sem evidência no conteúdo.
- Distinguir “conteúdo do curso”, “conteúdo oficial do exame” e “complemento recomendado”.
- Não reproduzir o curso; produzir explicações originais, exemplos próprios e sínteses técnicas.

## 4.2. Blocos temáticos de organização do curso

Os blocos abaixo são uma organização pedagógica de trabalho, não uma afirmação sobre os títulos exatos das 12 seções originais.

1. Ingestão Bronze, Auto Loader, multiplexação, schema evolution e qualidade.
2. Streaming, watermark, deduplicação, estado, joins e CDC.
3. SCD Type 1/2, janelas, CDF, tabelas Gold e modelagem incremental.
4. Delta Lake, layout de arquivos, particionamento, clustering, deletion vectors, cache e otimização.
5. Lakeflow Jobs, orquestração, dependências, parâmetros, notificações e recuperação.
6. Lakeflow Pipelines, expectativas de qualidade, AUTO CDC, streaming tables e materialized views.
7. Declarative Automation Bundles, CLI, REST API, Git folders, projetos Python e dependências.
8. Unity Catalog, permissões, funções, PII, tags, herança, sharing, federation e Clean Rooms.
9. Testes, monitoramento, Query Profile, Spark UI, troubleshooting, clusters e boas práticas.
10. AI functions e tópicos adicionais associados à versão atual do exame.

## 4.3. Assuntos do curso que devem ser mapeados explicitamente

- Bronze ingestion patterns e Multiplex Bronze.
- Auto Loader e ingestão confiável.
- Streaming Bronze, validação e deduplicação.
- `dropDuplicatesWithinWatermark`.
- Slowly Changing Dimensions (SCD) e SCD Type 2.
- CDC feeds, Delta Change Data Feed e propagação de deletes.
- Window functions e window frames.
- `VARIANT`.
- Stream-stream joins e stream-static joins.
- Stateful processing.
- Materialized views e tabelas Gold.
- Delta partitioning, file layout, Predictive Optimization e reclustering.
- Transaction log, Auto Optimize e Deletion Vectors.
- PySpark UDFs e Pandas UDFs.
- Disk caching.
- Lakeflow Jobs, configurações avançadas, notificações e troubleshooting.
- Lakeflow Pipelines, expectations, AUTO CDC e refresh incremental.
- Query Profile e orquestração.
- Declarative Automation Bundles, comandos, imports, wheels em Unity Catalog Volumes, REST API e Databricks CLI.
- Git folders.
- Unity Catalog, comentários, tags, permissões, herança e System Tables.
- Python UDFs no Unity Catalog e segurança de PII.
- OpenSharing, Clean Rooms e Lakehouse Federation.
- Testes de pipelines, unit tests, organização de transformações e debugging.
- Cluster best practices e cluster monitoring.
- AI functions e manipulação de dados com IA.

---

# 5. MATRIZ DE CONTEÚDO POR DOMÍNIO OFICIAL

Os nove domínios abaixo constituem a espinha dorsal da navegação e do conteúdo. Os tópicos devem ser rastreáveis até os objetivos do Exam Guide.

## DOMÍNIO 1 — DEVELOPING CODE FOR DATA PROCESSING USING PYTHON AND SQL (23%)

<badge>23% — prioridade crítica</badge>

### 1.1. Estrutura de projetos Python e Declarative Automation Bundles

- Estrutura escalável de projetos Python.
- Separação entre lógica de negócio, configuração, recursos e testes.
- Modularização, imports e organização de pacotes.
- Arquivo `databricks.yml` e estrutura de bundle.
- Targets e configurações por ambiente.
- Variáveis e overrides.
- Integração com controle de versão e CI/CD.
- Dependências externas: PyPI, wheels locais e source archives.
- Instalação e troubleshooting de dependências.
- Diferenças de instalação em serverless, pipelines e recursos implantados por bundle.
- Compatibilidade e resolução de conflitos de dependências.
- Comandos fundamentais do CLI para validar, implantar, executar e destruir recursos.
- Cuidados com segredos, variáveis e configurações específicas por ambiente.

### 1.2. UDFs e funções

- Python UDF.
- Pandas UDF.
- SQL UDF.
- Funções no Unity Catalog.
- Tipos de retorno e serialização.
- Apache Arrow e transferência de dados.
- Custos de execução e limites de otimização.
- Quando preferir funções nativas Spark/SQL.
- Registro, escopo, permissões e reutilização.
- Limitações de funções em serverless e pipelines, conforme documentação vigente.

### 1.3. Pipelines produtivos com Lakeflow Pipelines e Auto Loader

- Arquitetura de pipelines batch e streaming.
- Ingestão incremental.
- Auto Loader.
- Schema inference e schema evolution.
- Checkpoint e estado de ingestão.
- Tratamento de arquivos inválidos.
- Bronze, Silver e Gold.
- Streaming tables.
- Materialized views.
- Seleção entre streaming table e materialized view conforme latência, custo e necessidade de atualização.
- Dependências entre datasets e fluxo declarativo.
- Operação, atualização e observabilidade do pipeline.

### 1.4. Lakeflow Jobs e automação de ETL

- Criação e automação de Jobs por UI, API e CLI.
- Tasks, dependências e DAG.
- Parâmetros e valores de execução.
- If/Else conditions.
- For Each.
- Reutilização de tarefas e modularidade.
- Configurações de compute.
- Notificações e políticas de execução.
- Retry, timeout, concorrência e recuperação.
- Escolha de compute para notebook tasks, incluindo cenários de high-memory.
- Configurações de auto-optimization e restrições de retry, conforme cenário.
- Diferença entre Jobs e pipelines.

### 1.5. CDC e SCD em Lakeflow Pipelines

- Change Data Capture.
- AUTO CDC APIs (nome atual; reconhecer APPLY CHANGES em materiais legados).
- SCD Type 1.
- SCD Type 2.
- `stored_as_scd_type`.
- Chaves, sequência de eventos e ordenação.
- Eventos duplicados, atrasados e fora de ordem.
- Deletes e tombstones.
- Requisitos para consistência do estado.
- Comparação entre implementar CDC manualmente e utilizar APIs gerenciadas.

### 1.6. Structured Streaming e Lakeflow Pipelines: escolha arquitetural

- Structured Streaming no Spark.
- Lakeflow Pipelines.
- Diferenças de abstração, gerenciamento, estado, operação e governança.
- Critérios para escolha: complexidade, controle, latência, manutenção, observabilidade e integração.
- Watermarks.
- Output modes.
- `foreachBatch`.
- Checkpoints.
- Stateful processing.
- Recuperação de estado.
- Exactly-once: condições e limites; não prometer garantia absoluta sem considerar source, sink, checkpoint e idempotência.

### 1.7. Compute e configurações

- Serverless compute e serverless environments.
- Gestão de dependências em serverless.
- Performance mode.
- High-memory notebook tasks.
- Configurações de compute por workload.
- Auto-optimization e políticas de retry.
- Trade-offs de custo, performance, isolamento e operação.
- Limitações por tipo de compute e workload.

### 1.8. Testes de dados e pipelines

- Testes unitários e de integração.
- `assertDataFrameEqual`.
- `assertSchemaEqual`.
- `DataFrame.transform`.
- Testes de schema, conteúdo, qualidade e invariantes.
- Fixtures e dados sintéticos.
- Organização de transformações testáveis.
- Testes de pipelines batch e streaming.
- Testabilidade de funções e módulos Python.
- Debugger integrado e depuração de notebooks.
- Estratégias para evitar testes frágeis ou dependentes de dados de produção.

## DOMÍNIO 2 — DATA INGESTION & ACQUISITION (12%)

<badge>12% — prioridade muito alta</badge>

### 2.1. Formatos e fontes de dados

- Delta Lake.
- Parquet.
- JSON.
- Iceberg.
- CSV.
- Binary.
- ORC, Avro, XML e Text como extensões úteis da trilha do curso, quando aplicáveis.
- Cloud object storage.
- Message buses.
- Kafka, Kinesis e Pub/Sub.
- Batch e streaming.
- Append-only ingestion.

### 2.2. Auto Loader

- Padrões de ingestão.
- File notification e directory listing, conforme suporte vigente.
- Schema inference.
- Schema hints.
- Schema evolution.
- Checkpoint.
- Exactly-once ingestion semantics e suas condições.
- Resgate de dados inválidos.
- Evolução de schema e compatibilidade.
- Monitoramento e recuperação.
- Padrões Bronze e ingestão incremental.

### 2.3. CDC e ingestão incremental

- CDC com Delta e Iceberg como formatos de destino, conforme suporte.
- Ingestão incremental a partir de bancos relacionais.
- Lakeflow Connect.
- SQL Server.
- MySQL.
- PostgreSQL.
- Snapshot inicial e captura de alterações.
- Inserts, updates e deletes.
- Esquema, chaves e ordenação.
- Tratamento de falhas e retomada.
- Diferença entre CDC de origem e Change Data Feed de uma tabela Delta.

### 2.4. OpenSharing, Clean Rooms e Lakehouse Federation

- OpenSharing: Databricks-to-Databricks (D2D) e Databricks-to-Open.
- Compartilhamento de dados e governança.
- Compartilhamento seguro entre ambientes e plataformas.
- Clean Rooms e colaboração com proteção de dados.
- Lakehouse Federation.
- Conexões com sistemas externos suportados.
- Credenciais no nível de conexão.
- Permissões Unity Catalog.
- Trade-offs entre ingestão/cópia, compartilhamento e consulta federada.
- Limitações, custos e implicações de performance.

## DOMÍNIO 3 — DATA MANIPULATION (12%)

<badge>12% — prioridade muito alta</badge>

### 3.1. PySpark e Spark SQL avançados

- DataFrame API e Spark SQL.
- Projeções e filtros.
- Joins e agregações.
- Window functions.
- Window frames.
- Deduplicação.
- Transformações em grandes volumes.
- Expressões e funções nativas.
- SQL e PySpark equivalentes.
- Tipos complexos.

### 3.2. Dados semiestruturados e VARIANT

- Dados JSON e semiestruturados.
- Tipo `VARIANT`.
- `parse_json`.
- `variant_get`.
- Acesso por caminhos/expressões suportadas.
- Inferência versus schema explícito.
- Consulta de payloads heterogêneos.
- Comparação entre VARIANT, STRING JSON, STRUCT e MAP.
- Limitações e compatibilidade de runtime/SQL.

### 3.3. AI Functions

- `ai_query`.
- Inferência de modelos a partir de SQL/pipelines.
- Enriquecimento e classificação de dados.
- Entradas, saídas e tipos.
- Latência, custo, escalabilidade e tratamento de falhas.
- Avaliação de resultados e qualidade.
- Privacidade, dados sensíveis e governança.
- Dependências de disponibilidade e configuração da plataforma.
- Casos em que AI Functions não são a solução apropriada.

### 3.4. Qualidade de dados em Lakeflow Pipelines

- Expectations.
- Regras de qualidade.
- Quarantine.
- Drop de registros inválidos.
- Fail em violações.
- Métricas de qualidade.
- Registro e observabilidade.
- Estratégias de tratamento de dados ruins.
- Separação entre rejeição, quarentena e correção.
- Impacto de regras de qualidade na confiabilidade do pipeline.

## DOMÍNIO 4 — MONITORING AND ALERTING (10%)

<badge>10% — prioridade alta</badge>

### 4.1. System Tables

- Conceito e finalidade.
- Billing.
- Compute.
- Access.
- Lakeflow.
- Auditoria.
- Uso e custo.
- Atribuição de custos a workloads.
- Monitoramento de jobs e pipelines.
- Consultas e joins entre tabelas de sistema.
- Retenção, permissões e limites de disponibilidade.

### 4.2. Monitoramento por API, CLI e SDK

- Databricks REST API.
- Databricks CLI.
- SDK, quando aplicável.
- Monitoramento de Jobs.
- Monitoramento de Pipelines.
- Estados de execução.
- Métricas e histórico.
- Automação de coleta e observabilidade.
- Autenticação e permissões mínimas necessárias.

### 4.3. Event Logs e saúde de pipelines

- Lakeflow Pipeline event logs.
- Eventos de atualização.
- Métricas de execução.
- Data quality metrics.
- Diagnóstico de falhas.
- Linhagem e estado do pipeline.
- Interpretação de eventos e métricas.

### 4.4. Lakehouse Alerts e alertas operacionais

- Alertas de métricas de negócio governadas.
- Qualidade de dados.
- Anomalias.
- Uso e custo.
- Saúde de SQL warehouses e queries.
- Eventos de auditoria e segurança.
- Qualidade de AI agents, quando aplicável.
- Branching de Lakeflow Jobs.
- Configuração de notificações e limiares.
- Evitar ruído, alertas redundantes e ausência de ação operacional.

### 4.5. Monitoramento de Jobs

- Lakeflow Jobs UI.
- Jobs API.
- Status e duração.
- Performance metrics.
- Falhas, retries e notificações.
- Tendências e histórico.
- Relação entre observabilidade, SLOs e operação.

## DOMÍNIO 5 — COST & PERFORMANCE OPTIMIZATION (15%)

<badge>15% — prioridade crítica</badge>

### 5.1. Unity Catalog Managed Tables e manutenção

- Managed tables.
- External tables, quando relevantes à comparação.
- Responsabilidades de armazenamento e ciclo de vida.
- Redução de overhead operacional.
- Predictive Optimization.
- Manutenção automática.
- Escolha conforme workload, governança e custo.

### 5.2. Layout e organização física de dados

- Delta file layout.
- Particionamento tradicional.
- Liquid Clustering.
- `CLUSTER BY AUTO`.
- ZORDER como técnica legada/comparativa quando aplicável.
- Data skipping.
- File pruning.
- Estatísticas.
- Tamanho de arquivos.
- Compaction.
- OPTIMIZE.
- Reclustering.
- Relação entre padrão de consulta, cardinalidade e organização física.
- Comparação entre Liquid Clustering e particionamento/ZORDER.

### 5.3. Deletion Vectors e Change Data Feed

- Deletion Vectors.
- Atualizações e deletes em nível de linha.
- Write amplification.
- Impacto na leitura e manutenção.
- Compatibilidade e requisitos.
- Change Data Feed (CDF).
- Captura de inserts, updates e deletes.
- Processamento incremental downstream.
- Propagação de deletes.
- Retenção e disponibilidade do histórico de alterações.

### 5.4. Caching

- Delta cache / disk cache.
- Cache de dados repetidamente lidos.
- Condições para benefício.
- Efeitos sobre leitura, custo e latência.
- Limitações, invalidação e comportamento.
- Diferença entre cache de dados, cache de resultados e persistência Spark, quando aplicável.
- Quando evitar cache.

### 5.5. Query Profile e diagnóstico de performance

- Query Profile.
- Data skipping ineficiente.
- Estratégias de join.
- Shuffle.
- Skew.
- Leitura excessiva.
- Escrita e arquivos pequenos.
- Gargalos de CPU, memória, I/O e rede.
- Interpretação de métricas.
- Relação entre plano lógico/físico e execução observada.
- Processo sistemático de otimização: medir, formular hipótese, alterar e validar.

### 5.6. Decisões de custo e performance

- Serverless versus compute clássico, quando aplicável.
- Tamanho e tipo de compute.
- Concorrência e isolamento.
- Latência versus throughput.
- Custo de ingestão, transformação, armazenamento e consulta.
- Trade-offs entre materialized views e streaming tables.
- Impacto de manutenção automática.
- Evitar otimizações prematuras sem evidência.

## DOMÍNIO 6 — ENSURING DATA SECURITY AND COMPLIANCE (8%)

<badge>8% — prioridade alta</badge>

### 6.1. Controle de acesso e least privilege

- Unity Catalog securable objects.
- ACLs e privilégios.
- Workspaces e recursos.
- Princípio do menor privilégio.
- Ownership.
- Grants e revokes.
- Permissões em catalogs, schemas, tables, views, functions, volumes e conexões, conforme aplicável.
- Separação de responsabilidades.
- Identidade, grupos e service principals.

### 6.2. ABAC e governed tags

- Attribute-Based Access Control.
- Governed tags.
- Políticas centralizadas.
- Row filters.
- Column masks.
- Aplicação em escala.
- Herança e avaliação de políticas.
- Diferença entre RBAC e ABAC.
- Cenários de uso e limites.

### 6.3. Proteção de dados confidenciais e PII

- PII detection e classificação.
- Anonimização.
- Pseudonimização.
- Hashing.
- Tokenization.
- Suppression.
- Generalization.
- Column masks e recursos do Unity Catalog.
- Proteção em workloads batch e streaming.
- Segurança no desenvolvimento e nos logs.
- Prevenção de exposição acidental.

### 6.4. Retenção e expurgo de dados

- Políticas de retenção.
- Data purging.
- Right to erasure / right to be forgotten.
- Deletes em Delta Lake.
- Histórico, time travel e VACUUM.
- CDF e propagação de exclusões.
- Retenção de backups e sistemas downstream.
- Limitações de apagar fisicamente dados imediatamente.
- Evidência e auditoria de conformidade.
- Não tratar DELETE lógico como prova automática de expurgo físico completo.

## DOMÍNIO 7 — DATA GOVERNANCE (5%)

### 7.1. Metadados e discoverability

- Unity Catalog tags.
- Governed tags.
- Comments.
- Metadados em catalogs, schemas, tabelas, colunas e demais objetos suportados.
- Descoberta e compreensão de ativos de dados.
- Padrões de nomenclatura e documentação.
- Responsabilidade e ownership.

### 7.2. Herança de permissões

- Hierarquia de Unity Catalog.
- Catalogs.
- Schemas.
- Objetos.
- Permission inheritance.
- Grants em níveis superiores.
- Efeitos sobre objetos existentes e criados posteriormente.
- Exceções, ownership e privilégios específicos.
- Separação entre metadados, acesso e políticas de segurança.

## DOMÍNIO 8 — DEBUGGING AND DEPLOYING (10%)

### 8.1. Diagnóstico

- Spark UI.
- Cluster logs.
- System Tables.
- Query Profile.
- Logs de Jobs e Pipelines.
- Diagnóstico de falhas de execução.
- Erros de dependência.
- Problemas de schema e dados.
- Falhas de compute.
- Problemas de permissões.
- Identificação de causa raiz versus sintoma.

### 8.2. Recuperação de Jobs

- Job repair.
- Repair runs.
- Parameter overrides.
- Retry e recuperação.
- Reexecução seletiva de tasks.
- Idempotência.
- Prevenção de duplicidade e efeitos colaterais.
- Critérios para corrigir configuração versus reprocessar dados.

### 8.3. Declarative Automation Bundles

- Nome atual: Declarative Automation Bundles.
- Nomenclatura anterior: Databricks Asset Bundles / DABs.
- `databricks.yml`.
- Recursos declarativos.
- Targets e ambientes.
- Validação e deploy.
- CLI.
- Variáveis, parâmetros e overrides.
- Dependências.
- Estrutura de projeto Python.
- CI/CD.
- Troubleshooting de deployment.
- Deploy reprodutível e controle de drift.

### 8.4. Git folders e CI/CD

- Git folders (nomenclatura atual; reconhecer Repos em materiais antigos).
- Integração com Git.
- Branches e pull requests.
- Deploy de notebooks e código.
- Ambientes de desenvolvimento, homologação e produção.
- Versionamento e revisão.
- Pipelines de CI/CD.
- Segredos e configurações.
- Estratégias de rollback.

## DOMÍNIO 9 — DATA MODELING (5%)

### 9.1. Layout de tabelas para grandes volumes

- Modelagem orientada ao padrão de acesso.
- Granularidade (grain).
- Chaves.
- Particionamento adequado.
- Clustering alinhado aos padrões de relacionamento e consulta.
- Liquid Clustering.
- Balanced file sizes.
- Compaction.
- Delta e Iceberg.
- Trade-offs entre escrita, leitura, manutenção e custo.

### 9.2. Modelagem dimensional

- Star schema.
- Snowflake schema.
- Fact tables.
- Dimension tables.
- Grain.
- Chaves substitutas e naturais.
- Dimensões conformadas.
- SCD Type 1 e Type 2.
- Fatos e dimensões em workloads analíticos.
- Modelagem para consultas e agregações.

### 9.3. Materialized Views e Unity Catalog Metric Views

- Materialized Views.
- Pré-cálculo de agregações.
- Atualização e refresh incremental.
- Casos de uso e trade-offs.
- Unity Catalog Metric Views.
- Métricas governadas e reutilizáveis.
- Definição única de métricas de negócio.
- Consistência semântica entre consumidores.
- Diferença entre camada física pré-computada e camada semântica de métricas.

---

# 6. CONTEÚDOS TRANSVERSAIS E COMPLEMENTARES

Estes assuntos devem ser abordados quando necessários para explicar os objetivos oficiais, mesmo que não constituam um domínio independente.

## 6.1. Fundamentos Apache Spark necessários

- Driver, Executors, Workers e cluster.
- SparkSession e DataFrame.
- Transformations e Actions.
- Lazy evaluation.
- Jobs, Stages e Tasks.
- DAG e Shuffle.
- Narrow e Wide dependencies.
- Catalyst e planos de execução.
- Particionamento e paralelismo.
- Broadcast joins e estratégias de join.
- Data skew.
- Cache e persistência.
- Structured Streaming.
- Watermarks, checkpoints e estado.

O nível de profundidade deve ser o necessário para resolver problemas avançados na plataforma Databricks; não transformar o Study Hub em um curso genérico completo de Apache Spark Associate.

## 6.2. Delta Lake

- Transaction log.
- ACID e concorrência.
- MERGE, UPDATE e DELETE.
- Time travel e retenção.
- CDF.
- Deletion Vectors.
- OPTIMIZE.
- Liquid Clustering.
- Data skipping.
- Managed tables.
- Compatibilidade e protocolos.

## 6.3. Arquitetura Lakehouse e Medallion

- Bronze, Silver e Gold.
- Responsabilidade de cada camada.
- Raw/append-only ingestion.
- Limpeza, normalização e qualidade.
- Modelagem e serving.
- Batch e streaming.
- Reprocessamento e idempotência.
- Linhagem e governança.
- Decisões de materialização.

## 6.4. Tópicos úteis do curso sem destaque explícito no Exam Guide

- Multiplex Bronze.
- Stream-stream joins em profundidade.
- Custom stateful processing.
- `dropDuplicatesWithinWatermark`.
- Window frame avançado.
- SQL syntax e funções complementares.
- Python UDFs e Pandas UDFs em maior profundidade.
- Wheel packages em Unity Catalog Volumes.
- Databricks REST API e Pipelines REST API em maior profundidade.
- Cluster best practices.
- Debugging de notebooks.
- Delta Sharing como nomenclatura histórica e técnica relacionada ao OpenSharing.
- ORC, Avro, XML e outros formatos de dados.
- Bucketing, salting, Garbage Collection e otimizações Spark gerais.

Esses assuntos devem ser classificados como **Complementar**, **Aprofundamento** ou **Contexto**, a menos que também sejam necessários para um objetivo oficial.

---

# 7. NOMENCLATURA E EVOLUÇÃO DE PRODUTO

A aplicação deverá ajudar o estudante a reconhecer nomes antigos presentes em cursos, artigos, questões e documentação, sem confundir nomenclatura com produto ou semântica.

Manter uma tabela de nomenclatura com:

| Nome atual / vigente | Nome anterior ou relacionado | Regra de apresentação |
|---|---|---|
| Lakeflow Jobs | Databricks Workflows | Explicar a nomenclatura atual e reconhecer o nome anterior |
| Lakeflow Pipelines / Lakeflow Spark Declarative Pipelines | Delta Live Tables (DLT) e nomenclaturas intermediárias | Confirmar o nome usado na documentação vigente para cada recurso |
| AUTO CDC APIs | APPLY CHANGES | Apresentar AUTO CDC como nomenclatura atual do guia de 2026 e reconhecer APPLY CHANGES |
| Declarative Automation Bundles | Databricks Asset Bundles (DABs) | Explicar a transição e preservar compatibilidade com materiais anteriores |
| Git folders | Repos | Reconhecer nomenclatura anterior |
| OpenSharing | Delta Sharing / protocolos de compartilhamento relacionados | Explicar D2D e Databricks-to-Open; não presumir equivalência integral em todos os contextos |

Não aplicar substituições automáticas sem verificar contexto, versão e documentação. Registrar a data de validação de cada nomenclatura.

---

# 8. REQUISITOS PEDAGÓGICOS E PADRÃO DOS CONTEÚDOS

## 8.1. Estrutura padrão de cada tópico

Cada tópico relevante deverá seguir, quando aplicável, esta estrutura:

1. **Definição:** o que é.
2. **Objetivo:** por que existe.
3. **Problema resolvido:** qual necessidade de engenharia atende.
4. **Contexto de arquitetura:** onde se encaixa na plataforma.
5. **Funcionamento interno:** como opera.
6. **Sintaxe e implementação:** SQL, Python/PySpark, configuração ou CLI.
7. **Parâmetros e opções:** argumentos, defaults e efeitos.
8. **Pré-requisitos:** permissões, compute, runtime, formato e dependências.
9. **Exemplo completo:** cenário, dados, código e resultado esperado.
10. **Interpretação:** como analisar a execução e o resultado.
11. **Trade-offs:** custo, performance, latência, confiabilidade e manutenção.
12. **Falhas e troubleshooting:** sintomas, causas e correções.
13. **Segurança e governança:** quando pertinente.
14. **Comparações:** alternativas e critérios de escolha.
15. **Relação com o exame:** objetivo oficial atendido e peso do domínio.
16. **Referências:** links oficiais e versão consultada.

Não forçar todos os itens em conceitos simples. Para assuntos críticos, não aceitar explicações superficiais.

## 8.2. Exemplos de implementação

Os exemplos deverão ser orientados a cenários reais de engenharia de dados, não apenas snippets isolados.

Sempre que possível, apresentar:

- Contexto e requisito do negócio.
- Arquitetura do fluxo.
- Dataset de entrada pequeno e compreensível.
- Código Python/PySpark ou SQL.
- Configurações relevantes.
- Saída esperada.
- Explicação passo a passo.
- Implicações operacionais.
- Alternativas e motivos para escolher uma abordagem.

Identificar claramente se o exemplo é:

- Apache Spark open source.
- Databricks Runtime.
- Databricks SQL.
- Lakeflow Jobs.
- Lakeflow Pipelines.
- Unity Catalog.
- Delta Lake.
- Integração externa.

Não misturar APIs de Scala com Python. Não apresentar pseudocódigo como código executável. Se o código depender de recursos de workspace, indicar os pré-requisitos.

## 8.3. Cenários e decisões técnicas

Utilizar cenários explicativos para ensinar decisões, por exemplo:

- Streaming table ou materialized view?
- Structured Streaming ou Lakeflow Pipelines?
- Auto Loader ou Lakeflow Connect?
- CDC gerenciado ou lógica customizada?
- Delta CDF ou leitura incremental tradicional?
- Liquid Clustering ou particionamento?
- Deletion Vectors ou reescrita de arquivos?
- Managed table ou external table?
- OpenSharing, Clean Room ou Lakehouse Federation?
- UDF nativa, Python UDF, Pandas UDF ou SQL UDF?
- Serverless ou compute clássico?
- ABAC ou grants tradicionais?
- Materialized View ou Metric View?
- Reexecutar uma task ou reparar um Job?
- Cache ou leitura direta?

Cada comparação deverá apresentar requisitos, vantagens, limitações, custo operacional e critérios de escolha. Não declarar uma alternativa universalmente superior.

## 8.4. Tabelas comparativas obrigatórias

Criar comparações, pelo menos, para:

- Streaming table vs Materialized View.
- Structured Streaming vs Lakeflow Pipelines.
- AUTO CDC vs CDC customizado.
- SCD Type 1 vs SCD Type 2.
- Auto Loader vs Lakeflow Connect.
- Batch vs Streaming.
- Append-only ingestion vs CDC.
- Delta CDF vs CDC da fonte.
- Delta vs Iceberg nos contextos relevantes do exame.
- OpenSharing vs Lakehouse Federation vs Clean Rooms.
- Managed tables vs External tables.
- Liquid Clustering vs particionamento vs ZORDER.
- Deletion Vectors vs reescrita de arquivos.
- Predictive Optimization vs manutenção manual.
- Delta cache vs Spark cache/persist, quando aplicável.
- Python UDF vs Pandas UDF vs SQL UDF vs funções nativas.
- Unity Catalog RBAC/grants vs ABAC/governed tags.
- Row filters vs column masks.
- Anonimização vs pseudonimização.
- Job retry vs repair run.
- Declarative Automation Bundles vs deploy manual.
- Materialized Views vs Metric Views.
- Star schema vs Snowflake schema.
- Unit tests vs integration tests.
- Spark UI vs Query Profile vs System Tables vs Pipeline Event Logs.

## 8.5. Diagramas

Utilizar SVG nativo e diagramas explicativos para:

- Arquitetura Lakehouse e Medallion.
- Fluxo de ingestão Auto Loader.
- CDC e SCD Type 1/2.
- Fluxo de Lakeflow Pipelines.
- Streaming tables e materialized views.
- Lakeflow Jobs e DAG de tasks.
- Structured Streaming: source, transformations, state, checkpoint e sink.
- Watermark e late-arriving events.
- Delta transaction log, CDF e deletion vectors.
- Liquid Clustering e layout de arquivos.
- Unity Catalog e hierarquia de objetos/permissões.
- ABAC com governed tags, row filters e column masks.
- OpenSharing, Clean Rooms e Federation.
- Declarative Automation Bundles e CI/CD.
- Monitoramento com System Tables, Query Profile, Spark UI e Event Logs.
- Modelagem dimensional e Metric Views.

Diagramas devem ensinar arquitetura, fluxo e relações; não serão apenas decorativos.

---

# 9. ARQUITETURA DA APLICAÇÃO

## 9.1. Entrega

Arquivo obrigatório:

`databricks_data_engineer_professional_study_hub.html`

Toda a aplicação deverá estar contida em um único arquivo HTML.

Tecnologias permitidas:

- HTML5.
- CSS3.
- JavaScript ES6+.
- SVG.
- Web APIs nativas.

Não exigir:

- Node.js, Python ou NPM.
- Backend ou servidor HTTP.
- Banco de dados.
- Frameworks obrigatórios.
- Bibliotecas via CDN.
- Fontes remotas.
- APIs externas.
- Conexão com workspace Databricks.

## 9.2. Execução local/offline

O HTML deverá funcionar por abertura direta via `file://`.

- Incorporar conteúdo, estilos, scripts, dados e SVGs.
- Não depender de `fetch()` para carregar arquivos locais.
- Não depender de fontes, imagens, scripts ou folhas de estilo externas.
- Tratar diferenças de suporte entre navegadores.
- Não exigir login ou credenciais.
- Links oficiais poderão abrir a internet quando o usuário desejar consultar documentação, mas a aplicação deve permanecer utilizável offline.

## 9.3. Organização interna

Mesmo em arquivo único, manter organização lógica clara:

- `CONTENT_DATA`
- `EXAM_BLUEPRINT`
- `COURSE_MAPPING`
- `GLOSSARY_DATA`
- `API_REFERENCE`
- `CODE_EXAMPLES`
- `DIAGRAM_DATA`
- `APP_STATE`
- `NAVIGATION`
- `SEARCH_ENGINE`
- `RENDERERS`
- `BOOKMARK_MANAGER`
- `PROGRESS_MANAGER`
- `STORAGE_MANAGER`
- `THEME_MANAGER`

Não incluir `QUESTION_BANK`, `QUIZ_ENGINE`, `MOCK_EXAM_ENGINE`, cronômetros ou lógica de pontuação.

## 9.4. Responsividade e acessibilidade

Compatibilidade desejada:

- Desktop.
- Notebook.
- Tablet.
- Smartphone.
- Chrome, Edge, Firefox e Safari modernos, quando disponíveis.

Implementar:

- Layout responsivo.
- Navegação lateral no desktop.
- Navegação adaptada no mobile.
- Busca acessível.
- Tabelas responsivas.
- Blocos de código com rolagem horizontal controlada.
- Foco visível.
- Navegação por teclado.
- HTML semântico.
- Contraste adequado.
- Labels e nomes acessíveis.
- Respeito à preferência de movimento reduzido.

## 9.5. Direção visual

- Profissional, técnica, minimalista e moderna.
- Inspirada em documentação técnica e ferramentas de engenharia.
- Hierarquia visual consistente.
- Tipografia legível.
- Código com destaque de sintaxe visual, sem dependência externa.
- Cards funcionais.
- Diagramas integrados.
- Tabelas comparativas.
- Badges discretos para domínio, prioridade e plataforma.
- Tema claro e escuro.
- Evitar animações excessivas.

---

# 10. ESTRUTURA DE NAVEGAÇÃO E FUNCIONALIDADES

A aplicação deverá ser organizada por domínio oficial, com navegação transversal por tecnologia e tipo de conteúdo.

## 10.1. Áreas principais

1. Dashboard / Visão geral.
2. Exam Blueprint.
3. Trilha do curso Udemy.
4. Domínio 1 — Developing Code.
5. Domínio 2 — Data Ingestion & Acquisition.
6. Domínio 3 — Data Manipulation.
7. Domínio 4 — Monitoring and Alerting.
8. Domínio 5 — Cost & Performance Optimization.
9. Domínio 6 — Security and Compliance.
10. Domínio 7 — Data Governance.
11. Domínio 8 — Debugging and Deploying.
12. Domínio 9 — Data Modeling.
13. Delta Lake Reference.
14. PySpark / Spark SQL Reference.
15. Databricks Platform Reference.
16. Glossário e nomenclatura.
17. Comparativos e decisões arquiteturais.
18. Diagramas.
19. Referências oficiais.
20. Favoritos e conteúdos marcados.

## 10.2. Dashboard

Apresentar:

- Nome da certificação.
- Versão/data do Exam Guide.
- Os nove domínios e respectivos pesos.
- Visão geral dos objetivos cobertos.
- Progresso de leitura/estudo por domínio.
- Últimos conteúdos acessados.
- Favoritos.
- Conteúdos marcados para revisão.
- Atalhos para domínios de maior peso.

Não exibir quantidade de questões, taxa de acerto, nota ou desempenho em simulados.

## 10.3. Exam Blueprint

Exibir os nove domínios na ordem oficial, seus pesos e objetivos.

Permitir:

- Abrir cada objetivo.
- Navegar aos conteúdos que o explicam.
- Ver cobertura do objetivo.
- Ver referências oficiais.
- Identificar tópicos complementares.
- Consultar data de validação do conteúdo.

## 10.4. Módulos de estudo

Cada módulo deverá oferecer:

- Índice de tópicos.
- Conteúdo técnico detalhado.
- Exemplos e snippets.
- Diagramas.
- Comparações.
- Notas de compatibilidade.
- Referências.
- Botão de marcar como estudado.
- Botão de favorito.
- Marcação “revisar depois”.
- Navegação para tópico anterior/próximo.
- Links para objetivos relacionados.

## 10.5. Catálogo de APIs, SQL e comandos

Criar referências pesquisáveis para:

- APIs PySpark relevantes.
- Funções Spark SQL.
- Funções Delta Lake.
- Funções e APIs Lakeflow.
- AUTO CDC.
- APIs Unity Catalog.
- Declarative Automation Bundles.
- Databricks CLI.
- REST API.
- System Tables.
- AI Functions.

Cada entrada deverá conter, quando aplicável:

- Nome e namespace.
- Finalidade.
- Sintaxe/assinatura.
- Parâmetros.
- Retorno.
- Exemplo.
- Limitações.
- Compatibilidade.
- Fonte oficial.
- Domínio do exame relacionado.

## 10.6. Busca global e filtros

A busca deverá encontrar:

- Conceitos.
- APIs.
- Comandos.
- Domínios.
- Objetivos do exame.
- Exemplos.
- Comparações.
- Termos antigos e atuais.

Filtros sugeridos:

- Domínio.
- Tecnologia.
- Tipo de conteúdo.
- Prioridade.
- Plataforma/escopo.
- Nível de profundidade.
- Conteúdo estudado ou não estudado.
- Favoritos.

## 10.7. Glossário e nomenclatura

Disponibilizar glossário com:

- Termo em inglês.
- Explicação em português.
- Sigla e expansão.
- Termos antigos/atuais.
- Domínio relacionado.
- Referência.

## 10.8. Progresso pessoal

Registrar apenas progresso de estudo:

- Domínios visitados.
- Tópicos estudados.
- Favoritos.
- Itens para revisar.
- Último acesso.
- Preferências visuais.

Não registrar respostas de prova, pontuação ou desempenho em quizzes, pois tais funcionalidades não fazem parte do produto.

---

# 11. PERSISTÊNCIA LOCAL

Utilizar `localStorage` quando disponível para:

- Progresso de leitura.
- Tópicos estudados.
- Favoritos.
- Itens para revisar.
- Última posição.
- Preferências e tema.

O comportamento de `localStorage` em `file://` pode variar entre navegadores.

Portanto:

- Implementar tratamento de exceções.
- Não presumir persistência disponível.
- Oferecer exportação e importação JSON.
- Validar os dados importados.
- Não prometer sincronização entre dispositivos.
- Permitir reset mediante confirmação.

---

# 12. SIMULAÇÕES DIDÁTICAS E LIMITES DE EXECUÇÃO

A aplicação não terá Python, JVM, Spark, Databricks Runtime ou acesso a um workspace instalado no navegador.

Portanto:

- Não tentar executar PySpark real.
- Não simular conexão com Databricks.
- Não apresentar saídas pré-definidas como execução real.
- Não criar interfaces que finjam executar Jobs ou Pipelines.

É permitido apresentar exemplos estáticos e interativos de leitura, nos quais o usuário possa expandir etapas, visualizar datasets de entrada e resultados esperados. Toda saída deverá ser identificada como **resultado ilustrativo previamente definido**.

Para prática executável, orientar o uso de um ambiente Databricks real ou de instalação local compatível, sem tornar isso requisito para abrir o Study Hub.

---

# 13. GOVERNANÇA DO CONTEÚDO E RASTREABILIDADE

Cada tópico deverá possuir metadados estruturados:

- `topic_id`
- `title`
- `domain_id`
- `official_objectives`
- `course_sections`
- `priority`
- `content_type`
- `technology_scope`
- `version_scope`
- `last_validated`
- `official_references`
- `related_topics`
- `status`

## 13.1. Classificação de conteúdo

Utilizar:

- **OFICIAL-EXAME:** diretamente relacionado a um objetivo do Exam Guide vigente.
- **SUPORTE:** conhecimento necessário para compreender ou implementar um objetivo oficial.
- **COMPLEMENTAR:** conteúdo útil do curso ou aprofundamento que não aparece explicitamente no guia.
- **PLATAFORMA:** comportamento específico do Databricks.
- **APACHE-SPARK:** comportamento do projeto Apache Spark.
- **DELTA-LAKE:** comportamento do ecossistema Delta Lake.

Um tópico pode ter mais de uma classificação.

## 13.2. Matriz de rastreabilidade

Manter uma matriz que conecte:

`Objetivo oficial → tópico do Study Hub → aula/assunto Udemy → exemplo → referência oficial → status de validação`

Nenhum objetivo oficial deverá ficar sem tópico associado.

Quando o curso não cobrir um objetivo, registrar a lacuna e criar conteúdo complementar.

Quando um conteúdo do curso não tiver correspondência direta no guia, preservá-lo como complementar, sem atribuir a ele peso oficial.

---

# 14. DOCUMENTOS DE CONTROLE DO PROJETO

Manter, quando o fluxo de trabalho permitir, os seguintes documentos:

- `PROJECT_SPEC.md` — contrato funcional, técnico e pedagógico.
- `CURRICULUM_MAP.md` — mapeamento dos nove domínios, objetivos oficiais e aulas do curso.
- `PROJECT_STATE.md` — estado atual, decisões tomadas e próximas etapas.
- `TECHNICAL_DECISIONS.md` — decisões arquiteturais e justificativas.
- `CONTENT_COVERAGE.md` — cobertura por objetivo oficial.
- `SOURCE_REGISTER.md` — fontes, datas de consulta, versões e confiabilidade.
- `CHANGELOG.md` — histórico de alterações.

Não presumir que esses arquivos já existem. Criá-los ou atualizá-los conforme a etapa do projeto.

---

# 15. ESTRATÉGIA DE DESENVOLVIMENTO

Desenvolver incrementalmente, com validação entre etapas.

## FASE 1 — Validação do escopo e blueprint

- Confirmar o Exam Guide vigente.
- Consolidar os nove domínios e pesos.
- Extrair todos os objetivos oficiais.
- Mapear o curso Udemy para os objetivos.
- Identificar lacunas.
- Aprovar a matriz de conteúdo.

**Critério de saída:** 100% dos objetivos oficiais rastreados, sem alegar que todos já estão aprofundados.

## FASE 2 — Arquitetura da informação e UX

- Definir navegação por domínio.
- Definir navegação transversal.
- Definir estrutura de conteúdo.
- Definir modelo de metadados.
- Definir identidade visual.
- Definir busca e filtros.
- Definir comportamento offline.

**Critério de saída:** arquitetura da aplicação aprovada antes da implementação completa.

## FASE 3 — Protótipo funcional

- HTML base.
- CSS e responsividade.
- Navegação.
- Dashboard.
- Blueprint.
- Busca.
- Tema.
- Estrutura de dados.
- Persistência básica.

**Critério de saída:** aplicação navegável, offline e com conteúdo demonstrativo identificado.

## FASE 4 — Produção do conteúdo

Produzir os domínios na ordem oficial, priorizando profundidade e rastreabilidade:

1. Developing Code for Data Processing.
2. Cost & Performance Optimization.
3. Data Ingestion & Acquisition.
4. Data Manipulation.
5. Monitoring and Alerting.
6. Debugging and Deploying.
7. Ensuring Data Security and Compliance.
8. Data Governance.
9. Data Modeling.

A ordem de produção pode priorizar peso e dependências, mas a navegação final deverá respeitar a ordem oficial do Exam Guide.

**Critério de saída:** cada objetivo oficial possui explicação, exemplo ou referência adequada e status de validação.

## FASE 5 — Referências e recursos de estudo

- Catálogo de APIs e comandos.
- Glossário.
- Comparações.
- Diagramas.
- Favoritos.
- Marcação de estudo.
- Referências cruzadas.

## FASE 6 — Validação técnica e pedagógica

- Validar sintaxe e APIs.
- Validar compatibilidade.
- Revisar nomenclaturas.
- Conferir links oficiais.
- Conferir rastreabilidade.
- Revisar exemplos e resultados.
- Verificar que nenhum recurso foi apresentado como universal quando depende de Databricks.
- Verificar ausência de simulados e quizzes.
- Testar navegação, busca, responsividade e persistência.
- Testar abertura via `file://` e funcionamento offline.

Cada fase deverá preservar o que já foi aprovado. Não simplificar ou remover conteúdo existente sem registrar a alteração e obter autorização quando houver impacto de escopo.

---

# 16. CRITÉRIOS DE ACEITAÇÃO

## 16.1. Cobertura do exame

- [ ] A versão do Exam Guide está identificada.
- [ ] Os nove domínios oficiais estão contemplados.
- [ ] Os pesos totalizam 100%.
- [ ] Todos os objetivos oficiais possuem rastreabilidade.
- [ ] O domínio 1 recebe profundidade compatível com 23%.
- [ ] O domínio 5 recebe profundidade compatível com 15%.
- [ ] Os demais domínios possuem cobertura integral.
- [ ] As lacunas do curso foram complementadas.
- [ ] Conteúdos complementares não são apresentados como objetivos oficiais.
- [ ] A terminologia atual e anterior está contextualizada.

## 16.2. Qualidade técnica e pedagógica

- [ ] Os conteúdos explicam conceito, funcionamento e aplicação.
- [ ] Os cenários apresentam trade-offs.
- [ ] Os exemplos distinguem Spark, Databricks, Delta Lake e Lakeflow.
- [ ] Os exemplos de Python/PySpark e SQL são coerentes.
- [ ] As APIs e comandos foram validados.
- [ ] As dependências de versão, compute e permissões são identificadas.
- [ ] Há diagramas úteis e comparações.
- [ ] Há fontes oficiais por tópico.
- [ ] Não há garantias de exactly-once sem explicar as condições.
- [ ] Não há comportamento fictício apresentado como real.

## 16.3. Aplicação

- [ ] Arquivo HTML único e autocontido.
- [ ] Funciona offline e via `file://`.
- [ ] Sem dependências externas obrigatórias.
- [ ] Navegação funcional.
- [ ] Busca funcional.
- [ ] Filtros funcionais.
- [ ] Layout responsivo.
- [ ] Tema claro e escuro.
- [ ] Catálogo de APIs e glossário.
- [ ] Diagramas e comparações.
- [ ] Favoritos e marcação de estudo.
- [ ] Persistência com tratamento de erros.
- [ ] Exportação e importação JSON.
- [ ] Sem simulados, quizzes, flashcards, cronômetros ou pontuação.

## 16.4. Qualidade de implementação

- [ ] Sem erros críticos de JavaScript.
- [ ] Sem chamadas externas necessárias para renderização.
- [ ] Sem links externos obrigatórios para funcionamento.
- [ ] Sem APIs fictícias.
- [ ] Sem conteúdo duplicado sem propósito.
- [ ] Sem conteúdo essencial superficial.
- [ ] Sem referências desatualizadas não identificadas.
- [ ] Sem mistura indevida de funcionalidades Spark e Databricks.

---

# 17. DIRETRIZES AO MODELO DESENVOLVEDOR

Atuar simultaneamente como:

- Engenheiro de dados sênior especializado em Databricks.
- Especialista em Apache Spark, PySpark e Spark SQL.
- Especialista em Delta Lake.
- Especialista em Lakeflow, Unity Catalog e arquitetura Lakehouse.
- Especialista em segurança, governança, observabilidade e performance.
- Arquiteto de software e aplicações educacionais.
- Especialista em UX/UI e front-end HTML/CSS/JavaScript.
- Instrutor técnico para certificações de nível Professional.

Regras obrigatórias:

1. O Exam Guide oficial vigente é a referência de escopo da certificação.
2. O curso Udemy é referência complementar, não substitui o Exam Guide.
3. Não criar simulados, provas, quizzes, bancos de questões ou flashcards.
4. Não reduzir o nível técnico para Associate.
5. Não confundir conhecimento genérico de Spark com funcionalidades Databricks.
6. Não inventar APIs, comandos, configurações ou garantias.
7. Não esconder limitações de versão, cloud, runtime, compute ou permissões.
8. Não afirmar que uma saída ilustrativa foi executada.
9. Não otimizar por estética sacrificando precisão.
10. Preservar a rastreabilidade entre objetivos, conteúdos, exemplos e fontes.
11. Sinalizar incertezas e divergências documentais em vez de resolvê-las por suposição.
12. Trabalhar incrementalmente e aguardar aprovação das etapas que definem escopo ou arquitetura.

## ENTREGA FINAL

Um arquivo `databricks_data_engineer_professional_study_hub.html`, completo, autocontido, responsivo, interativo e utilizável offline, que funcione como ambiente profissional de estudo aprofundado e consulta técnica para a certificação **Databricks Certified Data Engineer Professional**.

O produto deverá cobrir integralmente os nove domínios e objetivos do Exam Guide vigente, complementar as lacunas do curso Udemy, oferecer exemplos e referências confiáveis e permitir estudo organizado sem reproduzir funcionalidades de simulados ou provas.

**Esta especificação é o contrato do produto. Não reduzir seu escopo por conveniência de implementação. Se houver limitações técnicas ou mudanças no Exam Guide, documentá-las e propor uma solução compatível com a execução offline.**
