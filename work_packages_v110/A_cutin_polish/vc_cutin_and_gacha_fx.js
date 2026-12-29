// 《雾灯图书馆》v1.1.0 换阵战吼立绘闪切 + 雾灯牌匣翻牌仪式 + 战斗状态词条释义浮窗
// 隔离交付模块：work_packages_v110/A_cutin_polish/vc_cutin_and_gacha_fx.js
// 严格兼容 Android WebView 87（零 ?.、??、replaceAll、.at()、Object.hasOwn、structuredClone、:has()、独立 scale/translate，零外链）
(function (root) {
  'use strict';

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 三职业换阵战吼配色主题（《另一个伊甸》斜切破框光影）
  var VC_THEMES = {
    lantern: {
      roleLabel: '提灯人 · VALOR CHANT',
      bgA: 'rgba(58,34,12,0.95)',
      bgB: 'rgba(18,22,40,0.92)',
      accent: '#ffdc7a',
      glow: 'rgba(255,208,104,0.52)',
      slash: '#fff2be',
      emblem: '☀'
    },
    painter: {
      roleLabel: '绘卷师 · VALOR CHANT',
      bgA: 'rgba(14,42,74,0.95)',
      bgB: 'rgba(12,18,36,0.92)',
      accent: '#78e4ff',
      glow: 'rgba(110,224,255,0.50)',
      slash: '#dffbff',
      emblem: '✦'
    },
    clockmaker: {
      roleLabel: '时计师 · VALOR CHANT',
      bgA: 'rgba(42,26,64,0.95)',
      bgB: 'rgba(16,19,36,0.92)',
      accent: '#ffd982',
      glow: 'rgba(210,164,255,0.48)',
      slash: '#ffe9b8',
      emblem: '◷'
    }
  };

  // 稀有度视觉配置（雾灯牌匣开匣翻牌）
  var RARITY_META = {
    common: {
      label: '普通',
      border: '#bda476',
      glow: 'rgba(232,212,168,0.28)',
      backBg: 'linear-gradient(150deg,#16263b,#0a1524)',
      tagBg: 'rgba(189,164,118,0.22)',
      tagCol: '#f2e4c4',
      astrolabe: false
    },
    rare: {
      label: '稀有',
      border: '#6fd6ff',
      glow: 'rgba(111,214,255,0.44)',
      backBg: 'linear-gradient(150deg,#123352,#091a30)',
      tagBg: 'rgba(111,214,255,0.20)',
      tagCol: '#bcefff',
      astrolabe: false
    },
    epic: {
      label: '史诗',
      border: '#cf9aff',
      glow: 'rgba(207,154,255,0.56)',
      backBg: 'linear-gradient(150deg,#2a1b4a,#110c24)',
      tagBg: 'rgba(207,154,255,0.24)',
      tagCol: '#ecd6ff',
      astrolabe: true
    },
    legendary: {
      label: '传说',
      border: '#ffe17a',
      glow: 'rgba(255,216,104,0.72)',
      backBg: 'linear-gradient(150deg,#4d300f,#1c1108)',
      tagBg: 'rgba(255,222,120,0.28)',
      tagCol: '#fff3c4',
      astrolabe: true
    }
  };

  // 全 9 种战斗状态词条精确公式与战术提示字典
  var STATUS_DOCS = {
    strength: {
      name: '力量 · Strength',
      kind: 'buff',
      badge: '增益',
      accent: '#ffcf6e',
      formula: function (n) { return '每段攻击伤害额外 +' + n + ' 点（多段攻击每段均生效）。'; },
      tip: '搭配多段攻击牌或 0 费追击牌收益最高，可在破势前迅速抬升爆发上限。'
    },
    dexterity: {
      name: '敏捷 · Dexterity',
      kind: 'buff',
      badge: '增益',
      accent: '#7be0d3',
      formula: function (n) { return '每次通过卡牌获得的护盾额外 +' + n + ' 点。'; },
      tip: '适合应对 Boss 重击回合，与反击批注或低费护盾牌配合可稳守反攻。'
    },
    vigor: {
      name: '活力 · Vigor',
      kind: 'buff',
      badge: '蓄能',
      accent: '#ffae54',
      formula: function (n) { return '下一张打出的攻击牌伤害 +' + n + ' 点，生效后层数清零。'; },
      tip: '优先留给高倍率攻击、暴击牌或全体横扫 AOE，避免被低伤牌误耗。'
    },
    thorns: {
      name: '荆棘 · Thorns',
      kind: 'buff',
      badge: '反伤',
      accent: '#7de09b',
      formula: function (n) { return '每次受到敌方直接攻击时，立即反弹 ' + n + ' 点伤害。'; },
      tip: '即使伤害被护盾完全格挡也会触发反伤，对多段连击型敌人克制极强。'
    },
    vulnerable: {
      name: '易伤 · Vulnerable',
      kind: 'debuff',
      badge: '减益',
      accent: '#ff7d9c',
      formula: function (n) { return '受到的攻击伤害提升 50%（×1.5），持续 ' + n + ' 回合（回合末 -1）。'; },
      tip: '先施加易伤再倾泻终结技或暴击高伤牌，可触发成倍伤害与斩杀线压缩。'
    },
    weak: {
      name: '虚弱 · Weak',
      kind: 'debuff',
      badge: '减益',
      accent: '#a9b0e2',
      formula: function (n) { return '造成的攻击伤害降低 25%（×0.75），持续 ' + n + ' 回合（回合末 -1）。'; },
      tip: '在敌人蓄力重击前挂上虚弱，能大幅减轻护盾压力并防止破甲。'
    },
    doom: {
      name: '终焉墨印 · Doom',
      kind: 'debuff',
      badge: '处决',
      accent: '#d09eff',
      formula: function (n) { return '已累积 ' + n + ' 层墨印；敌方回合结束时若 当前生命 ≤ ' + n + '，无视护甲直接处决！'; },
      tip: '无视高额护甲与护卫减伤，叠加墨潮与《终章批注》翻倍后可一击清场。'
    },
    ink: {
      name: '墨痕 · Ink',
      kind: 'buff',
      badge: '职业',
      accent: '#75dcff',
      formula: function (n) { return '当前蕴含 ' + n + ' 层钴蓝墨痕；可强化绘卷师连携追击与终焉墨印转化。'; },
      tip: '先以低费蘸墨牌叠层，再打出《墨潮涌笔》将墨痕转化为全体终焉压制。'
    },
    power: {
      name: '能力光环 · Power',
      kind: 'buff',
      badge: '常驻',
      accent: '#ffe38c',
      formula: function (n) { return '已激活 ' + n + ' 项常驻能力效果，持续至本场战斗结束，不进入弃牌堆。'; },
      tip: '尽早在前两回合铺开核心能力牌（如《守灯誓约》《齿轮回环》），滚雪球优势最大。'
    }
  };

  // 纯内联烫金书灯卡背纹章 SVG（零外链）
  function cardBackCrestSvg(borderCol) {
    var col = borderCol || '#e8c47a';
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 156" class="gacha-back-svg" aria-hidden="true">' +
        '<rect x="6" y="6" width="108" height="144" rx="8" fill="none" stroke="' + col + '" stroke-opacity="0.65" stroke-width="1.6"/>' +
        '<rect x="13" y="13" width="94" height="130" rx="5" fill="none" stroke="' + col + '" stroke-opacity="0.32" stroke-width="1" stroke-dasharray="4 3"/>' +
        '<circle cx="60" cy="72" r="34" fill="none" stroke="' + col + '" stroke-opacity="0.45" stroke-width="1.3"/>' +
        '<circle cx="60" cy="72" r="24" fill="none" stroke="' + col + '" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="3 4"/>' +
        '<path d="M46 58 L74 58 L78 86 L60 96 L42 86 Z" fill="' + col + '" fill-opacity="0.22" stroke="' + col + '" stroke-width="1.8"/>' +
        '<path d="M53 52 Q60 42 67 52" fill="none" stroke="' + col + '" stroke-width="2"/>' +
        '<path d="M34 102 Q47 94 60 100 Q73 94 86 102 L84 112 Q72 106 60 111 Q48 106 36 112 Z" fill="' + col + '" fill-opacity="0.34" stroke="' + col + '" stroke-width="1.4"/>' +
        '<path d="M60 62 Q61.8 70.2 70 72 Q61.8 73.8 60 82 Q58.2 73.8 50 72 Q58.2 70.2 60 62 Z" fill="#fff6d2"/>' +
      '</svg>'
    );
  }

  // 1. 《另一个伊甸》风同伴换阵斜切立绘闪切横幅（GPU transform 动画，pointer-events: none）
  function renderVcCutinHtml(roleId, vcName, vcDesc, portraitSrc, shiftStyle) {
    var rid = VC_THEMES[roleId] ? roleId : 'lantern';
    var th = VC_THEMES[rid];
    var nameText = esc(vcName || '换阵战吼');
    var descText = esc(vcDesc || '同伴跃入阵前，触发固有战吼加成');
    var imgStyle = shiftStyle ? (' style="' + esc(shiftStyle) + '"') : '';
    var portraitHtml = portraitSrc
      ? ('<img class="vc-cutin-portrait" alt="" src="' + esc(portraitSrc) + '"' + imgStyle + '>')
      : ('<div class="vc-cutin-emblem" style="color:' + th.accent + '">' + th.emblem + '</div>');

    return (
      '<div class="vc-cutin-overlay vc-role-' + rid + '" data-role="' + rid + '" aria-live="polite" style="pointer-events:none">' +
        '<div class="vc-cutin-strip" style="background:linear-gradient(108deg,' + th.bgA + ' 0%,' + th.bgB + ' 72%,rgba(8,14,26,0.22) 100%);border-top:2px solid ' + th.accent + ';border-bottom:2px solid ' + th.accent + ';box-shadow:0 0 28px ' + th.glow + '">' +
          '<div class="vc-cutin-speedlines" style="background:repeating-linear-gradient(-14deg,transparent 0 14px,' + th.glow + ' 14px 16px)"></div>' +
          '<div class="vc-cutin-art">' + portraitHtml + '</div>' +
          '<div class="vc-cutin-copy">' +
            '<div class="vc-cutin-kicker" style="color:' + th.accent + '">' + th.roleLabel + '</div>' +
            '<div class="vc-cutin-title" style="color:' + th.slash + '">' + nameText + '</div>' +
            '<div class="vc-cutin-desc">' + descText + '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // 2. 雾灯牌匣开匣翻牌仪式 HTML
  function renderGachaStageHtml(results, revealedMask, cardArtFn) {
    var list = Array.isArray(results) ? results : [];
    var mask = Array.isArray(revealedMask) ? revealedMask : [];
    var artRenderer = typeof cardArtFn === 'function' ? cardArtFn : null;
    var unrevealedCount = 0;
    var cardsHtml = '';

    for (var i = 0; i < list.length; i++) {
      var item = list[i] || {};
      var rarity = RARITY_META[item.rarity] ? item.rarity : 'common';
      var rm = RARITY_META[rarity];
      var revealed = !!mask[i];
      if (!revealed) unrevealedCount++;

      var delayMs = i * 55;
      if (!revealed) {
        cardsHtml +=
          '<button type="button" class="gacha-slot is-facedown gacha-r-' + rarity + '" data-act="revealGachaCard" data-k="' + i + '"' +
            ' aria-label="翻开第 ' + (i + 1) + ' 张牌匣卡牌"' +
            ' style="animation-delay:' + delayMs + 'ms;border-color:' + rm.border + ';background:' + rm.backBg + ';box-shadow:0 0 20px ' + rm.glow + '">' +
            (rm.astrolabe ? '<span class="gacha-halo" style="border-color:' + rm.border + '"></span>' : '') +
            cardBackCrestSvg(rm.border) +
            '<span class="gacha-back-hint" style="color:' + rm.tagCol + '">轻点翻牌</span>' +
          '</button>';
      } else {
        var artSvg = '';
        if (artRenderer) {
          try { artSvg = artRenderer(item, i) || ''; } catch (e) { artSvg = ''; }
        }
        var costVal = typeof item.cost === 'number' ? item.cost : 1;
        var cardName = esc(item.name || item.id || '未知书页');
        var cardDesc = esc(item.desc || item.summary || '');
        var badgeText = item.isNew ? 'NEW' : (item.refundShards ? ('+' + item.refundShards + ' 残卷') : rm.label);
        cardsHtml +=
          '<div class="gacha-slot is-revealed gacha-r-' + rarity + '" data-gacha-index="' + i + '"' +
            ' style="border-color:' + rm.border + ';box-shadow:0 0 24px ' + rm.glow + '">' +
            (rm.astrolabe ? '<span class="gacha-astrolabe" style="border-color:' + rm.border + '"></span>' : '') +
            '<div class="gacha-card-top">' +
              '<span class="gacha-cost">' + costVal + '</span>' +
              '<span class="gacha-rarity" style="background:' + rm.tagBg + ';color:' + rm.tagCol + '">' + rm.label + '</span>' +
              '<span class="gacha-badge">' + esc(badgeText) + '</span>' +
            '</div>' +
            '<div class="gacha-card-art">' + artSvg + '</div>' +
            '<div class="gacha-card-name">' + cardName + '</div>' +
            '<div class="gacha-card-desc">' + cardDesc + '</div>' +
          '</div>';
      }
    }

    var allBtnHtml = unrevealedCount > 0
      ? '<button type="button" class="btn primary gacha-reveal-all" data-act="revealAllGacha">一键全部揭晓（剩余 ' + unrevealedCount + ' 张）</button>'
      : '<button type="button" class="btn primary gacha-close-btn" data-act="closeGachaStage">收起新获书页</button>';

    return (
      '<section class="gacha-stage" role="dialog" aria-modal="true" aria-label="雾灯牌匣开匣翻牌仪式">' +
        '<div class="gacha-header">' +
          '<div class="gacha-title">雾灯牌匣 · 启匣仪式</div>' +
          '<div class="gacha-sub">' + (unrevealedCount > 0 ? '轻点单张烫金卡背逐一揭晓，或点击下方一键全开' : '全部书页已揭晓，高稀有书页已点亮星盘光晕') + '</div>' +
        '</div>' +
        '<div class="gacha-grid">' + cardsHtml + '</div>' +
        '<div class="gacha-footer">' + allBtnHtml + '</div>' +
      '</section>'
    );
  }

  // 3. 战斗状态词条点击释义浮窗 HTML
  function renderStatusTooltipHtml(statusId, stacks, extra) {
    var key = String(statusId || 'strength');
    var doc = STATUS_DOCS[key] || {
      name: key,
      kind: 'buff',
      badge: '状态',
      accent: '#f5ce7a',
      formula: function (n) { return '当前层数：' + n + ' 层。'; },
      tip: '可在战斗中随时点击状态徽标查看当前数值公式。'
    };
    var count = typeof stacks === 'number' && !isNaN(stacks) ? stacks : 1;
    var extraHtml = '';
    if (extra && typeof extra === 'string') {
      extraHtml = '<div class="st-tip-extra">' + esc(extra) + '</div>';
    } else if (extra && typeof extra === 'object' && extra.source) {
      extraHtml = '<div class="st-tip-extra">来源：' + esc(extra.source) + '</div>';
    }

    return (
      '<div class="st-tooltip-card st-kind-' + doc.kind + '" data-status-id="' + esc(key) + '" role="tooltip" style="border-color:' + doc.accent + '">' +
        '<div class="st-tip-head">' +
          '<span class="st-tip-badge" style="border-color:' + doc.accent + ';color:' + doc.accent + '">' + esc(doc.badge) + '</span>' +
          '<strong class="st-tip-name">' + esc(doc.name) + '</strong>' +
          '<span class="st-tip-stacks" style="color:' + doc.accent + '">×' + count + '</span>' +
          '<button type="button" class="st-tip-close" data-act="closeStatusTooltip" aria-label="关闭状态释义">×</button>' +
        '</div>' +
        '<div class="st-tip-formula">' + esc(doc.formula(count)) + '</div>' +
        '<div class="st-tip-advice">战术建议：' + esc(doc.tip) + '</div>' +
        extraHtml +
      '</div>'
    );
  }

  // 配套 WebView 87 安全 GPU 动画样式（供阶段二总控注入 style 标签）
  function getCutinGachaStyles() {
    return (
      '@keyframes vcSlashIn{0%{opacity:0;transform:translate3d(-16%,0,0) skewX(-12deg) scale(1.04)}16%{opacity:1;transform:translate3d(0,0,0) skewX(-12deg) scale(1)}80%{opacity:1;transform:translate3d(0,0,0) skewX(-12deg) scale(1)}100%{opacity:0;transform:translate3d(14%,0,0) skewX(-12deg) scale(0.98)}}' +
      '@keyframes gachaPulse{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.04)}}' +
      '@keyframes gachaFlipIn{0%{opacity:0;transform:scale(0.86) rotateY(72deg)}100%{opacity:1;transform:scale(1) rotateY(0deg)}}' +
      '@keyframes gachaSpin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}' +
      '.vc-cutin-overlay{position:absolute;left:0;right:0;top:24%;z-index:24;pointer-events:none;overflow:hidden;padding:12px 0}' +
      '.vc-cutin-strip{position:relative;display:flex;align-items:center;gap:22px;max-width:78%;margin:0 auto;padding:10px 28px;animation:vcSlashIn 1.15s cubic-bezier(.22,1,.36,1) both;will-change:transform,opacity}' +
      '.vc-cutin-speedlines{position:absolute;inset:0;opacity:.22;pointer-events:none}' +
      '.vc-cutin-art{position:relative;width:118px;height:118px;border-radius:10px;overflow:hidden;flex-shrink:0;transform:skewX(12deg);border:1.5px solid rgba(255,232,168,0.72);background:rgba(8,18,32,0.88);display:flex;align-items:center;justify-content:center}' +
      '.vc-cutin-portrait{width:100%;height:100%;object-fit:cover;display:block}' +
      '.vc-cutin-emblem{font-size:48px;line-height:1}' +
      '.vc-cutin-copy{position:relative;transform:skewX(12deg);min-width:0;color:#fff4d8}' +
      '.vc-cutin-kicker{font:700 12px/1.2 Georgia,serif;letter-spacing:.18em;margin-bottom:4px}' +
      '.vc-cutin-title{font:800 24px/1.25 "Songti SC","PingFang SC",serif;letter-spacing:.08em}' +
      '.vc-cutin-desc{font-size:14px;line-height:1.45;color:#dbe8f0;margin-top:4px}' +
      '.gacha-stage{display:flex;flex-direction:column;gap:14px;padding:18px 22px;border-radius:12px;background:linear-gradient(155deg,rgba(11,24,42,0.96),rgba(7,14,28,0.98));border:1.5px solid rgba(235,202,132,0.72);color:#fff2d0}' +
      '.gacha-header{text-align:center}.gacha-title{font:700 22px/1.3 "Songti SC",serif;color:#ffe6a2;letter-spacing:.1em}.gacha-sub{font-size:13px;color:#bdd0dc;margin-top:4px}' +
      '.gacha-grid{display:flex;flex-wrap:wrap;justify-content:center;gap:14px}' +
      '.gacha-slot{position:relative;width:146px;min-height:208px;border-radius:10px;border:1.5px solid #bda476;padding:10px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;color:#fff2d0;overflow:hidden;cursor:pointer}' +
      '.gacha-slot.is-revealed{background:linear-gradient(160deg,#14253a,#0c1728);animation:gachaFlipIn .34s cubic-bezier(.22,1,.36,1) both;cursor:default}' +
      '.gacha-back-svg{width:108px;height:142px;display:block}' +
      '.gacha-back-hint{font-size:12px;font-weight:700;letter-spacing:.08em}' +
      '.gacha-halo{position:absolute;inset:4px;border-radius:8px;border:1.5px solid;animation:gachaPulse 1.6s ease-in-out infinite;pointer-events:none}' +
      '.gacha-astrolabe{position:absolute;width:168px;height:168px;top:16px;left:-11px;border-radius:50%;border:1.5px dashed;opacity:.38;animation:gachaSpin 10s linear infinite;pointer-events:none}' +
      '.gacha-card-top{width:100%;display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:11px}' +
      '.gacha-cost{width:20px;height:20px;border-radius:50%;background:#152840;border:1px solid #f6d58b;color:#ffe7a4;font:700 12px/18px Georgia,serif;text-align:center}' +
      '.gacha-rarity{padding:1px 6px;border-radius:8px;font-weight:700}.gacha-badge{color:#ffe59a;font-weight:700}' +
      '.gacha-card-art{width:100%;height:78px;border-radius:6px;overflow:hidden;border:1px solid rgba(244,205,124,0.34);margin:6px 0}' +
      '.gacha-card-art svg{width:100%;height:100%;display:block}' +
      '.gacha-card-name{font:700 14px/1.25 "Songti SC",serif;color:#ffedc0;text-align:center}' +
      '.gacha-card-desc{font-size:11px;line-height:1.35;color:#cad9e2;text-align:center;margin-top:3px}' +
      '.gacha-footer{display:flex;justify-content:center}' +
      '.st-tooltip-card{max-width:300px;padding:12px 14px;border-radius:9px;background:rgba(8,20,36,0.96);border:1.5px solid #f5ce7a;box-shadow:0 8px 24px rgba(0,0,0,0.58);color:#fff2d4;font-size:13px;line-height:1.5}' +
      '.st-tip-head{display:flex;align-items:center;gap:6px;margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid rgba(255,232,174,0.18)}' +
      '.st-tip-badge{font-size:11px;padding:1px 6px;border-radius:4px;border:1px solid;font-weight:700}' +
      '.st-tip-name{font-size:14px;color:#fff4d8;flex:1}' +
      '.st-tip-stacks{font:800 14px/1 Georgia,serif}' +
      '.st-tip-close{min-width:28px;min-height:28px;border:0;background:transparent;color:#d6e2ea;font-size:18px;cursor:pointer;line-height:1}' +
      '.st-tip-formula{color:#ffedc2;font-weight:600;margin-bottom:5px}' +
      '.st-tip-advice{color:#bfd2de;font-size:12px}' +
      '.st-tip-extra{margin-top:6px;padding-top:5px;border-top:1px dashed rgba(255,232,174,0.18);color:#ffe29c;font-size:12px}'
    );
  }

  var api = {
    VC_THEMES: VC_THEMES,
    RARITY_META: RARITY_META,
    STATUS_DOCS: STATUS_DOCS,
    renderVcCutinHtml: renderVcCutinHtml,
    renderGachaStageHtml: renderGachaStageHtml,
    renderStatusTooltipHtml: renderStatusTooltipHtml,
    getCutinGachaStyles: getCutinGachaStyles
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.CutinGachaFx = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
