<h1 align="center">confere</h1>

<p align="center">
  <a href="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml"><img src="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://www.npmjs.com/package/confere"><img src="https://img.shields.io/npm/v/confere.svg" alt="npm"></a>
  <a href="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml"><img src="https://img.shields.io/badge/coverage-100%25%20lines-brightgreen.svg" alt="Coverage"></a>
  <a href="https://www.npmjs.com/package/confere"><img src="https://img.shields.io/badge/dependencies-0-brightgreen.svg" alt="Zero dependencies"></a>
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/confere.svg" alt="License: MIT"></a>
</p>

<p align="center">
  <strong>Motor de conciliação financeira determinístico e explicável para Node.js.</strong><br/>
  O dinheiro bateu? <code>confere</code>.
</p>

<p align="center">
  <a href="./README.md">Read in English</a> ·
  <a href="https://dev-etto.github.io/confere/">Documentação da API</a> ·
  <a href="docs/recipes/README.md">Receitas</a>
</p>

---

Seu sistema diz que você recebeu **R$ 480.000** este mês. O banco depositou **R$ 472.318**. Onde está a diferença? Taxas, um pagamento duplicado, um estorno, um repasse que cai em D+30 ou dinheiro que nunca chegou?

A confere compara **o que o seu sistema registrou** com **o que de fato aconteceu com o dinheiro** (extratos bancários, relatórios de PSP), concilia cada transação e **explica cada diferença**. Zero dependências em runtime, ESM e CommonJS, totalmente tipada.

## Começo rápido

```bash
npm install confere
```

```ts
import { confere, explain } from "confere";

const pagamentos = [
  { id: "pay_1", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "pay_123", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-03", reference: "E123" },
];

const extrato = [
  { id: "stmt_1", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "stmt_88", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-06" },
];

const report = confere(pagamentos, extrato, { toleranceDays: 2, locale: "pt-BR" });

report.summary.matches; // 1
report.summary.unexplained; // { BRL: 20000 }

explain(report, "pay_123", { locale: "pt-BR" })?.text;
// ✗ pay_123 (ledger · R$ 100,00 · 2026-12-03) não conciliou
//   • reference: a referência "E123" não foi encontrada do outro lado
//   • amount-date: quase conciliou com stmt_88 (bank): mesmo valor e moeda em 2026-12-06, mas 1 dia(s) fora da janela de ±2 dias
//   → missing_external: nenhuma regra encontrou esta transação no lado externo (direita)
```

Todo resultado cai em um de três grupos:

| Resultado                          | Exemplo                                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------- |
| ✅ **Conciliado**                  | Um pagamento de R$ 100 com a mesma referência nos dois lados                                      |
| 🟡 **Conciliado com explicação**   | R$ 100 vendidos, R$ 96,01 recebidos: a diferença é a taxa do PSP                                  |
| 🔴 **Divergência**                 | Pago no seu sistema mas ausente do extrato, duplicado, ou com valor diferente sem explicação      |

<p align="center"><img src="docs/assets/explain-pt-br.svg" alt="explain() mostrando por que um pagamento conciliou e por que outro não" width="820"></p>

## Sem escrever código

```bash
npx confere pagamentos.csv extrato.ofx --preset pix --format md
```

<p align="center"><img src="docs/assets/cli-pt-br.svg" alt="A linha de comando da confere conciliando dois arquivos CSV" width="820"></p>

O comando lê arquivos CSV, OFX e JSON, imprime tabela, CSV, Markdown ou JSON, e sai com código `1` quando há divergências, para um job de CI falhar. `npx confere init` cria um `confere.config.ts` comentado. Veja [docs/cli.md](docs/cli.md).

## Três jeitos de usar

1. **Atalho**: `confere(left, right, options?)` roda as regras padrão: primeiro por referência, depois por valor e data (`toleranceDays`, padrão `0`).
2. **Presets**: configurações prontas para uma região ou um meio de pagamento, como `presets.pix()` e `presets.boleto()` do `confere/br`, com as regras, o prazo de liquidação e o calendário de dias úteis:

   ```ts
   import { Reconciler } from "confere";
   import { presets } from "confere/br";

   const report = new Reconciler(presets.pix({ fee: { percent: 0.99 } })).run(pagamentos, extrato, { asOf: "2026-12-07" });
   ```

3. **`Reconciler` com suas regras**: escolha as regras e a ordem, partindo das padrão se quiser:

   ```ts
   import { defaultRules, FeeRule, Reconciler } from "confere";

   const reconciler = new Reconciler({
     rules: [...defaultRules({ toleranceDays: 2 }), new FeeRule({ percent: 3.99, fixed: 39 })],
   });
   ```

## Funcionalidades

