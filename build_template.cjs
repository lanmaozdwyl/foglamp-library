'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const DATA = path.join(ROOT, 'data');
const ASSETS = path.join(ROOT, 'assets');

const read = (p) => fs.readFileSync(p, 'utf8');
const loadJson = (name) => JSON.parse(read(path.join(DATA, name)));

const combatV3 = loadJson('combat_bundle_v3.json');
const progV2 = loadJson('progression_v2.json');
if (!Array.isArray(progV2.gacha_cards)) {
  progV2.gacha_cards = combatV3.cards.filter((c) => c.source === 'gacha');
}

const bundle = {
  night1: loadJson('story_bundle_night1.json'),
  night2: loadJson('story_bundle_night2.json'),
  night3: loadJson('story_bundle_night3.json'),
  combat: combatV3,
  english: loadJson('english_bank_v2.json'),
  prog: progV2,
  mapV2: loadJson('map_topology_v2.json'),
  wordEnchant: loadJson('word_enchantments.json'),
  bestiary: loadJson('bestiary_lexicon.json'),
  rigAnim: loadJson('rig_anim_data.json')
};

const css = read(path.join(SRC, 'style.css'));
const jsFiles = [
  'rig_side.js',
  'rig_companions.js',
  'card_art.js',
  'status_oil_icons.js',
  'audio_v2.js',
  'parallax_decor.js',
  'combat_vfx_v2.js',
  'natural_navigation.js',
  'minimap_renderer.js',
  'combat_engine_v3.js',
  'word_forge_rules.js',
  'world.js',
  'app.js'
];
const jsCode = jsFiles
  .map((f) => '// === ' + f + ' ===\n' + read(path.join(SRC, f)))
  .join('\n;\n');

// 静态校验 Android WebView 87 兼容
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const cleanCss = stripComments(css);
const cleanJs = stripComments(jsCode);
for (const [label, re] of [
  ['CSS :has()', /:has\(/],
  ['CSS aspect-ratio', /aspect-ratio\s*:/],
  ['CSS standalone scale:', /(?:^|[;{]\s*)scale\s*:/],
  ['CSS standalone translate:', /(?:^|[;{]\s*)translate\s*:/]
]) {
  if (re.test(cleanCss)) throw new Error('WebView 87 CSS violation: ' + label);
}
for (const [label, re] of [
  ['JS optional chaining ?.', /\?\.[a-zA-Z_$[(]/],
  ['JS nullish coalescing ??', /\?\?/],
  ['JS replaceAll()', /\.replaceAll\s*\(/],
  ['JS .at()', /\.at\(/],
  ['JS Object.hasOwn', /Object\.hasOwn/],
  ['JS structuredClone', /structuredClone/]
]) {
  if (re.test(cleanJs)) throw new Error('WebView 87 JS violation: ' + label);
}

const dataScript = 'window.FOG_DATA = ' + JSON.stringify(bundle).replace(/</g, '\\u003c') + ';';
new vm.Script(dataScript + '\n' + jsCode);

// 仅嵌入实际需要的全部图像清单（保留 kid24..29 原始画幅以便骨骼精确缩放）
const kidDims = { 24: [264, 555], 25: [142, 213], 26: [234, 165], 27: [378, 430], 28: [427, 334], 29: [378, 430] };
const assetFiles = fs.readdirSync(ASSETS).filter((f) => /\.(webp|svg)$/i.test(f)).sort();
const imgTags = assetFiles
  .map((f) => {
    const id = f.replace(/\.(webp|svg)$/i, '');
    const dm = /^kid(\d+)$/.test(id) ? kidDims[Number(id.slice(3))] : null;
    const extra = dm ? ' data-sw="' + dm[0] + '" data-sh="' + dm[1] + '"' : '';
    return '<img id="img_' + id + '" alt=""' + extra + ' src="assets/' + f + '">';
  })
  .join('\n');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#06101a">
<link rel="icon" href="data:,">
<title>雾灯图书馆 · 守灯人的夜班 v1.0</title>
<style>
${css}
</style>
</head>
<body>
<main id="wrap">
  <div id="stage">
    <canvas id="scene" width="1280" height="720"></canvas>
    <div id="hud"></div>
    <div id="overlay"></div>
    <div id="modal"></div>
    <div id="toast" role="status" aria-live="polite"></div>
    <div id="unlock-banner" role="status" aria-live="polite"></div>
    <div id="area-banner" aria-hidden="true"></div>
    <div id="fade"></div>
  </div>
  <div id="rotate">
    <strong style="font-size:20px">请横屏持握手机，翻开《雾灯图书馆》</strong>
    <small style="opacity:0.78">16:9 横屏探索 · 竖持已自动暂停</small>
  </div>
  <div id="asset-store" hidden>
${imgTags}
  </div>
</main>
<script>
${dataScript}
</script>
<script>
${jsCode}
</script>
</body>
</html>
`;

if (/<script[^>]+src=|<link[^>]+href=['"](?!data:)|url\(\s*['"]?https?:\/\//i.test(html)) {
  throw new Error('Unexpected external network reference!');
}

const outPath = path.join(ROOT, '打开游戏.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(
  'BUILT',
  outPath,
  '| bytes:',
  fs.statSync(outPath).size,
  '| assets:',
  assetFiles.length,
  '| questions:',
  bundle.english.questions.length,
  '| cards:',
  bundle.combat.cards.length,
  '| equip:',
  bundle.prog.equipment_catalog.length,
  '| enemies:',
  Object.keys(bundle.combat.enemies).length,
  '| groups:',
  Object.keys(bundle.combat.encounter_groups).length,
  '| bestiary:',
  bundle.bestiary.entries.length
);
