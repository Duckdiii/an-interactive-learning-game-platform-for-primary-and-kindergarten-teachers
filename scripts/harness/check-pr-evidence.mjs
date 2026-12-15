// PR đổi giao diện phải có mục "## Bằng chứng" có nội dung thật (ảnh, link, hoặc "Không đổi giao diện").
// Dùng: node scripts/harness/check-pr-evidence.mjs <file chứa thân PR> <file chứa danh sách file đổi, mỗi dòng một đường dẫn>
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const UI_PATH = /^frontend\/src\/(games|pages|components|player)\/.*\.(tsx|css)$/;
const TEST_FILE = /\.(test|spec)\.tsx?$/;

export function evidenceProblem(body, changedFiles) {
  if (!changedFiles.some((f) => UI_PATH.test(f) && !TEST_FILE.test(f))) return null;
  const section = /^## Bằng chứng[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(body.replace(/\r\n/g, "\n"));
  // Lặp đến khi hết, vì xóa một lần có thể ghép lại thành "<!--" mới (CodeQL: incomplete multi-character sanitization).
  let text = section?.[1] ?? "";
  for (let prev = null; prev !== text; ) { prev = text; text = text.replace(/<!--[\s\S]*?-->/g, ""); }
  text = text.replace(/<!--/g, "").trim();
  if (/!\[[^\]]*\]\(|https?:\/\/|<img |Không đổi giao diện/i.test(text)) return null;
  return 'PR đổi giao diện nhưng mục "## Bằng chứng" trống: dán ảnh/video app đang chạy, hoặc ghi "Không đổi giao diện" nếu thật sự không đổi.';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [bodyFile, filesFile] = process.argv.slice(2);
  const problem = evidenceProblem(readFileSync(bodyFile, "utf8"), readFileSync(filesFile, "utf8").split(/\r?\n/).filter(Boolean));
  if (problem) { console.error(problem); process.exit(1); }
}
