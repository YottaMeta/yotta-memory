'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CLI = path.join(__dirname, '..', 'bin', 'yotta-memory.js');
const ROOT = path.join(__dirname, '..');
const memory = require(CLI);

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function findCommand(name) {
  for (const group of memory.HELP_MODEL || []) {
    for (const command of group.commands || []) {
      if (command.name === name) return command;
    }
  }
  return null;
}

function option(command, flag) {
  return (command.options || []).find((o) => o.flag === flag) || null;
}

test('docs state the password and recovery-key sovereignty red lines', () => {
  const skill = read('SKILL.md');
  assert.match(skill, /AI 不得代设主口令/);
  assert.match(skill, /恢复钥匙必须交到用户手里/);
  assert.match(skill, /不得读取、复制、留存或转述/);
  for (const rel of ['references/faq.md', 'references/trust-card.md', 'references/cli-reference.md', 'USER_GUIDE.md']) {
    assert.match(read(rel), /AI 不得代设/, rel + ' missing the password red line');
  }
});

test('help cautions say the user alone sets the master password and takes the recovery key', () => {
  const init = findCommand('init');
  const migrate = findCommand('migrate');
  const reset = findCommand('reset-password');
  assert.ok(init && migrate && reset, 'HELP_MODEL must expose init / migrate / reset-password');

  assert.match(option(init, '--password-stdin').caution, /AI 不得代设/);
  assert.match(option(init, '--recovery-key-out').caution, /用户本人接管/);
  for (const flag of ['--password', '--password-stdin']) {
    assert.match(option(migrate, flag).caution, /AI 不得代设/, 'migrate ' + flag);
  }
  assert.match(option(migrate, '--recovery-key-out').caution, /用户本人接管/);
  for (const flag of ['--password', '--new-password', '--password-stdin']) {
    assert.match(option(reset, flag).caution, /AI 不得代设/, 'reset-password ' + flag);
  }
});

test('non-interactive init prints the sovereignty note on stderr and leaves stdout intact', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ytm-password-sovereignty-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const env = Object.assign({}, process.env, {
    YOTTA_MEMORY_HOME: home,
    YOTTA_MEMORY_PASS: 'test-pass-sovereignty-9.4.2',
  });
  const keyFile = path.join(home, 'recovery.key');
  const r = spawnSync(process.execPath, [CLI, 'init', '--encrypt', '--recovery-key-out', keyFile], { encoding: 'utf8', env });
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /已初始化加密记忆库/);
  assert.match(r.stderr, /AI 不得代设/);
  assert.ok(fs.existsSync(keyFile), 'recovery key file must be written');
});

test('non-tty init without a password fails closed and carries the sovereignty hint', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ytm-password-sovereignty-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const env = Object.assign({}, process.env, { YOTTA_MEMORY_HOME: home });
  delete env.YOTTA_MEMORY_PASS;
  const r = spawnSync(process.execPath, [CLI, 'init', '--encrypt'], { encoding: 'utf8', env, input: '' });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /AI 不得代设/);
});
