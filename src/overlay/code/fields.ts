/** Custom fields of a Streamlabs theme: options its author left open, kept as JSON. */

export type FieldKind =
  "color" | "slider" | "text" | "font" | "choice" | "image" | "sound";

export interface Field {
  /** What the code calls it, between braces. */
  key: string;
  label: string;
  kind: FieldKind;
  value: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
}

const KINDS: Record<string, FieldKind> = {
  colorpicker: "color",
  slider: "slider",
  textfield: "text",
  fontpicker: "font",
  dropdown: "choice",
  "image-input": "image",
  "sound-input": "sound",
};

type Entries = Record<string, Record<string, unknown>>;

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/** Authors leave comments and spare commas behind, which strings may also hold. */
const relaxed = (json: string) =>
  json
    .replace(
      /("(?:[^"\\]|\\.)*")|\/\*[^]*?\*\/|\/\/[^\n]*/g,
      (_, text?: string) => text ?? "",
    )
    .replace(
      /("(?:[^"\\]|\\.)*")|,(?=\s*[}\]])/g,
      (_, text?: string) => text ?? "",
    );

/** Null when the text cannot be read; an empty one has no fields. */
function entriesOf(json: string): Entries | null {
  if (!json.trim()) return {};
  for (const text of [json, relaxed(json)])
    try {
      const raw: unknown = JSON.parse(text);
      if (!isObject(raw)) return null;
      return Object.fromEntries(
        Object.entries(raw).filter(([, field]) => isObject(field)),
      ) as Entries;
    } catch {
      /* The relaxed reading is the second try. */
    }
  return null;
}

const written = (value: unknown): string =>
  value == null || typeof value === "object" ? "" : String(value as string);
const measure = (value: unknown): number | undefined => {
  const n = parseFloat(written(value));
  return Number.isFinite(n) ? n : undefined;
};

/** The fields in the order their author wrote them, or null when the JSON is broken. */
export function readFields(json: string): Field[] | null {
  const entries = entriesOf(json);
  if (!entries) return null;
  return Object.entries(entries).map(([key, raw]): Field => {
    const kind = KINDS[written(raw.type)] ?? "text";
    const options = isObject(raw.options)
      ? Object.entries(raw.options).map(([value, label]) => ({
          value,
          label: written(label) || value,
        }))
      : undefined;
    return {
      key,
      label: written(raw.label) || key,
      kind,
      value: written(raw.value) || (options?.[0]?.value ?? ""),
      ...(kind === "choice" && { options: options ?? [] }),
      ...(kind === "slider" && {
        min: measure(raw.min) ?? 0,
        max: measure(raw.max) ?? 100,
        step: measure(raw.steps ?? raw.step) ?? 1,
      }),
    };
  });
}

/** The same JSON with another value in one of its fields. */
export function withField(json: string, key: string, value: string): string {
  const entries = entriesOf(json);
  if (!entries?.[key]) return json;
  const before = entries[key].value;
  entries[key] = {
    ...entries[key],
    value: typeof before === "number" && value !== "" ? Number(value) : value,
  };
  return JSON.stringify(entries, null, 2);
}

/** Puts the values where the code asks for them; a value may name another field. */
export function fillFields(code: string, fields: readonly Field[]): string {
  if (!fields.length) return code;
  const known = new Map(fields.map(({ key, value }) => [key, value]));
  const once = (text: string) =>
    text.replace(
      /\{([\w-]+)\}/g,
      (whole, key: string) => known.get(key) ?? whole,
    );
  return once(once(code));
}
