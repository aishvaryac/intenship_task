import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeValue, stripText, escapeRegex } from "../src/middleware/sanitize.js";

test("removes $operator and dotted keys at any depth", () => {
  const out = sanitizeValue({ email: { $gt: "" }, a: { b: [{ $where: "1" }, { ok: 1 }] }, "x.y": 1, fine: "yes" });
  assert.deepEqual(out, { email: {}, a: { b: [{}, { ok: 1 }] }, fine: "yes" });
});

test("removes prototype-pollution keys", () => {
  const out = sanitizeValue(JSON.parse('{"__proto__":{"admin":true},"constructor":{"x":1},"name":"a"}'));
  assert.deepEqual(Object.keys(out), ["name"]);
  assert.equal({}.admin, undefined);
});

test("rejects excessively nested input", () => {
  let o = {};
  for (let i = 0; i < 20; i++) o = { a: o };
  assert.throws(() => sanitizeValue(o), /nested too deeply/);
});

test("strips null bytes from strings", () => {
  assert.deepEqual(sanitizeValue({ a: "x\u0000y" }), { a: "xy" });
});

test("stripText removes tags, including nested and unclosed ones", () => {
  assert.equal(stripText("<script>alert(1)</script>Hi"), "alert(1)Hi");
  assert.equal(stripText("<<b>script>x"), "x");
  assert.equal(stripText('<img src=x onerror=alert(1)'), "");
  assert.equal(stripText("  a < b and c > d  "), "a < b and c > d");
});

test("stripText: control chars and single-line mode", () => {
  assert.equal(stripText("a\u0007b"), "ab");
  assert.equal(stripText("a\nb"), "a b");
  assert.equal(stripText("a\nb", { multiline: true }), "a\nb");
});

test("escapeRegex neutralises metacharacters", () => {
  assert.ok(new RegExp(`^${escapeRegex("a.*(b")}$`).test("a.*(b"));
  assert.ok(!new RegExp(`^${escapeRegex(".*")}$`).test("anything"));
});
