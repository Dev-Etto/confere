<h1 align="center">confere</h1>

<p align="center">
  <a href="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml"><img src="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml/badge.svg?branch=develop" alt="CI"></a>
</p>

<p align="center">
  <strong>Motor de conciliação financeira determinístico e explicável para Node.js.</strong><br/>
  O seu dinheiro bate? <code>confere</code>.
</p>

<p align="center">
  <a href="./README.md">Read in English</a>
</p>

> 🚧 **Em construção.** A confere está sendo desenvolvida em público e **ainda não foi publicada no npm**.
> A API abaixo é o desenho planejado e pode mudar antes da v1.0. Acompanhe o [roadmap](#roadmap) e as [issues](https://github.com/Dev-Etto/confere/issues).

---

## O problema

O seu sistema diz que recebeu **R$ 480.000** no mês. O banco depositou **R$ 472.318**.
Onde está a diferença? Taxas, um Pix duplicado, um estorno, um repasse que liquida em D+30 ou um dinheiro que nunca entrou?

Toda fintech, marketplace e SaaS que cobra clientes precisa responder essa pergunta. A maioria dos times responde com planilha ou com um script interno frágil. Go, .NET, PHP e Elixir têm libs de conciliação; **Node.js e TypeScript não têm uma de referência**. A confere quer ser essa lib.

## O que a confere faz

A confere compara **o que o seu sistema registrou** com **o que de fato aconteceu com o dinheiro** (extratos bancários, relatórios de PSP), casa cada transação e **explica cada diferença**.

```ts
import { confere, explain } from "confere";

const report = confere(pagamentos, extrato);

report.summary;
// { matched: 1840, breaks: 12, unexplained: { BRL: 768200 } }

explain(report, "pg_123")?.text;
// ✗ pg_123 (R$ 100,00 · 03/12/2026) não casou
//   • reference: txid "E123..." não existe no extrato
//   • amount-date: quase! extrato#88 tem R$ 100,00, mas em 06/12/2026 (janela ±2 dias, faltou 1)
```

Todo resultado cai em um de três grupos:

| Resultado                   | Exemplo                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------- |
| ✅ **Casou**                | Um Pix de R$ 100 com o mesmo txid dos dois lados                                       |
| 🟡 **Casou com explicação** | R$ 100 vendidos, R$ 96,01 recebidos: a diferença é a taxa do PSP                       |
| 🔴 **Divergência**          | Pago no sistema e ausente no extrato, duplicado, ou com valor diferente sem explicação |

## Princípios

São garantias, não opções:

1. **Dinheiro nunca é float.** Valores são inteiros na menor unidade da moeda (R$ 10,50 é `1050`; ¥1.500 é `1500`), sempre com o código da moeda.
2. **Na dúvida, é divergência.** Se dois candidatos servem, a confere aponta os dois como `ambiguous`. Um relatório limpo e errado é pior que nenhum.
3. **Determinística.** A mesma entrada sempre gera a mesma saída, então a conciliação do mês passado pode ser refeita e auditada.
4. **Trilha de auditoria.** Todo casamento registra qual regra casou e por quê.
5. **Moedas diferentes nunca casam** sem uma regra de câmbio explícita.
6. **Flexível onde você estende, rígida onde garante a correção.**

## Funcionalidades planejadas

- **Pipeline de casamento em várias passadas**: validar → remover duplicatas → casar → classificar → relatório.
- **Regras plugáveis**: por referência, por valor e janela de datas, com taxas, repasses em lote (N:1) ou regras próprias estendendo `Rule`.
- **`explain()`** com os quase-casamentos: veja por que algo _não_ casou.
- **Calendários de dias úteis**: imutáveis e extensíveis (`.add()`, `.remove()`, feriados recorrentes e móveis, fim de semana configurável) para tratar a liquidação em D+N.
- **Parsers**: CSV (configurável), OFX, CNAB 240/400 e, depois, ISO 20022 CAMT.053.
- **Presets brasileiros** (`confere/br`): Pix, boleto, CNAB e o calendário de feriados do Brasil.
- **Experiência do dev**: erros com códigos estáveis que dizem como resolver, mapeamento de colunas tipado com autocomplete, saídas prontas (`toTable`, `toCSV`, `toMarkdown`), CLI e ferramentas de teste com matchers do Jest.
- **Zero dependências** no núcleo.

## Foco no Brasil, global por arquitetura

O núcleo não conhece nenhum país: moedas, calendários e formatos de referência são plugáveis. O Brasil é o primeiro e mais completo preset regional (Pix, boleto, CNAB) e serve de modelo para os presets de outros países.

## Roadmap

| Versão   | Escopo                                                                                                                            |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **v0.1** | Modelo de dados, validação, erros com código, `Reconciler`, regras de referência e de valor/data, `explain()`, atalho `confere()` |
| **v0.2** | Helpers de dinheiro, mapeamento tipado, calendários de dias úteis, liquidação D+N, regra de taxas, `confere/br`                   |
| **v0.3** | Build ESM/CJS, parsers CSV, OFX e CNAB, saídas de relatório, CLI                                                                  |
| **v0.4** | Repasses em lote (N:1), `confere/testing`, mensagens traduzidas, benchmark                                                        |
| **v1.0** | API estável, site de documentação, receitas e exemplos, publicação no npm                                                         |

Cada etapa está registrada como issue, em ordem, no [issue tracker](https://github.com/Dev-Etto/confere/issues).

## Contribuindo

A confere está no começo. Ideias, casos de uso e feedback são bem-vindos: abra uma [issue](https://github.com/Dev-Etto/confere/issues).

Veja o [CONTRIBUTING.md](CONTRIBUTING.md) (em inglês) para saber como rodar o projeto, o fluxo de branches e o padrão de commits.

## Autor

Feita por [João Neto](https://github.com/Dev-Etto), autor da [surge-kit](https://github.com/Dev-Etto/surge-kit).

> _confere_: o dinheiro bate?
