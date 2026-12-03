import test from "node:test";
import assert from "node:assert/strict";
import { summarizeTasks } from "../src/services/aiClient.js";

test("AI client: config, success and failure paths", async () => {
  const realFetch = global.fetch;
  delete process.env.AI_API_KEY;
  await assert.rejects(summarizeTasks([], "2026-01-01"), { status: 503 });
  Object.assign(process.env, { AI_API_KEY: "k", AI_API_URL: "http://x", AI_MODEL: "m" });
  global.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: " ok " } }] }) });
  assert.equal(await summarizeTasks([], "2026-01-01"), "ok");
  global.fetch = async () => ({ ok: false, status: 401 });
  await assert.rejects(summarizeTasks([], "2026-01-01"), { status: 502 });
  global.fetch = realFetch;
});
