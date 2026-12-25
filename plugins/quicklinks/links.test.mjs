import test from "node:test";
import assert from "node:assert/strict";
import { destination, linkFields } from "./src/links.ts";
import spec from "./manifest.json" with { type: "json" };

test("only expand one complete HTTP query value", () => {
  for (const url of ["file:///tmp/test","https://{query}.test","https://a.test/{query}","https://a.test?q={query}&b={query}","https://u:p@example.com"])
    assert.throws(() => destination(url));
  assert.equal(destination("https://example.com?q={query}", "a&b #"), "https://example.com?q=a%26b%20%23");
});

test("saved links and starter commands use the same metadata without query access", () => {
  assert.deepEqual(spec.permissions, ["storage", "open_url"]);
  const [item] = spec.registeredCommands.initial;
  const { url, prompt } = JSON.parse(item.data);
  assert.deepEqual(linkFields(url, prompt), {
    data: item.data, subtitle: item.subtitle, keywords: item.keywords, argumentPrompt: item.argumentPrompt,
  });
  assert.equal(linkFields(url, "Find").argumentPrompt, "Find");
  assert.equal(linkFields("https://example.com", "").argumentPrompt, undefined);
  assert.throws(() => linkFields("file:///tmp/test", ""));
});
