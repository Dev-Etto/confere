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

const pagamentos = [
  { id: "pay_1", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "pay_123", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-03", reference: "E123" },
];

const extrato = [
  { id: "stmt_1", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "stmt_88", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-06" },
];

const report = confere(pagamentos, extrato, { toleranceDays: 2 });

report.summary.matches; // 1
report.summary.unexplained; // { BRL: 20000 }

explain(report, "pay_123")?.text;
// ✗ pay_123 (ledger · R$100.00 · 2026-12-03) did not match
//   • reference: reference "E123" not found on the other side
//   • amount-date: near miss with stmt_88 (bank): same amount and currency on 2026-12-06, but 1 day(s) outside the ±2 day window
//   → missing_external: no rule found this transaction on the external (right) side
```

Todo resultado cai em um de três grupos:

| Resultado                   | Exemplo                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------- |
| ✅ **Casou**                | Um Pix de R$ 100 com o mesmo txid dos dois lados                                       |
| 🟡 **Casou com explicação** | R$ 100 vendidos, R$ 96,01 recebidos: a diferença é a taxa do PSP                       |
| 🔴 **Divergência**          | Pago no sistema e ausente no extrato, duplicado, ou com valor diferente sem explicação |

## Três jeitos de usar

1. **Atalho**: `confere(left, right, options?)` roda as regras padrão: primeiro por referência, depois por valor e data (`toleranceDays`, padrão `0`). Uma linha, sem configuração.
2. **Presets**: regras prontas para uma região ou um provedor, como `confere/br` para Pix e boleto (previsto para a v0.2).
3. **`Reconciler` com regras próprias**: escolha as regras e a ordem, partindo das padrão se quiser:

   ```ts
   import { defaultRules, Reconciler } from "confere";

   const reconciler = new Reconciler({
     rules: [...defaultRules({ toleranceDays: 2 }), new MinhaRegra()],
   });

   const report = reconciler.run(pagamentos, extrato);
   ```

## Repasses em lote (N:1)

O PSP deposita um crédito para várias vendas, já descontadas as taxas. A `PayoutRule` casa esse crédito com as vendas que ele paga, agrupadas pelo ID do repasse ou pela data de liquidação (D+N), e nunca procura combinações que por acaso fecham a soma: se mais de um agrupamento fecha, é uma divergência `ambiguous`.

```ts
import { calendars, PayoutRule, Reconciler, ReferenceRule } from "confere";

const repasses = new PayoutRule({
  settlement: { calendar: calendars.br(), days: 1 },
  fee: { percent: 3.99 },
});

const reconciler = new Reconciler({ rules: [new ReferenceRule(), repasses] });
```

Veja [docs/payouts.md](docs/payouts.md) (em inglês) para IDs de repasse, o limite de tamanho do grupo e como o `explain()` mostra cada soma.

## Desempenho

100 mil transações de cada lado conciliam em cerca de 0,3 s, e 1 milhão em cerca de 4 s (Node.js 22, Apple M5), com as regras padrão. Rode `npm run bench` para medir na sua máquina; veja [docs/benchmark.md](docs/benchmark.md) para os dados, cada etapa e a máquina.

## Receitas

Guias passo a passo para conciliações comuns, cada um com um exemplo em `examples/` que roda no CI (textos em inglês):

| Receita                                                        | Exemplo                                        |
| -------------------------------------------------------------- | ---------------------------------------------- |
| [Pix × extrato OFX](docs/recipes/pix-ofx.md)                   | [`examples/pix-ofx`](examples/pix-ofx/index.ts)         |
| [PSP com taxas](docs/recipes/psp-fees.md)                      | [`examples/psp-fees`](examples/psp-fees/index.ts)       |
| [Repasse em lote (N:1)](docs/recipes/payouts.md)               | [`examples/payouts`](examples/payouts/index.ts)         |
| [Boleto com retorno CNAB](docs/recipes/boleto-cnab.md)         | [`examples/boleto-cnab`](examples/boleto-cnab/index.ts) |
| [Escrevendo sua própria regra](docs/recipes/custom-rule.md)    | [`examples/custom-rule`](examples/custom-rule/index.ts) |

Rode todos com `npm run examples`. Para testar a confere no navegador, abra o [playground no StackBlitz](https://stackblitz.com/github/Dev-Etto/confere/tree/main/examples/playground) (ele instala a confere do npm, então funciona depois que a primeira versão for publicada). Veja [docs/recipes](docs/recipes/README.md).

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
