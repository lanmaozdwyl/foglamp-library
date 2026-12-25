// 《雾灯图书馆》v1.0 通用五维属性、尖塔标准状态词条、卡牌附魔与雾灯灵油精绘矢量图标库
// 隔离交付模块：work_packages/A_visual_vfx/status_oil_icons.js
// 100% 纯内联 SVG（零外链），严格兼容 Android WebView 87
(function (root) {
  'use strict';

  var LEGACY_STAT_MAP = {
    lumen: 'atk',
    ward: 'def',
    vitality: 'vit',
    insight: 'spd',
    fortune: 'lck'
  };

  function wrapSvg(body, vb, size, cls, label) {
    var sz = size || 28;
    var classAttr = cls ? (' class="' + cls + '"') : '';
    var ariaAttr = label ? (' role="img" aria-label="' + label + '"') : ' aria-hidden="true"';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '" width="' + sz + '" height="' + sz + '"' + classAttr + ariaAttr + '>' + body + '</svg>';
  }

  // 一、新版通用五维 RPG 属性图标（viewBox 0 0 32 32）
  var STAT_BODIES = {
    // 攻击利剑（ATK）
    atk:
      '<defs><linearGradient id="st_atk" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff4cc"/><stop offset="55%" stop-color="#f5c058"/><stop offset="100%" stop-color="#b86b24"/></linearGradient></defs>' +
      '<circle cx="16" cy="16" r="14.5" fill="#1b141a" stroke="#e4b35d" stroke-width="1.4"/>' +
      '<path d="M23.5 7.5 L24.5 11.5 L14.5 21.5 L10.5 17.5 L20.5 7.5 Z" fill="url(#st_atk)" stroke="#24150c" stroke-width="1.2"/>' +
      '<path d="M22.8 8.8 L12.8 18.8" stroke="#fffdf0" stroke-width="1.1"/>' +
      '<path d="M8.5 16.5 L15.5 23.5 L13.8 25 L6.8 18 Z" fill="#d99a3e" stroke="#24150c" stroke-width="1"/>' +
      '<path d="M9.6 21.4 L6.8 24.2 L8.2 25.6 L11 22.8 Z" fill="#f7d88a"/>',

    // 防御盾徽（DEF）
    def:
      '<defs><linearGradient id="st_def" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9cf2e6"/><stop offset="60%" stop-color="#3a8f96"/><stop offset="100%" stop-color="#173f4a"/></linearGradient></defs>' +
      '<circle cx="16" cy="16" r="14.5" fill="#0d1e26" stroke="#7be0d3" stroke-width="1.4"/>' +
      '<path d="M16 6 L24 9.2 L22.8 18.2 Q21.2 23.5 16 26.2 Q10.8 23.5 9.2 18.2 L8 9.2 Z" fill="url(#st_def)" stroke="#e6fffb" stroke-width="1.3"/>' +
      '<path d="M16 9.5 L16 22.8 M11.5 14.5 L20.5 14.5" stroke="#fff2c8" stroke-width="1.5" stroke-linecap="round"/>',

    // 体质生命心（VIT）
    vit:
      '<defs><linearGradient id="st_vit" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff9b92"/><stop offset="60%" stop-color="#d84949"/><stop offset="100%" stop-color="#7c1e28"/></linearGradient></defs>' +
      '<circle cx="16" cy="16" r="14.5" fill="#221016" stroke="#f07e78" stroke-width="1.4"/>' +
      '<path d="M16 25.2 C10.4 21.2 6.8 17.6 6.8 13.1 C6.8 9.7 9.4 7.4 12.4 7.4 C14.3 7.4 15.4 8.5 16 9.8 C16.6 8.5 17.7 7.4 19.6 7.4 C22.6 7.4 25.2 9.7 25.2 13.1 C25.2 17.6 21.6 21.2 16 25.2 Z" fill="url(#st_vit)" stroke="#ffe0dc" stroke-width="1.3"/>' +
      '<path d="M11.2 12.2 Q12.2 10.2 14.2 10.6" fill="none" stroke="#fff4f2" stroke-width="1.4" stroke-linecap="round"/>',

    // 速度羽翼靴（SPD）
    spd:
      '<defs><linearGradient id="st_spd" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#dff9ff"/><stop offset="60%" stop-color="#62c4f0"/><stop offset="100%" stop-color="#22578a"/></linearGradient></defs>' +
      '<circle cx="16" cy="16" r="14.5" fill="#0d1b2c" stroke="#75d4ff" stroke-width="1.4"/>' +
      '<path d="M13 8.5 L18.5 8.5 L17.6 18.2 L24.5 20.5 L24.5 23.8 L10.2 23.8 L10.2 17.8 L12.2 16 Z" fill="#c98e44" stroke="#fff0c6" stroke-width="1.2"/>' +
      '<path d="M12.2 15.5 Q6.2 13.8 5.2 9.2 Q9.5 10.5 12.6 12.5 Q7.2 8.2 7.6 6.2 Q11.8 8.2 14.2 11.4" fill="url(#st_spd)" stroke="#e8fbff" stroke-width="1.1"/>',

    // 暴击四叶星芒（LCK）
    lck:
      '<defs><radialGradient id="st_lck" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#ffe785"/><stop offset="100%" stop-color="#d48c28"/></radialGradient></defs>' +
      '<circle cx="16" cy="16" r="14.5" fill="#1f180e" stroke="#ffd976" stroke-width="1.4"/>' +
      '<path d="M16 5.2 Q17.8 14.2 26.8 16 Q17.8 17.8 16 26.8 Q14.2 17.8 5.2 16 Q14.2 14.2 16 5.2 Z" fill="url(#st_lck)" stroke="#fff6d4" stroke-width="1"/>' +
      '<circle cx="9.2" cy="9.2" r="1.6" fill="#fff0b8"/><circle cx="22.8" cy="22.8" r="1.6" fill="#fff0b8"/>'
  };

  // 二、尖塔标准状态词条图标（viewBox 0 0 32 32）
  var STATUS_BODIES = {
    // 力量（Strength：燃金战拳/利刃向上）
    strength:
      '<rect x="2" y="2" width="28" height="28" rx="7" fill="#3a1614" stroke="#f6a95e" stroke-width="1.6"/>' +
      '<path d="M16 6.5 L23.5 14.8 L19.2 14.8 L19.2 24.5 L12.8 24.5 L12.8 14.8 L8.5 14.8 Z" fill="#ffcf6e" stroke="#2a110c" stroke-width="1.3"/>' +
      '<path d="M16 9.5 L16 21.5" stroke="#fff7dc" stroke-width="1.6" stroke-linecap="round"/>',

    // 敏捷（Dexterity：碧青灵羽盾）
    dexterity:
      '<rect x="2" y="2" width="28" height="28" rx="7" fill="#102b2f" stroke="#7be0d3" stroke-width="1.6"/>' +
      '<path d="M16 6.5 L23 10 L21.6 18.8 Q19.5 23.2 16 25.2 Q12.5 23.2 10.4 18.8 L9 10 Z" fill="#46b7b1" stroke="#e4fffb" stroke-width="1.3"/>' +
      '<path d="M11 16.5 Q16 11 22 9.5 Q19 16 14 19.5 Z" fill="#d9fff8"/>',

    // 活力（Vigor：蓄能橙金火苗）
    vigor:
      '<rect x="2" y="2" width="28" height="28" rx="7" fill="#351b0e" stroke="#ffbe5c" stroke-width="1.6"/>' +
      '<path d="M16.5 6 C21.5 11.2 23.2 16 21.6 20.6 C20.4 23.8 18.2 25.2 16 25.2 C13.2 25.2 10.2 23.2 9.8 19.2 C9.5 15.8 11.8 12.8 13.6 10.8 C13.4 13.2 14.4 14.4 15.4 14.6 C14.6 11.4 15.2 8.2 16.5 6 Z" fill="#ff9642" stroke="#fff0c0" stroke-width="1.2"/>' +
      '<path d="M16 14.5 C18.2 17.2 18.5 20.2 16 22.4 C13.8 20.4 14 17.2 16 14.5 Z" fill="#fff5c4"/>',

    // 易伤（Vulnerable：紫红裂盾）
    vulnerable:
      '<rect x="2" y="2" width="28" height="28" rx="7" fill="#301222" stroke="#f07294" stroke-width="1.6"/>' +
      '<path d="M15 7 L8.5 9.8 L9.8 18.2 Q11.4 22.8 15 24.8 L14 16.8 L16.2 13.5 Z" fill="#d84f72" stroke="#ffd8e2" stroke-width="1.2"/>' +
      '<path d="M17.8 7.4 L23.8 10.2 L22.5 18.5 Q20.8 23 17.2 25 L18.6 17 L16.5 14 Z" fill="#a83254" stroke="#ffd8e2" stroke-width="1.2"/>' +
      '<path d="M16.5 6 L14 14 L18 16.5 L15.5 26" fill="none" stroke="#fff2b8" stroke-width="1.6" stroke-linecap="round"/>',

    // 虚弱（Weak：灰紫垂断残剑）
    weak:
      '<rect x="2" y="2" width="28" height="28" rx="7" fill="#1e1c2e" stroke="#9ea4d4" stroke-width="1.6"/>' +
      '<path d="M16 7 L18.5 15.5 L16 17 L13.5 15.5 Z" fill="#b8bede" stroke="#181624" stroke-width="1"/>' +
      '<path d="M16 17.5 L20.5 23.5 L18.2 25 L14.5 19.2 Z" fill="#888fb8"/>' +
      '<path d="M10.5 15.5 L21.5 15.5" stroke="#d5daf2" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M22.5 20 L25.5 24 L21.5 24" fill="none" stroke="#c89bff" stroke-width="1.6" stroke-linecap="round"/>',

    // 荆棘（Thorns：翡翠金棘刺环）
    thorns:
      '<rect x="2" y="2" width="28" height="28" rx="7" fill="#14291e" stroke="#7de09b" stroke-width="1.6"/>' +
      '<circle cx="16" cy="16" r="7.5" fill="none" stroke="#5cc982" stroke-width="2.4"/>' +
      '<path d="M16 4.5 L18 9.2 L14 9.2 Z M16 27.5 L18 22.8 L14 22.8 Z M4.5 16 L9.2 14 L9.2 18 Z M27.5 16 L22.8 14 L22.8 18 Z M7.8 7.8 L12.2 10.2 L10.2 12.2 Z M24.2 24.2 L19.8 21.8 L21.8 19.8 Z" fill="#d9ffe2"/>',

    // 终焉墨印（Doom：StS2 沙漏颅徽）
    doom:
      '<rect x="2" y="2" width="28" height="28" rx="7" fill="#1c102e" stroke="#c994ff" stroke-width="1.6"/>' +
      '<path d="M9.5 6.5 L22.5 6.5 L17.6 15.5 L22.5 25.5 L9.5 25.5 L14.4 15.5 Z" fill="#3a205c" stroke="#f0d4ff" stroke-width="1.3"/>' +
      '<circle cx="16" cy="11.5" r="3.4" fill="#ffe6a8"/>' +
      '<circle cx="14.7" cy="11.2" r="0.9" fill="#1b0f2e"/><circle cx="17.3" cy="11.2" r="0.9" fill="#1b0f2e"/>' +
      '<path d="M12.5 23.5 L19.5 23.5 L16 18.8 Z" fill="#c89bff"/>'
  };

  // 三、卡牌附魔徽记（Enchantments，viewBox 0 0 32 32）
  var ENCHANT_BODIES = {
    enchant_crest:
      '<polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill="#1d1838" stroke="#f5ce78" stroke-width="1.8"/>' +
      '<path d="M16 7.5 Q17.6 14.4 24.5 16 Q17.6 17.6 16 24.5 Q14.4 17.6 7.5 16 Q14.4 14.4 16 7.5 Z" fill="#ffe89c"/>',
    swift:
      '<polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill="#10253c" stroke="#75e0ff" stroke-width="1.7"/>' +
      '<path d="M9 19 L17 11 L17 15 L23 12 L15 21 L15 17 Z" fill="#dffbff"/>',
    piercing:
      '<polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill="#351624" stroke="#ff829c" stroke-width="1.7"/>' +
      '<path d="M8 23 L23 8 M17 8 L23 8 L23 14" fill="none" stroke="#ffe0e8" stroke-width="2.4" stroke-linecap="round"/>',
    hardened:
      '<polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill="#112b2d" stroke="#7de5d6" stroke-width="1.7"/>' +
      '<path d="M16 8 L22 11 L21 18 Q19 22 16 23.5 Q13 22 11 18 L10 11 Z" fill="#9cf5e8"/>',
    resonant:
      '<polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill="#2c2210" stroke="#ffe184" stroke-width="1.7"/>' +
      '<circle cx="16" cy="16" r="6" fill="none" stroke="#fff3c4" stroke-width="1.8"/><circle cx="16" cy="16" r="2.4" fill="#ffdf7a"/>',
    gilded:
      '<polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill="#33230c" stroke="#ffd86b" stroke-width="1.8"/>' +
      '<path d="M16 7 L21 16 L16 25 L11 16 Z" fill="#ffea94" stroke="#54330a" stroke-width="1"/>',
    corrupted:
      '<polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill="#2a0f2e" stroke="#df8eff" stroke-width="1.7"/>' +
      '<path d="M16 7 C20 12 22 16 19 22 C17 24 15 24 13 22 C10 16 12 12 16 7 Z" fill="#c972ff"/>'
  };

  // 四、4 款雾灯灵油瓶精致彩绘玻璃瓶 SVG（viewBox 0 0 40 40）
  var OIL_BODIES = {
    // 1. 琥珀灯油（暖金泪滴灯油瓶 + 黄铜木塞 + 微光灯焰）
    oil_amber:
      '<defs>' +
        '<radialGradient id="oil_amb_g" cx="42%" cy="62%" r="52%"><stop offset="0%" stop-color="#fff6c4"/><stop offset="48%" stop-color="#f6b942"/><stop offset="100%" stop-color="#9e5214"/></radialGradient>' +
      '</defs>' +
      '<rect x="16" y="4" width="8" height="4.5" rx="1.5" fill="#9c6838" stroke="#28170c" stroke-width="1.2"/>' +
      '<rect x="15" y="8" width="10" height="3.5" rx="1.2" fill="#e6be72" stroke="#28170c" stroke-width="1.1"/>' +
      '<path d="M16.5 11.5 L23.5 11.5 L24 15.5 C29.5 18.8 31.5 24.5 29.5 30.2 C27.8 34.8 24.2 36.5 20 36.5 C15.8 36.5 12.2 34.8 10.5 30.2 C8.5 24.5 10.5 18.8 16 15.5 Z" fill="rgba(255,238,195,0.22)" stroke="#ffe5a4" stroke-width="1.8"/>' +
      '<path d="M12.2 24.5 Q16 22.8 20 24.5 Q24 26.2 27.8 24.5 C29.2 28.8 26.8 34.5 20 34.5 C13.2 34.5 10.8 28.8 12.2 24.5 Z" fill="url(#oil_amb_g)"/>' +
      '<path d="M14.2 21.5 Q12.8 26 14.5 30.5" fill="none" stroke="#fffdf2" stroke-width="1.8" stroke-linecap="round" opacity="0.72"/>' +
      '<path d="M20 25.5 Q21.5 28.5 20 31.5 Q18.5 28.5 20 25.5 Z" fill="#fffdf0"/>',

    // 2. 鲸歌墨露（钴蓝星墨药瓶 + 银鲸雕饰 + 发光青蓝液面）
    oil_whale:
      '<defs>' +
        '<radialGradient id="oil_wh_g" cx="46%" cy="58%" r="55%"><stop offset="0%" stop-color="#c2f8ff"/><stop offset="45%" stop-color="#3a9fd8"/><stop offset="100%" stop-color="#133368"/></radialGradient>' +
      '</defs>' +
      '<rect x="16.2" y="4.2" width="7.6" height="4.5" rx="1.5" fill="#4f6d9a" stroke="#10182b" stroke-width="1.2"/>' +
      '<rect x="14.8" y="8.2" width="10.4" height="3.2" rx="1.2" fill="#c7d9ec" stroke="#10182b" stroke-width="1.1"/>' +
      '<path d="M16.5 11.4 L23.5 11.4 L24.2 15.6 L30.2 22.5 L28.4 33.8 Q24.5 36.4 20 36.4 Q15.5 36.4 11.6 33.8 L9.8 22.5 L15.8 15.6 Z" fill="rgba(162,226,255,0.2)" stroke="#a8e8ff" stroke-width="1.8"/>' +
      '<path d="M11.6 23.8 Q16 22 20 23.8 Q24 25.4 28.4 23.8 L27 32.8 Q23.8 34.8 20 34.8 Q16.2 34.8 13 32.8 Z" fill="url(#oil_wh_g)"/>' +
      '<path d="M15.2 28.5 Q18.8 25.2 23.5 27.6 L25.6 25.8 L25 29.2 Q20 31.2 15.2 28.5 Z" fill="#e6fbff" opacity="0.9"/>' +
      '<circle cx="16.5" cy="19.5" r="1.4" fill="#d4f8ff"/>',

    // 3. 破雾火油（绯金灯笼炼金瓶 + 铜框护箍 + 升腾火星）
    oil_fire:
      '<defs>' +
        '<radialGradient id="oil_fr_g" cx="50%" cy="62%" r="54%"><stop offset="0%" stop-color="#fff4b8"/><stop offset="45%" stop-color="#f26b3a"/><stop offset="100%" stop-color="#8a1c1c"/></radialGradient>' +
      '</defs>' +
      '<rect x="16" y="4" width="8" height="4.5" rx="1.5" fill="#7c3e26" stroke="#240e0a" stroke-width="1.2"/>' +
      '<rect x="14.5" y="8.2" width="11" height="3.2" rx="1.2" fill="#e8b85f" stroke="#240e0a" stroke-width="1.1"/>' +
      '<path d="M16.5 11.4 L23.5 11.4 L28.5 18.8 L28.5 31.2 L23.2 36.2 L16.8 36.2 L11.5 31.2 L11.5 18.8 Z" fill="rgba(255,168,120,0.22)" stroke="#ffb478" stroke-width="1.8"/>' +
      '<path d="M13 23.2 Q16.5 21.6 20 23.2 Q23.5 24.8 27 23.2 L27 30.4 L22.5 34.6 L17.5 34.6 L13 30.4 Z" fill="url(#oil_fr_g)"/>' +
      '<path d="M11.5 25 L28.5 25 M20 15 L20 35" stroke="#f5cb78" stroke-width="1.1" opacity="0.65"/>' +
      '<circle cx="17.5" cy="20.2" r="1.4" fill="#ffe294"/><circle cx="22.8" cy="18.6" r="1.1" fill="#fff2b8"/>',

    // 4. 安魂草本（翠玉药剂瓶 + 星草叶片 + 温润碧光）
    oil_herb:
      '<defs>' +
        '<radialGradient id="oil_hb_g" cx="46%" cy="62%" r="54%"><stop offset="0%" stop-color="#d8ffe6"/><stop offset="50%" stop-color="#45bf8c"/><stop offset="100%" stop-color="#145842"/></radialGradient>' +
      '</defs>' +
      '<rect x="16.2" y="4.2" width="7.6" height="4.5" rx="1.5" fill="#8b6942" stroke="#14241a" stroke-width="1.2"/>' +
      '<rect x="14.8" y="8.2" width="10.4" height="3.2" rx="1.2" fill="#d9be7c" stroke="#14241a" stroke-width="1.1"/>' +
      '<rect x="11.2" y="15.2" width="17.6" height="20.8" rx="6.5" fill="rgba(164,245,204,0.20)" stroke="#9af2c8" stroke-width="1.8"/>' +
      '<path d="M16.2 11.4 L23.8 11.4 L23.8 15.4 L16.2 15.4 Z" fill="rgba(164,245,204,0.22)" stroke="#9af2c8" stroke-width="1.6"/>' +
      '<path d="M12.8 23.2 Q16.4 21.8 20 23.2 Q23.6 24.6 27.2 23.2 L27.2 30.2 C27.2 32.8 25.1 34.6 22.5 34.6 L17.5 34.6 C14.9 34.6 12.8 32.8 12.8 30.2 Z" fill="url(#oil_hb_g)"/>' +
      '<path d="M20 32.4 L20 22.5 M20 28.5 Q15.5 27.2 15.8 24.2 Q18.8 25 20 27.2 M20 27.4 Q24.5 26 24.2 23.2 Q21.2 24 20 26.2" fill="#d8ffea" stroke="#eafff2" stroke-width="1.2" stroke-linecap="round"/>'
  };

  var LABELS = {
    atk: '攻击 ATK', def: '防御 DEF', vit: '体质 VIT', spd: '速度 SPD', lck: '暴击/幸运 LCK',
    strength: '力量', dexterity: '敏捷', vigor: '活力', vulnerable: '易伤', weak: '虚弱', thorns: '荆棘', doom: '终焉墨印',
    enchant_crest: '卡牌附魔', swift: '迅捷附魔', piercing: '洞穿附魔', hardened: '坚韧附魔', resonant: '共鸣附魔', gilded: '鎏金附魔', corrupted: '狂热附魔',
    oil_amber: '琥珀灯油', oil_whale: '鲸歌墨露', oil_fire: '破雾火油', oil_herb: '安魂草本'
  };

  function resolveStatKey(key) {
    var k = String(key || 'atk');
    return LEGACY_STAT_MAP[k] || k;
  }

  function getStatIconSvg(key, size, cls) {
    var k = resolveStatKey(key);
    var body = STAT_BODIES[k] || STAT_BODIES.atk;
    return wrapSvg(body, '0 0 32 32', size || 26, cls || 'icon-stat', LABELS[k] || k);
  }

  function getStatusIconSvg(key, size, cls) {
    var k = String(key || 'strength');
    var body = STATUS_BODIES[k] || STATUS_BODIES.strength;
    return wrapSvg(body, '0 0 32 32', size || 24, cls || 'icon-status', LABELS[k] || k);
  }

  function getEnchantIconSvg(key, size, cls) {
    var k = String(key || 'enchant_crest');
    var body = ENCHANT_BODIES[k] || ENCHANT_BODIES.enchant_crest;
    return wrapSvg(body, '0 0 32 32', size || 24, cls || 'icon-enchant', LABELS[k] || k);
  }

  function getOilIconSvg(key, size, cls) {
    var k = String(key || 'oil_amber');
    var body = OIL_BODIES[k] || OIL_BODIES.oil_amber;
    return wrapSvg(body, '0 0 40 40', size || 36, cls || 'icon-oil', LABELS[k] || k);
  }

  function listAllIconKeys() {
    return {
      stats: Object.keys(STAT_BODIES),
      statuses: Object.keys(STATUS_BODIES),
      enchants: Object.keys(ENCHANT_BODIES),
      oils: Object.keys(OIL_BODIES)
    };
  }

  var api = {
    LEGACY_STAT_MAP: LEGACY_STAT_MAP,
    resolveStatKey: resolveStatKey,
    getStatIconSvg: getStatIconSvg,
    getStatusIconSvg: getStatusIconSvg,
    getEnchantIconSvg: getEnchantIconSvg,
    getOilIconSvg: getOilIconSvg,
    listAllIconKeys: listAllIconKeys
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.StatusOilIcons = api;
    root.getStatIconSvg = getStatIconSvg;
    root.getStatusIconSvg = getStatusIconSvg;
    root.getEnchantIconSvg = getEnchantIconSvg;
    root.getOilIconSvg = getOilIconSvg;
  }
})(typeof window !== 'undefined' ? window : globalThis);
