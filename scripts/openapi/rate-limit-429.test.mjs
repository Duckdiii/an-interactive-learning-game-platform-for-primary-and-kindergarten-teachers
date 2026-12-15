import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// Endpoint đi qua AiRequestRateLimiter (trả 429 kèm Retry-After): spec phải khai 429 để client xử lý.
const LIMITED = [
  "POST /games/generate", "POST /games/{gameId}/revise", "POST /games/{gameId}/regenerate",
  "POST /games/{gameId}/questions/{questionId}/regenerate", "POST /games/understand", "POST /games/validate-text",
  "POST /games/{gameId}/narration/preview", "GET /media/pexels-search", "POST /games/prepare", "POST /media/upload",
];

export function responsesOf(spec) {
  const found = new Map();
  let path = "", key = "";
  for (const line of spec.split(/\r?\n/)) {
    if (/^\S/.test(line) && !line.startsWith("paths:") && path) break;
    const p = line.match(/^ {2}(\/\S*):\s*$/), m = line.match(/^ {4}(get|post|put|delete|patch):\s*$/);
    if (p) { path = p[1]; key = ""; } else if (m) { key = `${m[1].toUpperCase()} ${path}`; found.set(key, ""); }
    else if (key) found.set(key, found.get(key) + line + "\n");
  }
  return found;
}

test("endpoint có giới hạn tần suất đều khai 429 trong openapi.yaml", () => {
  const ops = responsesOf(readFileSync(fileURLToPath(new URL("../../docs/openapi/openapi.yaml", import.meta.url)), "utf8"));
  const missing = LIMITED.filter((k) => !ops.has(k) || !/^\s+'?"?429"?'?:/m.test(ops.get(k)));
  assert.deepEqual(missing, []);
});
