import test from "node:test";
import assert from "node:assert/strict";
import { destination, search } from "./src/links.ts";
import spec from "./manifest.json" with { type: "json" };

test("only expand one complete HTTP query value", () => {
  for (const url of ["file:///tmp/test","https://{query}.test","https://a.test/{query}","https://a.test?q={query}&b={query}","https://u:p@example.com"])
    assert.throws(() => destination(url));
  assert.equal(destination("https://example.com?q={query}", "a&b #"), "https://example.com?q=a%26b%20%23");
});

test("resolve inline, prompted and pinned items", () => {
  const run = (query, extra = {}) => search({ query, items: spec.initialItems,
    preferences: Object.fromEntries(spec.preferences.map(p => [p.key, p.default])), ...extra })[0];
  assert.equal(run("wiki").action.kind, "prompt");
  assert.ok(run("wiki a b").action.url.endsWith("a%20b"));
  assert.equal(run("", { itemId:"1" }).action.kind, "prompt");
  assert.ok(run("wiki", { argument:"a&b" }).action.url.endsWith("a%26b"));
  assert.equal(run("example"), undefined);
});