- **Regras**: por referência, por valor e janela de datas, com taxas de PSP (`FeeRule`), repasses em lote N:1 (`PayoutRule`) ou [a sua](docs/recipes/custom-rule.md), estendendo `Rule`.
- **`explain()`** para cada transação, com os "quase": veja por que algo _não_ conciliou.
- **Prazos de liquidação** (D+N) em calendários de dias úteis imutáveis e extensíveis: `calendars.br()`, ou o seu com `CustomCalendar`. Veja [docs/calendars.md](docs/calendars.md).
- **Arquivos**: [CSV](docs/csv.md) (`confere/csv`), [OFX](docs/ofx.md) (`confere/ofx`) e retorno [CNAB 240/400](docs/cnab.md) (`confere/br`), direto para transações.
- **Saídas**: `toTable`, `toCSV` e `toMarkdown` para o terminal, o financeiro ou um pull request. Veja [docs/outputs.md](docs/outputs.md).
- **Dinheiro** sem ponto flutuante: `toMinor("R$ 1.234,56")` e `formatMoney`, para qualquer moeda ISO 4217.
- **Erros com códigos estáveis** que dizem como resolver ([docs/errors.md](docs/errors.md)), mensagens em inglês e português ([docs/locales.md](docs/locales.md)) e eventos de progresso para lotes grandes.
- **Ferramentas de teste** (`confere/testing`): builders e matchers do Jest/Vitest. Veja [docs/testing.md](docs/testing.md).

## Princípios

São garantias, não opções:

1. **Dinheiro nunca é float.** Valores são inteiros na unidade menor da moeda (R$ 10,50 é `1050`; ¥1.500 é `1500`), sempre com o código da moeda.
2. **Na dúvida, é divergência.** Se dois candidatos servem, a confere reporta os dois como `ambiguous`. Um relatório limpo e errado é pior que nenhum.
3. **Determinística.** A mesma entrada sempre gera a mesma saída, em qualquer ordem, então a conciliação do mês passado pode ser refeita e auditada.
4. **Trilha de auditoria.** Todo match registra qual regra conciliou e por quê.
5. **Moedas diferentes nunca conciliam** sem uma regra de câmbio explícita.
6. **Flexível onde você estende, rígida onde garante a correção.**

## Desempenho

100 mil transações de cada lado conciliam em cerca de 0,3 s, e 1 milhão em cerca de 4 s (Node.js 22, Apple M5), com as regras padrão. Rode `npm run bench` para medir na sua máquina; veja [docs/benchmark.md](docs/benchmark.md).

## Receitas

Guias passo a passo, cada um com um exemplo em `examples/` que roda no CI (textos em inglês):

| Receita                                                     | Exemplo                                                 |
| ----------------------------------------------------------- | ------------------------------------------------------- |
| [Pix × extrato OFX](docs/recipes/pix-ofx.md)                | [`examples/pix-ofx`](examples/pix-ofx/index.ts)         |
| [PSP com taxas](docs/recipes/psp-fees.md)                   | [`examples/psp-fees`](examples/psp-fees/index.ts)       |
| [Repasse em lote (N:1)](docs/recipes/payouts.md)            | [`examples/payouts`](examples/payouts/index.ts)         |
| [Boleto com retorno CNAB](docs/recipes/boleto-cnab.md)      | [`examples/boleto-cnab`](examples/boleto-cnab/index.ts) |
| [Escrevendo sua própria regra](docs/recipes/custom-rule.md) | [`examples/custom-rule`](examples/custom-rule/index.ts) |

Teste no navegador no [playground do StackBlitz](https://stackblitz.com/github/Dev-Etto/confere/tree/main/examples/playground).

## Foco no Brasil, global por arquitetura

O núcleo não sabe nada sobre nenhum país: moedas, calendários e formatos de referência são plugáveis. O Brasil é o primeiro e mais completo preset regional (Pix, boleto, CNAB e o calendário bancário), e o modelo para presets de outros países: veja [docs/regional-preset.md](docs/regional-preset.md).

## Documentação

- [Referência da API](https://dev-etto.github.io/confere/): todos os exports, com exemplos.
- Guias (em inglês): [calendários](docs/calendars.md), [repasses](docs/payouts.md), [CSV](docs/csv.md), [OFX](docs/ofx.md), [CNAB](docs/cnab.md), [saídas](docs/outputs.md), [linha de comando](docs/cli.md), [idiomas](docs/locales.md), [testes](docs/testing.md), [erros](docs/errors.md), [benchmark](docs/benchmark.md).
- [Changelog](CHANGELOG.md).

## Contribuindo

Ideias, casos de uso e pull requests são bem-vindos. Veja o [CONTRIBUTING.md](CONTRIBUTING.md) para a arquitetura, como escrever uma regra e os padrões do projeto, e as [good first issues](https://github.com/Dev-Etto/confere/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) para começar.

## Licença

[MIT](LICENSE) © [João Neto](https://github.com/Dev-Etto), autor do [surge-kit](https://github.com/Dev-Etto/surge-kit).

> _confere_: "o dinheiro bateu?"
