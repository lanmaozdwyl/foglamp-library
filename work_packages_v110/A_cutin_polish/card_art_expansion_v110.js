// 《雾灯图书馆》v1.1.0 新增 6 张流派金卡与能力牌高精度复古版画拱门 SVG 插画库
// 隔离交付模块：work_packages_v110/A_cutin_polish/card_art_expansion_v110.js
// 风格与 src/card_art.js 100% 统一（viewBox 0 0 180 112），零外链，严格兼容 Android WebView 87
(function (root) {
  'use strict';

  var V110_CARD_IDS = [
    'lantern_vigil_oath',
    'lantern_radiant_bash',
    'painter_ink_storm',
    'painter_final_chapter',
    'clock_chrono_loop',
    'clock_split_second'
  ];

  var DEFAULT_ROLE_BY_CARD = {
    lantern_vigil_oath: 'guard',
    lantern_radiant_bash: 'attack',
    painter_ink_storm: 'ink',
    painter_final_chapter: 'ink',
    clock_chrono_loop: 'clock',
    clock_split_second: 'clock'
  };

  var PALETTES = {
    attack: { bg1: '#2a1414', bg2: '#54211b', acc: '#f4c76b', sub: '#e67e55', line: '#fff1cc' },
    guard: { bg1: '#102429', bg2: '#1f4950', acc: '#80e5d7', sub: '#f4cd7c', line: '#e0fff9' },
    ink: { bg1: '#111a33', bg2: '#233b6e', acc: '#79dcff', sub: '#f4cd7c', line: '#e6f8ff' },
    clock: { bg1: '#211833', bg2: '#422c62', acc: '#ffd97a', sub: '#c9a6ff', line: '#fff4d4' },
    legendary: { bg1: '#2d1c0c', bg2: '#6b4214', acc: '#ffea9e', sub: '#7be0d3', line: '#fffaf0' }
  };

  function star4(x, y, r, col) {
    return '<path d="M' + x + ' ' + (y - r) + ' Q' + (x + r * 0.16) + ' ' + (y - r * 0.16) + ' ' + (x + r) + ' ' + y +
      ' Q' + (x + r * 0.16) + ' ' + (y + r * 0.16) + ' ' + x + ' ' + (y + r) +
      ' Q' + (x - r * 0.16) + ' ' + (y + r * 0.16) + ' ' + (x - r) + ' ' + y +
      ' Q' + (x - r * 0.16) + ' ' + (y - r * 0.16) + ' ' + x + ' ' + (y - r) + 'Z" fill="' + col + '"/>';
  }

  function hasCardArtV110(cardId) {
    return V110_CARD_IDS.indexOf(String(cardId || '')) >= 0;
  }

  function renderCardArtV110(cardId, roleTag, rarity) {
    var id = String(cardId || '');
    if (!hasCardArtV110(id)) return null;

    var resolvedRole = roleTag || DEFAULT_ROLE_BY_CARD[id] || 'attack';
    var p = rarity === 'legendary' ? PALETTES.legendary : (PALETTES[resolvedRole] || PALETTES.attack);
    var gid = 'cg110_' + id.replace(/[^a-zA-Z0-9_]/g, '');

    // 与 src/card_art.js 完全统一的版画横纹、星盘虚环与双层哥特拱门框
    var hatch =
      '<g opacity="0.16" stroke="' + p.acc + '" stroke-width="0.8">' +
        '<line x1="0" y1="20" x2="180" y2="20"/><line x1="0" y1="40" x2="180" y2="40"/><line x1="0" y1="60" x2="180" y2="60"/><line x1="0" y1="80" x2="180" y2="80"/><line x1="0" y1="100" x2="180" y2="100"/>' +
        '<circle cx="90" cy="56" r="46" fill="none" stroke-dasharray="3 4"/>' +
        '<circle cx="90" cy="56" r="34" fill="none" opacity="0.7"/>' +
      '</g>';

    var arch =
      '<path d="M10 112 L10 38 Q10 10 90 10 Q170 10 170 38 L170 112" fill="none" stroke="' + p.acc + '" stroke-opacity="0.44" stroke-width="1.4"/>' +
      '<path d="M18 112 L18 42 Q18 18 90 18 Q162 18 162 42 L162 112" fill="none" stroke="' + p.acc + '" stroke-opacity="0.24" stroke-width="1"/>';

    var body = '';

    if (id === 'lantern_vigil_oath') {
      // 《守灯誓约》（提灯人·能力牌）：荆棘桂冠环绕的六芒护盾 + 圣殿守夜提灯 + 誓约飘带
      body =
        '<circle cx="90" cy="58" r="37" fill="none" stroke="' + p.acc + '" stroke-width="2.2" stroke-dasharray="5 4"/>' +
        '<path d="M90 14 L94 23 L86 23 Z M90 102 L94 93 L86 93 Z M46 58 L55 54 L55 62 Z M134 58 L125 54 L125 62 Z M58 28 L66 33 L61 38 Z M122 28 L114 33 L119 38 Z M58 88 L66 83 L61 78 Z M122 88 L114 83 L119 78 Z" fill="' + p.sub + '"/>' +
        '<path d="M90 22 L122 35 L117 72 Q109 92 90 99 Q71 92 63 72 L58 35 Z" fill="' + p.bg1 + '" stroke="' + p.acc + '" stroke-width="2.8"/>' +
        '<path d="M79 44 L101 44 L106 72 L90 83 L74 72 Z" fill="#f7c862" stroke="#22140a" stroke-width="2"/>' +
        '<path d="M84 36 Q90 28 96 36" fill="none" stroke="' + p.line + '" stroke-width="2.4"/>' +
        '<path d="M40 86 Q64 78 90 88 Q116 78 140 86" fill="none" stroke="' + p.sub + '" stroke-width="2.6" stroke-linecap="round"/>' +
        star4(90, 60, 14, '#fffdf0') + star4(42, 34, 6, p.acc) + star4(138, 34, 6, p.acc);
    } else if (id === 'lantern_radiant_bash') {
      // 《辉光重叩》（提灯人·攻击牌）：炽金提灯重锤自上斜砸，震裂敌方暗盾并迸发破势烈芒
      body =
        '<path d="M116 42 L148 54 L142 86 Q132 100 116 104 L112 72 Z" fill="#231c2e" stroke="' + p.sub + '" stroke-width="2"/>' +
        '<path d="M104 46 L76 58 L82 90 Q94 102 108 104 L104 74 Z" fill="#1b1526" stroke="' + p.sub + '" stroke-width="2"/>' +
        '<path d="M36 22 Q74 30 110 64" fill="none" stroke="' + p.acc + '" stroke-width="8" stroke-linecap="round" opacity="0.82"/>' +
        '<path d="M44 26 Q78 34 108 62" fill="none" stroke="' + p.line + '" stroke-width="2.5" stroke-linecap="round"/>' +
        '<path d="M72 34 L98 28 L108 62 L92 76 L68 58 Z" fill="#f7c95c" stroke="#22120a" stroke-width="2.2"/>' +
        '<path d="M110 38 L104 66 L118 76 L108 106" fill="none" stroke="#fff7d2" stroke-width="2.4" stroke-linecap="round"/>' +
        star4(110, 66, 22, '#fffdf2') + star4(46, 82, 7, p.acc) + star4(146, 30, 8, p.line);
    } else if (id === 'painter_ink_storm') {
      // 《墨潮涌笔》（绘卷师·全体攻击）：凌厉银毫挥出双层钴蓝巨浪 + 跃起纸鲸 + 飘散终焉墨滴
      body =
        '<path d="M16 94 Q54 64 92 84 Q130 102 164 68" fill="none" stroke="' + p.acc + '" stroke-width="5.5" stroke-linecap="round"/>' +
        '<path d="M18 74 Q58 44 96 64 Q134 82 164 46" fill="none" stroke="' + p.line + '" stroke-width="2.5" stroke-linecap="round" opacity="0.82"/>' +
        '<path d="M32 60 Q58 20 106 28 Q132 34 140 50 Q114 50 96 62 Q64 70 32 60 Z" fill="#2a5fa2" stroke="' + p.line + '" stroke-width="2.2"/>' +
        '<path d="M134 48 L154 32 L148 50 L158 62 L136 54 Z" fill="' + p.acc + '" stroke="#10223d" stroke-width="1.5"/>' +
        '<path d="M134 18 L146 28 L98 78 L88 68 Z" fill="#231a18" stroke="' + p.sub + '" stroke-width="1.8"/>' +
        '<path d="M88 68 L74 84 L98 78 Z" fill="' + p.acc + '"/>' +
        '<circle cx="48" cy="86" r="4.5" fill="#c99bff"/><circle cx="128" cy="88" r="5" fill="#c99bff"/><circle cx="146" cy="76" r="3" fill="' + p.acc + '"/>' +
        star4(76, 26, 11, p.sub) + star4(142, 22, 8, p.line);
    } else if (id === 'painter_final_chapter') {
      // 《终章批注》（绘卷师·技艺牌）：展开古籍压上紫金沙漏终焉火漆印 + 羽毛笔批注星辉
      body =
        '<path d="M24 84 Q56 68 90 80 Q124 68 156 84 L152 102 Q122 88 90 98 Q58 88 28 102 Z" fill="#efe2c4" stroke="#221710" stroke-width="2"/>' +
        '<line x1="90" y1="80" x2="90" y2="98" stroke="#6c4d2d" stroke-width="2"/>' +
        '<circle cx="90" cy="48" r="26" fill="#2e174a" stroke="#e4b8ff" stroke-width="2.6"/>' +
        '<path d="M77 32 L103 32 L93 48 L103 64 L77 64 L87 48 Z" fill="#4f297a" stroke="#ffea9c" stroke-width="1.8"/>' +
        '<circle cx="90" cy="41" r="4.2" fill="#fff0b8"/>' +
        '<path d="M118 22 Q136 32 146 56 Q130 48 118 36 Z" fill="' + p.acc + '" stroke="' + p.line + '" stroke-width="1.4"/>' +
        '<line x1="110" y1="68" x2="144" y2="24" stroke="' + p.sub + '" stroke-width="2.6" stroke-linecap="round"/>' +
        star4(90, 48, 12, '#fff8d4') + star4(42, 42, 7, '#d4a6ff') + star4(142, 70, 6, p.acc);
    } else if (id === 'clock_chrono_loop') {
      // 《齿轮回环》（时计师·能力牌）：双咬合黄铜无限齿轮 + 居中悬浮发光留牌 + 活力暖金火焰
      body =
        '<circle cx="62" cy="58" r="24" fill="none" stroke="' + p.acc + '" stroke-width="4.5" stroke-dasharray="7 5"/>' +
        '<circle cx="118" cy="58" r="24" fill="none" stroke="' + p.sub + '" stroke-width="4.5" stroke-dasharray="7 5"/>' +
        '<path d="M48 44 C64 24 116 92 132 72 C148 52 116 24 90 58 C64 92 32 64 48 44 Z" fill="none" stroke="' + p.line + '" stroke-width="2.4" opacity="0.88"/>' +
        '<rect x="74" y="34" width="32" height="48" rx="4" fill="#18223c" stroke="#ffe598" stroke-width="2.2"/>' +
        '<rect x="79" y="39" width="22" height="38" rx="2" fill="none" stroke="' + p.acc + '" stroke-opacity="0.55" stroke-width="1.2"/>' +
        star4(90, 58, 13, '#fff5cc') + star4(42, 28, 6, p.acc) + star4(138, 86, 6, p.sub);
    } else {
      // clock_split_second 《刹那分针》（时计师·0费攻击）：双锋利分针斩裂冰晶表盘 + 观星碎片
      body =
        '<circle cx="90" cy="58" r="34" fill="' + p.bg1 + '" stroke="' + p.acc + '" stroke-width="2.8" stroke-dasharray="14 6"/>' +
        '<circle cx="90" cy="58" r="24" fill="none" stroke="' + p.sub + '" stroke-width="1.6" opacity="0.72"/>' +
        '<path d="M26 88 L154 26" stroke="' + p.line + '" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M26 88 L154 26" stroke="' + p.acc + '" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M90 58 L90 22 L96 34 Z" fill="' + p.acc + '" stroke="#22140c" stroke-width="1.2"/>' +
        '<path d="M90 58 L124 68 L112 72 Z" fill="' + p.sub + '" stroke="#22140c" stroke-width="1.2"/>' +
        '<polygon points="50,36 58,42 52,50 44,44" fill="#dff8ff" opacity="0.85"/>' +
        '<polygon points="128,74 136,80 130,88 122,82" fill="#ffe89c" opacity="0.85"/>' +
        star4(90, 58, 18, '#ffffff') + star4(148, 28, 10, p.acc);
    }

    return (
      '<svg viewBox="0 0 180 112" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">' +
        '<defs>' +
          '<radialGradient id="' + gid + '" cx="50%" cy="42%" r="65%">' +
            '<stop offset="0%" stop-color="' + p.bg2 + '"/>' +
            '<stop offset="100%" stop-color="' + p.bg1 + '"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<rect width="180" height="112" fill="url(#' + gid + ')"/>' +
        hatch + arch + body +
      '</svg>'
    );
  }

  var api = {
    V110_CARD_IDS: V110_CARD_IDS,
    hasCardArtV110: hasCardArtV110,
    renderCardArtV110: renderCardArtV110
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.renderCardArtV110 = renderCardArtV110;
    root.CardArtExpansionV110 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
