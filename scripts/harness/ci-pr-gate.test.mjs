import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

test("ci-ok chờ mọi job trong ci-pr, vì chỉ check này được bắt buộc khi gộp PR", () => {
  const yml = readFileSync(resolve(root, ".github/workflows/ci-pr.yml"), "utf8").replace(/\r\n/g, "\n");
  const jobsBlock = yml.slice(yml.indexOf("\njobs:\n") + 7);
  const jobs = [...jobsBlock.matchAll(/^ {2}([\w-]+):\s*$/gm)].map((m) => m[1]).filter((id) => id !== "ci-ok");
  const needs = /\n {2}ci-ok:\n[\s\S]*?needs: \[([^\]]+)\]/.exec(yml)?.[1].split(",").map((s) => s.trim()) ?? [];
  assert.deepEqual([...needs].sort(), [...jobs].sort());
  // Thiếu một trong hai dòng này thì cổng bị bỏ qua hoặc luôn xanh khi tầng trước đỏ.
  const gate = yml.slice(yml.indexOf("\n  ci-ok:\n"));
  assert.match(gate, /\n {4}if: always\(\)\n/);
  assert.match(gate, /- if: contains\(needs\.\*\.result, 'failure'\) \|\| contains\(needs\.\*\.result, 'cancelled'\)\n {8}run: exit 1/);
});
