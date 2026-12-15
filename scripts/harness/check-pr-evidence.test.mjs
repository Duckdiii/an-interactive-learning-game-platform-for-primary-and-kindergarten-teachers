import assert from "node:assert/strict";
import { test } from "node:test";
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

test("ghi chú lồng nhau không ghép lại thành bằng chứng giả", () => {
  // Xóa một lần "<!-- ... -->" sẽ để lại "<!--" mới; link nằm trong ghi chú thì vẫn không tính là bằng chứng.
  assert.ok(evidenceProblem("## Bằng chứng\n<!<!-- a -->-- https://x/y.png -->\n", UI));
});

test("không đổi file giao diện (test, backend, docs) thì không đòi", () => {
  assert.equal(evidenceProblem(template, ["frontend/src/games/quiz/Quiz.test.tsx", "backend/A.java", "docs/x.md"]), null);
});
