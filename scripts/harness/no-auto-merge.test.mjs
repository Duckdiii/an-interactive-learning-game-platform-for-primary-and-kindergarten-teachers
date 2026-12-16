import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

test('agent không được bật auto-merge, lệnh merge PR phải bị chặn hoặc hỏi lại', () => {
  const { permissions } = JSON.parse(readFileSync(join(root, '.claude/settings.json'), 'utf8'));
  assert.ok(permissions.deny.includes('mcp__ccd_pr__set_auto_merge'), 'auto-merge phải luôn bị cấm');
  // Merge theo lệnh người dùng được phép: chặn hẳn (deny) hoặc hỏi lại (ask), không được bỏ trống.
  const guarded = [...permissions.deny, ...(permissions.ask ?? [])];
  for (const rule of ['mcp__github__merge_pull_request', 'Bash(gh pr merge *)', 'PowerShell(gh pr merge *)',
    'Bash(gh * pr merge *)', 'Bash(gh api *pulls*merge*)', 'PowerShell(gh * pr merge *)', 'PowerShell(gh api *pulls*merge*)']) {
    assert.ok(guarded.includes(rule), 'thiếu deny/ask: ' + rule);
  }
});

const MERGES = /\bgh\b.*\bpr\s+merge\b|pulls\.merge\b|mergePullRequest|enablePullRequestAutoMerge|pulls\/.*\/merge\b|automerge/i;

test('mẫu quét bắt được các cách merge', () => {
  for (const line of ['gh pr merge 1', 'gh -R o/r pr merge 1', 'gh api -X PUT repos/o/r/pulls/${{ github.event.number }}/merge',
    'github.rest.pulls.merge({})', 'mutation { mergePullRequest(input: {}) }', 'uses: x/enable-pull-request-automerge@v3']) {
    assert.match(line, MERGES);
  }
});

test('không workflow nào tự merge', () => {
  const dir = join(root, '.github/workflows');
  for (const file of readdirSync(dir)) {
    assert.doesNotMatch(readFileSync(join(dir, file), 'utf8'), MERGES, file);
  }
});
