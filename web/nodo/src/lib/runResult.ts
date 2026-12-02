// Reading a script action's answer without a cast (P07 architecture review #7). The generated
// bindings type a `kind: script` action's result as the table's row (`ActionResult<Row>`) or
// leave it untyped, while the body answers its own map (#{ id }, #{ undo, … }): FEEDBACK.md,
// "Script results aren't typed". These check the value at run time instead.

/** The field `key` of a script's answer, when the answer is a map that has it. */
export function resultField(value: unknown, key: string): unknown {
  return value !== null && typeof value === "object" ? Reflect.get(value, key) : undefined;
}

/** A string or number field of the answer as text (ids, tokens), else undefined. */
export function resultText(value: unknown, key: string): string | undefined {
  const v = resultField(value, key);
  return typeof v === "string" || typeof v === "number" ? String(v) : undefined;
}
