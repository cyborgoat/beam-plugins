import assert from "node:assert/strict";
import test from "node:test";
import { evaluate, format } from "./src/math.ts";

test("precedence, errors, automatic detection and formatting", () => {
  for (const [text, answer] of [["2*(3+4)", "14"], ["8/2/2", "2"], ["0.1 + 0.2", "0.3"]])
    assert.equal(evaluate(text, false), answer);
  for (const text of ["2026-12-14", "1/0", "123", "2+", "abc"]) assert.equal(evaluate(text, false), undefined);
  assert.throws(() => evaluate("1/0", true), /zero/);
  assert.equal(evaluate("-3", true), "-3");
  assert.equal(format("1234.5", { precision:"Fixed", digits:"2", group:"true", separator:"Comma" }), "1.234,50");
});
