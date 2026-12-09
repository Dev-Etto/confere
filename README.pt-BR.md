<p align="center">
  <img src="./docs/assets/banner.svg" alt="confere: o dinheiro bateu?" width="640">
</p>

Leia em outros idiomas: [English](./README.md)

# confere

[![CI](https://github.com/Dev-Etto/confere/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Dev-Etto/confere/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/confere.svg)](https://www.npmjs.com/package/confere)
[![Cobertura](https://img.shields.io/badge/cobertura-100%25-brightgreen.svg)](https://github.com/Dev-Etto/confere/actions/workflows/ci.yml)
[![Zero dependências](https://img.shields.io/badge/depend%C3%AAncias-0-brightgreen.svg)](https://www.npmjs.com/package/confere)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

Um motor de conciliação financeira **determinístico**, **explicável** e **sem dependências** para Node.js, escrito em TypeScript. A confere compara **o que o seu sistema registrou** com **o que de fato aconteceu com o dinheiro** (extratos bancários, relatórios de PSP, arquivos de retorno), concilia cada transação e **explica cada diferença**, até a transação que _quase_ conciliou.

---

## 💡 Por que usar a confere?

Seu sistema diz que você recebeu **R$ 480.000** este mês. O banco depositou **R$ 472.318**. Onde está a diferença? Taxas, um pagamento duplicado, um estorno, um repasse que cai em D+30 ou dinheiro que nunca chegou?

Toda fintech, marketplace ou SaaS que cobra clientes precisa responder essa pergunta todo mês, e quase sempre a resposta é uma planilha ou um script interno frágil. Go, .NET, PHP e Elixir têm bibliotecas de conciliação; Node.js e TypeScript não tinham uma de referência. A confere responde em poucas linhas, e diz o porquê.

- **🧮 Dinheiro nunca é float.** Os valores são inteiros em unidade menor (centavos), lidos de texto sem ponto flutuante, com taxas calculadas de forma exata.
- **🔎 Todo resultado é explicado.** O `explain()` diz qual regra conciliou uma transação, ou o que cada regra tentou e quão perto chegou.
- **🚫 Ela nunca chuta.** Quando dois candidatos servem, os dois viram uma divergência `ambiguous`. Um relatório limpo e errado é pior que nenhum relatório.
- **🔁 Determinística.** A mesma entrada gera o mesmo relatório em qualquer ordem, então a conciliação do mês passado pode ser refeita e auditada.
- **🇧🇷 Feita para o Brasil, global por arquitetura.** Pix, boleto, CNAB e o calendário bancário vêm no `confere/br`; o núcleo não conhece nenhum país.
- **📄 Lê os seus arquivos.** CSV, OFX e CNAB direto para transações, com erros que dizem a linha.
- **⚡ Rápida e leve.** 100 mil transações de cada lado em cerca de 0,3 s, zero dependências em runtime e um pacote enxuto: sem source maps nem fontes, só o que roda.
- **🎯 TypeScript nativo.** Mapeamento de colunas tipado, relatórios tipados e erros com códigos estáveis que dizem como resolver.

## 📦 Instalação

```bash
npm install confere
```

Requer Node.js 22.12 ou mais novo. A confere é publicada como ES modules com declarações de tipo; projetos CommonJS a carregam com `require()`, que o Node.js suporta para ES modules a partir da 22.12.

## 🚀 Começo rápido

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

<p align="center"><img src="docs/assets/explain-pt-br.gif" alt="explain() mostrando por que um pagamento conciliou e por que outro não" width="820"></p>

O que aconteceu aqui:

- `pay_1` e `stmt_1` têm a mesma referência (`E1`) e o mesmo valor: **conciliaram**.
- `pay_123` tem a referência `E123`, que não existe no extrato. Há um crédito de mesmo valor (`stmt_88`), mas três dias depois, um dia fora da janela de ±2 dias. A confere não chuta: reporta `pay_123` como `missing_external` e `stmt_88` como `missing_internal`, e o `explain()` mostra o "quase".
- `unexplained` soma o que ficou sem explicação, por moeda: R$ 200,00.

Toda transação termina em um de três lugares:

| Resultado                          | Exemplo                                                                                      |
| :--------------------------------- | :------------------------------------------------------------------------------------------- |
| ✅ **Conciliada**                  | Um pagamento de R$ 100 com a mesma referência nos dois lados                                 |
| 🟡 **Conciliada com explicação**   | R$ 100 vendidos, R$ 96,01 recebidos: a diferença é a taxa do PSP                             |
| 🔴 **Divergência**                 | Pago no seu sistema mas ausente do extrato, duplicado, ou com valor diferente sem explicação |

## 🧭 Como funciona

```
valida → ordem canônica → dedupe → regras, em ordem → classifica → relatório
```

1. **Valida:** toda transação tem valor inteiro em unidade menor, moeda ISO 4217, data real `AAAA-MM-DD` e id único na sua origem. Um problema vira um `ConfereError` com código estável, antes de qualquer conciliação.
2. **Ordem canônica:** cada lado é ordenado por data, origem e id, então o relatório nunca depende da ordem da entrada.
3. **Dedupe:** cópias dentro de uma origem viram divergências `duplicate`; a primeira segue para a conciliação.
4. **Regras:** cada regra recebe o que as anteriores deixaram, da evidência mais forte (uma referência compartilhada) para a mais fraca (valor e data). O `Reconciler` confere, depois de cada regra, que toda transação foi colocada exatamente uma vez.
5. **Classifica:** o que nenhuma regra colocou vira `missing_external`, `missing_internal` ou, dentro do prazo de liquidação, `pending_settlement`.

Uma transação é um objeto simples:

```ts
interface Txn<TOriginal = unknown> {
  id: string; // único na sua origem
  source: string; // de onde veio, por exemplo "ledger" ou "bank"
  amount: number; // inteiro em unidade menor: R$ 10,50 é 1050
  currency: string; // ISO 4217, por exemplo "BRL"
  date: string; // "AAAA-MM-DD", sem hora nem fuso
  reference?: string; // compartilhada pelos dois lados quando existe, por exemplo o txid do Pix
  counterparty?: string; // a outra parte (pagador ou recebedor)
  original?: TOriginal; // o seu registro, guardado para contexto
}
```

> [!NOTE]
> Por que inteiros em centavos? Porque `0.1 + 0.2` é `0.30000000000000004` em JavaScript. Em dinheiro, esse erro vira divergência fantasma. Use `toMinor` para converter textos como `"R$ 1.234,56"` sem passar por float.

O relatório é um objeto simples e serializável em JSON: `{ matches, breaks, rejections, summary }`.

| Tipo de divergência  | Significado                                                                  |
| :------------------- | :--------------------------------------------------------------------------- |
| `missing_external`   | Está no seu sistema e não no extrato (e já passou do prazo de liquidação)    |
| `missing_internal`   | Está no extrato e não no seu sistema                                         |
| `amount_mismatch`    | Mesma referência, valores diferentes sem explicação                          |
| `duplicate`          | A mesma transação duas vezes na mesma origem                                 |
| `ambiguous`          | Mais de um candidato serve, então nenhum foi escolhido                       |
| `pending_settlement` | Ainda não está no extrato, mas está dentro do prazo de liquidação (D+N)      |

## 🧩 Três jeitos de usar

### 1. `confere(left, right, options?)`

As regras padrão, em uma linha: primeiro por referência, depois por valor e data.

```ts
const report = confere(pagamentos, extrato, { toleranceDays: 1 });
```

| Opção                 | Tipo                | Padrão | Descrição                                                              |
| :-------------------- | :------------------ | :----- | :--------------------------------------------------------------------- |
| `toleranceDays`       | `number`            | `0`    | Quantos dias as datas podem diferir na regra de valor e data.          |
| `normalizeReferences` | `boolean`           | `false`| Tira espaços e passa para maiúsculas as referências antes de comparar. |
| `duplicates`          | `DuplicateOptions`  | `{}`   | Como cópias são encontradas numa origem. Veja [Duplicatas](#-duplicatas). |
| `settlement`          | `SettlementOptions` | nenhum | Prazo de liquidação (D+N) do lado esquerdo. Exige `asOf`.              |
| `asOf`                | `string`            | nenhum | O último dia coberto pelo lado direito (`AAAA-MM-DD`).                 |
| `locale`              | `"en" \| "pt-BR" \| "es"` | global | Idioma dos motivos no relatório.                                       |

### 2. Presets

Configurações prontas para um meio de pagamento, com as regras, o prazo de liquidação e o calendário de dias úteis:

```ts
import { Reconciler } from "confere";
import { presets } from "confere/br";

const reconciler = new Reconciler(presets.pix({ fee: { percent: 0.99 } }));
const report = reconciler.run(pagamentos, extrato, { asOf: "2026-12-07" });
```

### 3. `Reconciler` com as suas regras

Escolha as regras e a ordem, partindo das padrão se quiser:

```ts
import { defaultRules, FeeRule, Reconciler } from "confere";

const reconciler = new Reconciler({
  rules: [...defaultRules({ toleranceDays: 2 }), new FeeRule({ percent: 3.99, fixed: 39 })],
});

const report = reconciler.run(pagamentos, extrato);
```

| Opção        | Tipo                | Padrão | Descrição                                                                   |
| :----------- | :------------------ | :----- | :-------------------------------------------------------------------------- |
| `rules`      | `Rule[]`            | —      | As regras, da mais forte para a mais fraca. Pelo menos uma.                 |
| `duplicates` | `DuplicateOptions`  | `{}`   | Como cópias são encontradas numa origem.                                    |
| `settlement` | `SettlementOptions` | nenhum | `{ calendar, days }`: o lado esquerdo liquida em D+`days` no `calendar`.    |
| `locale`     | `"en" \| "pt-BR" \| "es"` | global | Idioma dos motivos e dos erros de uma execução.                             |

`run(left, right, { asOf })` recebe a data de referência, obrigatória com prazo de liquidação. A confere nunca lê o relógio: a mesma execução sempre gera o mesmo relatório.

## 📏 Regras

### `ReferenceRule`

Concilia por `moeda + referência`. A mesma referência com valores diferentes é `amount_mismatch`; a mesma referência mais de uma vez é `ambiguous`.

| Opção       | Tipo                               | Padrão  | Descrição                                                                        |
| :---------- | :--------------------------------- | :------ | :------------------------------------------------------------------------------- |
| `normalize` | `boolean \| (reference) => string` | `false` | `true` tira espaços e passa para maiúsculas; uma função normaliza do seu jeito (por exemplo, só dígitos). |

### `AmountDateRule`

Concilia por `moeda + valor` dentro de uma janela de datas, para extratos sem id compartilhado. Os "quase" (o mesmo valor um dia fora da janela) ficam guardados para o `explain()`.

| Opção           | Tipo     | Padrão | Descrição                           |
| :-------------- | :------- | :----- | :---------------------------------- |
| `toleranceDays` | `number` | `0`    | Quantos dias as datas podem diferir. |

### `FeeRule`

Concilia uma venda com o que o PSP pagou depois da taxa: R$ 100,00 a 3,99% são R$ 96,01. A taxa é calculada de forma exata, com inteiros, e registrada como `explainedDifference` do match. A confere não traz as taxas de nenhum PSP: informe as suas.

| Opção           | Tipo                                          | Padrão      | Descrição                                                               |
| :-------------- | :-------------------------------------------- | :---------- | :---------------------------------------------------------------------- |
| `percent`       | `number`                                      | `0`         | Taxa percentual, por exemplo `3.99`, com até seis casas.                |
| `fixed`         | `number`                                      | `0`         | Taxa fixa por transação, em unidade menor.                              |
| `rounding`      | `"half-up" \| "half-even" \| "down" \| "up"` | `"half-up"` | Como a parte percentual é arredondada para o centavo.                   |
| `toleranceDays` | `number`                                      | `0`         | Quantos dias as datas podem diferir.                                    |
| `sameReference` | `boolean`                                     | `false`     | Exige também a mesma referência, para rodar antes da `ReferenceRule`.   |
| `normalize`     | `boolean \| (reference) => string`            | `false`     | Como as referências são normalizadas com `sameReference`.               |

### `PayoutRule`

Concilia um crédito com as várias vendas que ele paga (N:1), menos as taxas, sem procurar combinações que por acaso somem o valor. Os grupos são formados pelo id do repasse, ou pela data em que as vendas devem liquidar; se mais de um agrupamento fecha a soma, é `ambiguous`. Veja [docs/payouts.md](docs/payouts.md).

```ts
import { calendars, PayoutRule } from "confere";

const repasses = new PayoutRule({
  settlement: { calendar: calendars.br(), days: 2 },
  fee: { percent: 3.99 },
});
```

| Opção           | Tipo                                      | Padrão     | Descrição                                                  |
| :-------------- | :---------------------------------------- | :--------- | :--------------------------------------------------------- |
| `payoutId`      | `(txn) => string \| { left, right }`      | nenhum     | Lê o id do repasse de cada lado.                           |
| `settlement`    | `SettlementOptions`                       | nenhum     | Agrupa as vendas pelo dia em que liquidam (D+N).           |
| `toleranceDays` | `number`                                  | `0`        | Quantos dias o crédito pode se afastar da data esperada.   |
| `fee`           | `FeeRule \| { percent, fixed, rounding }` | sem taxa   | A taxa de cada venda.                                      |
| `maxGroupSize`  | `number`                                  | sem limite | O maior grupo conferido por janela.                        |

### A sua regra

Estenda `Rule`, ou passe qualquer objeto com `name` e um método `match`. O `RuleOutcome` cuida do contrato por você: toda transação termina em exatamente um lugar, e o que a regra não colocou segue adiante, na ordem.

```ts
import { Rule, RuleOutcome, type RuleResult, type Txn } from "confere";

class MesmoIdRule extends Rule {
  readonly name = "mesmo-id";

  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    const outcome = new RuleOutcome<TLeft, TRight>(this.name);
    const porId = new Map(right.map((txn) => [txn.id, txn]));

    for (const txn of left) {
      const outra = porId.get(txn.id);
      if (outra === undefined) {
        outcome.reject(txn, "nenhuma transação com o mesmo id do outro lado");
        continue;
      }

      outcome.match([txn], [outra], "mesmo id");
    }

    return outcome.result(left, right);
  }
}
```

> [!NOTE]
> As regras rodam em ordem e cada uma só vê o que a anterior deixou, então coloque a evidência mais forte primeiro. Veja a receita [Escrevendo sua própria regra](docs/recipes/custom-rule.md).

## 🔍 `explain()`

```ts
explain(report, "pay_123")?.text; // ou explain(report, { source: "ledger", id: "pay_123" })
```

Devolve uma explicação estruturada (`status`, `rule` ou `breakType`, `counterparts`, `attempts`) e um `text` legível. O relatório continua um objeto simples: o `explain()` funciona num relatório lido de JSON, e o indexa uma vez para chamadas repetidas rápidas.

## 📄 Lendo arquivos

| Entry point   | Função                   | Lê                                                                      |
| :------------ | :----------------------- | :---------------------------------------------------------------------- |
| `confere`     | `fromRecords`            | As suas linhas (banco de dados, API, planilha) com mapeamento tipado    |
| `confere/csv` | `parseCsv`, `fromCsv`    | CSV com qualquer delimitador, aspas, UTF-8 ou Latin-1, linhas antes do cabeçalho |
| `confere/ofx` | `parseOfx`, `fromOfx`    | Extratos OFX 1.x (SGML) e 2.x (XML), de conta e de cartão               |
| `confere/br`  | `parseCnab`, `fromCnab`  | Retorno de boletos CNAB 240/400, com layouts de banco plugáveis         |

```ts
import { readFileSync } from "node:fs";
import { fromCsv } from "confere/csv";
import { fromOfx } from "confere/ofx";
import { toMinor } from "confere/br";

const ledger = fromCsv<"id" | "valor" | "data" | "txid">(
  readFileSync("pagamentos.csv"),
  { id: "id", amount: (row) => toMinor(row.valor), date: (row) => row.data.split("/").reverse().join("-"), reference: "txid" },
  { source: "ledger", currency: "BRL" },
);
const banco = fromOfx(readFileSync("extrato.ofx"), { source: "bank" });
```

Todo problema diz a linha do arquivo, e uma coluna mapeada que o arquivo não tem é erro, nunca um campo vazio em silêncio. Veja [CSV](docs/csv.md), [OFX](docs/ofx.md) e [CNAB](docs/cnab.md).

## 📤 Saídas

```ts
import { toCSV, toMarkdown, toTable } from "confere";

console.log(toTable(report)); // terminal
writeFileSync("divergencias.csv", toCSV(report, { locale: "pt-BR", delimiter: ";" })); // para o financeiro
await postComment(toMarkdown(report)); // um pull request, Slack ou e-mail
```

| Opção       | Tipo                | Padrão     | Descrição                                                                       |
| :---------- | :------------------ | :--------- | :------------------------------------------------------------------------------ |
| `locale`    | `string`            | `"en-US"`  | Locale dos valores e dos rótulos (`"pt-BR"` traduz os rótulos).                  |
| `language`  | `"en" \| "pt-BR" \| "es"` | o de `locale` | Idioma dos rótulos, quando for diferente do de `locale`.                      |
| `delimiter` | `string`            | `","`      | Só `toCSV`: o separador de campos.                                              |
| `include`   | `"breaks" \| "all"` | `"breaks"` | Só `toCSV`: `"all"` inclui as conciliadas e a regra de cada uma, para auditoria. |

## 💰 Dinheiro

```ts
import { formatMoney, toMinor } from "confere";

toMinor("R$ 1.234,56", "BRL", { locale: "pt-BR" }); // 123456
toMinor("1,234.56", "USD"); // 123456
toMinor(0.1 + 0.2, "BRL"); // lança CONFERE_TOO_MANY_DECIMALS em vez de arredondar
formatMoney(123456, "BRL", "pt-BR"); // "R$ 1.234,56"
```

O `toMinor` nunca passa por float, segue as casas decimais de cada moeda ISO 4217 (JPY não tem, BHD tem três) e recusa texto que teria de adivinhar (`"1.234"` sem locale: mil duzentos e trinta e quatro, ou um vírgula dois três quatro?). No `confere/br`, `toMinor("R$ 1.234,56")` já assume BRL e `pt-BR`.

## 📅 Calendários e prazos de liquidação

Prazos de liquidação contam dias úteis de **quem liquida o dinheiro** (o banco ou o PSP), não da sua empresa. O `calendars.br()` traz os feriados nacionais (incluindo os que dependem da Páscoa, a Consciência Negra desde 2024 e o Carnaval, em que os bancos não liquidam), e o `CustomCalendar` monta qualquer outro, de forma imutável:

```ts
import { calendars, confere } from "confere";

const saoPaulo = calendars.br().add({ month: 1, day: 25 }, { month: 7, day: 9 });

const report = confere(pagamentos, extrato, {
  settlement: { calendar: saoPaulo, days: 1 },
  asOf: "2026-12-07",
});
```

Uma transação que ainda não está no extrato mas está dentro do prazo é `pending_settlement`, com a data `expectedSettlement`. Passado o prazo, vira `missing_external`. Veja [docs/calendars.md](docs/calendars.md).

## 🇧🇷 `confere/br`

| Export                                 | O que faz                                                                        |
| :------------------------------------- | :------------------------------------------------------------------------------- |
| `presets.pix(options?)`                | Pix por `txid`/id fim a fim, depois por valor e data; D+0 no `calendars.br()`    |
| `presets.boleto(options?)`             | Boleto por nosso número; D+1 no `calendars.br()`                                 |
| `PixRule`, `BoletoRule`                | As regras de referência dos presets, com os seus normalizadores                  |
| `toMinor`, `formatMoney`               | BRL e `pt-BR` por padrão: `toMinor("R$ 1.234,56")`                               |
| `parseCnab`, `fromCnab`, `cnabLayouts` | Retorno CNAB 240/400 (FEBRABAN 240, Itaú 400, Bradesco 400, Santander 400)     |

Os dois presets aceitam `fee` (`{ percent, fixed, rounding }`), `settlementDays` e `calendar`; o `pix` também aceita `toleranceDays`. Para um banco CNAB que a confere ainda não conhece, veja [How to add a bank](docs/cnab.md#how-to-add-a-bank).

## 🖥️ Linha de comando

```bash
npx confere pagamentos.csv extrato.ofx --preset pix --lang pt-BR --format md
```

<p align="center"><img src="docs/assets/cli-pt-br.gif" alt="A linha de comando da confere conciliando dois arquivos CSV" width="820"></p>

Lê CSV, OFX e JSON, imprime tabela, CSV, Markdown ou JSON, e sai com código `1` quando há divergências, para um job de CI falhar. Com um preset brasileiro, o arquivo do banco é lido no formato brasileiro (`1.234,56`, `31/12/2026`) e o do seu sistema no formato dele; `units: "minor"` lê valores já em centavos. `npx confere init` cria um `confere.config.ts` comentado. Veja [docs/cli.md](docs/cli.md).

## 🎧 Eventos

O `Reconciler` estende `EventEmitter`, para logar e monitorar lotes grandes:

```ts
import { ReconcilerEvent } from "confere";

reconciler.on(ReconcilerEvent.Break, (divergencia) => logger.warn(divergencia.type, divergencia.reason));
reconciler.on(ReconcilerEvent.Progress, ({ stage, rule, completed, total }) => {
  logger.info(`${completed}/${total} ${rule ?? stage}`);
});
```

## 🧹 Duplicatas

Duas transações da mesma origem com a mesma referência, valor e data são cópias: a primeira segue, as outras viram divergências `duplicate`. Parcelas e estornos que compartilham uma referência não são cópias. Para transações sem referência, escolha os campos que identificam uma cópia:

```ts
new Reconciler({ rules, duplicates: { fields: ["amount", "date", "counterparty"] } });
```

> [!NOTE]
> Sem referência, nada é cópia por padrão: dois cafés de R$ 5,00 no mesmo dia são dois cafés.

## 🌐 Idiomas

As mensagens são em inglês por padrão, e em português do Brasil ou espanhol quando pedido. Códigos de erro, nomes de regras e tipos de divergência nunca são traduzidos, então o seu código funciona em qualquer idioma.

```ts
import { setLocale } from "confere";

setLocale("pt-BR"); // ou { locale: "pt-BR" } num Reconciler, no confere(), no explain() ou numa saída
```

## 🧪 Testando a sua conciliação

O `confere/testing` traz builders com padrões sensatos e matchers do Jest/Vitest:

```ts
import { confere } from "confere";
import { confereMatchers, ledger, statement } from "confere/testing";

expect.extend(confereMatchers);

const report = confere(ledger([1000, 2500]), statement([1000]));

expect(report).toHaveMatched("ledger_1", "bank_1");
expect(report).toHaveBreak("missing_external", "ledger_2");
```

## 🚨 Erros

Todo erro é um `ConfereError` com um `code` estável, uma mensagem que diz o que aconteceu e como resolver, e um link para [a seção dele na documentação](docs/errors.md):

```
ConfereError [CONFERE_FLOAT_AMOUNT]: o valor 10.5 (txn "pay_123") não é um inteiro.
o confere trabalha em unidades menores: R$ 10,50 deve ser 1050.
Docs: https://github.com/Dev-Etto/confere/blob/main/docs/errors.md#confere_float_amount
```

Trate pelo código, não pela mensagem: `error instanceof ConfereError && error.code === ErrorCode.FloatAmount`.

## ⚡ Desempenho

Com as regras padrão, no Node.js 22 e num Apple M5:

| Transações por lado | Tempo   |
| ------------------: | ------: |
| 10.000              | 39 ms   |
| 100.000             | 0,33 s  |
| 1.000.000           | ~4,5 s  |

Rode `npm run bench` na sua máquina; veja [docs/benchmark.md](docs/benchmark.md).

### A prova de fogo

Um teste de aceitação concilia um mês simulado de uma loja online: Pix, boleto com tarifa e repasses de cartão D+2 com taxa, mais um problema de cada tipo (um Pix que não chegou, um crédito sem registro, um pagamento a menor, um pedido duplicado, dois Pix iguais sem id, um estorno, um repasse pulado e outro a menor, um boleto não creditado e vendas ainda no prazo). O gabarito é calculado sem a confere, e o relatório precisa bater exatamente: nenhum falso match, nenhuma divergência perdida, inclusive num mês com mais de 60 mil pedidos e pelo caminho real de arquivos (CSV do sistema e OFX do banco).

## 🧱 Princípios

São garantias, não opções:

1. **Dinheiro nunca é float.** Inteiros na unidade menor da moeda, sempre com o código da moeda.
2. **Na dúvida, é divergência.** A confere nunca escolhe entre candidatos.
3. **Determinística.** A mesma entrada gera a mesma saída, em qualquer ordem.
4. **Trilha de auditoria.** Todo match registra a regra que o fez e o porquê.
5. **Moedas diferentes nunca conciliam.**
6. **Flexível onde você estende, rígida onde garante a correção.**

## 📚 Documentação e receitas

- [Referência da API](https://dev-etto.github.io/confere/): todos os exports, com exemplos.
- Guias (em inglês): [calendários](docs/calendars.md) · [repasses](docs/payouts.md) · [CSV](docs/csv.md) · [OFX](docs/ofx.md) · [CNAB](docs/cnab.md) · [saídas](docs/outputs.md) · [linha de comando](docs/cli.md) · [idiomas](docs/locales.md) · [testes](docs/testing.md) · [erros](docs/errors.md) · [benchmark](docs/benchmark.md) · [presets regionais](docs/regional-preset.md)
- Receitas, cada uma com um exemplo que roda no CI: [Pix × extrato OFX](docs/recipes/pix-ofx.md) · [PSP com taxas](docs/recipes/psp-fees.md) · [Repasse em lote (N:1)](docs/recipes/payouts.md) · [Boleto com retorno CNAB](docs/recipes/boleto-cnab.md) · [Escrevendo sua própria regra](docs/recipes/custom-rule.md)
- Teste no navegador no [playground do StackBlitz](https://stackblitz.com/github/Dev-Etto/confere/tree/main/examples/playground).
- [Changelog](CHANGELOG.md)

## 🤝 Contribuindo

Ideias, casos de uso e pull requests são bem-vindos. O [CONTRIBUTING.md](CONTRIBUTING.md) explica a arquitetura, como escrever uma regra e os padrões do projeto, e as [good first issues](https://github.com/Dev-Etto/confere/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) são um bom lugar para começar. Dúvidas vão para as [Discussions](https://github.com/Dev-Etto/confere/discussions), e problemas de segurança seguem o [SECURITY.md](SECURITY.md).

## 📜 Licença

Distribuída sob a [Licença MIT](LICENSE).

Copyright (c) 2026 João Neto - [DevEtto](https://github.com/Dev-Etto). Autor do [surge-kit](https://github.com/Dev-Etto/surge-kit).

> _confere_: "o dinheiro bateu?"
