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

// 只有明确指定复验参数才能使用独立存档，默认网页和 Android 沿用正式书签。
const buildArgs = process.argv.slice(2);
if (buildArgs.length > 1 || (buildArgs.length && buildArgs[0] !== '--isolated')) {
  throw new Error('用法为 node build_template.cjs [--isolated]');
}
const isolated = buildArgs[0] === '--isolated';
const combatV3 = loadJson('combat_bundle_v3.json');
const cardsExp = loadJson('cards_expansion_v110.json');
if (cardsExp && Array.isArray(cardsExp.cards)) {
  const seenCardIds = new Set(combatV3.cards.map((c) => c.id));
  for (const extraCard of cardsExp.cards) {
    if (!seenCardIds.has(extraCard.id)) {
      seenCardIds.add(extraCard.id);
      combatV3.cards.push(extraCard);
    }
  }
}
const encAdd = loadJson('encounter_additions.json');
if (encAdd) {
  for (const pool of [encAdd.enemies || {}, encAdd.bosses || {}]) {
    for (const [eid, edef] of Object.entries(pool)) {
      if (combatV3.enemies[eid]) throw new Error('Duplicate enemy id in encounter_additions: ' + eid);
      combatV3.enemies[eid] = edef;
    }
  }
  for (const [gid, gdef] of Object.entries(encAdd.encounter_groups || {})) {
    if (combatV3.encounter_groups[gid]) throw new Error('Duplicate encounter_group id in encounter_additions: ' + gid);
    combatV3.encounter_groups[gid] = gdef;
  }
}
const river = loadJson('river_books.json');
combatV3.cards.push(...river.cards);
Object.assign(combatV3.enemies, river.enemies);
Object.assign(combatV3.encounter_groups, river.groups);
const progV2 = loadJson('progression_v2.json');
progV2.equipment_catalog.push(...river.gear);
if (!Array.isArray(progV2.gacha_cards)) {
  progV2.gacha_cards = combatV3.cards.filter((c) => c.source === 'gacha');
}

const mapV3 = loadJson('map_topology_v3.json');
const bundle = {
  buildLabel: isolated ? '复验 36' : '1.4.0（36）',
  night1: loadJson('story_bundle_night1.json'),
  night2: loadJson('story_bundle_night2.json'),
  night3: loadJson('story_bundle_night3.json'),
  combat: combatV3,
  river: {books: river.books, gear: river.gear, cards: river.cards, readers: loadJson('river_readers.json')},
  cardsExpansion: cardsExp,
  spireEvents: loadJson('spire_events.json'),
  haggleSm2: loadJson('haggle_and_sm2_data.json'),
  english: loadJson('english_bank_v2.json'),
  readings: loadJson('story_readings.json'),
  prog: progV2,
  mapV2: loadJson('map_topology_v2.json'),
  mapV3: mapV3,
  storyHooks: loadJson('story_hooks.json'),
  trialWaves: encAdd ? encAdd.trial_corridor_waves : null,
  wordEnchant: loadJson('word_enchantments.json'),
  bestiary: loadJson('bestiary_lexicon.json'),
  rigAnim: loadJson('rig_anim_data.json')
};
if (isolated) bundle.retestStorage = 'FogLamp/retest36/v1';

const css = ['style.css', 'style_worldmap.css', 'night_desk.css', 'story_puzzles.css', 'borrower_book.css', 'keeper_letters.css', 'story_readings.css', 'first_night.css', 'river.css', 'loadouts.css', 'shadow.css', 'turn_draft.css']
  .map((file) => read(path.join(SRC, file))).join('\n');
const jsFiles = [
  'rig_side.js',
  'rig_companions.js',
  'card_art_expansion_v110.js',
  'card_art.js',
  'status_oil_icons.js',
  'audio_v2.js',
  'parallax_decor.js',
  'explore_organic_fx.js',
  'vc_cutin_and_gacha_fx.js',
  'combat_vfx_v2.js',
  'natural_navigation.js',
  'natural_nav_v3.js',
  'nav_v3_ecology.js',
  'minimap_renderer.js',
  'worldmap_illustrated.js',
  'minimap_terrain.js',
  'spire_map_renderer.js',
  'combat_engine_v3.js',
  'spire_run_engine.js',
  'word_forge_rules.js',
  'merchant_haggle_and_sm2.js',
  'lamp_routes.js',
  'story_puzzles.js',
  'borrower_book.js',
  'turn_notes.js',
  'pier_song.js',
  'night_desk.js',
  'river_lending.js',
  'river_rules.js',
  'river_art.js',
  'river_album.js',
  'river_fieldnotes.js',
  'river_views.js',
  'river_stage.js',
  'river_companion.js',
  'first_night.js',
  'shadow_plays.js',
  'shadow_lines.js',
  'shadow_rules.js',
  'shadow_art.js',
  'shadow_booth.js',
  'shadow_reading.js',
  'shadow_views.js',
  'shadow_stage.js',
  'turn_draft.js',
  'turn_draft_view.js',
  'keeper_letters.js',
  'deck_case.js',
  'loadouts.js',
  'story_readings.js',
  'last_page.js',
  'night_stories.js',
  'lantern_errands.js',
  'tide_illustrations.js',
  'island_scenery.js',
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
const standalone = process.env.FOG_STANDALONE === '1';
const imgTags = assetFiles
  .map((f) => {
    const id = f.replace(/\.(webp|svg)$/i, '');
    const dm = /^kid(\d+)$/.test(id) ? kidDims[Number(id.slice(3))] : null;
    const extra = dm ? ' data-sw="' + dm[0] + '" data-sh="' + dm[1] + '"' : '';
    const mime = f.endsWith('.svg') ? 'image/svg+xml' : 'image/webp';
    const src = standalone
      ? 'data:' + mime + ';base64,' + fs.readFileSync(path.join(ASSETS, f)).toString('base64')
      : 'assets/' + f;
    return '<img id="img_' + id + '" alt=""' + extra + ' src="' + src + '">';
  })
  .join('\n');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#06101a">
<link rel="icon" href="data:,">
<title>雾灯图书馆 · 守灯人的夜班 · ${bundle.buildLabel}</title>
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
    <small style="opacity:0.78">横屏展开绘本，竖屏时暂停</small>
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

const outDir = process.env.FOG_WEB_OUT ? path.resolve(process.env.FOG_WEB_OUT) : ROOT;
fs.mkdirSync(outDir, { recursive: true });
const webName = isolated ? '雾灯图书馆-守灯人的夜班-1.4.0-复验36.html' : '雾灯图书馆-守灯人的夜班-1.4.0-正式收口-36.html';
const outPath = path.join(outDir, standalone ? webName : (isolated ? '打开游戏-复验36.html' : '打开游戏.html'));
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
  bundle.bestiary.entries.length,
  '| spireEvents:',
  bundle.spireEvents.events.length,
  '| mapsV3:',
  bundle.mapV3.zones.reduce((sum, z) => sum + z.maps.length, 0)
);
