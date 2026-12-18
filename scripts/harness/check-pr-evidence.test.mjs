import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { evidenceProblem } from "./check-pr-evidence.mjs";

const UI = ["frontend/src/games/quiz/QuizRenderer.tsx"];
const template = "## Tóm tắt\nx\n\n## Bằng chứng\n<!-- Đổi giao diện: dán ảnh -->\n\n## Ghi chú\ny";

test("đổi giao diện mà mục bằng chứng chỉ có ghi chú mẫu thì lỗi", () => {
  assert.match(evidenceProblem(template, UI), /Bằng chứng/);
});

test("có ảnh, link hoặc ghi rõ không đổi giao diện thì qua", () => {
  for (const proof of ["![quiz](https://x/y.png)", "https://github.com/a/b/assets/1", "Không đổi giao diện"]) {
    assert.equal(evidenceProblem(`## Bằng chứng\n${proof}\n\n## Ghi chú\n`, UI), null);
  }
});

test("mục bằng chứng ở cuối thân PR cũng đọc được", () => {
  assert.equal(evidenceProblem("## Bằng chứng\n![a](b.png)", UI), null);
  assert.ok(evidenceProblem("## Bằng chứng\n", UI));
});

test("link nằm trong ghi chú HTML không tính là bằng chứng", () => {
  assert.ok(evidenceProblem("## Bằng chứng\n<!-- dán ảnh, ví dụ https://x/y.png -->\n", UI));
});

test("không đổi file giao diện (test, backend, docs) thì không đòi", () => {
  assert.equal(evidenceProblem(template, ["frontend/src/games/quiz/Quiz.test.tsx", "backend/A.java", "docs/x.md"]), null);
});

test("ci-pr đọc thân PR mới nhất qua GitHub API thay vì payload đóng băng khi Re-run", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const ciPr = readFileSync(resolve(root, ".github/workflows/ci-pr.yml"), "utf8").replace(/\r\n/g, "\n");
  const docsJob = /\n  docs-scripts:\n[\s\S]*?(?=\n  [a-zA-Z0-9_-]+:\n|\s*$)/.exec(ciPr)?.[0] ?? "";
  assert.ok(docsJob.length > 0, "không tìm thấy job docs-scripts trong ci-pr.yml");
  assert.match(docsJob, /pull-requests:\s*read/, "job docs-scripts cần quyền pull-requests: read để gọi gh api");
  assert.doesNotMatch(docsJob, /github\.event\.pull_request\.body/, "không đọc github.event.pull_request.body vì Re-run giữ payload cũ");
  assert.match(docsJob, /gh api\s+"repos\/\$\{GITHUB_REPOSITORY\}\/pulls\/\$\{PR_NUMBER\}"/, "phải lấy body PR hiện tại qua gh api");
});
