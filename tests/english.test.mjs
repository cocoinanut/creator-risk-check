import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const cache = new Map();
function reviewModule(name) {
  if (!name.startsWith("./")) return require(name);
  if (cache.has(name)) return cache.get(name);
  const source = readFileSync(new URL("../lib/review/" + name + ".ts", import.meta.url), "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  cache.set(name, exports);
  new Function("require", "exports", js)(reviewModule, exports);
  return exports;
}

const { sample, displaySample } = reviewModule("./sample");
const { restore, serializeBackup } = reviewModule("./files");
const { assess } = reviewModule("./engine");

test("New backups use English system labels and preserve review decisions", () => {
  const seed = sample();
  const w = displaySample(seed, seed, true);
  const raw = serializeBackup(w);
  assert.doesNotMatch(raw, /[\u3400-\u9fff]/);
  const backup = JSON.parse(raw);
  assert.equal(backup.kind, "crc-workspace-v2");
  assert.equal(backup.workspace.people[0].evidence[3].status, "Verified");
  const saved = restore(backup.workspace, true);
  assert.equal(saved.people[0].decision, w.people[0].decision);
  assert.equal(assess(saved.people[0], saved.brief).verified.length, 1);
  assert.deepEqual(JSON.parse(serializeBackup(saved)), backup);
});

test("Legacy workspaces stay readable and original excerpts survive export and restore", () => {
  const seed = sample();
  const old = restore(seed);
  const person = old.people[0];
  person.reason = "Original reviewer wording — 原文";
  const copy = restore(JSON.parse(serializeBackup(old)).workspace, true);
  assert.equal(copy.people[0].reason, person.reason);
  assert.equal(copy.people[0].evidence[0].text, person.evidence[0].text);
  assert.equal(copy.people[0].evidence[3].status, person.evidence[3].status);
  assert.equal(copy.current, seed.current);
});

test("Offline creator form starts in English and sends no network requests", () => {
  const html = readFileSync(new URL("../public/creator-intake.html", import.meta.url), "utf8");
  assert.match(html, /<html lang="en">/);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /form-action 'none'/);
  assert.doesNotMatch(html, /[\u3400-\u9fff]|localStorage|fetch\(/);
});
