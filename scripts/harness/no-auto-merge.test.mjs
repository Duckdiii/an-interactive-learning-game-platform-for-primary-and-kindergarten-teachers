import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

test('agent bị cấm merge PR', () => {
  const { permissions } = JSON.parse(readFileSync(join(root, '.claude/settings.json'), 'utf8'));
  for (const rule of ['mcp__github__merge_pull_request', 'mcp__ccd_pr__set_auto_merge', 'Bash(gh pr merge *)',
    'PowerShell(gh pr merge *)', 'Bash(gh * pr merge *)', 'Bash(gh api *pulls*merge*)', 'PowerShell(gh * pr merge *)', 'PowerShell(gh api *pulls*merge*)']) {
    assert.ok(permissions.deny.includes(rule), 'thiếu deny: ' + rule);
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
