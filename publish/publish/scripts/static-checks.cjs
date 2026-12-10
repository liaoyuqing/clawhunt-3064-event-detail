#!/usr/bin/env node
// 确定性检查：不依赖浏览器，直接从构建产物与源码计算本单的可核查事实。
// 输出 docs/checks/static-checks.log，退出码 0 表示全部通过。
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const checks = path.join(root, 'docs', 'checks');
fs.mkdirSync(checks, { recursive: true });
const out = [];
let failed = 0;

function ok(name, detail) {
  out.push(`PASS\t${name}\t${detail}`);
}
function bad(name, detail) {
  failed += 1;
  out.push(`FAIL\t${name}\t${detail}`);
}

// 1. 静态生成清单：每个活动都有预渲染 HTML，未列出的 id 只有 404 页。
const manifestPath = path.join(root, '.next', 'prerender-manifest.json');
if (!fs.existsSync(manifestPath)) {
  bad('prerender-manifest', 'missing, run next build first');
} else {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const routes = Object.keys(manifest.routes).filter((r) => r.startsWith('/events/')).sort();
  const expected = ['/events/evt-101', '/events/evt-102', '/events/evt-103', '/events/evt-104', '/events/evt-105'];
  if (JSON.stringify(routes) === JSON.stringify(expected)) ok('static-paths', routes.join(','));
  else bad('static-paths', `got ${routes.join(',')}`);
  const unknown = Object.keys(manifest.routes).filter((r) => r.startsWith('/events/evt-999')).length;
  if (unknown === 0) ok('dynamicParams-false', 'evt-999 未生成任何路由');
  else bad('dynamicParams-false', `evt-999 出现了 ${unknown} 条路由`);
  const dyn = manifest.dynamicRoutes || {};
  const hasDynamic = Object.keys(dyn).some((r) => r.includes('[id]'));
  const fallback = manifest.dynamicRoutes && dyn['/events/[id]'];
  if (!hasDynamic || (fallback && fallback.fallback === false)) ok('no-fallback', JSON.stringify(dyn));
  else bad('no-fallback', JSON.stringify(dyn));
}

// 2. 预渲染 HTML 直检：已结束活动(evt-103)不含二维码/报名按钮；公开活动(evt-101)含小程序码与扫码说明。
const htmlOf = (id) => fs.readFileSync(path.join(root, '.next', 'server', 'app', 'events', id + '.html'), 'utf8');
const endedHtml = htmlOf('evt-103');
// Next 把 <script> 增量数据(含组件 props 的 RSC 载荷)一起写进 HTML，扫整页会把「源码里的路由块名」误判为二维码；
// 这里逐段剔除 script 标签后只检查浏览器真正渲染出来的节点。
const ended = endedHtml.replace(/<script[\s\S]*?<\/script>/g, '');
const bannedInEnded = ['data:image/svg+xml;base64', 'weixin://', 'open-in-wechat', '小程序码'].filter((n) => ended.includes(n));
if (bannedInEnded.length === 0) ok('ended-html-no-entry', 'evt-103.html 渲染节点无二维码/按钮/小程序链接(已剔除 script 载荷)');
else bad('ended-html-no-entry', bannedInEnded.join(','));
if (ended.includes('活动已结束') && ended.includes('报名入口已关闭')) ok('ended-html-closed', '含结束文案');
else bad('ended-html-closed', '缺少结束文案');
const open = htmlOf('evt-101');
const must = ['微信扫码报名', 'data:image/svg+xml;base64', '项目路演', '先进制造', '剩余 23 / 80 席'];
const missing = must.filter((n) => !open.includes(n));
if (missing.length === 0) ok('open-html-fields', 'evt-101.html 封面/类型/产业/名额/扫码说明齐全');
else bad('open-html-fields', missing.join(','));

// 3. 目录与检查文件统计。
const shots = path.join(root, 'docs', 'screenshots');
const pngs = fs.existsSync(shots) ? fs.readdirSync(shots).filter((f) => f.endsWith('.png')) : [];
const sizes = pngs.map((f) => `${f}:${fs.statSync(path.join(shots, f)).size}`);
out.push(`INFO\tscreenshots\t${pngs.length} 张 ${sizes.join(' ')}`);

if (fs.existsSync(path.join(checks, 'ac-states.tsv'))) {
  const tsv = fs.readFileSync(path.join(checks, 'ac-states.tsv'), 'utf8').trim().split('\n');
  out.push(`INFO\tac-states\t${tsv.length - 1} 行`);
}

fs.writeFileSync(path.join(checks, 'static-checks.log'), out.join('\n') + '\n', 'utf8');
process.stdout.write(out.join('\n') + '\n');
process.exit(failed === 0 ? 0 : 1);