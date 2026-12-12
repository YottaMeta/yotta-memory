'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const memory = require('../bin/yotta-memory.js');

function tmpdir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function recordedPath(result) {
  assert.strictEqual(result.error, false, result.text);
  const match = /已记录: (.+)/.exec(result.text);
  assert.ok(match, result.text);
  return match[1].trim();
}

test('remember does not reuse a sequence that is still held by .trash', () => {
  const root = tmpdir('ytm-seq-trash-');
  const opts = { root: root, _today: '2026-12-12', agent: 'codex', hint: false };
  try {
    recordedPath(memory.rememberCore('FACT', 'seq-1', 'first', opts));
    const second = recordedPath(memory.rememberCore('FACT', 'seq-2', 'second', opts));
    assert.ok(second.endsWith('2026-12-12-0002.md'), second);

    const forget = memory.forgetCore(path.relative(root, second).replace(/\\/g, '/'), {
      selfAgent: 'codex',
      root: root,
    });
    assert.strictEqual(forget.error, false, forget.text);

    const third = recordedPath(memory.rememberCore('FACT', 'seq-3', 'third', opts));
    assert.ok(third.endsWith('2026-12-12-0003.md'), third);
    assert.notStrictEqual(path.basename(third), path.basename(second));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('trash high-water is scoped to the same owner and type', () => {
  const root = tmpdir('ytm-seq-scope-');
  const opts = { root: root, _today: '2026-12-12', agent: 'codex', hint: false };
  try {
    recordedPath(memory.rememberCore('FACT', 'scope-1', 'first', opts));
    const otherOwnerTrash = path.join(
      root, '.trash', '2026-12-12T00-00-00-000Z', 'private', 'other', 'prefs', '2026', '12', '12',
      '2026-12-12-0099.md',
    );
    fs.mkdirSync(path.dirname(otherOwnerTrash), { recursive: true });
    fs.writeFileSync(otherOwnerTrash, 'other owner trash', 'utf8');

    const second = recordedPath(memory.rememberCore('FACT', 'scope-2', 'second', opts));
    assert.ok(second.endsWith('2026-12-12-0002.md'), second);

    const factTrash = path.join(
      root, '.trash', '2026-12-12T00-00-00-000Z', 'facts', '2026', '12', '12',
      '2026-12-12-0099.md',
    );
    fs.mkdirSync(path.dirname(factTrash), { recursive: true });
    fs.writeFileSync(factTrash, 'fact trash', 'utf8');

    const third = recordedPath(memory.rememberCore('FACT', 'scope-3', 'third', opts));
    assert.ok(third.endsWith('2026-12-12-0100.md'), third);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
