// Minimal YAML frontmatter parser/serializer for the portfolio content schema.
// Supports: quoted/plain scalars, numbers, booleans, null, block string lists,
// and block lists of {title, text} objects (the project "story" field).

export type FmValue =
  | string
  | number
  | boolean
  | null
  | string[]
  | Array<{ title: string; text: string }>;
export type Frontmatter = Record<string, FmValue>;

function parseScalar(raw: string): string | number | boolean | null {
  const v = raw.trim();
  if (v === "" || v === "null" || v === "~") return null;
  if (v === "true") return true;
  if (v === "false") return false;
  if (/^-?\d+$/.test(v)) return parseInt(v, 10);
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    try {
      return v.startsWith('"') ? JSON.parse(v) : v.slice(1, -1).replace(/''/g, "'");
    } catch {
      return v.slice(1, -1);
    }
  }
  return v;
}

export function parseMarkdownFile(source: string): { fm: Frontmatter; body: string } {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { fm: {}, body: source };
  const lines = match[1].split(/\r?\n/);
  const fm: Frontmatter = {};
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const keyMatch = line.match(/^([A-Za-z0-9_]+):\s?(.*)$/);
    if (!keyMatch) { i++; continue; }
    const [, key, rest] = keyMatch;
    if (rest.trim() !== "") {
      fm[key] = parseScalar(rest);
      i++;
      continue;
    }
    // Block list
    const items: unknown[] = [];
    i++;
    while (i < lines.length && /^\s+-\s/.test(lines[i])) {
      const itemLine = lines[i].replace(/^\s+-\s/, "");
      const objMatch = itemLine.match(/^([A-Za-z0-9_]+):\s?(.*)$/);
      if (objMatch) {
        const obj: Record<string, string> = {};
        obj[objMatch[1]] = String(parseScalar(objMatch[2]) ?? "");
        i++;
        while (i < lines.length && /^\s{4,}[A-Za-z0-9_]+:/.test(lines[i])) {
          const sub = lines[i].trim().match(/^([A-Za-z0-9_]+):\s?(.*)$/);
          if (sub) obj[sub[1]] = String(parseScalar(sub[2]) ?? "");
          i++;
        }
        items.push(obj);
      } else {
        items.push(String(parseScalar(itemLine) ?? ""));
        i++;
      }
    }
    fm[key] = items as FmValue;
  }
  return { fm, body: match[2] ?? "" };
}

function quote(value: string): string {
  return JSON.stringify(value);
}

export function serializeMarkdownFile(fm: Frontmatter, body: string, fieldOrder: string[]): string {
  const keys = [...fieldOrder.filter((k) => k in fm), ...Object.keys(fm).filter((k) => !fieldOrder.includes(k))];
  const out: string[] = ["---"];
  for (const key of keys) {
    const value = fm[key];
    if (value === undefined) continue;
    if (value === null) { out.push(`${key}: null`); continue; }
    if (typeof value === "boolean" || typeof value === "number") {
      out.push(`${key}: ${value}`);
      continue;
    }
    if (typeof value === "string") {
      out.push(`${key}: ${quote(value)}`);
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) { out.push(`${key}: []`); continue; }
      out.push(`${key}:`);
      for (const item of value) {
        if (typeof item === "string") {
          out.push(`  - ${quote(item)}`);
        } else {
          out.push(`  - title: ${quote(item.title)}`);
          out.push(`    text: ${quote(item.text)}`);
        }
      }
    }
  }
  out.push("---");
  const trimmed = body.trim();
  return out.join("\n") + "\n" + (trimmed ? trimmed + "\n" : "");
}
