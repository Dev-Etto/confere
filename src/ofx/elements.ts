/** An aggregate (`<TAG>...</TAG>`) and where its body starts in the file. */
export interface Aggregate {
  readonly tag: string;
  readonly body: string;
  readonly offset: number;
}

const LEAF = /<(?<tag>[A-Z0-9.]+)>(?<value>[^<]*)/gi;
const ENTITY = /&(?:(?<named>amp|lt|gt|quot|apos)|#(?<decimal>\d+)|#x(?<hex>[0-9a-f]+));/gi;
const MAX_CODE_POINT = 0x10ffff;
const HEX = 16;
const OPEN_TAG_DELIMITERS = "<>".length;
const TRANSACTION = "STMTTRN";
const NAMED_ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** A numeric entity beyond Unicode stays as it was written. */
function characterOf(entity: string, decimal: string | undefined, hex: string | undefined): string {
  const point = decimal === undefined ? Number.parseInt(hex as string, HEX) : Number(decimal);
  return point <= MAX_CODE_POINT ? String.fromCodePoint(point) : entity;
}

function decodeEntities(value: string): string {
  return value.replace(ENTITY, (entity, named: string | undefined, decimal: string | undefined, hex: string | undefined) =>
    named === undefined ? characterOf(entity, decimal, hex) : (NAMED_ENTITIES[named.toLowerCase()] as string),
  );
}

/**
 * The aggregates named in `tags` (e.g. `"STMTRS|CCSTMTRS"`) inside `body`.
 * Aggregates have a closing tag in both OFX 1.x (SGML) and 2.x (XML).
 */
export function aggregatesOf(body: string, tags: string, offset: number): Aggregate[] {
  const pattern = new RegExp(`<(?<tag>${tags})>(?<body>[\\s\\S]*?)</\\k<tag>>`, "gi");
  return [...body.matchAll(pattern)].map((match) => {
    const groups = match.groups as { tag: string; body: string };
    return {
      tag: groups.tag.toUpperCase(),
      body: groups.body,
      offset: offset + match.index + groups.tag.length + OPEN_TAG_DELIMITERS,
    };
  });
}

/**
 * The transactions (`STMTTRN`) inside a statement. Each one runs to the next
 * `<STMTTRN>` or to the end of the list, so a file whose banks never close
 * the tag reads the same as one that does.
 */
export function transactionsOf(body: string, offset: number): Aggregate[] {
  const pattern = /<STMTTRN>(?<body>[\s\S]*?)(?=<STMTTRN>|<\/BANKTRANLIST>|$)/gi;
  return [...body.matchAll(pattern)].map((match) => ({
    tag: TRANSACTION,
    body: (match.groups as { body: string }).body,
    offset: offset + match.index + TRANSACTION.length + OPEN_TAG_DELIMITERS,
  }));
}

/**
 * The leaf elements of `body`, by upper-case tag, keeping the first non-empty
 * value of each. Works for SGML, where leaves have no closing tag, and XML.
 */
export function leavesOf(body: string): ReadonlyMap<string, string> {
  const leaves = new Map<string, string>();
  for (const match of body.matchAll(LEAF)) {
    const groups = match.groups as { tag: string; value: string };
    const tag = groups.tag.toUpperCase();
    const value = decodeEntities(groups.value.trim());
    if (value !== "" && !leaves.has(tag)) {
      leaves.set(tag, value);
    }
  }

  return leaves;
}
