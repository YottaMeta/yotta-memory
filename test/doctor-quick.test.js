'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const CLI = path.join(ROOT, 'bin', 'yotta-memory.js');

function tmpdir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function runQuick(store, args) {
  const config = tmpdir('ytm-quick-config-');
  return spawnSync(process.execPath, [CLI, 'doctor', '--quick'].concat(args || []), {
    cwd: ROOT,
    encoding: 'utf8',
    env: Object.assign({}, process.env, {
      YOTTA_MEMORY_HOME: store,
      YOTTA_MEMORY_CONFIG_DIR: config,
    }),
  });
}

test('doctor --quick 对不存在的记忆库返回 2 与单行 FAIL', () => {
  const store = tmpdir('ytm-quick-missing-');
  const result = runQuick(store);
  assert.strictEqual(result.status, 2);
  const lines = result.stdout.trim().split(/\r?\n/);
  assert.strictEqual(lines.length, 1);
  assert.match(lines[0], /^\[FAIL\] 元忆 v/);
  assert.match(lines[0], /记忆库不存在/);
});

test('doctor --quick 对最小可用库返回 0、单行 OK 且不写盘', () => {
  const store = tmpdir('ytm-quick-ok-');
  fs.mkdirSync(path.join(store, 'facts'), { recursive: true });
  const before = fs.readdirSync(store).sort();
  const result = runQuick(store);
  assert.strictEqual(result.status, 0, result.stderr);
  const lines = result.stdout.trim().split(/\r?\n/);
  assert.strictEqual(lines.length, 1);
  assert.match(lines[0], /^\[OK\] 元忆 v/);
  assert.match(lines[0], /身份 未绑定/);
  assert.match(lines[0], /密钥 明文/);
  assert.deepStrictEqual(fs.readdirSync(store).sort(), before);
});

test('doctor --quick --json 输出四项结构', () => {
  const store = tmpdir('ytm-quick-json-');
  fs.mkdirSync(path.join(store, 'facts'), { recursive: true });
  const result = runQuick(store, ['--json']);
  assert.strictEqual(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.strictEqual(payload.ok, true);
  assert.strictEqual(payload.version, pkg.version);
  assert.strictEqual(payload.store.exists, true);
  assert.ok(payload.identity.mode);
  assert.strictEqual(payload.keys.encrypted, false);
});

test('doctor --quick 对缺密钥文件的加密库返回 2', () => {
  const store = tmpdir('ytm-quick-keys-');
  fs.mkdirSync(path.join(store, 'keys'), { recursive: true });
  const result = runQuick(store);
  assert.strictEqual(result.status, 2);
  const line = result.stdout.trim();
  assert.match(line, /^\[FAIL\] 元忆 v/);
  assert.match(line, /密钥 加密（密钥缺失）/);
  assert.match(line, /keys\/salt/);
});
