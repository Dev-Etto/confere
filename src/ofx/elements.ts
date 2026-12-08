/** An aggregate (`<TAG>...</TAG>`) and where its body starts in the file. */
export interface Aggregate {
  readonly tag: string;
  readonly body: string;
  readonly offset: number;
}

const LEAF = /<(?<tag>[A-Z0-9.]+)>(?<value>[^<]*)/gi;
const ENTITY = /&(?:(?<named>amp|lt|gt|quot|apos)|#(?<code>\d+));/gi;
const OPEN_TAG_DELIMITERS = "<>".length;
const NAMED_ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeEntities(value: string): string {
  return value.replace(ENTITY, (_entity, named: string | undefined, code: string) =>
    named === undefined ? String.fromCodePoint(Number(code)) : (NAMED_ENTITIES[named.toLowerCase()] as string),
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
