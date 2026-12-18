#!/usr/bin/env node
/**
 * 导航 ↔ 路由一致性检查。
 *
 * 从 src/core/nav.ts 里取出所有 module: 'xxx'，
 * 再从 src/router/index.tsx 的 PAGES 映射里取出所有键，
 * 两边对不上（导航有、路由没有）就报错退出，避免点进导航看到占位页/404。
 *
 * 用法：npm run check:nav
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const NAV_FILE = resolve(ROOT, 'src/core/nav.ts');
const ROUTER_FILE = resolve(ROOT, 'src/router/index.tsx');

function fail(message) {
  console.error(`check:nav ✗ ${message}`);
  process.exit(1);
}

function read(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return fail(`读不到文件 ${file}`);
  }
}

/** 导航里声明的模块（按出现顺序去重） */
function navModules() {
  const source = read(NAV_FILE);
  const modules = [];
  const pattern = /module:\s*['"]([A-Za-z0-9_]+)['"]/g;
  let match = pattern.exec(source);
  while (match) {
    if (!modules.includes(match[1])) modules.push(match[1]);
    match = pattern.exec(source);
  }
  return modules;
}

/** PAGES 映射的键。值允许是懒加载组件标识符（announcements: AnnouncementsPage）或 JSX（dashboard: <Dashboard />） */
function pageKeys() {
  const source = read(ROUTER_FILE);
  const declaration = source.indexOf('const PAGES');
  if (declaration === -1) fail('src/router/index.tsx 里找不到 `const PAGES` 映射');

  const bodyStart = source.indexOf('{', declaration);
  const bodyEnd = source.indexOf('\n};', bodyStart);
  if (bodyStart === -1 || bodyEnd === -1) fail('无法解析 PAGES 对象体');

  const body = source.slice(bodyStart + 1, bodyEnd);
  const keys = [];
  const pattern = /^\s*([A-Za-z0-9_]+)\s*:/gm;
  let match = pattern.exec(body);
  while (match) {
    keys.push(match[1]);
    match = pattern.exec(body);
  }
  return keys;
}

const modules = navModules();
const keys = pageKeys();

if (modules.length === 0) fail('src/core/nav.ts 里没有解析到任何 module');
if (keys.length === 0) fail('PAGES 里没有解析到任何页面键');

const missing = modules.filter((module) => !keys.includes(module));

if (missing.length > 0) {
  console.error('check:nav ✗ 以下导航模块在 PAGES 中没有对应路由：');
  for (const module of missing) console.error(`  - ${module}`);
  console.error('\n请在 src/router/index.tsx 的 PAGES 中补上映射（或从 nav.ts 移除该入口）。');
  process.exit(1);
}

console.log(`check:nav ✓ ${modules.length} 个导航模块均有对应路由（PAGES ${keys.length} 项）`);
