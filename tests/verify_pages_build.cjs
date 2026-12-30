'use strict';
// build_template.cjs 已扫描 JS/CSS 兼容性。这里检查真正交给 Pages 的网页和它加载的文件。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const root = path.resolve(__dirname, '..');
const page = fs.readFileSync(path.join(root, '打开游戏.html'), 'utf8');

function checkOffline(text, name) {
  // SVG 命名空间是标识符。只排除声明自身，不能放行指向该域的外部资源。
  const content = text
    .replace(/\bxmlns\s*=\s*(["'])http:\/\/www\.w3\.org\/2000\/svg\1/gi, '')
    .replace(/\bxmlns:xlink\s*=\s*(["'])http:\/\/www\.w3\.org\/1999\/xlink\1/gi, '');
  const rules = [
    [/(?:https?|wss?|ftp):\/\/|["'\x60(=]\s*\/\/[^\s/]/i, '外部地址'],
    [/@import\b|<(?:base|iframe|object|embed)\b/i, '外部嵌入或导入'],
    [/\b(?:fetch|import|importScripts|Worker|SharedWorker|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(/, '网络或动态加载 API']
  ];
  for (const [pattern, reason] of rules) {
    const match = pattern.exec(content);
    if (match) throw new Error(name + ' 第 ' + content.slice(0, match.index).split('\n').length + ' 行出现' + reason);
  }
  // 卡图和戏台在脚本里拼接渐变编号。检查固定的页内 # 前缀，不约束后面的动态编号。
  for (const [, ref] of content.matchAll(/\burl\(\s*([^)]*)\)/gi)) {
    assert.ok(/^['"]?#/.test(ref.trim()), name + ' CSS/SVG 仅允许页内 url(#id)');
  }
}

checkOffline(page, '打开游戏.html');
const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length, 2, '正式网页须内嵌数据和程序');
const assignment = scripts[0][1].trim().match(/^window\.FOG_DATA = (.*);$/);
assert.ok(assignment, '缺少内嵌游戏数据');
const data = JSON.parse(assignment[1]);
assert.ok(!Object.hasOwn(data, 'retestStorage') && !page.includes('FogLamp/retest'), 'Pages 不得使用复验存档');
assert.ok(scripts[1][1].includes('FogLamp/mature-template/v2'), '缺少正式存档根键');
assert.ok(isDeepStrictEqual(data.mapV3, require('../data/map_topology_v3.json')), '网页未使用已校验的主工程地图');

const css = [...page.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)];
assert.ok(css.length, '缺少内嵌样式');
const styles = css.map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
assert.ok(!/(?:^|[;{])\s*rotate\s*:/im.test(styles), 'WebView 87 不支持独立 rotate 属性');
for (const m of styles.matchAll(/(?:^|[;{])\s*inset\s*:\s*([^;}]+)/gim)) {
  const [top, right = top, bottom = top, left = right] = m[1].trim().split(/\s+/);
  const fallback = 'top:' + top + ';right:' + right + ';bottom:' + bottom + ';left:' + left + ';';
  const preceding = styles.slice(styles.lastIndexOf('{', m.index) + 1, m.index + 1);
  assert.ok(preceding.replace(/\s/g, '').endsWith(fallback), 'inset 缺少等价四向回退 ' + m[1]);
}

const assetDir = path.join(root, 'assets');
const files = fs.readdirSync(assetDir, { withFileTypes: true }).filter(f => /\.(svg|webp)$/.test(f.name));
const markup = page.slice(0, scripts[0].index);
const sources = [...markup.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)].map(m => m[1]);
assert.equal(sources.length, 68, '正式版图像清单不完整');
assert.deepEqual(sources.sort(), files.map(f => 'assets/' + f.name).sort(), '网页图像引用与交付文件不一致');
for (const entry of files) {
  const file = path.join(assetDir, entry.name);
  assert.ok(entry.isFile() && fs.statSync(file).size > 0, '素材须为非空普通文件 ' + entry.name);
  if (entry.name.endsWith('.svg')) checkOffline(fs.readFileSync(file, 'utf8'), entry.name);
}

console.log('[PASS] Pages 正式存档、地图、WebView 87 样式回退及离线资源检查通过，素材 ' + files.length + ' 份');
