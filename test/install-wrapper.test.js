'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const SHELL = path.join(ROOT, 'install.sh');
const NODE_INSTALLER = path.join(ROOT, 'bin', 'install.js');

function haveBash() {
  const result = spawnSync('bash', ['--version'], { encoding: 'utf8' });
  return result.status === 0;
}

test('install.sh 只做薄包装，不再复制文件', () => {
  const text = fs.readFileSync(SHELL, 'utf8');
  assert.match(text, /bin\/install\.js/);
  assert.match(text, /exec "\$NODE_BIN"/);
  assert.doesNotMatch(text, /copy_tree|cp -RP|cp -a|find "\$dest"/);
});

test('install.sh 与 Node 安装器的版本输出一致', { skip: !haveBash() }, () => {
  const env = Object.assign({}, process.env);
  const shell = spawnSync('bash', [SHELL, '--version'], { cwd: ROOT, encoding: 'utf8', env });
  const node = spawnSync(process.execPath, [NODE_INSTALLER, '--version'], { cwd: ROOT, encoding: 'utf8', env });
  assert.strictEqual(shell.status, 0, shell.stderr);
  assert.strictEqual(node.status, 0, node.stderr);
  assert.strictEqual(shell.stdout.trim(), node.stdout.trim());
});

test('install.sh 透传用法错误退出码', { skip: !haveBash() }, () => {
  const shell = spawnSync('bash', [SHELL, '--unknown-option'], { cwd: ROOT, encoding: 'utf8' });
  const node = spawnSync(process.execPath, [NODE_INSTALLER, '--unknown-option'], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(shell.status, node.status);
  assert.strictEqual(shell.status, 2);
});
