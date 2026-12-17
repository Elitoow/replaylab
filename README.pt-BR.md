# ReplayLab

Ferramenta local-first de testes de regressão, geração de relatórios de execução e comparação para desenvolvimento de software e jogos.

O ReplayLab tem duas partes independentes: uma CLI pequena em Python que executa somente demonstrações sintéticas fixas, e um playground no navegador que importa relatórios JSON locais. Relatórios importados são tratados como dados; nenhuma das interfaces executa comandos presentes em um relatório.

Todos os casos e valores incluídos são sintéticos. Eles demonstram aprovação, falha controlada, regressão, melhoria, timeout, variação de duração, teste novo e teste removido. Não são resultados de um projeto real nem de um sistema de engenharia.

![Execução CLI para Web do ReplayLab no desktop](docs/assets/replaylab-d03-cli-desktop.png)

![Execução CLI para Web do ReplayLab no mobile](docs/assets/replaylab-d03-cli-mobile.png)

## Início rápido

A CLI usa somente a biblioteca padrão do Python 3.10+. A suíte completa requer Node.js 22 ou 24 e Chromium.

Na raiz do repositório, gere os relatórios demonstrativos reproduzíveis:

```sh
python -m cli_public.replaylab_cli demo --profile baseline --out examples/release-demo-v0.1.0/baseline
python -m cli_public.replaylab_cli demo --profile current --out examples/release-demo-v0.1.0/current
python -m cli_public.replaylab_cli compare \
  --baseline examples/release-demo-v0.1.0/baseline/run.json \
  --current examples/release-demo-v0.1.0/current/run.json \
  --out examples/release-demo-v0.1.0/comparison
```

As saídas JSON `baseline` e `current` usam o formato `cases[]` compatível com P05.2. A comparação da CLI separa `regression`, `improved`, `added`, `removed`, `duration_changed` e `unchanged`. Diferenças de duração abaixo de 200 ms são tratadas como variação entre execuções. Uma mudança de duração isolada nunca conta como regressão funcional.

Abra o playground localmente:

```sh
python -m http.server 8877 --bind 127.0.0.1 --directory web
```

Acesse `http://127.0.0.1:8877/` e importe `run.json` das pastas baseline e current. A aplicação funciona sob `/replaylab/` e não envia arquivos importados a um servidor.

Uma demonstração já gerada está em [`examples/release-demo-v0.1.0`](examples/release-demo-v0.1.0/README.md).

## Comportamento e limites da CLI

- `demo` oferece somente dois perfis incluídos. Cada operação dos processos filhos vem de uma lista interna fixa; nenhum arquivo de suíte ou relatório importado fornece comandos.
- Cada processo filho usa um diretório temporário, timeout e campos de stdout/stderr limitados. Isso separa processos e diretórios, mas não é uma sandbox do sistema operacional.
- `compare` lê JSON local como dado não confiável, rejeita JSON malformado ou com chaves repetidas, IDs repetidos, durações inválidas e arquivos/logs excessivos; então gera JSON e HTML escapado.
- O playground importa relatórios P05.1 `tools[]` e P05.2 `cases[]`, compara estados, mostra diferenças de duração à parte, oferece filtros e inspeção de logs, e exporta JSON/CSV. Campos CSV são neutralizados contra fórmulas de planilha; isso altera sua representação exportada por segurança.
- O playground não executa a CLI e pode ser usado sem Python ou materiais históricos.

Consulte [`docs/CLI.md`](docs/CLI.md), [`docs/FORMAT.md`](docs/FORMAT.md), [`docs/SECURITY.md`](docs/SECURITY.md) e [`docs/PROVENANCE.md`](docs/PROVENANCE.md).

## Testes e CI

```sh
npm ci
npx playwright install chromium
npm test
```

`npm test` executa a suíte Node/Chromium preservada da D.02, o fluxo de integração CLI-Web em Chromium e os testes da CLI em Python. O CI está preparado para Windows e Linux com Node 22/24 e Python 3.12. O deploy GitHub Pages está separado e é exclusivamente manual por `workflow_dispatch`.

## Proveniência e licença

O ReplayLab foi desenvolvido sob direção do proprietário, com assistência de IA. A CLI de perfis fixos e os fixtures sintéticos são trabalho novo; o playground web preserva a implementação privada da D.02. Os quatro ZIPs históricos, a CLI P05 recuperada, seus resultados privados e o patch Windows do P05.2 estão excluídos.

O proprietário autorizou MIT para o código próprio do ReplayLab e os recursos sintéticos deste candidato. O arquivo `LICENSE` aplica essa licença ao material autorizado. Playwright e playwright-core são dependências apenas de desenvolvimento, licenciadas sob Apache-2.0; consulte [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). A aplicação não incorpora bibliotecas de terceiros em runtime, recursos remotos, telemetria ou serviços externos de dados.

As demonstrações da CLI são testes computacionais. Elas não comprovam correção em projetos reais, precisão de engenharia ou `integration_validated` para as suítes históricas.

## Histórico do projeto

- **Publicação:** repositório criado em 2026-12-06.
- **Linha de origem:** As datas originais de desenvolvimento não foram verificadas; a data de criação do repositório é a única data verificada.
- **Último push verificado:** 2026-12-16. Estado: v0.1.0-experimental.
- **Desenvolvimento e uso de IA:** A maior parte do código foi gerada com assistentes de IA (incluindo Codex, ChatGPT e Claude) sob a direção do autor; algumas partes foram escritas pelo autor. Não se reivindica autoria linha a linha. Contribuição do autor: requisitos, direção técnica, conhecimento do domínio, testes, avaliação de qualidade, integração e decisões.
