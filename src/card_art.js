// 《雾灯图书馆》全 36 张卡牌独立手绘版画 / 彩绘玻璃风格矢量插画库（零 AI 复用贴图，100% WebView 87 离线内联 SVG）
function renderCardIllustrationSvg(cardId, roleTag, rarity) {
  if (typeof window !== 'undefined' && window.RiverArt) {
    var leaf = window.RiverArt.card(cardId);
    if (leaf) return leaf;
  }
  if (typeof window !== 'undefined' && typeof window.renderCardArtV110 === 'function') {
    var extSvg = window.renderCardArtV110(cardId, roleTag, rarity);
    if (extSvg) return extSvg;
  }
  var palettes = {
    attack: { bg1: '#2a1414', bg2: '#54211b', acc: '#f4c76b', sub: '#e67e55', line: '#fff1cc' },
    guard: { bg1: '#102429', bg2: '#1f4950', acc: '#80e5d7', sub: '#f4cd7c', line: '#e0fff9' },
    ink: { bg1: '#111a33', bg2: '#233b6e', acc: '#79dcff', sub: '#f4cd7c', line: '#e6f8ff' },
    clock: { bg1: '#211833', bg2: '#422c62', acc: '#ffd97a', sub: '#c9a6ff', line: '#fff4d4' },
    legendary: { bg1: '#2d1c0c', bg2: '#6b4214', acc: '#ffea9e', sub: '#7be0d3', line: '#fffaf0' }
  };
  var p = rarity === 'legendary' ? palettes.legendary : (palettes[roleTag] || palettes.attack);
  var gid = 'cg_' + String(cardId || 'x').replace(/[^a-zA-Z0-9_]/g, '');

  // 版画斜纹与星芒底纹（赋予手工雕版/复古塔罗牌质感）
  var hatch =
    '<g opacity="0.16" stroke="' + p.acc + '" stroke-width="0.8">' +
      '<line x1="0" y1="20" x2="180" y2="20"/><line x1="0" y1="40" x2="180" y2="40"/><line x1="0" y1="60" x2="180" y2="60"/><line x1="0" y1="80" x2="180" y2="80"/><line x1="0" y1="100" x2="180" y2="100"/>' +
      '<circle cx="90" cy="56" r="46" fill="none" stroke-dasharray="3 4"/>' +
      '<circle cx="90" cy="56" r="34" fill="none" opacity="0.7"/>' +
    '</g>';

  var arch =
    '<path d="M10 112 L10 38 Q10 10 90 10 Q170 10 170 38 L170 112" fill="none" stroke="' + p.acc + '" stroke-opacity="0.42" stroke-width="1.4"/>' +
    '<path d="M18 112 L18 42 Q18 18 90 18 Q162 18 162 42 L162 112" fill="none" stroke="' + p.acc + '" stroke-opacity="0.22" stroke-width="1"/>';

  var star4 = function (x, y, r, col) {
    return '<path d="M' + x + ' ' + (y - r) + ' Q' + (x + r * 0.16) + ' ' + (y - r * 0.16) + ' ' + (x + r) + ' ' + y +
      ' Q' + (x + r * 0.16) + ' ' + (y + r * 0.16) + ' ' + x + ' ' + (y + r) +
      ' Q' + (x - r * 0.16) + ' ' + (y + r * 0.16) + ' ' + (x - r) + ' ' + y +
      ' Q' + (x - r * 0.16) + ' ' + (y - r * 0.16) + ' ' + x + ' ' + (y - r) + 'Z" fill="' + (col || p.line) + '"/>';
  };

  var motifs = {
    precise_strike:
      '<path d="M36 92 L134 22 L144 20 L138 32 L46 98 Z" fill="' + p.acc + '" stroke="#1e110c" stroke-width="2"/>' +
      '<path d="M40 94 L138 24" stroke="' + p.line + '" stroke-width="2"/>' +
      '<path d="M52 72 Q90 36 146 28" fill="none" stroke="' + p.sub + '" stroke-width="4" stroke-linecap="round" opacity="0.8"/>' +
      star4(138, 26, 15, p.line) + star4(56, 38, 6, p.acc) + star4(122, 82, 5, p.acc),

    word_insight:
      '<path d="M32 82 Q62 66 90 78 Q118 66 148 82 L144 98 Q116 84 90 94 Q64 84 36 98 Z" fill="#efe2c4" stroke="#24170e" stroke-width="2"/>' +
      '<line x1="90" y1="78" x2="90" y2="94" stroke="#6c4d2d" stroke-width="2"/>' +
      '<circle cx="96" cy="48" r="24" fill="rgba(128,229,215,0.22)" stroke="' + p.acc + '" stroke-width="4"/>' +
      '<line x1="114" y1="64" x2="134" y2="86" stroke="' + p.acc + '" stroke-width="6" stroke-linecap="round"/>' +
      star4(96, 48, 12, p.line) + star4(46, 36, 7, p.acc),

    reading_guard:
      '<path d="M90 18 L132 32 L126 74 Q118 96 90 106 Q62 96 54 74 L48 32 Z" fill="' + p.bg2 + '" stroke="' + p.acc + '" stroke-width="3"/>' +
      '<path d="M90 27 L122 38 L117 70 Q111 88 90 96 Q69 88 63 70 L58 38 Z" fill="none" stroke="' + p.line + '" stroke-width="1.4" opacity="0.7"/>' +
      '<path d="M68 62 Q79 54 90 61 Q101 54 112 62 L112 74 Q101 67 90 74 Q79 67 68 74 Z" fill="#f3e5c4" stroke="#182a2e" stroke-width="1.5"/>' +
      star4(90, 44, 10, p.sub) + star4(34, 48, 6, p.acc) + star4(146, 48, 6, p.acc),

    counter_note:
      '<path d="M90 20 L124 34 L120 72 Q112 92 90 100 Q68 92 60 72 L56 34 Z" fill="' + p.bg1 + '" stroke="' + p.acc + '" stroke-width="2.5"/>' +
      '<path d="M40 86 L138 26" stroke="' + p.line + '" stroke-width="4.5" stroke-linecap="round"/>' +
      '<path d="M124 24 L142 22 L134 39 Z" fill="' + p.acc + '"/>' +
      '<path d="M50 34 Q90 14 134 42" fill="none" stroke="' + p.sub + '" stroke-width="2.5" stroke-dasharray="5 4"/>' +
      star4(90, 58, 13, p.acc),

    light_path:
      '<polygon points="90,46 28,112 152,112" fill="' + p.acc + '" opacity="0.22"/>' +
      '<path d="M76 34 L104 34 L112 74 L90 88 L68 74 Z" fill="#f6c762" stroke="#22140a" stroke-width="2.2"/>' +
      '<path d="M82 24 Q90 12 98 24" fill="none" stroke="' + p.acc + '" stroke-width="3"/>' +
      '<rect x="74" y="30" width="32" height="7" rx="3" fill="#c98d34" stroke="#22140a" stroke-width="1.5"/>' +
      star4(90, 56, 14, '#fffdf0') + star4(44, 40, 6, p.acc) + star4(136, 42, 6, p.acc),

    shield_flash:
      '<circle cx="90" cy="58" r="36" fill="' + p.acc + '" opacity="0.18"/>' +
      '<path d="M90 18 L128 34 L122 76 Q112 96 90 104 Q68 96 58 76 L52 34 Z" fill="#c98d34" stroke="#fff3cf" stroke-width="2.5"/>' +
      '<path d="M90 14 L90 108 M42 58 L138 58 M56 26 L124 90 M124 26 L56 90" stroke="' + p.line + '" stroke-width="2.2" opacity="0.85"/>' +
      star4(90, 58, 20, '#fffdf0'),

    steady_guard:
      '<rect x="52" y="24" width="76" height="84" rx="36" fill="' + p.bg1 + '" stroke="' + p.acc + '" stroke-width="3"/>' +
      '<line x1="90" y1="24" x2="90" y2="108" stroke="' + p.acc + '" stroke-width="2.5"/>' +
      '<line x1="54" y1="62" x2="126" y2="62" stroke="' + p.acc + '" stroke-width="2"/>' +
      '<circle cx="90" cy="62" r="14" fill="' + p.sub + '" stroke="#17242a" stroke-width="2"/>' +
      star4(90, 62, 9, p.line),

    bank_flame:
      '<path d="M56 76 L124 76 L114 98 L66 98 Z" fill="#8b5a2b" stroke="' + p.acc + '" stroke-width="2"/>' +
      '<path d="M90 22 Q112 46 106 68 Q98 80 90 78 Q82 80 74 68 Q68 46 90 22 Z" fill="' + p.sub + '" stroke="#fff0c0" stroke-width="2"/>' +
      '<path d="M90 38 Q100 54 96 68 Q90 74 84 68 Q80 54 90 38 Z" fill="#fff5cc"/>' +
      star4(50, 44, 6, p.acc) + star4(132, 48, 7, p.acc),

    ink_mark:
      '<path d="M46 88 Q74 34 118 28 Q138 26 140 44 Q142 64 102 74 Q74 82 46 88 Z" fill="none" stroke="' + p.acc + '" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M118 20 L132 32 L78 92 L66 82 Z" fill="#2c1d14" stroke="' + p.sub + '" stroke-width="1.8"/>' +
      '<path d="M66 82 L54 98 L78 92 Z" fill="' + p.acc + '"/>' +
      '<circle cx="136" cy="76" r="5" fill="' + p.acc + '"/><circle cx="122" cy="88" r="3" fill="' + p.acc + '"/>' +
      star4(90, 52, 10, p.line),

    twin_stroke:
      '<path d="M36 86 Q88 30 146 28" fill="none" stroke="' + p.acc + '" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M38 30 Q90 84 144 84" fill="none" stroke="' + p.sub + '" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M42 84 Q90 32 142 30" fill="none" stroke="' + p.line + '" stroke-width="2" stroke-linecap="round"/>' +
      star4(90, 57, 16, p.line) + star4(44, 58, 5, p.acc) + star4(136, 58, 5, p.sub),

    blue_dip:
      '<path d="M64 46 L116 46 L124 94 Q90 104 56 94 Z" fill="#183d6e" stroke="' + p.acc + '" stroke-width="2.5"/>' +
      '<rect x="74" y="34" width="32" height="12" rx="3" fill="' + p.sub + '" stroke="#19130f" stroke-width="1.8"/>' +
      '<path d="M62 72 Q76 62 90 72 Q104 82 118 72" fill="none" stroke="' + p.line + '" stroke-width="2.5"/>' +
      star4(90, 22, 10, p.acc) + star4(46, 56, 6, p.sub),

    whale_sweep:
      '<path d="M24 88 Q56 72 90 84 Q124 96 156 78" fill="none" stroke="' + p.acc + '" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M40 62 Q58 30 106 34 Q132 36 144 54 Q122 56 112 66 Q76 74 40 62 Z" fill="#3a6ea5" stroke="' + p.line + '" stroke-width="2.2"/>' +
      '<path d="M138 52 L156 36 L152 54 L162 66 L140 58 Z" fill="' + p.acc + '" stroke="#17243a" stroke-width="1.5"/>' +
      '<circle cx="66" cy="50" r="3" fill="' + p.line + '"/>' +
      star4(92, 22, 9, p.sub) + star4(42, 34, 6, p.acc),

    stop_hand:
      '<circle cx="90" cy="58" r="38" fill="' + p.bg1 + '" stroke="' + p.acc + '" stroke-width="3.5"/>' +
      '<circle cx="90" cy="58" r="31" fill="none" stroke="' + p.sub + '" stroke-width="1.4" stroke-dasharray="4 6"/>' +
      '<line x1="90" y1="58" x2="90" y2="30" stroke="' + p.line + '" stroke-width="3.5" stroke-linecap="round"/>' +
      '<line x1="90" y1="58" x2="114" y2="58" stroke="' + p.acc + '" stroke-width="3" stroke-linecap="round"/>' +
      '<line x1="54" y1="24" x2="126" y2="92" stroke="' + p.sub + '" stroke-width="2" stroke-dasharray="6 4"/>' +
      '<circle cx="90" cy="58" r="5" fill="' + p.acc + '"/>',

    echo_tick:
      '<path d="M46 26 Q90 104 134 26" fill="none" stroke="' + p.acc + '" stroke-width="2.5" stroke-dasharray="4 4"/>' +
      '<line x1="90" y1="16" x2="62" y2="80" stroke="' + p.sub + '" stroke-width="3" opacity="0.65"/>' +
      '<circle cx="62" cy="80" r="10" fill="' + p.sub + '" opacity="0.6"/>' +
      '<line x1="90" y1="16" x2="118" y2="80" stroke="' + p.acc + '" stroke-width="3.5"/>' +
      '<circle cx="118" cy="80" r="12" fill="' + p.acc + '" stroke="' + p.line + '" stroke-width="2"/>' +
      star4(90, 56, 11, p.line),

    adjust_time:
      '<circle cx="72" cy="64" r="24" fill="none" stroke="' + p.acc + '" stroke-width="5" stroke-dasharray="7 5"/>' +
      '<circle cx="72" cy="64" r="10" fill="' + p.bg1 + '" stroke="' + p.acc + '" stroke-width="2.5"/>' +
      '<circle cx="112" cy="44" r="18" fill="none" stroke="' + p.sub + '" stroke-width="4.5" stroke-dasharray="6 4"/>' +
      '<circle cx="112" cy="44" r="7" fill="' + p.bg1 + '" stroke="' + p.sub + '" stroke-width="2"/>' +
      star4(96, 78, 9, p.line),

    pendulum:
      '<line x1="90" y1="14" x2="90" y2="78" stroke="' + p.acc + '" stroke-width="3.5"/>' +
      '<path d="M46 86 Q90 104 134 86" fill="none" stroke="' + p.line + '" stroke-width="4" stroke-linecap="round"/>' +
      '<polygon points="90,62 106,80 90,98 74,80" fill="' + p.acc + '" stroke="#22140a" stroke-width="2"/>' +
      star4(90, 80, 10, p.line),

    last_spark:
      '<rect x="84" y="64" width="12" height="36" rx="3" fill="#efe2c4" stroke="#2a1a10" stroke-width="1.8"/>' +
      '<circle cx="90" cy="44" r="28" fill="' + p.acc + '" opacity="0.22"/>' +
      star4(90, 44, 24, p.line) + star4(90, 44, 14, p.acc) + star4(52, 34, 6, p.sub) + star4(128, 36, 6, p.sub),

    mirror_page:
      '<path d="M34 32 L86 24 L86 92 L34 98 Z" fill="#efe2c4" stroke="' + p.acc + '" stroke-width="2"/>' +
      '<path d="M146 32 L94 24 L94 92 L146 98 Z" fill="#233352" stroke="' + p.sub + '" stroke-width="2"/>' +
      star4(60, 58, 10, '#8b5a2b') + star4(120, 58, 10, p.acc),

    starlight_ward:
      '<polygon points="90,16 128,38 128,78 90,100 52,78 52,38" fill="' + p.bg2 + '" stroke="' + p.acc + '" stroke-width="3"/>' +
      '<polygon points="90,26 118,43 118,73 90,90 62,73 62,43" fill="none" stroke="' + p.line + '" stroke-width="1.4" opacity="0.75"/>' +
      star4(90, 58, 18, p.sub) + star4(36, 30, 6, p.acc) + star4(144, 84, 6, p.acc),

    quill_pierce:
      '<path d="M36 90 Q78 56 138 20 Q126 52 94 74 Q64 88 36 90 Z" fill="#f3e6c8" stroke="' + p.acc + '" stroke-width="2"/>' +
      '<line x1="32" y1="94" x2="144" y2="18" stroke="' + p.sub + '" stroke-width="3"/>' +
      star4(138, 22, 14, p.line),

    ink_ripple:
      '<ellipse cx="90" cy="72" rx="54" ry="18" fill="none" stroke="' + p.acc + '" stroke-width="2.5"/>' +
      '<ellipse cx="90" cy="72" rx="34" ry="11" fill="none" stroke="' + p.line + '" stroke-width="2"/>' +
      '<path d="M90 22 Q104 46 90 58 Q76 46 90 22 Z" fill="' + p.acc + '" stroke="' + p.line + '" stroke-width="1.8"/>' +
      star4(90, 72, 10, p.sub),

    pocket_chime:
      '<circle cx="90" cy="60" r="30" fill="#c98d34" stroke="#fff0c2" stroke-width="2.5"/>' +
      '<circle cx="90" cy="60" r="23" fill="#172238" stroke="' + p.acc + '" stroke-width="1.5"/>' +
      '<path d="M84 26 Q90 16 96 26" fill="none" stroke="' + p.acc + '" stroke-width="3"/>' +
      '<path d="M44 44 Q34 60 44 76 M136 44 Q146 60 136 76" fill="none" stroke="' + p.sub + '" stroke-width="2.5" stroke-linecap="round"/>' +
      '<line x1="90" y1="60" x2="90" y2="42" stroke="' + p.line + '" stroke-width="2.5"/><line x1="90" y1="60" x2="104" y2="66" stroke="' + p.acc + '" stroke-width="2"/>',

    dawn_twin_lamp:
      '<path d="M52 38 L74 38 L78 74 L63 86 L48 74 Z" fill="' + p.acc + '" stroke="#22140a" stroke-width="2"/>' +
      '<path d="M106 38 L128 38 L132 74 L117 86 L102 74 Z" fill="' + p.sub + '" stroke="#22140a" stroke-width="2"/>' +
      '<path d="M63 32 Q90 14 117 32" fill="none" stroke="' + p.line + '" stroke-width="2.5"/>' +
      star4(63, 58, 10, '#fffdf0') + star4(117, 58, 10, '#fffdf0') + star4(90, 26, 8, p.acc),

    ink_whale_surge:
      '<path d="M22 92 Q58 64 90 80 Q122 96 158 66" fill="none" stroke="' + p.acc + '" stroke-width="4.5"/>' +
      '<path d="M36 70 Q66 18 118 28 Q144 36 148 56 Q116 58 96 72 Z" fill="#2c63a8" stroke="' + p.line + '" stroke-width="2.5"/>' +
      star4(62, 30, 12, p.line) + star4(124, 24, 9, p.sub) + star4(90, 82, 8, p.acc),

    frozen_second:
      '<circle cx="90" cy="58" r="34" fill="none" stroke="' + p.acc + '" stroke-width="3"/>' +
      '<path d="M90 16 L90 100 M48 58 L132 58 M60 28 L120 88 M120 28 L60 88" stroke="#9cf2ff" stroke-width="2.5"/>' +
      '<polygon points="90,34 108,58 90,82 72,58" fill="rgba(156,242,255,0.35)" stroke="#fff" stroke-width="2"/>',

    ember_rebuttal:
      '<path d="M90 18 L128 34 L120 80 Q90 102 60 80 L52 34 Z" fill="#4f1e19" stroke="' + p.acc + '" stroke-width="3"/>' +
      '<path d="M40 88 L142 26" stroke="' + p.line + '" stroke-width="5" stroke-linecap="round"/>' +
      star4(90, 58, 18, p.acc),

    star_beacon:
      '<polygon points="90,34 18,18 18,52" fill="' + p.acc + '" opacity="0.28"/>' +
      '<polygon points="90,34 162,18 162,52" fill="' + p.acc + '" opacity="0.28"/>' +
      '<path d="M76 98 L82 44 L98 44 L104 98 Z" fill="#d8a24a" stroke="#241509" stroke-width="2"/>' +
      '<rect x="78" y="28" width="24" height="16" rx="2" fill="#fff5cc" stroke="#241509" stroke-width="2"/>' +
      '<polygon points="74,28 90,14 106,28" fill="#a86d24" stroke="#241509" stroke-width="1.8"/>' +
      star4(90, 36, 20, '#ffffff') + star4(38, 76, 8, p.sub) + star4(142, 76, 8, p.sub),

    eighth_pier_scroll:
      '<path d="M28 84 L152 84 L144 96 L36 96 Z" fill="#a67238" stroke="#241509" stroke-width="2"/>' +
      '<path d="M44 58 Q74 22 122 30 Q144 36 146 52 Q114 54 96 66 Z" fill="#4682b4" stroke="' + p.acc + '" stroke-width="2.4"/>' +
      star4(40, 74, 7, p.acc) + star4(66, 74, 7, p.acc) + star4(92, 74, 8, p.line) + star4(118, 74, 7, p.acc) + star4(142, 74, 7, p.acc) +
      star4(88, 22, 14, p.line),

    rewind_watch:
      '<circle cx="90" cy="58" r="38" fill="#2c1d0f" stroke="' + p.acc + '" stroke-width="4"/>' +
      '<circle cx="90" cy="58" r="28" fill="none" stroke="' + p.sub + '" stroke-width="2" stroke-dasharray="5 4"/>' +
      '<path d="M56 38 A40 40 0 1 1 64 84" fill="none" stroke="' + p.line + '" stroke-width="3.2" stroke-linecap="round"/>' +
      '<polygon points="52,32 68,36 56,48" fill="' + p.line + '"/>' +
      star4(90, 58, 16, p.acc),

    borrowed_dawn:
      '<rect x="30" y="34" width="24" height="58" rx="12" fill="#ffd978" stroke="#2a1a0c" stroke-width="2"/>' +
      '<rect x="64" y="24" width="24" height="68" rx="12" fill="#fff0b8" stroke="#2a1a0c" stroke-width="2"/>' +
      '<rect x="98" y="24" width="24" height="68" rx="12" fill="#fff0b8" stroke="#2a1a0c" stroke-width="2"/>' +
      '<rect x="132" y="34" width="24" height="58" rx="12" fill="#ffd978" stroke="#2a1a0c" stroke-width="2"/>' +
      '<path d="M18 92 L162 92" stroke="' + p.acc + '" stroke-width="3"/>' +
      star4(90, 14, 13, '#ffffff')
  };

  var body = motifs[cardId] || motifs.precise_strike;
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
