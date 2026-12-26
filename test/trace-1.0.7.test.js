'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const CLI = path.join(ROOT, 'bin', 'yotta-memory.js');
const memory = require(CLI);

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
}

function command(model, name) {
  for (const group of model) {
    for (const item of group.commands || []) {
      if (item.name === name) return item;
    }
  }
  return null;
}

function flags(entry) {
  return new Set((entry.options || []).map((option) => option.flag));
}

test('release metadata stays aligned across package, skill, manifest, CLI and changelog', () => {
  const pkg = JSON.parse(read('package.json'));
  const manifest = JSON.parse(read('skill-manifest.json'));
  const skill = read('SKILL.md');
  const cli = read('bin/yotta-memory.js');
  const changelog = read('CHANGELOG.md');

  assert.strictEqual(manifest.version, pkg.version);
  assert.match(skill, new RegExp('^version: ' + pkg.version.replace(/\./g, '\\.') + '$', 'm'));
  assert.match(cli, new RegExp("const VERSION = '" + pkg.version.replace(/\./g, '\\.') + "';"));
  assert.ok(changelog.includes('## v' + pkg.version + ' '), 'CHANGELOG must have a heading for the package version');
});

test('after_milestone uses an action name instead of a non-existent MCP tool', () => {
  const manifest = JSON.parse(read('skill-manifest.json'));
  const hook = manifest.hooks.find((item) => item.event === 'after_milestone');
  assert.ok(hook);
  assert.strictEqual(hook.require_action, 'remember_commit');
  assert.ok(!Object.prototype.hasOwnProperty.call(hook, 'require_tool'));
});

test('agent proactively installs a matching CLI and does not assume an installed bin directory', () => {
  const skill = read('SKILL.md');
  const lan = read('references/lan-mode.md');
  const guide = read('USER_GUIDE.md');

  assert.ok(skill.includes('npm i -g @yottameta/yotta-memory@<技能版本>'));
  assert.ok(skill.includes('不需要先问用户是否愿意安装'));
  assert.ok(skill.includes('npx -y @yottameta/yotta-memory@<技能版本>'));
  assert.ok(skill.includes('不得假设普通安装器 / ClawHub / 渠道安装器安装后的技能目录有 `bin/`'));
  assert.ok(!skill.includes('不因 `PATH` 缺命令就直接全局安装'));
  assert.ok(lan.includes('由智能体主动执行 `npm i -g @yottameta/yotta-memory@<技能版本>`'));
  assert.ok(lan.includes('npx -y @yottameta/yotta-memory@<技能版本>'));
  assert.ok(!lan.includes('征得同意后自动安装'));
  assert.ok(guide.includes('AI 开工发现没有匹配版本的 CLI，会主动全局安装同版本'));
  assert.ok(guide.includes('reset-password --recovery-key <恢复钥匙>'));
  assert.ok(!guide.includes('reset-password --recovery-key <钥匙文件>'));
});

test('backup setup and doctor help expose the parser options that actually work', () => {
  const backup = command(memory.HELP_MODEL, 'backup');
  assert.ok(backup);
  const setup = (backup.subcommands || []).find((item) => item.name === 'setup');
  const doctor = (backup.subcommands || []).find((item) => item.name === 'doctor');
  assert.ok(setup);
  assert.ok(doctor);
  for (const flag of ['--dir', '--time']) assert.ok(flags(setup).has(flag), 'setup help missing ' + flag);
  assert.ok(flags(doctor).has('--id'), 'doctor help missing --id');
});

test('complete command reference covers index stats and layout', () => {
  const reference = read('references/cli-reference.md');
  assert.ok(reference.includes('yotta-memory index --stats'));
  assert.ok(reference.includes('yotta-memory layout plan'));
  assert.ok(reference.includes('doctor [--id <备份ID>]'));
  assert.ok(reference.includes('setup --dir <目录> [--time <HH:MM>]'));
});
