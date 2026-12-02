import { describe, expect, it } from "vitest";
import { resultField, resultText } from "./runResult";

describe("reading a script action's answer (P07 review #7)", () => {
  it("reads ids and tokens from a map", () => {
    expect(resultText({ id: 54, project_id: 20 }, "id")).toBe("54");
    expect(resultText({ undo: "abc" }, "undo")).toBe("abc");
  });
  it("answers undefined for anything else", () => {
    expect(resultText(undefined, "id")).toBeUndefined();
    expect(resultText("54", "id")).toBeUndefined();
    expect(resultText({ id: { nested: 1 } }, "id")).toBeUndefined();
    expect(resultField(null, "id")).toBeUndefined();
  });
});
