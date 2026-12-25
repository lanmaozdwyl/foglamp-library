// 《雾灯图书馆 · 守灯人的夜班》v1.0 完整成熟 JRPG 引擎
// 融合《另一个伊甸》自然箱庭探索/前景视差/隐藏暗道/小队跟随/FEAR巡游/换阵战吼 VC
// 与《杀戮尖塔 1/2》真三堆洗牌/多敌人编队/终焉墨印/真言附魔/营地书卷锻造/六段式打击反馈
(function boot() {
  'use strict';

  var DATA = window.FOG_DATA;
  var PROG = DATA.prog;
  var STORAGE_KEY = 'FogLamp/mature-template/v2';
  var wrap = document.getElementById('wrap');
  var stage = document.getElementById('stage');
  var canvas = document.getElementById('scene');
  var hudEl = document.getElementById('hud');
  var overlayEl = document.getElementById('overlay');
  var modalEl = document.getElementById('modal');
  var toastEl = document.getElementById('toast');
  var unlockEl = document.getElementById('unlock-banner');
  var areaEl = document.getElementById('area-banner');
  var fadeEl = document.getElementById('fade');

  var imgs = {};
  var rawImgs = document.querySelectorAll('#asset-store img');
  for (var i = 0; i < rawImgs.length; i++) {
    imgs[rawImgs[i].id.replace(/^img_/, '')] = rawImgs[i];
  }

  // === 1. 跨包编队与图标键名桥接（在初始化 combat_engine_v3 前完成注册） ===
  if (!Array.isArray(PROG.gacha_cards)) {
    PROG.gacha_cards = DATA.combat.cards.filter(function (c) { return c.source === 'gacha'; });
  }
  if (!DATA.combat.encounter_groups) DATA.combat.encounter_groups = {};
  (function registerDynamicGroups() {
    var zones = (DATA.mapV2 && DATA.mapV2.zones) ? DATA.mapV2.zones : {};
    var zKeys = Object.keys(zones);
    for (var zi = 0; zi < zKeys.length; zi++) {
      var z = zones[zKeys[zi]];
      var list = z && Array.isArray(z.roamingEncounters) ? z.roamingEncounters : [];
      for (var ei = 0; ei < list.length; ei++) {
        var enc = list[ei];
        if (!enc || !enc.id || DATA.combat.encounter_groups[enc.id]) continue;
        var grp = Array.isArray(enc.enemyGroup) && enc.enemyGroup.length ? enc.enemyGroup : ['ink_moth'];
        DATA.combat.encounter_groups[enc.id] = {
          id: enc.id,
          name: enc.name || enc.id,
          night: enc.isFear ? 2 : 1,
          kind: enc.isFear ? 'elite' : 'road',
          hint: enc.bypassHint || '注意前后排站位、破势与终焉墨印斩杀时机。',
          members: grp.map(function (eid, idx) {
            return { enemyId: DATA.combat.enemies[eid] ? eid : 'ink_moth', position: idx === 0 ? 'front' : 'back' };
          })
        };
      }
    }
    var bEntries = (DATA.bestiary && Array.isArray(DATA.bestiary.entries)) ? DATA.bestiary.entries : [];
    for (var bi = 0; bi < bEntries.length; bi++) {
      var be = bEntries[bi];
      if (!be || !be.id || DATA.combat.encounter_groups[be.id]) continue;
      if (Array.isArray(be.members) && be.members.length > 1) {
        DATA.combat.encounter_groups[be.id] = {
          id: be.id,
          name: be.name,
          night: be.night || 1,
          kind: be.is_fear ? 'elite' : 'road',
          hint: (be.weakness_and_break_tip && be.weakness_and_break_tip.zh) || '协同破阵。',
          members: be.members.map(function (eid, idx) {
            return { enemyId: DATA.combat.enemies[eid] ? eid : 'ink_moth', position: idx === 0 ? 'front' : 'back' };
          })
        };
      }
    }
  })();

  var audio = (typeof window.createAudioV2 === 'function') ? window.createAudioV2() : createAudio();
  var world = createWorldRenderer(canvas, imgs, DATA.rigAnim, function (id, payload) {
    if (audio && audio.sfx) audio.sfx(id, payload);
  });
  var combat = window.createCombatEngineV3(DATA.combat, PROG);
  var wordForge = window.createWordForgeRules(DATA.english, DATA.wordEnchant, DATA.bestiary, DATA.combat.cards);
  var NaturalNav = window.NaturalNav;
  var MinimapRenderer = window.MinimapRenderer;

  var ROLES = ['lantern', 'painter', 'clockmaker'];
  var ROLE_NAMES = { lantern: '提灯人', painter: '绘卷师', clockmaker: '时计师' };
  var ROLE_DESC = {
    lantern: '先守再攻 · 护盾荆棘反照破势，稳健守夜。',
    painter: '落墨追击 · 易伤与终焉墨印连携处决。',
    clockmaker: '留牌控拍 · 过牌观星与保留减费双响。'
  };
  var RARITY_LABEL = { common: '普通', rare: '精良', epic: '史诗', legendary: '传说' };
  var SLOT_LABEL = { cloak: '披风（背饰）', tool: '执具（主手）', bookmark: '书签（徽记）', relic: '奇物（饰品）' };
  var STATUS_LABEL = {
    strength: '力量', dexterity: '敏捷', vigor: '活力',
    vulnerable: '易伤', weak: '虚弱', thorns: '荆棘', doom: '终焉'
  };
  var OIL_ICON_MAP = {
    oil_amber_spark: 'oil_amber',
    oil_star_shield: 'oil_herb',
    oil_doom_ink: 'oil_whale',
    oil_crimson_amber: 'oil_fire'
  };
  var SECRET_REWARD_OIL = {
    oil_amber: 'oil_amber_spark',
    oil_fogbreaker: 'oil_crimson_amber',
    oil_whale: 'oil_doom_ink'
  };
  var BOX_OIL_REWARD = {
    box_hidden_vault_01: 'oil_star_shield',
    box_corridor_alcove_02: 'oil_amber_spark',
    box_bridge_atelier_03: 'oil_doom_ink'
  };
  var BESTIARY_CAT_LABEL = {
    ALL: '全部12', road: '普通', elite: '精英', dual_formation: '双怪编队', fear: '▲FEAR', boss: '★Boss'
  };

  function cardArtTag(c) {
    if (!c) return 'attack';
    var id = c.id || '';
    if (id.indexOf('ink') >= 0 || id.indexOf('whale') >= 0 || id.indexOf('quill') >= 0 || id.indexOf('blue_') >= 0 || id.indexOf('twin_stroke') >= 0 || id.indexOf('eighth_pier') >= 0) return 'ink';
    if (id.indexOf('stop_') >= 0 || id.indexOf('echo') >= 0 || id.indexOf('time') >= 0 || id.indexOf('pendulum') >= 0 || id.indexOf('chime') >= 0 || id.indexOf('frozen') >= 0 || id.indexOf('rewind') >= 0 || id.indexOf('mirror') >= 0) return 'clock';
    var isAtk = c.tags && c.tags.indexOf('attack') >= 0;
    var isGrd = c.tags && c.tags.indexOf('guard') >= 0;
    return (!isAtk && isGrd) ? 'guard' : 'attack';
  }

  function renderStatSvg(statId, sz) {
    return (typeof window.getStatIconSvg === 'function') ? window.getStatIconSvg(statId, sz || 24) : '';
  }
  function renderStatusSvg(stId, sz) {
    return (typeof window.getStatusIconSvg === 'function') ? window.getStatusIconSvg(stId, sz || 14) : '';
  }
  function renderEnchantSvg(encId, sz) {
    return (typeof window.getEnchantIconSvg === 'function') ? window.getEnchantIconSvg(encId || 'enchant_crest', sz || 18) : '';
  }
  function renderOilSvg(oilId, sz) {
    var key = OIL_ICON_MAP[oilId] || 'oil_amber';
    return (typeof window.getOilIconSvg === 'function') ? window.getOilIconSvg(key, sz || 28) : '';
  }

  var ICONS = {
    map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6m6-2v14m6-12v14',
    quest: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h4',
    party: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8m-7 8a7 7 0 0 1 14 0',
    gacha: 'M12 2l2.6 6.2L21 9.5l-4.8 4.2 1.4 6.3L12 16.7 6.4 20l1.4-6.3L3 9.5l6.4-1.3z',
    vocab: 'M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5v13c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5v-13M12 6v13',
    bestiary: 'M5 3h13a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5V3zm4 4h6M9 11h6M9 15h4',
    menu: 'M4 7h16M4 12h16M4 17h16',
    cloak: 'M12 3l4 3 3 13-7-2-7 2 3-13 4-3z',
    tool: 'M9 3h6M10 3v3l-3 5v6a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-6l-3-5V3',
    bookmark: 'M6 4h12v16l-6-4-6 4V4z',
    relic: 'M12 2l2.5 5.5L20 10l-5.5 2.5L12 18l-2.5-5.5L4 10l5.5-2.5L12 2z'
  };
  function svgIcon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + (ICONS[name] || '') + '"/></svg>';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var Q_ALL = DATA.english.questions;
  var Q_MAP = {};
  for (var qi = 0; qi < Q_ALL.length; qi++) Q_MAP[Q_ALL[qi].id] = Q_ALL[qi];

  var GEAR_MAP = {};
  for (var ge = 0; ge < PROG.equipment_catalog.length; ge++) {
    GEAR_MAP[PROG.equipment_catalog[ge].id] = PROG.equipment_catalog[ge];
  }

  var uidCounter = 1;
  function makeCardUid(prefix) {
    return (prefix || 'dk') + '_' + (uidCounter++) + '_' + Math.floor(Math.random() * 999);
  }
  function normalizeCardInst(item, prefix) {
    if (typeof item === 'string') {
      var up = item.length > 1 && item.charAt(item.length - 1) === '+';
      var cid = up ? item.slice(0, -1) : item;
      return { uid: makeCardUid(prefix), id: cid, upgraded: up, enchant: null };
    }
    if (item && typeof item === 'object' && item.id) {
      return {
        uid: item.uid || makeCardUid(prefix),
        id: item.id,
        upgraded: !!item.upgraded,
        enchant: item.enchant || null
      };
    }
    return null;
  }
  function normalizeDeckList(list, roleId) {
    var src = (Array.isArray(list) && list.length) ? list : (DATA.combat.roles[roleId] || DATA.combat.roles.lantern).deck;
    var out = [];
    for (var i = 0; i < src.length; i++) {
      var inst = normalizeCardInst(src[i], roleId || 'dk');
      if (inst && combat.getCard(inst.id)) out.push(inst);
    }
    return out;
  }
  function defaultDeckFor(roleId) {
    return normalizeDeckList((DATA.combat.roles[roleId] || DATA.combat.roles.lantern).deck, roleId);
  }

  function freshSave() {
    return {
      v: 3,
      started: false,
      onboardingDone: false,
      night: 1,
      hero: 'lantern',
      signer: 'lantern',
      zone: 'street',
      lane: 'main',
      x: 888,
      dir: 1,
      timeOfDay: 'night',
      indoorWorkshop: false,
      atClockBack: false,
      deepCorridor: false,
      hp: 72,
      tier: 'L1',
      mute: false,
      prologueDone: false,
      signed: false,
      systems: { worldMap: false, equip: false, gacha: false },
      unlockedZones: { hall: true, street: true, corridor: false, vault: false, bridge: false, bookbinder: false },
      visitedZones: { hall: true, street: true },
      discoveredSecrets: {},
      openedChests: {},
      defeatedRoaming: {},
      defeatedFears: {},
      level: 1,
      xp: 0,
      shards: 200,
      freeStatPts: 3,
      vocabBonusPtsGranted: 0,
      allocatedStats: { atk: 0, def: 0, vit: 0, spd: 0, lck: 0 },
      ownedGear: ['cloak_short', 'tool_brass_lamp', 'mark_linen'],
      equippedGear: { cloak: 'cloak_short', tool: 'tool_brass_lamp', bookmark: 'mark_linen', relic: '' },
      oils: ['oil_amber_spark', 'oil_star_shield', null],
      ancientBlessings: [],
      ownedGachaCards: [],
      customDecks: {
        lantern: defaultDeckFor('lantern'),
        painter: defaultDeckFor('painter'),
        clockmaker: defaultDeckFor('clockmaker')
      },
      wordForge: wordForge.createInitialState(null),
      cartChoice: '', reachedDesk: false, noteRead: false, cabinetAligned: false, paperPierWatched: false,
      campTempCards: [], mothCleared: false, sentryCleared: false, night1Clears: 0, bookDelivered: false, whaleDelivered: false,
      pipeJoint: 0, bellUnlocked: false, ledgersBlotted: false, puppetCleared: false, night2Cleared: false, forgottenState: false,
      ribbonEvidenceFound: false, corridorPinholeSeen: false, clockClothPulled: false, secretRouteUnlocked: false,
      formerCleared: false, finalDeliveries: { bookstall: false, workshop: false, bookbinder: false }, hiddenEndingDone: false,
      collections: [],
      vocab: {},
      sealedBoxes: {
        box_hidden_vault_01: { status: 'locked', carried: false, qids: [] },
        box_corridor_alcove_02: { status: 'locked', carried: false, qids: [] },
        box_bridge_atelier_03: { status: 'locked', carried: false, qids: [] }
      }
    };
  }

  function loadSave() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return freshSave();
      var parsed = JSON.parse(raw);
      if (!parsed || (parsed.v !== 2 && parsed.v !== 3)) return freshSave();
      var migrated = parsed.v === 2 ? combat.migrateSaveData(parsed) : parsed;
      var base = freshSave();
      var keys = Object.keys(base);
      for (var i = 0; i < keys.length; i++) {
        if (migrated[keys[i]] !== undefined) base[keys[i]] = migrated[keys[i]];
      }
      base.v = 3;
      base.allocatedStats = combat.migrateSaveStats(base.allocatedStats);
      base.customDecks = {
        lantern: normalizeDeckList(base.customDecks && base.customDecks.lantern, 'lantern'),
        painter: normalizeDeckList(base.customDecks && base.customDecks.painter, 'painter'),
        clockmaker: normalizeDeckList(base.customDecks && base.customDecks.clockmaker, 'clockmaker')
      };
      base.oils = Array.isArray(base.oils) ? [base.oils[0] || null, base.oils[1] || null, base.oils[2] || null] : ['oil_amber_spark', 'oil_star_shield', null];
      base.ancientBlessings = Array.isArray(base.ancientBlessings) ? base.ancientBlessings.slice() : [];
      base.wordForge = wordForge.createInitialState(migrated.wordForge || null);
      if (!base.visitedZones || typeof base.visitedZones !== 'object') base.visitedZones = { hall: true, street: true };
      base.visitedZones[base.zone || 'street'] = true;
      var synced = wordForge.syncMasterySeals(base.wordForge, base.vocab, base.night);
      if (synced && synced.ok) base.wordForge = synced.state;
      return base;
    } catch (e) { return freshSave(); }
  }

  var S = loadSave();
  function persist() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(S)); } catch (e) {} }

  function currentSubStage() {
    if (S.zone === 'corridor' && S.deepCorridor) return 'deep';
    if (S.zone === 'bridge' && S.indoorWorkshop) return 'indoor';
    if (S.zone === 'bookbinder' && S.atClockBack) return 'clockBack';
    return 'main';
  }
  function getCompanions() {
    return ROLES.filter(function (r) { return r !== S.hero; });
  }
  function isWearingCloak() {
    return S.equippedGear.cloak && S.equippedGear.cloak !== 'cloak_short';
  }
  function getEquippedList() {
    var slots = ['cloak', 'tool', 'bookmark', 'relic'];
    var list = [];
    for (var i = 0; i < slots.length; i++) {
      var gid = S.equippedGear[slots[i]];
      if (gid && GEAR_MAP[gid]) list.push(GEAR_MAP[gid]);
    }
    return list;
  }

  // === 核心通用五维衍生计算（委托 combat_engine_v3） ===
  function computeTotalStats() {
    var eqList = getEquippedList();
    var derived = combat.computeDerivedStats(S.allocatedStats, {
      roleId: S.hero,
      includeRoleBase: true,
      progression: PROG,
      equipmentList: eqList
    });
    derived.equipmentList = eqList;
    return derived;
  }

  function addOilToBelt(oilId, label) {
    if (!oilId || !combat.getOil(oilId)) return false;
    for (var i = 0; i < 3; i++) {
      if (!S.oils[i]) {
        S.oils[i] = oilId;
        persist();
        toast('灵油已装入腰带槽 ' + (i + 1) + '：「' + (label || combat.getOil(oilId).name) + '」', 2800);
        return true;
      }
    }
    S.shards += 45;
    persist();
    toast('灵油腰带已满，「' + (label || combat.getOil(oilId).name) + '」折算为 ✦45 星页残卷', 2800);
    return false;
  }

  function grantReward(xpAdd, shardsAdd, gearId) {
    var calc = computeTotalStats();
    var mult = 1 + (calc.stats.lck || 0) * 0.08;
    var realShards = Math.round((shardsAdd || 0) * mult);
    S.shards += realShards;
    S.xp += (xpAdd || 0);
    var leveled = false;
    while (S.xp >= S.level * 100) {
      S.xp -= S.level * 100;
      S.level++;
      S.freeStatPts += 3;
      leveled = true;
    }
    var newGear = '';
    if (gearId && GEAR_MAP[gearId] && S.ownedGear.indexOf(gearId) < 0) {
      S.ownedGear.push(gearId);
      newGear = GEAR_MAP[gearId].name;
    }
    var mastered = 0, vk = Object.keys(S.vocab);
    for (var i = 0; i < vk.length; i++) if (S.vocab[vk[i]].status === 'mastered') mastered++;
    var shouldGrant = Math.floor(mastered / 5);
    if (shouldGrant > S.vocabBonusPtsGranted) {
      var diff = shouldGrant - S.vocabBonusPtsGranted;
      S.vocabBonusPtsGranted = shouldGrant;
      S.freeStatPts += diff;
      showUnlock('★ 博学成长：掌握 ' + mastered + ' 个英文词，获 +' + diff + ' 自由属性点！');
    }
    S.hp = Math.min(computeTotalStats().maxHp, S.hp + calc.postBattleHeal);
    persist();
    var parts = [];
    if (realShards > 0) parts.push('星页残卷 +' + realShards);
    if (leveled) parts.push('升至 Lv.' + S.level + '（属性点 +3）');
    if (newGear) parts.push('获得装备「' + newGear + '」');
    if (parts.length) toast(parts.join(' · '), 3200);
  }

  var areaTimer = 0;
  function hideAreaBanner() {
    clearTimeout(areaTimer);
    if (areaEl) areaEl.classList.remove('on');
  }
  function showAreaBanner(title, sub) {
    if (!areaEl) return;
    clearTimeout(areaTimer);
    areaEl.innerHTML = '<b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '');
    areaEl.classList.add('on');
    areaTimer = setTimeout(function () { areaEl.classList.remove('on'); }, 2300);
  }

  var unlockTimer = 0;
  function showUnlock(text) {
    clearTimeout(unlockTimer);
    hideAreaBanner();
    unlockEl.textContent = text;
    unlockEl.classList.add('on');
    audio.sfx('chime');
    unlockTimer = setTimeout(function () { unlockEl.classList.remove('on'); }, 3600);
  }

  function unlockSystem(key, label) {
    if (S.systems[key]) return;
    S.systems[key] = true;
    persist();
    showUnlock('★ 新系统解锁：' + label);
  }

  // === 《另一个伊甸》三人小队跟随与可见巡逻 / FEAR 生态 ===
  var partyTrain = NaturalNav.createPartyTrain(DATA.mapV2, {
    zoneId: S.zone,
    subStage: currentSubStage(),
    startX: S.x,
    startLane: S.lane || 'main',
    startDir: S.dir || 1,
    leaderRole: S.hero,
    companions: getCompanions()
  });
  var ecology = null;
  function rebuildEcology() {
    var defeated = {};
    var rk = Object.keys(S.defeatedRoaming || {});
    for (var i = 0; i < rk.length; i++) if (S.defeatedRoaming[rk[i]]) defeated[rk[i]] = true;
    var fk = Object.keys(S.defeatedFears || {});
    for (var j = 0; j < fk.length; j++) if (S.defeatedFears[fk[j]]) defeated[fk[j]] = true;
    ecology = NaturalNav.createEncounterEcology(DATA.mapV2, S.zone, currentSubStage(), defeated);
  }
  rebuildEcology();

  var ui = {
    screen: 'cover',
    modal: '',
    gachaTab: 'pull',
    gachaResults: [],
    selectedSealSchool: 'swift',
    charPick: S.hero,
    guidePage: 0,
    cutscene: null,
    dialogue: null,
    battle: null,
    battleContext: null,
    targetIdx: 0,
    heroTrailPct: 100,
    enemyTrailPcts: [100, 100, 100],
    battleDealAnim: false,
    deckPeekOpen: false,
    pileViewTab: 'draw',
    enemyActing: false,
    hoverSlot: -1,
    scryDiscard: {},
    pendingBlessings: null,
    smithState: { cardIdx: -1, ticket: '', question: null, feedback: null, fallbackTicket: '', fallbackOpts: null },
    bestiaryCat: 'ALL',
    bestiaryPick: 'ink_moth',
    exam: null,
    puzzle: null,
    vocabTier: 'ALL',
    vocabStatus: 'ALL',
    vocabPick: Q_ALL[0].id,
    nearEntity: null,
    entities: [],
    roamingActors: [],
    walkTargetX: null,
    screenToWorldX: null,
    laneTrans: null,
    edgeCooldown: 0.4,
    roamCooldown: 1.0,
    lastMinimapAt: 0,
    lastMinimapX: -999,
    lastMinimapLane: '',
    suppressClickUntil: 0,
    camX: 0,
    t: 0,
    speed: 0,
    joyAxis: 0,
    joyMode: 'idle',
    keys: {},
    doubleTapSprint: false,
    moveHoldSec: 0,
    sprinting: false,
    lastTap: { dir: 0, at: 0 },
    stepTimer: 0
  };

  var toastTimer = 0;
  function toast(msg, ms) {
    clearTimeout(toastTimer);
    toastEl.classList.toggle('low', !!ui.modal);
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, ms || 2500);
  }

  function wrongVocabCount() {
    var n = 0, ks = Object.keys(S.vocab);
    for (var i = 0; i < ks.length; i++) if (S.vocab[ks[i]].status === 'wrong') n++;
    return n;
  }

  function currentQuestZone() {
    if (!S.signed) return 'street';
    if (S.night === 1 && S.night1Clears === 0) return 'corridor';
    if (S.night === 2 && !S.night2Cleared) return 'bridge';
    if (!S.formerCleared) return 'bookbinder';
    return 'street';
  }

  function currentQuestText() {
    if (!S.signed) return '前往左侧旧书摊，回应捧书的孩子并签下续借条';
    if (!S.systems.equip) return '进入钟楼旧书长廊击退墨蚀蛾，解锁【装备与通用属性】';
    if (S.night === 1 && S.night1Clears === 0) return '探索旧书长廊（留意书架隐藏裂缝）并决战余烬守书者';
    if (S.night === 1) return '试穿折星披风/抽卡附魔，或步入余烬桥头开启第二夜';
    if (S.night === 2 && !S.bellUnlocked) return '第二夜：余烬桥头铜管敲响「两短一长」（可从桥下暗路绕行FEAR）';
    if (S.night === 2 && !S.ledgersBlotted) return '第二夜：在工坊内对齐三本公簿、压下吸墨纸划名';
    if (S.night === 2 && !S.night2Cleared) return '第二夜：钟楼迎战噬页钟兽与护卫残页，完成普通结局';
    if (!S.ribbonEvidenceFound) return '第三夜：前往街尾装订铺查看三根带子与职业专属证据';
    if (!S.formerCleared) return '第三夜：绕行钟盘背面直面上一任守灯人，取回公簿末页';
    if (!S.hiddenEndingDone) return '终章：将三联末页依次送还旧书摊、余烬工坊与装订铺';
    return '第一卷《守灯人的夜班》全结局达成 · 自由挑战FEAR/附魔/150词';
  }

  // === 四步开场流程 ===
  function startNewPlayerOnboarding() {
    var b1 = DATA.night1.prologue_shots;
    var shots = [
      {
        title: '开场序幕 · 镜一：关门落书', bg: 'return_slot', scene: 'drop_book', zoom: 1.07,
        lines: [
          { speaker: '老馆员', face: 'lampmaker', expr: 0, text: '「' + b1[0].lines[0].text + '」\n午夜的雨雾刚刚封住青石街，窄木板横在还书口上，板后却轻轻响了两声。' },
          { speaker: '旁白', face: '', text: '木板轻颤两次，一本缺了最后一页、书背短了一截的蓝皮书滑落出来，稳稳停在地板中央的黄铜罗盘上。' }
        ],
        cta: '伸手接住蓝皮书'
      },
      {
        title: '开场序幕 · 镜二：雾灯下的三人', bg: 'hall_night', scene: 'trio_hall', zoom: 1.05,
        lines: [
          { speaker: '提灯人 · 凌霜', face: 'lantern', expr: 0, text: '「' + b1[1].lines[0].text + '」' },
          { speaker: '绘卷师 · 墨青', face: 'painter', expr: 0, text: '「' + b1[1].lines[1].text + '」' },
          { speaker: '时计师 · 溯针', face: 'clockmaker', expr: 0, text: '「' + b1[1].lines[2].text + '」' },
          { speaker: '老馆员', face: 'lampmaker', expr: 1, text: '「' + b1[1].lines[3].text + '」' }
        ],
        cta: '选择你的守夜人'
      }
    ];
    openCutscene('序幕 · 中间那个位置', shots, function () {
      ui.charPick = S.hero;
      ui.screen = 'char_select';
      renderAll();
    });
  }

  function finishCharSelectAndShowGuide() {
    S.hero = ui.charPick;
    S.signer = ui.charPick;
    S.hp = computeTotalStats().maxHp;
    persist();
    ui.guidePage = 0;
    ui.screen = 'handbook';
    audio.sfx('turn');
    renderAll();
  }

  function finishGuideAndEnterStreet() {
    var b1 = DATA.night1.prologue_shots;
    openCutscene('序幕 · 踏入雾灯长街', [
      {
        title: '镜三 · 同伴让路', bg: 'night', scene: 'step_aside', zoom: 1.05,
        lines: [{ speaker: '同伴', face: 'painter', expr: 0, text: '「' + b1[2].lines[0].text + '」「' + b1[2].lines[1].text + '」\n两位同伴收摊时各往外挪了半步，把中间最干燥的一块青石砖留给了你。' }],
        cta: '走过中间那块砖'
      },
      {
        title: '镜四 · 借书与续借条', bg: 'night', scene: 'child_slip', zoom: 1.08,
        lines: [
          { speaker: '捧书的孩子', face: 'kid', expr: 1, text: '「' + b1[3].lines[0].text + '」\n孩子小跑着追上来，拇指刚好盖住续借条上的归还日期。' },
          { speaker: '捧书的孩子', face: 'kid', expr: 0, text: '「' + b1[3].lines[1].text + '」' }
        ],
        cta: '正式开始第一夜'
      }
    ], function () {
      S.started = true; S.prologueDone = true; S.onboardingDone = true;
      persist();
      travelTo('street', 888, { lane: 'main' });
      toast('拖动左下角摇杆或点击地面行走 · 两位同伴已结队跟随！', 3400);
    });
  }

  function buildZoneEntities() {
    var list = [];
    var sub = currentSubStage();
    if (S.zone === 'hall') {
      list.push({ id: 'hall_keeper', x: 460, label: '老馆员 · 夜班公簿', sprite: 'lampmaker', kind: 'npc' });
      if (S.systems.gacha) list.push({ id: 'hall_gacha', x: 770, label: '雾灯牌匣 · 抽卡与真言附魔', sprite: 'box', kind: 'clue' });
      list.push({ id: 'hall_bookshelf', x: 1120, label: '馆藏英文单词书架 (150词)', sprite: 'glow', kind: 'clue' });
      list.push({ id: 'to_street_from_hall', x: 1580, label: '推门前往 · 雾灯长街 →', sprite: 'glow', kind: 'portal' });
    } else if (S.zone === 'street') {
      list.push({ id: 'to_hall', x: 140, label: '← 进入 · 夜班大厅', sprite: 'glow', kind: 'portal' });
      list.push({ id: 'street_child', x: 268, label: S.hiddenEndingDone ? '孩子 · 第八码头' : (S.forgottenState && !S.formerCleared ? '孩子 · 暖灯纸条' : '旧书摊 · 捧书的孩子'), sprite: 'kid', clip: S.signed ? 'answer' : 'idle', kind: 'npc', isQuest: !S.signed });
      list.push({ id: 'street_vendor', x: 498, label: '旧书摊摊主', sprite: 'vendor', kind: 'npc' });
      list.push({ id: 'to_corridor', x: 888, label: S.signed ? '钟楼石阶 · 旧书长廊 ↑' : '钟楼正门（先去旧书摊）', sprite: 'glow', kind: 'portal', isQuest: S.signed && S.night1Clears === 0 });
      list.push({ id: 'street_lamplighter', x: 1246, label: '修灯匠 · 雾灯架', sprite: 'lampmaker', kind: 'npc' });
      list.push({ id: 'to_bridge', x: 1448, label: '河岸石阶 · 余烬桥头 ↑', sprite: 'glow', kind: 'portal', isQuest: S.night1Clears > 0 && !S.night2Cleared });
      list.push({ id: 'to_bookbinder', x: 1625, label: '街尾 · 装订铺与钟盘 →', sprite: 'glow', kind: 'portal', isQuest: S.night2Cleared && !S.formerCleared });
    } else if (S.zone === 'corridor') {
      if (S.deepCorridor) {
        list.push({ id: 'exit_corridor_deep', x: 185, label: '← 返回 · 旧书长廊前段', sprite: 'glow', kind: 'portal' });
        list.push({ id: 'battle_moth', x: 425, label: S.mothCleared ? '长廊墨蚀蛾（再战）' : '遭遇 · 长廊墨蚀蛾', sprite: 'moth', kind: 'npc', isQuest: !S.mothCleared });
        list.push({ id: 'box_corridor_alcove_02', x: 705, label: '壁龛 · 英文封印箱（L2）', sprite: 'box', kind: 'clue' });
        list.push({ id: 'battle_sentry', x: 985, label: S.sentryCleared ? '长廊巡逻小队（再战）' : '1v2 遭遇 · 长廊巡逻小队', sprite: 'paper_sentry', kind: 'npc' });
        list.push({ id: 'corridor_camp', x: 1205, label: '阅览桌营地 · 休整/精读锻造+', sprite: 'glow', kind: 'npc' });
        list.push({ id: 'corridor_boss_gate', x: 1415, label: '登钟楼 · 守书者与护卫残页 ↑', sprite: 'glow', kind: 'portal', isQuest: S.mothCleared && S.night1Clears === 0 });
      } else {
        list.push({ id: 'to_street_from_corridor', x: 185, label: '← 返回 · 雾灯长街', sprite: 'glow', kind: 'portal' });
        list.push({ id: 'clue_whale_bed', x: 340, label: S.reachedDesk ? '左窗 · 折返看大人鞋' : '左窗 · 鲸背上的床', sprite: 'glow', kind: 'clue' });
        list.push({ id: 'corridor_cart', x: 635, label: S.cartChoice ? '还书车（' + (S.cartChoice === 'book' ? '已送书' : '已开闸') + '）' : '双轨还书车 · 抉择', sprite: 'cart', kind: 'npc' });
        if (S.night === 3 || S.night2Cleared) list.push({ id: 'clue_pinhole_receipt', x: 810, label: '车底旧回执 · 三枚针孔', sprite: 'glow', kind: 'clue' });
        list.push({ id: 'clue_mother_note', x: 1005, label: S.noteRead ? '右架凹处 · 母亲笔迹（已读）' : '右架凹处 · 看笔迹', sprite: 'glow', kind: 'clue' });
        list.push({ id: 'corridor_cabinet', x: 1215, label: S.cabinetAligned ? '进入 · 隐藏书库 ↑' : '漏光矮柜 · 错开的帆', sprite: 'glow', kind: S.cabinetAligned ? 'portal' : 'clue' });
        list.push({ id: 'enter_corridor_deep', x: 1420, label: '深入 · 长廊深处与钟楼 →', sprite: 'glow', kind: 'portal', isQuest: S.night1Clears === 0 });
      }
    } else if (S.zone === 'vault') {
      list.push({ id: 'to_corridor_from_vault', x: 210, label: '← 返回 · 旧书长廊', sprite: 'glow', kind: 'portal' });
      list.push({ id: 'vault_paper_pier', x: 750, label: '拉蓝色纸签 · 七盏灯与纸码头', sprite: 'glow', kind: 'clue' });
      list.push({ id: 'battle_vault_ambush', x: 1020, label: '1v3 试炼 · 暗室三影伏击', sprite: 'fog_wisp', kind: 'npc' });
      list.push({ id: 'box_hidden_vault_01', x: 1320, label: '隐藏书库 · 英文封印箱', sprite: 'box', kind: 'clue' });
    } else if (S.zone === 'bridge') {
      if (S.indoorWorkshop) {
        list.push({ id: 'exit_workshop_indoor', x: 210, label: '← 走出 · 余烬桥头', sprite: 'glow', kind: 'portal' });
        list.push({ id: 'workshop_fitting', x: 395, label: '试衣灯圈 · 装备与五维加点', sprite: 'glow', kind: 'npc' });
        list.push({ id: 'workshop_apprentice', x: 960, label: '修灯匠学徒 · 两碗热汤', sprite: 'apprentice', kind: 'npc' });
        list.push({ id: 'workshop_blotting', x: 1320, label: S.ledgersBlotted ? '三本夜班公簿（已划名）' : '灯下夜班单 · 三本公簿划名', sprite: 'glow', kind: 'clue', isQuest: !S.ledgersBlotted });
      } else {
        list.push({ id: 'to_street_from_bridge', x: 185, label: '← 返回 · 雾灯长街', sprite: 'glow', kind: 'portal' });
        list.push({ id: 'bridge_pipe_puzzle', x: 480, label: S.bellUnlocked ? '铜管门铃（已通）' : '桥头铜管 · 两短一长解谜', sprite: 'glow', kind: 'clue', isQuest: !S.bellUnlocked });
        list.push({ id: 'enter_workshop_indoor', x: 760, label: '推门进入 · 余烬工坊内部 ↑', sprite: 'glow', kind: 'portal' });
        list.push({ id: 'box_bridge_atelier_03', x: 1245, label: '桥头余烬箱 · 英文封印箱（L3）', sprite: 'box', kind: 'clue' });
        list.push({ id: 'battle_page_beast', x: 1415, label: '第二夜钟楼 · 噬页钟兽 Boss ↑', sprite: 'glow', kind: 'portal', isQuest: S.ledgersBlotted && !S.night2Cleared });
      }
    } else if (S.zone === 'bookbinder') {
      if (S.atClockBack) {
        list.push({ id: 'exit_clock_back', x: 210, label: '← 返回 · 街尾装订铺', sprite: 'glow', kind: 'portal' });
        list.push({ id: 'clock_dust_cloth', x: 640, label: S.clockClothPulled ? '旧护布残页（已查）' : '用第三根带子拉下旧护布', sprite: 'glow', kind: 'clue', isQuest: !S.clockClothPulled });
        list.push({ id: 'former_keeper_encounter', x: 1365, label: S.formerCleared ? '上一任守灯人（重看）' : '门槛前的铜灯 · 上一任守灯人', sprite: 'glow', kind: 'npc', isQuest: S.clockClothPulled && !S.formerCleared });
      } else {
        list.push({ id: 'to_street_from_bookbinder', x: 185, label: '← 返回 · 雾灯长街', sprite: 'glow', kind: 'portal' });
        list.push({ id: 'bookbinder_family', x: 580, label: '装订铺祖母与孙女 · 三根带子', sprite: 'glow', kind: 'npc', isQuest: !S.ribbonEvidenceFound });
        if (S.formerCleared && !S.finalDeliveries.bookbinder) list.push({ id: 'deliver_bookbinder_slip', x: 920, label: '系回第三联末页 · 装订铺', sprite: 'glow', kind: 'clue', isQuest: true });
        list.push({ id: 'enter_clock_back', x: 1360, label: '绕行钟楼背面 · 巨型钟盘 ↑', sprite: 'glow', kind: 'portal', isQuest: S.ribbonEvidenceFound && !S.formerCleared });
      }
    }

    // 注入《另一个伊甸》环境叙事隐藏暗路入口/出口（main 与 back 层成对映射）
    var secrets = NaturalNav.getStageSecretPaths(DATA.mapV2, S.zone, sub);
    for (var si = 0; si < secrets.length; si++) {
      var sp = secrets[si];
      list.push({
        id: 'sec_en_' + sp.id, x: sp.entryX, lane: sp.fromLane, sprite: 'glow',
        secretCue: sp.cue, secretPathId: sp.id, targetLane: sp.toLane, kind: 'secret',
        label: '暗道 · ' + sp.title + '（潜入后景）'
      });
      list.push({
        id: 'sec_ex_' + sp.id, x: sp.exitX, lane: sp.fromLane, sprite: 'glow',
        secretCue: sp.cue, secretPathId: sp.id, targetLane: sp.toLane, kind: 'secret',
        label: '暗道出口 · ' + sp.title + '（潜入后景）'
      });
      list.push({
        id: 'sec_ret_a_' + sp.id, x: sp.entryX, lane: sp.toLane, sprite: 'glow',
        secretCue: sp.cue, secretPathId: sp.id, targetLane: sp.fromLane, kind: 'secret',
        label: '返回主道 ← ' + sp.title
      });
      list.push({
        id: 'sec_ret_b_' + sp.id, x: sp.exitX, lane: sp.toLane, sprite: 'glow',
        secretCue: sp.cue, secretPathId: sp.id, targetLane: sp.fromLane, kind: 'secret',
        label: '返回主道 → ' + sp.title
      });
    }

    // 注入后景暗道专属秘匣
    var zDef = DATA.mapV2.zones[S.zone];
    var chests = (zDef && Array.isArray(zDef.chests)) ? zDef.chests : [];
    for (var ci = 0; ci < chests.length; ci++) {
      var ch = chests[ci];
      if ((ch.subStage || 'main') !== sub) continue;
      if (S.openedChests[ch.id]) continue;
      list.push({
        id: 'chest_' + ch.id, chestData: ch, x: ch.x, lane: ch.lane || 'back',
        sprite: 'box', isSecretChest: true, kind: 'clue', label: ch.label
      });
    }

    for (var li = 0; li < list.length; li++) if (!list[li].lane) list[li].lane = 'main';
    return list;
  }

  var travelSeq = 0;
  function travelTo(zoneId, spawnX, opts) {
    opts = opts || {};
    var seq = ++travelSeq;
    stopMotion();
    fadeEl.classList.add('on');
    audio.sfx('turn');
    setTimeout(function () {
      if (seq !== travelSeq) return;
      S.zone = zoneId;
      S.unlockedZones[zoneId] = true;
      S.visitedZones[zoneId] = true;
      S.indoorWorkshop = !!opts.indoorWorkshop;
      S.atClockBack = !!opts.atClockBack;
      S.deepCorridor = !!opts.deepCorridor;
      S.lane = opts.lane === 'back' ? 'back' : 'main';
      var laneCfg = NaturalNav.getLaneConfig(DATA.mapV2, S.zone, S.lane, currentSubStage());
      var minX = laneCfg ? laneCfg.minX : 120;
      var maxX = laneCfg ? laneCfg.maxX : 1480;
      S.x = typeof spawnX === 'number' ? Math.max(minX, Math.min(maxX, spawnX)) : Math.round((minX + maxX) * 0.5);
      if (typeof opts.dir === 'number') S.dir = opts.dir < 0 ? -1 : 1;
      ui.laneTrans = null;
      ui.edgeCooldown = 0.72;
      ui.roamCooldown = Math.max(ui.roamCooldown, 1.15);
      ui.lastMinimapAt = 0;
      world.resetCamera();
      partyTrain.resetAt(S.zone, S.x, S.lane, S.dir, currentSubStage(), { leaderRole: S.hero, companions: getCompanions() });
      rebuildEcology();
      audio.setMode(world.getZone(zoneId).music);
      ui.screen = 'explore';
      ui.modal = '';
      ui.entities = buildZoneEntities();
      persist();
      renderAll();
      var z = world.getZone(zoneId);
      var areaTitle = S.indoorWorkshop ? '余烬工坊内部' : (S.atClockBack ? '钟盘背面 · 暗路' : (S.zone === 'corridor' && S.deepCorridor ? '旧书长廊 · 深处' : z.name));
      var areaSub = S.indoorWorkshop ? '试衣灯圈 · 装备与三本公簿' : (S.atClockBack ? '第三夜终章 · 前任守灯人的门槛' : (S.zone === 'corridor' && S.deepCorridor ? '墨蚀蛾影 · FEAR 巡卫与钟楼顶层' : z.sub));
      showAreaBanner(areaTitle, areaSub);
      setTimeout(function () { fadeEl.classList.remove('on'); }, 90);
    }, 180);
  }

  function renderPortrait(who, expr) {
    if (!who || who === 'narrator') return '';
    expr = expr || 0;
    var sheet = 'expr_keeper', col = expr % 2, row = expr >= 2 ? 1 : 0;
    if (who === 'kid' || who === 'child') sheet = 'expr_kid';
    else if (who === 'vendor' || who === 'seller') sheet = 'npc_vendor';
    else if (who === 'lampmaker' || who === 'lamplighter' || who === 'keeper') sheet = 'npc_lampmaker';
    else if (who === 'clockmaker') { sheet = 'expr_friends'; col = expr % 2; row = 0; }
    else if (who === 'painter') { sheet = 'expr_friends'; col = expr % 2; row = 1; }
    else if (who === 'grandmother') { sheet = 'portraits_night23'; col = 0; row = 0; }
    else if (who === 'granddaughter') { sheet = 'portraits_night23'; col = 1; row = 0; }
    else if (who === 'former_keeper') { sheet = 'portraits_night23'; col = 0; row = 1; }
    else if (who === 'apprentice') { sheet = 'portraits_night23'; col = 1; row = 1; }
    var img = imgs[sheet];
    if (!img) return '';
    return '<div class="dlg-face"><img alt="" src="' + img.src + '" style="transform:translate3d(' + (col ? '-50%' : '0%') + ',' + (row ? '-50%' : '0%') + ',0)"></div>';
  }

  function openCutscene(title, shots, onFinish) {
    stopMotion();
    hideAreaBanner();
    ui.screen = 'cutscene';
    ui.modal = '';
    ui.cutscene = { title: title, shots: shots, shotIdx: 0, lineIdx: 0, typed: 0, shotAge: 0, onFinish: onFinish };
    renderAll();
  }

  function openDialogue(lines, choices, onDone) {
    stopMotion();
    ui.screen = 'dialogue';
    ui.dialogue = { lines: lines, idx: 0, choices: choices || null, onDone: onDone || null };
    renderAll();
  }

  function openExam(mode, opts) {
    stopMotion();
    hideAreaBanner();
    opts = opts || {};
    var qids = [];
    if (opts.qids && opts.qids.length) qids = opts.qids.slice();
    else {
      var tier = opts.tier || S.tier, need = opts.count || 3;
      var pool = Q_ALL.filter(function (q) { return q.tier === tier; });
      pool.sort(function (a, b) {
        var ra = S.vocab[a.id], rb = S.vocab[b.id];
        var sa = !ra ? 0 : (ra.status === 'wrong' ? 1 : 2 + ra.seen);
        var sb = !rb ? 0 : (rb.status === 'wrong' ? 1 : 2 + rb.seen);
        return sa - sb;
      });
      for (var i = 0; i < Math.min(need, pool.length); i++) qids.push(pool[i].id);
    }
    ui.screen = 'exam';
    ui.modal = '';
    ui.exam = {
      mode: mode, title: opts.title || '钟楼英文书卷',
      sub: opts.sub || '全英文实战练习 · 答对赢取星页残卷与真言火漆印',
      qids: qids, idx: 0, sel: -1, checked: false, rightCount: 0, boxId: opts.boxId || '', onFinish: opts.onFinish || null
    };
    renderAll();
  }

  function syncSealsAndNotify() {
    var res = wordForge.syncMasterySeals(S.wordForge, S.vocab, S.night);
    if (res && res.ok) {
      S.wordForge = res.state;
      if (res.newlyUnlocked && res.newlyUnlocked.length > 0) {
        showUnlock('★ 真言火漆印解锁：' + res.newlyUnlocked[0].sealNameZh + '（可镶嵌至卡牌）');
      }
      persist();
    }
  }

  function recordVocabAnswer(qid, correct) {
    var rec = S.vocab[qid] || { seen: 0, right: 0, wrong: 0, streak: 0, status: 'learning' };
    rec.seen++;
    if (correct) {
      rec.right++; rec.streak++;
      rec.status = rec.streak >= 2 ? 'mastered' : 'learning';
      var calc = computeTotalStats();
      grantReward(15, 25 + calc.perks.quizShardBonus, null);
    } else {
      rec.wrong++; rec.streak = 0; rec.status = 'wrong';
    }
    S.vocab[qid] = rec;
    syncSealsAndNotify();
    persist();
  }

  function recordBestiarySeen(encounterId, defeated) {
    if (!encounterId) return;
    if (wordForge.getBestiaryEntry(encounterId)) {
      S.wordForge = wordForge.recordBestiaryEncounter(S.wordForge, encounterId, !!defeated).state;
    } else if (ui.battle && Array.isArray(ui.battle.enemies)) {
      for (var i = 0; i < ui.battle.enemies.length; i++) {
        var eid = ui.battle.enemies[i].id;
        if (wordForge.getBestiaryEntry(eid)) {
          S.wordForge = wordForge.recordBestiaryEncounter(S.wordForge, eid, !!defeated).state;
        }
      }
    }
  }

  function openBattle(encounterId, ctx) {
    stopMotion();
    hideAreaBanner();
    var calc = computeTotalStats();
    ui.screen = 'combat';
    ui.modal = '';
    ui.hoverSlot = -1;
    ui.targetIdx = 0;
    ui.enemyActing = false;
    ui.deckPeekOpen = false;
    ui.scryDiscard = {};
    ui.pendingBlessings = null;
    ui.battleDealAnim = true;
    ui.battle = combat.startBattle(S.hero, encounterId, calc.perks.cloakBonus, S.campTempCards, S.hp, {
      stats: S.allocatedStats,
      includeRoleBase: true,
      equipmentList: calc.equipmentList,
      maxHp: calc.maxHp,
      customDeck: S.customDecks[S.hero],
      oils: S.oils,
      blessings: S.ancientBlessings
    });
    ui.battleContext = ctx || {};
    ui.heroTrailPct = Math.round(100 * ui.battle.heroHp / ui.battle.heroMaxHp);
    ui.enemyTrailPcts = [100, 100, 100];
    recordBestiarySeen(encounterId, false);
    world.resetBattleFx();
    audio.setMode('combat');
    audio.sfx('open');
    renderAll();
  }

  function openPuzzle(kind) {
    stopMotion();
    hideAreaBanner();
    ui.screen = 'puzzle';
    ui.puzzle = { kind: kind, step: 0, seq: [], wrongPush: false };
    renderAll();
  }

  function openSmithingModal() {
    var deck = S.customDecks[S.hero] || [];
    var firstIdx = -1;
    for (var i = 0; i < deck.length; i++) if (!deck[i].upgraded) { firstIdx = i; break; }
    ui.smithState = { cardIdx: firstIdx, ticket: '', question: null, feedback: null, fallbackTicket: '', fallbackOpts: null };
    ui.screen = 'explore';
    ui.modal = 'smith';
    renderAll();
  }

  function doGachaPull(count) {
    var cost = count === 5 ? 450 : 100;
    if (S.shards < cost) {
      toast('星页残卷不足（需要 ' + cost + '，当前 ' + S.shards + '）！打怪或答英文题可赚取');
      return;
    }
    S.shards -= cost;
    var pool = PROG.gacha_cards;
    var rares = pool.filter(function (c) { return c.rarity === 'rare'; });
    var epics = pool.filter(function (c) { return c.rarity === 'epic'; });
    var legs = pool.filter(function (c) { return c.rarity === 'legendary'; });
    var results = [];
    for (var i = 0; i < count; i++) {
      var r = Math.random(), chosen;
      if (i === 4 && count === 5) chosen = r < 0.32 ? legs[Math.floor(Math.random() * legs.length)] : epics[Math.floor(Math.random() * epics.length)];
      else if (r < 0.14) chosen = legs[Math.floor(Math.random() * legs.length)];
      else if (r < 0.44) chosen = epics[Math.floor(Math.random() * epics.length)];
      else chosen = rares[Math.floor(Math.random() * rares.length)];
      var isNew = S.ownedGachaCards.indexOf(chosen.id) < 0;
      if (isNew) S.ownedGachaCards.push(chosen.id);
      else S.shards += 35;
      results.push({ card: chosen, isNew: isNew });
    }
    ui.gachaResults = results;
    persist();
    audio.sfx(results.some(function (x) { return x.card.rarity === 'legendary'; }) ? 'win' : 'chime');
    renderModal();
    renderHud();
  }

  function startRoamingBattle(trigger) {
    if (!trigger) return;
    openBattle(trigger.encounterId, {
      isFear: !!trigger.isFear,
      roamingId: trigger.encounterId,
      onWin: function () {
        if (ecology) ecology.markDefeated(trigger.encounterId);
        if (trigger.isFear) {
          S.defeatedFears[trigger.encounterId] = true;
          grantReward(175, 320, trigger.encounterId === 'fear_corridor_warden' ? 'mark_doom_ribbon' : 'relic_amber_compass');
          addOilToBelt('oil_doom_ink', '终焉蓝油');
          showUnlock('★ 讨伐 FEAR 强敌成功！' + trigger.name);
        } else {
          S.defeatedRoaming[trigger.encounterId] = true;
          if (trigger.encounterId === 'patrol_bridge_puppet') {
            var firstPup = !S.puppetCleared;
            S.puppetCleared = true;
            grantReward(125, 220, firstPup ? 'relic_copper_fork' : null);
          } else {
            grantReward(85, 130, null);
          }
        }
        S.hp = ui.battle.heroHp;
        ui.roamCooldown = 1.6;
        persist();
        ui.screen = 'explore';
        renderAll();
      }
    });
  }

  function interactEntity(ent) {
    if (!ent) return;
    audio.sfx('click');
    var id = ent.id;

    // 隐藏暗道无缝切换前后纵深层（main ⇄ back）
    if (ent.kind === 'secret' && ent.secretPathId) {
      var spObj = null;
      var sList = NaturalNav.getStageSecretPaths(DATA.mapV2, S.zone, currentSubStage());
      for (var si = 0; si < sList.length; si++) if (sList[si].id === ent.secretPathId) spObj = sList[si];
      var isFirst = !S.discoveredSecrets[ent.secretPathId];
      if (isFirst) {
        S.discoveredSecrets[ent.secretPathId] = true;
        persist();
        if (spObj) showUnlock('★ 发现隐藏路径：' + spObj.title);
      } else {
        audio.sfx('turn');
      }
      ui.laneTrans = { from: S.lane || 'main', to: ent.targetLane || 'back', u: 0 };
      ui.walkTargetX = null;
      return;
    }

    // 后景暗道秘匣
    if (ent.chestData) {
      var ch = ent.chestData;
      S.openedChests[ch.id] = true;
      grantReward(55, 110, ch.rewardId === 'enchant_bookmark_rare' ? 'mark_doom_ribbon' : null);
      if (SECRET_REWARD_OIL[ch.rewardId]) addOilToBelt(SECRET_REWARD_OIL[ch.rewardId]);
      if (ch.rewardId === 'star_iron_note' || ch.rewardId === 'enchant_bookmark_rare') {
        S.wordForge.seals.hardened = (S.wordForge.seals.hardened || 0) + 1;
        toast('秘匣赠予：坚韧真言火漆印 +1 & 星页残卷！', 3000);
      }
      persist();
      audio.sfx('win');
      ui.entities = buildZoneEntities();
      renderAll();
      return;
    }

    // 可见巡逻怪与 FEAR 主动接战
    if (ent.isRoaming || ent.isFear) {
      var trig = ecology ? ecology.engageManually(ent.id, { x: S.x, lane: S.lane }) : null;
      if (trig) startRoamingBattle(trig);
      return;
    }

    if (id === 'to_hall') return travelTo('hall', 1560);
    if (id === 'to_street_from_hall') return travelTo('street', 165);
    if (id === 'to_corridor') {
      if (!S.signed && S.night === 1) {
        return openDialogue([{ speaker: '门廊老馆员', face: 'lampmaker', expr: 0, text: '「空着手进钟楼，守书者可不会替你开闸。先往左去旧书摊，看看那孩子手里的续借条吧。」' }]);
      }
      return travelTo('corridor', 190, { deepCorridor: false });
    }
    if (id === 'enter_corridor_deep') return travelTo('corridor', 195, { deepCorridor: true });
    if (id === 'exit_corridor_deep') return travelTo('corridor', 1380, { deepCorridor: false });
    if (id === 'to_street_from_corridor') return travelTo('street', 888);
    if (id === 'to_bridge') return travelTo('bridge', 195, { indoorWorkshop: false });
    if (id === 'to_street_from_bridge') return travelTo('street', 1448);
    if (id === 'enter_workshop_indoor') {
      unlockSystem('equip', '装备系统与通用五维属性点！');
      return travelTo('bridge', 235, { indoorWorkshop: true });
    }
    if (id === 'exit_workshop_indoor') return travelTo('bridge', 760, { indoorWorkshop: false });
    if (id === 'to_bookbinder') return travelTo('bookbinder', 195, { atClockBack: false });
    if (id === 'to_street_from_bookbinder') return travelTo('street', 1600);
    if (id === 'enter_clock_back') return travelTo('bookbinder', 210, { atClockBack: true });
    if (id === 'exit_clock_back') return travelTo('bookbinder', 1320, { atClockBack: false });
    if (id === 'to_corridor_from_vault') return travelTo('corridor', 1215, { deepCorridor: false });

    if (id === 'hall_bookshelf') { ui.modal = 'vocab'; renderAll(); return; }
    if (id === 'hall_gacha') { ui.modal = 'gacha'; ui.gachaTab = 'pull'; renderAll(); return; }
    if (id === 'hall_keeper') {
      return openDialogue([
        { speaker: '老馆员', face: 'lampmaker', expr: 0, text: '「各家把怕忘的事借放在馆里。你赢下的星页残卷能在大厅抽取强卡，掌握 3 个同系英文词还能凝出真言火漆印为卡牌附魔。」' }
      ], [
        { label: '打开双语《雾灯博物图鉴》', act: function () { ui.screen = 'explore'; ui.modal = 'bestiary'; renderAll(); } },
        { label: '重温《入职前置手册》', act: function () { ui.guidePage = 0; ui.screen = 'handbook'; renderAll(); } },
        { label: '打开单词本 (150 词)', act: function () { ui.screen = 'explore'; ui.modal = 'vocab'; renderAll(); } },
        { label: '稍后再来', act: function () { ui.screen = 'explore'; renderAll(); } }
      ]);
    }

    if (id === 'street_child') {
      if (S.formerCleared && !S.finalDeliveries.bookstall) {
        return openDialogue([
          { speaker: '旁白', face: '', text: '你把第一联空白签收纸轻轻夹进蓝皮绘本的第七码头页。' },
          { speaker: '捧书的孩子', face: 'kid', expr: 3, text: '孩子翻开那一页，先认认真真画出一双陪他听故事的大人的鞋。\n「这回我记牢啦！」' }
        ], null, function () { S.finalDeliveries.bookstall = true; persist(); checkHiddenEndingReunion(); });
      }
      if (S.hiddenEndingDone) return openDialogue([{ speaker: '捧书的孩子', face: 'kid', expr: 3, text: '「你怎么才回来？我都编到第八码头了！」' }]);
      if (S.forgottenState && !S.formerCleared) {
        return openDialogue([{ speaker: '捧书的孩子', face: 'kid', expr: 1, text: '孩子把桌上的小灯往外推了一寸，灯下压着纸条「留给讲故事的人」。\n「客人，我也不知道是谁。反正说好了，我在这儿等。」' }]);
      }
      if (!S.signed) {
        return openDialogue([
          { speaker: '捧书的孩子', face: 'kid', expr: 0, text: '「再借一晚行不行？我娘每次念到第七码头就睡着了……今晚换我念给她听。」' },
          { speaker: '捧书的孩子', face: 'kid', expr: 3, text: '「最后一行字掉进还书口了。你进钟楼时，能不能帮我找找那辆蓝白条纹的还书车？」' }
        ], [
          { label: '签下续借条（以当前领队 ' + ROLE_NAMES[S.hero] + ' 启程）', act: function () { signAs(S.hero); } },
          { label: '先在街上转转', act: function () { ui.screen = 'explore'; renderAll(); } }
        ]);
      }
      return openDialogue([{ speaker: '捧书的孩子', face: 'kid', expr: 3, text: S.night1Clears > 0 ? '「蓝皮书和纸鲸都在这儿啦！嘘，她睡着了，我正好可以往下编！」' : '「续借条签好啦！往右走进入钟楼的旧书长廊吧！」' }]);
    }

    if (id === 'street_vendor') return openDialogue([{ speaker: '旧书摊摊主', face: 'vendor', expr: 0, text: '「蓝布皮，白针脚。摊布后那道窄巷石阶通向二楼露台，雾夜里常有好东西。」' }]);
    if (id === 'street_lamplighter') return openDialogue([{ speaker: '修灯匠', face: 'lampmaker', expr: 0, text: '「我徒弟听见敲门就往汤里下葱，后来教我敲『两短一长』——过余烬拱桥时留神桥面上的 FEAR 傀儡，顺桥西麻绳还能从桥洞下面绕过去！」' }]);

    if (id === 'clue_whale_bed') {
      return openDialogue([{ speaker: '旧书长廊 · 左窗', face: '', text: S.reachedDesk ? '从阅览桌折返过来，月光恰好落到床底——一双大人的鞋，一只摆得端端正正，另一只横着给小拖鞋腾了位置。' : '窗上的小鲸驮着一张床，床头歪着盏灯。走到尽头阅览桌再折返看看。' }]);
    }
    if (id === 'corridor_cart') {
      return openDialogue([{ speaker: '双轨还书车', face: '', text: '蓝皮书躺在还书车里，夹着半只纸鲸。车只能推一回。' }], [
        { label: '送书回旧书摊（蓝皮书路线）', act: function () { S.cartChoice = 'book'; persist(); ui.entities = buildZoneEntities(); ui.screen = 'explore'; toast('还书车已沿蓝白条纹滑向旧书摊'); renderAll(); } },
        { label: '压板开近闸（纸鲸路线）', act: function () { S.cartChoice = 'whale'; persist(); ui.entities = buildZoneEntities(); ui.screen = 'explore'; toast('车轮压住铜板，近门小闸缓缓抬起'); renderAll(); } },
        { label: '先继续观察', act: function () { ui.screen = 'explore'; renderAll(); } }
      ]);
    }
    if (id === 'clue_mother_note') {
      return openDialogue([{ speaker: '右架凹处 · 母亲的笔迹', face: '', text: '木纹里嵌着铅笔字：「第七码头，记得闭眼。他往下编的那段，比书上好听。」\n底下的波浪一直画向尽头的阅览桌。' }], null, function () { S.noteRead = true; persist(); ui.entities = buildZoneEntities(); toast('发现线索：母亲的笔迹'); });
    }
    if (id === 'clue_pinhole_receipt') {
      return openDialogue([{ speaker: '旧书长廊 · 车底旧回执', face: '', text: '三枚细小针孔围着空白，迎光透出「留底」。' }], null, function () { S.corridorPinholeSeen = true; if (S.clockClothPulled) S.secretRouteUnlocked = true; persist(); toast('发现第三夜线索：车底针孔底联'); });
    }
    if (id === 'corridor_cabinet') { if (S.cabinetAligned) return travelTo('vault', 260); return openPuzzle('cabinet'); }
    if (id === 'corridor_camp') {
      S.reachedDesk = true; persist();
      var calcC = computeTotalStats();
      return openDialogue([{ speaker: '阅览桌营地', face: '', text: '月光穿过哥特长窗。你可以休整回血、补充灵油，或是挑战 1 道英文阅读题免费将任意卡牌锻造升级为「+」！' }], [
        { label: '📖 书卷精读锻造（答对英文题免费升+）', act: function () { openSmithingModal(); } },
        { label: '温热的借书证（生命回满 ' + calcC.maxHp + '）', act: function () { S.hp = calcC.maxHp; persist(); ui.screen = 'explore'; toast('生命已回满'); renderAll(); } },
        { label: '带临时牌「余火终章」并补一瓶琥珀火油', act: function () { S.campTempCards = ['last_spark']; addOilToBelt('oil_amber_spark'); ui.screen = 'explore'; renderAll(); } },
        { label: '带临时牌「镜页反照」', act: function () { S.campTempCards = ['mirror_page']; persist(); ui.screen = 'explore'; toast('已携带「镜页反照」'); renderAll(); } }
      ]);
    }
    if (id === 'vault_paper_pier') {
      return openCutscene('隐藏书库 · 七盏灯往水里走', [{ title: '纸码头浮现', bg: 'hidden_vault_pier', scene: 'paper_pier', zoom: 1.07, lines: [{ speaker: '旁白', face: '', text: '拉动蓝色纸签，小鲸停在纸浪中央，七盏暖金小灯与整座木码头悠悠朝它漂来。\n「小鲸游累了。今天，换码头来接它。」' }], cta: '留在书库' }], function () { S.paperPierWatched = true; persist(); ui.screen = 'explore'; renderAll(); });
    }
    if (id.indexOf('box_') === 0) return triggerSealedBox(id);

    if (id === 'battle_moth') {
      return openBattle('ink_moth', {
        onWin: function () {
          var first = !S.mothCleared;
          S.mothCleared = true; S.hp = ui.battle.heroHp;
          grantReward(65, 120, first ? 'tool_azure_quill' : null);
          if (!S.systems.equip) unlockSystem('equip', '4 槽装备系统与通用五维属性点！');
          ui.entities = buildZoneEntities(); ui.screen = 'explore'; renderAll();
        }
      });
    }
    if (id === 'battle_sentry') {
      return openBattle('corridor_patrol', {
        onWin: function () {
          var first = !S.sentryCleared;
          S.sentryCleared = true; S.hp = ui.battle.heroHp;
          grantReward(120, 210, first ? 'tool_clock_chrono' : null);
          ui.entities = buildZoneEntities(); ui.screen = 'explore'; renderAll();
        }
      });
    }
    if (id === 'battle_vault_ambush') {
      return openBattle('vault_ambush', {
        onWin: function () {
          S.hp = ui.battle.heroHp;
          grantReward(145, 240, null);
          addOilToBelt('oil_crimson_amber', '炽灯战油');
          ui.screen = 'explore'; renderAll();
        }
      });
    }
    if (id === 'corridor_boss_gate') {
      return openBattle('keeper_court', {
        isBoss: true,
        onWin: function () {
          S.hp = ui.battle.heroHp;
          openExam('main', {
            title: '钟楼英文书卷 · 第一夜结算',
            sub: '全英文实战书卷 · 解锁「雾灯牌匣抽卡」与折星披风',
            count: S.night1Clears === 0 ? 3 : 1,
            onFinish: function (rc, tot) {
              var first = S.night1Clears === 0;
              S.night1Clears++;
              if (S.cartChoice === 'whale') S.whaleDelivered = true; else S.bookDelivered = true;
              if (S.night < 2) S.night = 2;
              S.unlockedZones.bridge = true;
              grantReward(140, first ? 450 : 180, 'cloak_starfold');
              if (first) S.equippedGear.cloak = 'cloak_starfold';
              unlockSystem('equip', '4 槽装备系统与通用五维属性点！');
              unlockSystem('gacha', '雾灯牌匣抽卡与真言附魔台（赠 450 残卷！）');
              persist();
              openDialogue([
                { speaker: '第一夜回执 · 三枚针孔', face: 'kid', expr: 3, text: '英文书卷答对 ' + rc + '/' + tot + ' 题！已穿戴「折星披风」并解锁【雾灯牌匣抽卡与真言附魔】！\n右上角可随时打开「抽卡」与「图鉴」，或前往余烬桥头开启第二夜。' }
              ], null, function () { travelTo('street', 1420); });
            }
          });
        }
      });
    }

    if (id === 'bridge_pipe_puzzle') return openPuzzle('bell');
    if (id === 'workshop_fitting') { unlockSystem('equip', '装备与五维加点'); ui.modal = 'party'; renderAll(); return; }
    if (id === 'workshop_apprentice') {
      if (S.formerCleared && !S.finalDeliveries.workshop) {
        return openDialogue([{ speaker: '修灯匠学徒', face: 'apprentice', expr: 0, text: '你轻敲两短音，门内补完长音！学徒蘸着灯油在第二联点下两短一长的记号。' }], null, function () { S.finalDeliveries.workshop = true; persist(); checkHiddenEndingReunion(); });
      }
      return openDialogue([{ speaker: '修灯匠学徒', face: 'apprentice', expr: 0, text: S.forgottenState ? '「头一回来吧？名字写这儿就行！」' : '「师傅总说我听见敲门就下葱，所以约定了两短一长！旁边的试衣灯圈能免费洗点和穿戴 4 槽装备。」' }]);
    }
    if (id === 'workshop_blotting') return openPuzzle('blotting');
    if (id === 'battle_puppet') {
      return openBattle('twin_puppets', {
        onWin: function () {
          var first = !S.puppetCleared;
          S.puppetCleared = true; S.hp = ui.battle.heroHp;
          grantReward(125, 220, first ? 'relic_copper_fork' : null);
          ui.entities = buildZoneEntities(); ui.screen = 'explore'; renderAll();
        }
      });
    }
    if (id === 'battle_page_beast') {
      return openBattle('clock_sanctum', {
        isBoss: true,
        onWin: function () {
          S.hp = ui.battle.heroHp;
          openExam('main', {
            title: '第二夜钟楼书卷 · 噬页钟兽结算',
            sub: '交卷后完成第二夜《第一次来的客人》，获传说披风「星海引路袍」',
            count: 3,
            onFinish: function (rc, tot) {
              S.night2Cleared = true;
              if (S.ledgersBlotted) S.forgottenState = true;
              if (S.night < 3) S.night = 3;
              S.unlockedZones.bookbinder = true;
              grantReward(180, 450, 'cloak_tide_legend');
              persist();
              openCutscene('普通结局 · 第一次来的客人', [{ title: '夜班归档', bg: 'workshop_interior', zoom: 1.05, lines: [{ speaker: '修灯匠学徒', face: 'apprentice', expr: 0, text: '「头一回来吧？名字写这儿就行。」两位同伴替陌生人各让半步，街尾装订铺窗前多出第三根旧带子。（答对 ' + rc + '/' + tot + ' 题，获传说披风「星海引路袍」！）' }], cta: '前往街尾装订铺' }], function () { travelTo('street', 1560); });
            }
          });
        }
      });
    }
    if (id === 'bookbinder_family') {
      var ev = DATA.night3.acts[0].role_evidence[S.hero];
      return openDialogue([
        { speaker: '装订铺孙女', face: 'granddaughter', expr: 0, text: '「祖母拴了三根带子，这根总打不成结——您帮我试试它原来系在哪儿？」' },
        { speaker: ROLE_NAMES[S.hero], face: S.hero, expr: 0, text: ev.clue + '\n' + ev.line }
      ], null, function () { S.ribbonEvidenceFound = true; persist(); ui.entities = buildZoneEntities(); toast('获得线索：' + ev.title); });
    }
    if (id === 'deliver_bookbinder_slip') {
      return openDialogue([{ speaker: '装订铺祖母', face: 'grandmother', expr: 0, text: '祖母细细落下一针，把第三根带子温柔放进你掌心。' }], null, function () { S.finalDeliveries.bookbinder = true; persist(); checkHiddenEndingReunion(); });
    }
    if (id === 'clock_dust_cloth') {
      return openDialogue([{ speaker: '钟盘背面', face: '', text: '拉下旧护布，布后焦边残页的三枚针距与底联严丝合缝！' }], null, function () { S.clockClothPulled = true; S.secretRouteUnlocked = true; persist(); ui.entities = buildZoneEntities(); toast('暗路贯通！可直面上一任守灯人'); });
    }
    if (id === 'former_keeper_encounter') {
      var act11 = DATA.night3.acts[2];
      return openDialogue(act11.opening_lines.map(function (l) {
        return { speaker: l.speaker === 'former_keeper' ? '上一任守灯人' : '旁白', face: l.speaker === 'former_keeper' ? 'former_keeper' : '', expr: 0, text: l.text };
      }), [
        {
          label: '接受「借来的灯」对决',
          act: function () {
            openBattle('former_keeper', {
              isBoss: true,
              onWin: function () {
                S.hp = ui.battle.heroHp;
                openExam('main', {
                  title: '钟盘末页 · L3 终章英文书卷',
                  sub: '取回公簿末页并获得传说奇物「无名借书证」',
                  tier: 'L3', count: 3,
                  onFinish: function () {
                    S.formerCleared = true;
                    grantReward(240, 600, 'relic_blank_card');
                    persist();
                    openDialogue([{ speaker: '旁白', face: 'former_keeper', expr: 0, text: '前任推过压在灯底的末页与传说奇物「无名借书证」。拆下三联签收纸，去旧书摊、余烬工坊与装订铺亲手送还吧！' }], null, function () { travelTo('bookbinder', 980, { atClockBack: false }); });
                  }
                });
              }
            });
          }
        },
        { label: '整备卡组与装备再战', act: function () { ui.screen = 'explore'; renderAll(); } }
      ]);
    }
  }

  function signAs(roleId) {
    S.hero = roleId; S.signer = roleId; S.signed = true;
    S.unlockedZones.corridor = true;
    S.unlockedZones.bridge = true;
    S.freeStatPts += 2;
    unlockSystem('worldMap', '立体世界地图快传与旧书长廊！');
    partyTrain.resetAt(S.zone, S.x, S.lane, S.dir, currentSubStage(), { leaderRole: S.hero, companions: getCompanions() });
    persist();
    ui.entities = buildZoneEntities();
    ui.screen = 'explore';
    audio.sfx('stamp');
    toast('已签下续借条（属性点 +2）！向右进入钟楼旧书长廊');
    renderAll();
  }

  function checkHiddenEndingReunion() {
    if (S.finalDeliveries.bookstall && S.finalDeliveries.workshop && S.finalDeliveries.bookbinder && !S.hiddenEndingDone) {
      openCutscene('隐藏真结局 · 让码头来接你', [
        { title: '三户留灯 · 回到罗盘', bg: 'dawn', scene: 'child_slip', zoom: 1.05, lines: [{ speaker: '捧书的孩子', face: 'kid', expr: 3, text: '「你怎么才回来？我都编到第八码头了。」\n这一次，你往旁边挪了半步。' }], cta: '留个位置' },
        { title: '四个人的影子', bg: 'dawn', scene: 'reunion_dawn', zoom: 1.09, lines: [{ speaker: '旁白', face: 'former_keeper', expr: 0, text: '上一任守灯人站了进来，借书卡的姓名栏仍旧空白。四个人的影子落在同一块干燥青石砖上，厚重的夜班公簿轻轻合拢。' }], cta: '合上第一卷' }
      ], function () { S.hiddenEndingDone = true; S.forgottenState = false; S.timeOfDay = 'dawn'; persist(); travelTo('street', 780); toast('达成隐藏真结局《让码头来接你》！'); });
    } else {
      ui.screen = 'explore'; ui.entities = buildZoneEntities(); renderAll();
    }
  }

  function triggerSealedBox(boxId) {
    var boxCfg = null;
    for (var i = 0; i < DATA.english.sealed_boxes.length; i++) if (DATA.english.sealed_boxes[i].id === boxId) boxCfg = DATA.english.sealed_boxes[i];
    if (!boxCfg) return;
    var st = S.sealedBoxes[boxId] || { status: 'locked', carried: false, qids: [] };
    if (st.status === 'opened') return openDialogue([{ speaker: '已解封 · ' + boxCfg.collection_name, face: '', text: boxCfg.description }]);
    var tierUse = boxCfg.allow_preference ? S.tier : boxCfg.tier;
    var qids = st.qids && st.qids.length === 3 ? st.qids : (boxCfg.question_ids_by_tier[tierUse] || boxCfg.question_ids_by_tier[boxCfg.tier]);
    return openDialogue([{ speaker: '英文封印箱 · ' + boxCfg.title, face: '', text: boxCfg.invitation + '\n（3 题全对解封获馆藏、真言火漆印、灵油与 250 星页残卷；答错带回单词本复习后再开。）' }], [
      {
        label: '翻开英文封印卷（3 题）',
        act: function () {
          st.qids = qids.slice(); S.sealedBoxes[boxId] = st;
          openExam('box', {
            title: '英文封印箱 · ' + boxCfg.title, sub: '3 题全对解封「' + boxCfg.collection_name + '」', qids: qids, boxId: boxId,
            onFinish: function (rc) {
              if (rc === 3) {
                st.status = 'opened'; st.carried = false;
                if (S.collections.indexOf(boxCfg.collection_name) < 0) S.collections.push(boxCfg.collection_name);
                grantReward(80, 250, boxId === 'box_hidden_vault_01' ? 'mark_seven_lamps' : null);
                var boxRule = DATA.wordEnchant && DATA.wordEnchant.unlock_rules && DATA.wordEnchant.unlock_rules.sealed_box_rewards && DATA.wordEnchant.unlock_rules.sealed_box_rewards[boxId];
                var sealNote = '';
                if (boxRule) {
                  var claim = wordForge.claimSealedBoxSeal(S.wordForge, boxId, { collection_id: boxRule.collection_id, receipt_id: boxRule.expected_receipt_id }, S.night);
                  if (claim && claim.ok) {
                    S.wordForge = claim.state;
                    sealNote = '并获「' + claim.granted.sealNameZh + '」！';
                  }
                }
                if (BOX_OIL_REWARD[boxId]) addOilToBelt(BOX_OIL_REWARD[boxId]);
                persist(); audio.sfx('win');
                openDialogue([{ speaker: '封印箱解封成功！', face: '', text: '获得馆藏「' + boxCfg.collection_name + '」、星页残卷' + sealNote + '\n' + boxCfg.description }]);
              } else {
                st.carried = true; persist();
                openDialogue([{ speaker: '原箱已收入随身行囊', face: '', text: '本次答对 ' + rc + '/3 题，错题已自动收录进单词本，复习完可随时再次解封！' }]);
              }
            }
          });
        }
      },
      { label: '暂不开启', act: function () { ui.screen = 'explore'; renderAll(); } }
    ]);
  }

  // === 渲染全部 UI 层 ===
  function renderAll() { renderHud(); renderOverlay(); renderModal(); }

  function getExploreEntitiesWithRoam() {
    var combined = ui.entities.slice();
    for (var i = 0; i < ui.roamingActors.length; i++) {
      var ra = ui.roamingActors[i];
      if (!ra || ra.state === 'defeated') continue;
      combined.push({
        id: ra.id, x: ra.x, y: ra.y, lane: ra.lane, dir: ra.dir,
        sprite: ra.sprite, isRoaming: true, isFear: ra.isFear, state: ra.state,
        aggroRadius: ra.aggroRadius, kind: ra.isFear ? 'fear' : 'npc', label: ra.name
      });
    }
    return combined;
  }

  function renderMinimapNow(force) {
    var dock = document.getElementById('minimap-dock');
    if (!dock || !MinimapRenderer || ui.screen !== 'explore') return;
    if (!force && (ui.t - ui.lastMinimapAt) < 0.14 && Math.abs(S.x - ui.lastMinimapX) < 8 && S.lane === ui.lastMinimapLane) return;
    ui.lastMinimapAt = ui.t;
    ui.lastMinimapX = S.x;
    ui.lastMinimapLane = S.lane;
    var sub = currentSubStage();
    var snap = partyTrain ? partyTrain.getSnapshot() : { members: [] };
    var npcDots = [];
    var questDots = [];
    for (var i = 0; i < ui.entities.length; i++) {
      var e = ui.entities[i];
      if (e.isQuest) questDots.push({ x: e.x, lane: e.lane, subStage: sub });
      if (e.kind === 'npc' && !e.isRoaming) npcDots.push({ x: e.x, lane: e.lane, subStage: sub });
    }
    dock.innerHTML = MinimapRenderer.renderMinimapSvg(DATA.mapV2, {
      zoneId: S.zone,
      subStage: sub,
      lane: S.lane || 'main',
      x: S.x,
      dir: S.dir,
      t: ui.t,
      discoveredSecrets: S.discoveredSecrets,
      openedChests: S.openedChests,
      sealedBoxes: S.sealedBoxes,
      npcs: npcDots,
      partyMembers: snap.members || [],
      roamingActors: ui.roamingActors,
      questMarkers: questDots
    }, { width: 236, height: 86 });
  }

  function renderHud() {
    if (ui.screen !== 'explore') { hudEl.innerHTML = ''; return; }
    var z = world.getZone(S.zone);
    var calc = computeTotalStats();
    var wCount = wrongVocabCount();
    var subName = S.indoorWorkshop ? '余烬工坊内部' : (S.atClockBack ? '钟盘背面 · 暗路' : (S.zone === 'corridor' && S.deepCorridor ? '旧书长廊 · 深处' : z.name));
    var dayToggle = S.zone === 'street' ? '<button type="button" class="btn subtle" data-act="cycleTime">' + ({ night: '雾夜', dawn: '晨光', day: '晴昼' }[S.timeOfDay]) + '</button>' : '';
    var laneTag = S.lane === 'back' ? '<span class="lane-pill">后景暗路</span>' : '';

    var navHtml = '';
    if (S.systems.worldMap) navHtml += '<button type="button" class="circ" data-act="openModal" data-k="map" title="立体世界地图">' + svgIcon('map') + '<span>地图</span></button>';
    navHtml += '<button type="button" class="circ" data-act="openModal" data-k="quest" title="任务日志">' + svgIcon('quest') + '<span>任务</span></button>';
    if (S.systems.equip) navHtml += '<button type="button" class="circ" data-act="openModal" data-k="party" title="五维属性与装备">' + svgIcon('party') + '<span>装备</span>' + (S.freeStatPts > 0 ? '<i class="badge">' + S.freeStatPts + '</i>' : '') + '</button>';
    if (S.systems.gacha) navHtml += '<button type="button" class="circ" data-act="openModal" data-k="gacha" title="抽卡与真言附魔">' + svgIcon('gacha') + '<span>抽卡</span></button>';
    navHtml += '<button type="button" class="circ" data-act="openModal" data-k="vocab" title="英文单词本">' + svgIcon('vocab') + '<span>词本</span>' + (wCount > 0 ? '<i class="badge">' + wCount + '</i>' : '') + '</button>';
    navHtml += '<button type="button" class="circ" data-act="openModal" data-k="bestiary" title="雾灯博物图鉴">' + svgIcon('bestiary') + '<span>图鉴</span></button>';
    navHtml += '<button type="button" class="circ" data-act="openModal" data-k="system" title="系统菜单">' + svgIcon('menu') + '<span>系统</span></button>';

    hudEl.innerHTML =
      '<div id="hud-bubbles"></div>' +
      '<div class="hud-top-left">' +
        '<div class="zone-ribbon"><b>' + esc(subName) + '</b><small>第 ' + S.night + ' 夜 · Lv.' + S.level + '</small>' + laneTag + dayToggle + '</div>' +
        '<button type="button" class="quest-pill" data-act="openModal" data-k="quest"><i class="quest-dot"></i><span>' + esc(currentQuestText()) + '</span></button>' +
      '</div>' +
      '<div class="hud-top-right">' +
        '<div class="party-chip"><b>' + ROLE_NAMES[S.hero] + '</b><span>HP ' + S.hp + '/' + calc.maxHp + '</span><span class="gold">✦' + S.shards + '</span></div>' +
        navHtml +
      '</div>' +
      '<button type="button" class="minimap-dock" id="minimap-dock" data-act="openModal" data-k="map" title="点击展开立体世界地图"></button>' +
      '<div class="joy-zone" id="joy-zone">' +
        '<div class="joy-gait" id="joy-gait">漫步</div>' +
        '<div class="joy-base" id="joy-base"><div class="joy-arrows"><span>◀</span><span>▶</span></div><div class="joy-knob" id="joy-knob"></div></div>' +
        '<div class="joy-label" id="joy-label">拖动移动 · 双击/长按奔跑</div>' +
      '</div>' +
      '<div class="action-orb-wrap"><button type="button" class="action-orb" id="action-orb" data-act="interactNear" disabled>靠近互动</button></div>';
    renderMinimapNow(true);
    updateDynamicHud(getExploreEntitiesWithRoam());
    updateJoystickVisual();
  }

  function updateDynamicHud(allEnts) {
    if (ui.screen !== 'explore') return;
    var bBox = document.getElementById('hud-bubbles');
    var orb = document.getElementById('action-orb');
    if (!bBox) return;
    var list = allEnts || getExploreEntitiesWithRoam();
    var z = world.getZone(S.zone), near = ui.nearEntity, bubbles = '';
    var w2s = ui.worldToScreen, sw = ui.stageW || 1280;
    var sub = currentSubStage();
    if (w2s) {
      var hLane = S.lane === 'back' ? 'back' : 'main';
      var heroScale = NaturalNav.getLaneConfig(DATA.mapV2, S.zone, hLane, sub).scale || z.heroScale;
      var heroHatPt = w2s(S.x, NaturalNav.getGroundY(DATA.mapV2, S.zone, hLane, S.x, sub) - 355 * heroScale);
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        var eLane = e.lane || 'main';
        if (e.kind === 'secret' && eLane !== hLane) continue;
        var isNear = near && near.id === e.id;
        var eScale = NaturalNav.getLaneConfig(DATA.mapV2, S.zone, eLane, sub).scale || z.heroScale;
        var eGy = typeof e.y === 'number' ? e.y : NaturalNav.getGroundY(DATA.mapV2, S.zone, eLane, e.x, sub);
        var headH = (e.sprite === 'glow' || e.sprite === 'box' || e.sprite === 'cart') ? (isNear ? 355 : 175) : (e.sprite === 'kid' ? 255 : (e.isFear ? 320 : 295));
        if (e.id === 'former_keeper_encounter') headH = 385;
        var pt = w2s(e.x, eGy - headH * eScale);
        if (pt.x < 44 || pt.x > sw - 44) continue;
        var topPx = Math.max(92, Math.round(pt.y));
        if (pt.x > sw - 284) topPx = Math.max(178, topPx);
        if (isNear && Math.abs(e.x - S.x) < 120 && eLane === hLane) {
          topPx = Math.max(pt.x > sw - 284 ? 178 : 92, Math.min(topPx, Math.round(heroHatPt.y - 14)));
        }
        if (isNear) {
          var cls = 'bubble near' + (e.isFear ? ' fear' : (e.kind === 'portal' ? ' portal' : (e.kind === 'clue' || e.kind === 'secret' ? ' clue' : '')));
          bubbles += '<button type="button" class="' + cls + '" data-ent="' + e.id + '" style="left:' + Math.round(pt.x) + 'px;top:' + topPx + 'px">' + esc(e.label) + '</button>';
        } else {
          var pCls = 'pin-icon' + (e.isFear ? ' fear' : (e.isQuest ? ' quest' : (e.kind === 'secret' ? ' secret' : (e.kind === 'portal' ? ' portal' : (e.kind === 'clue' ? ' clue' : '')))));
          var glyph = e.isFear ? '▲' : (e.isQuest ? '!' : (e.kind === 'secret' ? '◇' : (e.kind === 'portal' ? '▸' : (e.kind === 'clue' ? '✦' : '···'))));
          bubbles += '<button type="button" class="' + pCls + '" data-ent="' + e.id + '" title="' + esc(e.label) + '" style="left:' + Math.round(pt.x) + 'px;top:' + topPx + 'px">' + glyph + '</button>';
        }
      }
    }
    bBox.innerHTML = bubbles;
    if (orb) {
      orb.disabled = !near;
      orb.className = 'action-orb' + (near ? ' lit' : '');
      if (!near) orb.textContent = '靠近互动';
      else if (near.kind === 'secret') orb.textContent = near.targetLane === 'back' ? '潜入暗道' : '返回主道';
      else if (near.isFear || near.isRoaming) orb.textContent = '迎战';
      else if (near.kind === 'portal') orb.textContent = '前往';
      else if (near.kind === 'clue') orb.textContent = '检视';
      else orb.textContent = '对话';
    }
  }

  function renderStatusChips(statuses) {
    if (!statuses) return '';
    var keys = ['strength', 'dexterity', 'vigor', 'thorns', 'vulnerable', 'weak', 'doom'];
    var out = '';
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], val = statuses[k] || 0;
      if (val <= 0) continue;
      var cls = 'status-chip-icon' + (k === 'doom' ? ' doom' : ((k === 'vulnerable' || k === 'weak') ? ' debuff' : ''));
      out += '<span class="' + cls + '" title="' + STATUS_LABEL[k] + ' ' + val + '">' + renderStatusSvg(k, 13) + '<b>' + val + '</b></span>';
    }
    return out;
  }

  function renderCombatOverlay() {
    var b = ui.battle;
    var enemies = b.enemies || [];
    var eCount = enemies.length;
    var aliveIdx = [];
    for (var ai = 0; ai < eCount; ai++) if (enemies[ai].alive) aliveIdx.push(ai);
    if (!enemies[ui.targetIdx] || !enemies[ui.targetIdx].alive) ui.targetIdx = aliveIdx.length ? aliveIdx[0] : 0;

    var pv = ui.hoverSlot >= 0 ? combat.previewPlay(b, ui.hoverSlot, ui.targetIdx) : null;
    var pvByEnemy = {};
    if (pv && Array.isArray(pv.targets)) {
      for (var pti = 0; pti < pv.targets.length; pti++) pvByEnemy[pv.targets[pti].enemyIndex] = pv.targets[pti];
    }

    var pvText = b.log;
    if (pv) {
      var effParts = ['【' + pv.card.name + '】'];
      if (pv.hpDmg > 0) effParts.push('预计 ' + pv.hpDmg + ' 伤');
      if (pv.gainBlock > 0) effParts.push('护盾 +' + pv.gainBlock);
      if (pv.drawCount > 0) effParts.push('抽 ' + pv.drawCount + ' 牌');
      if (pv.scryCount > 0) effParts.push('观星 ' + pv.scryCount);
      if (pv.willShatterArmor) effParts.push('💥破甲');
      if (pv.willBreak) effParts.push('⚡破势');
      if (pv.isLethal) effParts.push('☠可斩杀!');
      pvText = effParts.join(' · ');
    }

    // 顶栏 3 槽雾灯灵油
    var oilsHtml = '<div class="combat-oils">';
    for (var oi = 0; oi < 3; oi++) {
      var oid = b.oils[oi];
      var oilDef = oid ? combat.getOil(oid) : null;
      if (oilDef) {
        oilsHtml += '<button type="button" class="oil-slot" data-act="useOil" data-k="' + oi + '" title="' + esc(oilDef.name + '：' + oilDef.desc) + '"' + (b.result || ui.enemyActing ? ' disabled' : '') + '>' + renderOilSvg(oid, 28) + '</button>';
      } else {
        oilsHtml += '<span class="oil-slot empty" title="空灵油槽"></span>';
      }
    }
    oilsHtml += '</div>';

    // 左上角常驻 4 槽装备/遗物徽章 + 后备同伴换阵战吼 VC + 能力光环
    var relicSlots = ['cloak', 'tool', 'bookmark', 'relic'];
    var relicStripHtml = '<div class="combat-relics" id="combat-relics">' + relicSlots.map(function (sl) {
      var gid = S.equippedGear[sl], g = gid ? GEAR_MAP[gid] : null;
      var pulsed = b.lastRelicPulse && b.lastRelicPulse.indexOf(sl) >= 0;
      return '<div class="relic-medallion' + (g ? ' rar-' + g.rarity : ' empty') + (pulsed ? ' pulse' : '') + '" data-relic="' + sl + '" title="' + esc(g ? (SLOT_LABEL[sl] + ' · ' + g.name + '：' + g.perk) : (SLOT_LABEL[sl] + ' · 空')) + '">' + svgIcon(sl) + '</div>';
    }).join('') + '</div>';

    var reserveRoles = ROLES.filter(function (r) { return r !== b.roleId; });
    var vcHtml = '<div class="combat-vc-dock" id="combat-vc-dock">' + reserveRoles.map(function (rr) {
      var vc = DATA.combat.roles[rr].valor_chant;
      var dis = b.vcCooldown > 0 || !!b.result || ui.enemyActing;
      return '<button type="button" class="vc-btn" data-act="swapVC" data-k="' + rr + '" title="' + esc(ROLE_NAMES[rr] + ' 换阵战吼【' + vc.name + '】：' + vc.desc) + '"' + (dis ? ' disabled' : '') + '><span>' + ROLE_NAMES[rr] + '</span><span class="vc-tag">' + (b.vcCooldown > 0 ? ('CD' + b.vcCooldown) : 'VC') + '</span></button>';
    }).join('') + '</div>';

    var powersHtml = (b.activePowers && b.activePowers.length)
      ? '<div class="power-strip">' + b.activePowers.map(function (pw) { return '<span class="chip gold">✦ ' + esc(pw.name) + '</span>'; }).join('') + '</div>'
      : '';

    // 右上角真三堆计数（抽牌 / 弃牌 / 消耗）
    var pilesTopHtml = '<div class="combat-piles-top" id="combat-piles-top">' +
      '<button type="button" class="pile-top-chip" data-act="openPileTab" data-k="draw">抽 <b>' + b.drawPile.length + '</b></button>' +
      '<button type="button" class="pile-top-chip" data-act="openPileTab" data-k="discard">弃 <b>' + b.discardPile.length + '</b></button>' +
      '<button type="button" class="pile-top-chip" data-act="openPileTab" data-k="exhaust">耗 <b>' + b.exhaustPile.length + '</b></button>' +
    '</div>';

    // 右侧 1~3 名敌人热区、阶梯错位意图、预扣血闪烁段、终焉紫段与 ☠斩杀! 徽标
    var foesHtml = '';
    var newEnemyTrails = [0, 0, 0];
    var sw = ui.stageW || 1280;
    for (var fi = 0; fi < eCount; fi++) {
      var foe = enemies[fi];
      if (!foe || !foe.alive) continue;
      var pos = world.getBattleSlotPos(fi, eCount);
      var leftPct = (pos.x / sw * 100).toFixed(2);
      var intent = foe.intent || { name: '蓄势', hits: [] };
      var totalIn = 0;
      if (intent.hits) for (var hi = 0; hi < intent.hits.length; hi++) totalIn += intent.hits[hi];
      var intentCls = 'intent-float' + (eCount > 1 ? ' compact' : '') + (intent.break_at ? ' charge' : (totalIn === 0 ? ' guard' : ''));
      var intentTop = eCount === 1 ? 68 : (eCount === 2 ? (fi === 0 ? 112 : 70) : (fi === 0 ? 124 : (fi === 1 ? 88 : 58)));
      var intentTxt = intent.name + (totalIn > 0 ? (' ' + intent.hits.join('+')) : '') + (intent.armor ? (' 甲+' + intent.armor) : '');
      var breakChip = '';
      if (foe.breakTarget > 0) {
        var bPct = Math.min(100, Math.round(100 * foe.breakDealt / foe.breakTarget));
        breakChip = foe.broken
          ? '<span style="color:#ffe484;font-size:11px">⚡破</span>'
          : '<span class="intent-break-wrap"><span>' + foe.breakDealt + '/' + foe.breakTarget + '</span><span class="intent-break-bar" style="width:42px"><span class="intent-break-fill" style="width:' + bPct + '%"></span></span></span>';
      }

      var hpPct = Math.max(0, Math.min(100, Math.round(100 * foe.hp / Math.max(1, foe.maxHp))));
      var prevPct = Math.max(hpPct, ui.enemyTrailPcts[fi] !== undefined ? ui.enemyTrailPcts[fi] : hpPct);
      newEnemyTrails[fi] = hpPct;

      var tProj = pvByEnemy[fi] || null;
      var cutHtml = '';
      var lethalHtml = '';
      if (tProj && tProj.projectedHpLoss > 0) {
        var afterPct = Math.max(0, Math.min(100, Math.round(100 * tProj.projectedHpAfter / Math.max(1, foe.maxHp))));
        cutHtml = '<div class="meter-preview-cut" style="left:' + afterPct + '%;width:' + Math.max(2, hpPct - afterPct) + '%"></div>';
      }
      var doomPct = (foe.statuses && foe.statuses.doom > 0) ? Math.min(100, Math.round(100 * foe.statuses.doom / Math.max(1, foe.maxHp))) : 0;
      var doomHtml = doomPct > 0 ? '<div class="meter-doom" style="width:' + doomPct + '%"></div>' : '';
      var isDoomNow = foe.statuses && foe.statuses.doom >= foe.hp && foe.hp > 0;
      if ((tProj && tProj.isLethal) || isDoomNow) {
        lethalHtml = '<div class="lethal-pill">☠ 斩杀!</div>';
      }

      var isTargeted = fi === ui.targetIdx && !b.result;
      var plateCls = 'fighter-plate enemy' + (eCount === 2 ? ' compact' : (eCount >= 3 ? ' compact-3' : '')) + (isTargeted ? ' targeted' : '');
      var plateTop = Math.round(pos.y + 4);

      foesHtml +=
        '<button type="button" class="enemy-hit-zone' + (isTargeted ? ' targeted' : '') + '" data-act="selectEnemy" data-k="' + fi + '" style="left:' + leftPct + '%;top:' + Math.round(pos.y) + 'px" aria-label="锁定 ' + esc(foe.name) + '"></button>' +
        (!b.result ? '<div class="' + intentCls + '" style="left:' + leftPct + '%;top:' + intentTop + 'px"><span class="intent-icon">' + (intent.break_at ? '⚡' : (totalIn > 0 ? '⚔' : '🛡')) + '</span><span>' + esc(intentTxt) + '</span>' + breakChip + '</div>' : '') +
        '<div class="' + plateCls + '" data-enemy-plate="' + fi + '" style="left:' + leftPct + '%;top:' + plateTop + 'px">' +
          lethalHtml +
          '<div class="fp-head"><b>' + esc(foe.name) + '</b><span class="fp-hp-num">' + foe.hp + '/' + foe.maxHp + '</span></div>' +
          '<div class="meter"><div class="meter-trail" data-etrail="' + fi + '" style="width:' + prevPct + '%"></div>' + doomHtml + cutHtml + '<div class="meter-fill" style="width:' + hpPct + '%"></div></div>' +
          '<div class="status-row">' +
            (foe.inPhase2 ? '<span class="chip phase2">二阶段</span>' : '') +
            (foe.armor > 0 ? '<span class="chip block">甲' + foe.armor + '</span>' : '') +
            (fi === 0 && b.ink > 0 ? '<span class="chip ink">墨×' + b.ink + '</span>' : '') +
            (foe.broken || foe.brokenActive ? '<span class="chip gold">⚡破</span>' : '') +
            renderStatusChips(foe.statuses) +
          '</div>' +
        '</div>';
    }

    // 底部 1..7 张动态容量扇形手牌（带升级+绿名 / 火漆附魔印 / 灾厄角标）
    var curHeroPct = Math.max(0, Math.min(100, Math.round(100 * b.heroHp / Math.max(1, b.heroMaxHp))));
    var prevHeroPct = Math.max(curHeroPct, ui.heroTrailPct);
    var dealCls = ui.battleDealAnim ? ' deal-in' : '';
    ui.battleDealAnim = false;
    var hLen = b.hand.length;
    var fanCls = 'hand-fan' + (hLen >= 5 ? (' count-' + Math.min(7, hLen)) : '');
    var cardsHtml = '';
    for (var s = 0; s < hLen; s++) {
      var entry = b.hand[s];
      var cpv = combat.previewPlay(b, s, ui.targetIdx);
      if (!cpv) continue;
      var c = cpv.card, rar = c.rarity || 'common';
      var isAtk = c.tags && c.tags.indexOf('attack') >= 0;
      var isGrd = c.tags && c.tags.indexOf('guard') >= 0 && !isAtk;
      var typeCls = isAtk ? 'type-attack' : (isGrd ? 'type-guard' : 'type-skill');
      var typeLabel = c.type === 'power' ? '能力' : (isAtk ? '攻击' : (isGrd ? '防御' : '技艺'));
      var artSvg = (typeof renderCardIllustrationSvg === 'function') ? renderCardIllustrationSvg(c.id, cardArtTag(c), rar) : '';
      var cls = 'card slot-' + Math.min(6, s) + dealCls + ' ' + typeCls + ' rar-' + rar +
        (entry.upgraded ? ' upgraded' : '') +
        (cpv.borrowTriggered ? ' lit' : '') +
        (entry.affliction === 'lamp_lit' ? ' lamp-slot' : '');
      var badges = '';
      if (cpv.projectedHpLoss + cpv.armorAbsorb > 0) badges += '<span class="card-mini-badge">伤 <b class="num-buff">' + (cpv.projectedHpLoss + cpv.armorAbsorb) + '</b></span>';
      if (cpv.gainBlock > 0) badges += '<span class="card-mini-badge">盾 <b class="num-buff">+' + cpv.gainBlock + '</b></span>';
      if (c.exhaust) badges += '<span class="card-mini-badge">消耗</span>';
      if (c.retain || entry.fromKept) badges += '<span class="card-mini-badge kept">保留</span>';
      if (!badges) badges = '<span class="card-mini-badge">' + RARITY_LABEL[rar] + '</span>';

      var enchantHtml = entry.enchant ? '<span class="card-enchant-seal" title="真言附魔">' + renderEnchantSvg(entry.enchant, 18) + '</span>' : '';
      var afflictHtml = '';
      if (entry.affliction === 'ink_lock') afflictHtml = '<span class="card-afflict-tag">墨封 +1费</span>';
      else if (entry.affliction === 'fog_burn') afflictHtml = '<span class="card-afflict-tag">灼烧 -3</span>';
      else if (entry.affliction === 'lamp_lit') afflictHtml = '<span class="card-afflict-tag lamp_lit">💡留灯+10盾</span>';

      cardsHtml +=
        '<button type="button" class="' + cls + '" data-act="playCard" data-k="' + s + '" data-slot="' + s + '"' + (cpv.canAfford && !b.result && !ui.enemyActing && !b.pendingScry ? '' : ' disabled') + '>' +
          '<span class="card-frame-corner tl"></span><span class="card-frame-corner tr"></span><span class="card-frame-corner bl"></span><span class="card-frame-corner br"></span>' +
          '<span class="card-cost">' + cpv.effectiveCost + '</span>' +
          enchantHtml + afflictHtml +
          '<div class="card-plate">' + artSvg + '<span class="card-rarity-gem ' + rar + '"></span></div>' +
          '<div class="card-banner"><span class="card-name">' + esc(c.name) + '</span><span class="card-type-tag">' + typeLabel + '</span></div>' +
          '<div class="card-body"><div class="card-desc">' + esc(c.description) + '</div><div class="card-meta-row">' + badges + '</div></div>' +
        '</button>';
    }

    // 三堆查看浮层（#deck-peek）
    var deckPeekHtml = '';
    if (ui.deckPeekOpen && !b.result) {
      var tabPile = ui.pileViewTab === 'discard' ? b.discardPile : (ui.pileViewTab === 'exhaust' ? b.exhaustPile : b.drawPile);
      var pileTitle = ui.pileViewTab === 'discard' ? '弃牌堆' : (ui.pileViewTab === 'exhaust' ? '消耗堆' : '抽牌堆');
      deckPeekHtml = '<div class="glass deck-peek" id="deck-peek">' +
        '<div class="row between"><b class="gold" style="font-size:12.5px">' + pileTitle + ' (' + tabPile.length + ')</b><button type="button" class="btn subtle" style="min-height:24px;min-width:24px;padding:0 6px;font-size:11px" data-act="toggleDeckPeek">✕</button></div>' +
        '<div class="scroll" style="display:flex;flex-direction:column;gap:4px">' +
          (tabPile.length
            ? tabPile.slice(0, 12).map(function (it) {
                var pc = combat.getCard(it.id, it.upgraded, it.enchant);
                return pc ? '<div class="deck-peek-row"><span class="deck-peek-cost">' + pc.cost + '</span><div style="flex:1;min-width:0"><b>' + esc(pc.name) + '</b><div class="dim" style="font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(pc.description) + '</div></div></div>' : '';
              }).join('')
            : '<div class="dim" style="font-size:11.5px;text-align:center;padding:12px">当前为空</div>') +
        '</div></div>';
    }

    // 交互式观星（Scry）浮层
    var scryHtml = '';
    if (b.pendingScry && !b.result) {
      scryHtml = '<div class="backdrop"><div class="glass scry-tray">' +
        '<div class="row between"><h2 class="serif gold" style="margin:0;font-size:20px">观星滤牌（点击勾选要弃置的牌）</h2><span class="chip">抽牌堆顶 ' + b.pendingScry.cards.length + ' 张</span></div>' +
        '<div class="scry-cards">' + b.pendingScry.cards.map(function (it, idx) {
          var sc = combat.getCard(it.id, it.upgraded, it.enchant);
          var isDis = !!ui.scryDiscard[idx];
          return '<button type="button" class="scry-card' + (isDis ? ' discard' : '') + '" data-act="toggleScryPick" data-k="' + idx + '">' +
            '<div class="row between" style="width:100%"><b class="gold">' + esc(sc.name) + '</b><span class="chip">' + (isDis ? '弃置' : '保留') + '</span></div>' +
            '<small class="soft">' + esc(sc.description) + '</small>' +
          '</button>';
        }).join('') + '</div>' +
        '<div class="row" style="justify-content:flex-end"><button type="button" class="btn primary" data-act="confirmScry">确认观星结果 ▸</button></div>' +
      '</div></div>';
    }

    // Boss 战后古籍圣物三选一祭坛
    var blessingHtml = '';
    if (ui.pendingBlessings && ui.pendingBlessings.length) {
      blessingHtml = '<div class="backdrop"><div class="glass panel" style="height:440px;width:960px">' +
        '<div class="panel-head"><div><h2>古籍圣物祭坛 · 三选一永久赐福</h2><div class="soft" style="font-size:12px">源自《杀戮尖塔 2》远古契约，将在后续全部战斗中常驻生效</div></div><button type="button" class="btn subtle" data-act="skipBlessing">暂不契约 ▸</button></div>' +
        '<div class="blessing-grid">' + ui.pendingBlessings.map(function (bl) {
          return '<button type="button" class="blessing-card" data-act="pickBlessing" data-k="' + bl.id + '"><div><span class="chip gold">' + esc(bl.epithet || '古籍圣物') + '</span><h3 class="serif gold" style="margin:10px 0 6px;font-size:20px">' + esc(bl.name) + '</h3><div class="soft" style="font-size:13px;line-height:1.6">' + esc(bl.desc) + '</div></div><span class="btn primary" style="min-height:38px;font-size:13px;width:100%">缔结契约 ▸</span></button>';
        }).join('') + '</div></div></div>';
    }

    var maxE = (b.blessings && b.blessings.indexOf('blessing_endless_wick') >= 0 ? 4 : 3) + (b.turn === 1 ? (b.perks.firstTurnEnergy || 0) : 0);
    var resPct = Math.max(0, Math.min(100, Math.round(b.resonance || 0)));
    var resReady = resPct >= 100 && !b.result && !ui.enemyActing && !b.pendingScry;
    var bottomArea = b.result
      ? '<div class="glass combat-result-dock">' +
          '<div><b class="serif gold" style="font-size:20px">' + (b.result === 'win' ? '★ 战斗胜利 · 雾灯常明' : '夜灯暂熄 · 重整旗鼓') + '</b><div class="soft" style="font-size:12px;margin-top:3px">共历 ' + b.turn + ' 回合 · 剩余生命 ' + b.heroHp + '/' + b.heroMaxHp + (b.bonusShards > 0 ? (' · 额外残卷 +' + b.bonusShards) : '') + '</div></div>' +
          (b.result === 'win' ? '<button type="button" class="btn primary" data-act="battleWinContinue">收灯领奖前进 ▸</button>' : '<button type="button" class="btn primary" data-act="battleRetry">在台阶上重整再战</button>') +
        '</div>'
      : deckPeekHtml +
        '<div class="combat-orb-dock">' +
          '<div class="energy-orb' + (b.energy <= 0 ? ' empty' : '') + '"><strong>' + b.energy + '/' + maxE + '</strong><span>能量</span></div>' +
          '<div class="orb-stack">' +
            '<button type="button" class="res-btn' + (resReady ? ' ready' : '') + '" id="res-btn" data-act="castResonance"' + (resReady ? '' : ' disabled') + '>' +
              '<div class="res-top"><span>' + (resReady ? '★ 雾灯照彻!' : '✦ 雾灯共鸣') + '</span><span>' + resPct + '%</span></div>' +
              '<div class="res-bar"><div class="res-fill" style="width:' + resPct + '%"></div></div>' +
            '</button>' +
            '<button type="button" class="pile-badge" data-act="toggleDeckPeek"><span>牌库 <b>' + b.drawPile.length + '</b> 张</span><span class="dim" style="font-size:10.5px">' + (ui.deckPeekOpen ? '收起 ▾' : '牌序 ▴') + '</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="' + fanCls + '" id="hand-fan">' + cardsHtml + '</div>' +
        '<div class="combat-act-dock">' +
          '<button type="button" class="end-turn-btn" data-act="endTurn"' + (ui.enemyActing || b.pendingScry ? ' disabled' : '') + '>' + (ui.enemyActing ? '敌方行动中…' : (b.roleId === 'clockmaker' ? '留牌结束 ▸' : '结束回合 ▸')) + '</button>' +
          '<button type="button" class="btn subtle" data-act="battleRetreat"' + (ui.enemyActing ? ' disabled' : '') + '>撤回探索</button>' +
        '</div>';

    overlayEl.innerHTML =
      '<div class="combat-root">' +
        relicStripHtml + vcHtml + powersHtml + pilesTopHtml +
        '<div class="combat-top-bar">' +
          '<span class="combat-turn-tag">第 ' + b.turn + ' 回合</span>' +
          '<div class="combat-log-text" id="combat-preview">' + esc(pvText) + '</div>' +
          oilsHtml +
        '</div>' +
        foesHtml +
        '<div class="fighter-plate hero">' +
          '<div class="fp-head"><b>' + ROLE_NAMES[b.roleId] + ' Lv.' + S.level + '</b><span class="fp-hp-num">' + b.heroHp + '/' + b.heroMaxHp + '</span></div>' +
          '<div class="meter"><div class="meter-trail" id="hero-hp-trail" style="width:' + prevHeroPct + '%"></div><div class="meter-fill hero" style="width:' + curHeroPct + '%"></div></div>' +
          '<div class="status-row">' +
            (b.block > 0 ? '<span class="chip block">🛡' + b.block + '</span>' : '<span class="chip">盾0</span>') +
            '<span class="chip">攻+' + b.stats.atk + '</span>' +
            '<span class="chip">暴' + b.critChance + '%</span>' +
            renderStatusChips(b.heroStatuses) +
          '</div>' +
        '</div>' +
        bottomArea + scryHtml + blessingHtml +
      '</div>';

    ui.heroTrailPct = curHeroPct;
    ui.enemyTrailPcts = newEnemyTrails;
    requestAnimationFrame(function () {
      var ht = document.getElementById('hero-hp-trail');
      if (ht) ht.style.width = curHeroPct + '%';
      for (var ti = 0; ti < eCount; ti++) {
        var et = overlayEl.querySelector('[data-etrail="' + ti + '"]');
        if (et) et.style.width = newEnemyTrails[ti] + '%';
      }
    });
  }

  function renderOverlay() {
    if (ui.screen === 'cover') {
      overlayEl.innerHTML =
        '<div class="cover">' +
          '<div class="cover-left">' +
            (imgs.emblem ? '<img class="cover-emblem" src="' + imgs.emblem.src + '" alt="">' : '') +
            (imgs.title ? '<img class="cover-title" src="' + imgs.title.src + '" alt="雾灯图书馆">' : '<h1>雾灯图书馆</h1>') +
            '<div class="cover-sub">v1.0 · 尖塔 × 伊甸 深度进化版</div>' +
            '<div class="cover-desc">自然起伏的 2.5D 箱庭长街、前景半透遮挡、三人小队跟随与隐藏暗道；融合真三堆洗牌、多敌人编队、终焉墨印、换阵战吼 VC、3 槽雾灯灵油、六段式打击顿帧，以及 150 词真言火漆附魔与博物图鉴。</div>' +
            '<div class="row">' +
              '<button type="button" class="btn primary cover-cta" data-act="startGame">' + (S.onboardingDone ? '继续夜班' : '开启序幕旅程') + '</button>' +
              '<button type="button" class="btn" data-act="fullPreviewStart">全系统体验入口</button>' +
            '</div>' +
            '<div class="cover-tiers">' +
              '<span class="soft" style="font-size:13px">英语难度：</span>' +
              ['L1', 'L2', 'L3'].map(function (t) {
                return '<button type="button" class="tier-chip' + (S.tier === t ? ' on' : '') + '" data-act="setTier" data-k="' + t + '">' + { L1: 'L1 日常入门', L2: 'L2 进阶阅读', L3: 'L3 挑战词汇' }[t] + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="glass cover-right">' +
            '<h3>v1.0 完整系统快速预览</h3>' +
            '<div class="chapter-grid">' +
              '<button type="button" class="chapter-btn" data-act="startFreshOnboarding"><b>① 开场动画 → 选角</b><small>序幕演出 + 通用五维档案 + 手册</small></button>' +
              '<button type="button" class="chapter-btn" data-act="openFullEquip"><b>② 通用五维与装备</b><small>ATK/DEF/VIT/SPD/LCK + 衍生面板</small></button>' +
              '<button type="button" class="chapter-btn" data-act="openFullGacha"><b>③ 牌匣抽卡 · 真言附魔</b><small>强卡抽取 + 火漆印附魔/升+</small></button>' +
              '<button type="button" class="chapter-btn" data-act="openCoverBestiary"><b>④ 博物图鉴 & 150词</b><small>全怪弱点攻略 + 24核心词单练</small></button>' +
            '</div>' +
          '</div>' +
        '</div>';
      return;
    }

    if (ui.screen === 'char_select') {
      var cards = ROLES.map(function (rid) {
        var ch = PROG.character_chronicles[rid], st = ch.starting_stats;
        var avImg = rid === 'lantern' ? imgs.expr_keeper : imgs.expr_friends;
        var avShift = rid === 'painter' ? 'translate3d(0,-50%,0)' : 'translate3d(0,0,0)';
        var statBars = PROG.stat_defs.map(function (sd) {
          var v = st[sd.id] || 0;
          return '<div><div class="row between"><span class="row" style="gap:4px">' + renderStatSvg(sd.id, 16) + sd.name + '</span><b style="color:' + sd.color + '">' + v + '</b></div><div class="stat-bar-bg"><div class="stat-bar-fill" style="width:' + Math.min(100, v * 16) + '%;background:' + sd.color + '"></div></div></div>';
        }).join('');
        return '<button type="button" class="char-card' + (ui.charPick === rid ? ' sel' : '') + '" data-act="pickChar" data-k="' + rid + '">' +
          '<div class="char-top"><div class="char-avatar">' + (avImg ? '<img src="' + avImg.src + '" style="transform:' + avShift + '" alt="">' : '') + '</div>' +
          '<div><b class="serif" style="font-size:20px;color:var(--gold-bright)">' + esc(ch.name) + '</b><div class="soft" style="font-size:12px;margin-top:3px">' + esc(ch.epithet) + '</div><div class="chip gold" style="margin-top:6px">' + esc(DATA.combat.roles[rid].style) + '</div></div></div>' +
          '<div class="char-quote">' + esc(ch.quote) + '</div>' +
          '<div class="char-bio">' + esc(ch.backstory) + '</div>' +
          '<div class="stat-mini-grid">' + statBars + '</div>' +
        '</button>';
      }).join('');
      overlayEl.innerHTML =
        '<div class="onboard-wrap">' +
          '<div class="onboard-head"><div><h2>角色档案 · 谁来接住这本蓝皮书？</h2><div class="soft" style="font-size:13px">通用 RPG 五维属性（攻击/防御/体质/速度/暴击）· 战斗中还可随时用换阵战吼 VC 切换同伴！</div></div><span class="chip gold">步骤 2 / 3 · 角色档案</span></div>' +
          '<div class="char-cards">' + cards + '</div>' +
          '<div class="row between"><span class="soft" style="font-size:13px">已选择：<b class="gold">' + esc(PROG.character_chronicles[ui.charPick].name) + '</b> — ' + esc(PROG.character_chronicles[ui.charPick].signature) + '</span><button type="button" class="btn primary" data-act="confirmChar">以「' + ROLE_NAMES[ui.charPick] + '」翻开入职手册 ▸</button></div>' +
        '</div>';
      return;
    }

    if (ui.screen === 'handbook') {
      var pages = PROG.onboarding_handbook, pg = pages[ui.guidePage] || pages[0];
      var art = imgs[pg.scene] || imgs.hall_night, isLast = ui.guidePage >= pages.length - 1;
      overlayEl.innerHTML =
        '<div class="onboard-wrap">' +
          '<div class="onboard-head"><div><h2>' + esc(pg.title) + '</h2><div class="soft" style="font-size:13px">' + esc(pg.badge) + '</div></div>' +
          '<div class="row"><span class="chip gold">步骤 3 / 3 · 前置知识 (' + (ui.guidePage + 1) + '/' + pages.length + ')</span><button type="button" class="btn subtle" data-act="finishGuide">跳过引导，直接入街 ▸</button></div></div>' +
          '<div class="guide-body"><div class="guide-art">' + (art ? '<img src="' + art.src + '" alt="">' : '') + '<div class="ga-cap">雾灯图书馆 · 夜班馆员入职手册</div></div><div class="guide-copy">' +
            pg.points.map(function (pt) { return '<div class="guide-point">' + esc(pt) + '</div>'; }).join('') +
          '</div></div>' +
          '<div class="row between"><button type="button" class="btn subtle" data-act="prevGuide"' + (ui.guidePage === 0 ? ' disabled' : '') + '>◂ 上一页</button><button type="button" class="btn primary" data-act="' + (isLast ? 'finishGuide' : 'nextGuide') + '">' + (isLast ? '合上手册，踏入雾灯长街 ▸' : '下一页 ▸') + '</button></div>' +
        '</div>';
      return;
    }

    if (ui.screen === 'cutscene' && ui.cutscene) {
      var cs = ui.cutscene, sh = cs.shots[cs.shotIdx], ln = sh.lines[cs.lineIdx];
      var isLastLine = cs.lineIdx >= sh.lines.length - 1, shown = ln.text.slice(0, Math.max(1, Math.floor(cs.typed)));
      var faceHtml = renderPortrait(ln.face, ln.expr);
      overlayEl.innerHTML =
        '<div class="lbox-top"></div><div class="lbox-bot"></div>' +
        '<div class="cine-bar"><div class="cine-tag">' + esc(cs.title) + '　·　' + esc(sh.title) + '</div><button type="button" class="btn subtle" data-act="skipCutscene">跳过演出 ▸</button></div>' +
        '<div class="dlg-wrap in-cine"><div class="glass dlg-box' + (faceHtml ? '' : ' no-face') + '">' +
          faceHtml + '<div class="dlg-name">' + esc(ln.speaker) + '</div><p class="dlg-text" id="cine-text">' + esc(shown) + '</p>' +
          '<div class="dlg-foot"><span class="dim" style="font-size:12px">镜 ' + (cs.shotIdx + 1) + ' / ' + cs.shots.length + '</span><button type="button" class="btn primary" data-act="nextCutscene">' + (isLastLine ? esc(sh.cta || '继续') : '下一句 ▸') + '</button></div>' +
        '</div></div>';
      return;
    }

    if (ui.screen === 'dialogue' && ui.dialogue) {
      var dl = ui.dialogue, line = dl.lines[dl.idx], isEnd = dl.idx >= dl.lines.length - 1, fHtml = renderPortrait(line.face, line.expr);
      var chHtml = (isEnd && dl.choices && dl.choices.length)
        ? '<div class="dlg-choices">' + dl.choices.map(function (c, i) { return '<button type="button" class="choice-blade" data-act="dlgChoice" data-k="' + i + '"><span>' + esc(c.label) + '</span><span>▸</span></button>'; }).join('') + '</div>'
        : '';
      overlayEl.innerHTML = chHtml + '<div class="dlg-wrap"><div class="glass dlg-box' + (fHtml ? '' : ' no-face') + '">' + fHtml + '<div class="dlg-name">' + esc(line.speaker) + '</div><p class="dlg-text">' + esc(line.text) + '</p><div class="dlg-foot"><span class="dim" style="font-size:12px">' + (dl.idx + 1) + ' / ' + dl.lines.length + '</span>' + (isEnd && dl.choices && dl.choices.length ? '<span class="gold" style="font-size:13px">请在上方选择</span>' : '<button type="button" class="btn primary" data-act="nextDialogue">' + (isEnd ? '结束对话' : '继续 ▸') + '</button>') + '</div></div></div>';
      return;
    }

    if (ui.screen === 'combat' && ui.battle) { renderCombatOverlay(); return; }

    if (ui.screen === 'exam' && ui.exam) {
      var ex = ui.exam, q = Q_MAP[ex.qids[ex.idx]];
      var qType = q.question_type === 'reading_choice' ? 'Short Reading' : (q.question_type === 'definition_choice' ? 'Word Meaning' : 'Context Fill');
      var optsHtml = q.options.map(function (o, i) {
        var cls = 'opt-btn' + (ex.checked ? (i === q.answer_index ? ' ok' : (i === ex.sel ? ' bad' : '')) : (i === ex.sel ? ' sel' : ''));
        return '<button type="button" class="' + cls + '" data-act="examPick" data-k="' + i + '"' + (ex.checked ? ' disabled' : '') + '><i>' + 'ABCD'[i] + '</i><span>' + esc(o) + '</span></button>';
      }).join('');
      var afterHtml = ex.checked ? '<div class="word-card"><div class="word-head"><strong>' + esc(q.word) + '</strong><span class="soft">' + esc(q.phonetic) + '</span><span class="gold">' + esc(q.pos) + ' · ' + esc(q.meaning_zh) + '</span><span class="status-tag ' + (ex.sel === q.answer_index ? 'mastered' : 'wrong') + '">' + (ex.sel === q.answer_index ? 'Correct · +星页残卷' : 'Review · 已入错题本') + '</span></div><div>' + esc(q.explanation) + '</div><div><b class="gold">搭配：</b>' + esc(q.collocation) + '</div><div class="soft">' + esc(q.example_en) + '<br>' + esc(q.example_zh) + '</div></div>' : '';
      overlayEl.innerHTML =
        '<div class="backdrop"><div class="glass panel">' +
          '<div class="panel-head"><div><h2>' + esc(ex.title) + '</h2><div class="soft" style="font-size:12px">' + esc(ex.sub) + '</div></div><div class="row"><span class="tier-pill ' + q.tier + '">' + q.tier + ' ' + esc(q.tier_label) + '</span><span class="chip">' + qType + '</span><span class="gold" style="font-weight:700">' + (ex.idx + 1) + '/' + ex.qids.length + '</span>' + (ex.mode !== 'main' ? '<button type="button" class="btn subtle" data-act="examExit">关闭</button>' : '') + '</div></div>' +
          '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:14px"><div class="exam-prompt">' + esc(q.prompt) + '</div><div class="opt-grid">' + optsHtml + '</div>' + afterHtml + '</div>' +
          '<div class="row between"><span class="dim" style="font-size:12px">' + esc(q.source_label) + '</span>' + (ex.checked ? '<button type="button" class="btn primary" data-act="examNext">' + (ex.idx < ex.qids.length - 1 ? '下一题 ▸' : '完成结算 ▸') + '</button>' : '<button type="button" class="btn primary" data-act="examConfirm"' + (ex.sel < 0 ? ' disabled' : '') + '>确认答案 ✓</button>') + '</div>' +
        '</div></div>';
      return;
    }

    if (ui.screen === 'puzzle' && ui.puzzle) { renderPuzzleOverlay(); return; }
    overlayEl.innerHTML = '';
  }

  function renderPuzzleOverlay() {
    var pz = ui.puzzle;
    if (pz.kind === 'cabinet') {
      overlayEl.innerHTML = '<div class="backdrop"><div class="glass panel" style="height:460px;width:860px"><div class="panel-head"><h2>漏光矮柜 · 错开的桅杆与船帆</h2><button type="button" class="btn subtle" data-act="closePuzzle">返回</button></div><div class="pipe-stage"><p class="serif" style="font-size:18px;text-align:center;max-width:680px;line-height:1.7">桅杆画在木柜上，船帆画在墙面上。船尾地面有一道浅浅的擦痕，正对着墙上的船帆。</p>' + (pz.wrongPush ? '<div class="chip" style="border-color:#f28e88;color:#ffd0cc">从船头推反而离船帆更远了——换到「船尾」推推看！</div>' : '') + '<div class="row"><button type="button" class="btn" data-act="cabinetPush" data-k="bow">从船头一侧推柜</button><button type="button" class="btn primary" data-act="cabinetPush" data-k="stern">从船尾一侧推齐</button></div></div></div></div>';
      return;
    }
    if (pz.kind === 'bell') {
      var names = ['街口空窗', '隔壁杂货窗', '余烬工坊门灯'];
      var wins = names.map(function (n, i) { return '<div class="win-lamp' + (S.pipeJoint === i ? ' lit' : '') + '"><b>' + n + '</b><div style="margin-top:6px">' + (S.pipeJoint === i ? '● 连通' : '○ 熄灭') + '</div></div>'; }).join('');
      var target = ['short', 'short', 'long'];
      var beats = target.map(function (tp, i) { return '<span class="beat-dot' + (tp === 'long' ? ' long' : '') + (pz.seq.length > i && pz.seq[i] === tp ? ' hit' : '') + '"></span>'; }).join('');
      overlayEl.innerHTML = '<div class="backdrop"><div class="glass panel" style="height:540px;width:940px"><div class="panel-head"><h2>第二夜解谜 · 桥头铜管与「两短一长」</h2><button type="button" class="btn subtle" data-act="closePuzzle">返回</button></div><div class="pipe-stage"><div class="windows-row">' + wins + '</div><div class="row"><button type="button" class="btn" data-act="rotatePipe">转动黄铜接头 (' + names[S.pipeJoint] + ')</button><button type="button" class="btn subtle" data-act="demoPattern">重播两短一长</button></div><div class="beat-bar"><span class="soft" style="font-size:13px">声光拍点：</span>' + beats + '</div><div class="row"><button type="button" class="btn primary" data-act="tapKnock" data-k="short">● 短敲</button><button type="button" class="btn primary" data-act="tapKnock" data-k="long">━━━ 长敲</button><button type="button" class="btn subtle" data-act="resetKnock">重置</button></div></div></div></div>';
      return;
    }
    if (pz.kind === 'blotting') {
      overlayEl.innerHTML = '<div class="backdrop"><div class="glass panel" style="height:520px;width:960px"><div class="panel-head"><h2>第二夜仪式 · 三本夜班公簿划名</h2><button type="button" class="btn subtle" data-act="closePuzzle">返回</button></div><div class="pipe-stage"><p class="serif" style="font-size:18px;text-align:center;max-width:740px">对齐三本公簿的签名栏，压下吸墨纸，把总签名从钟兽面前彻底抽离。</p><div class="ledger-row"><div class="ledger-book' + (S.ledgersBlotted ? ' blotted' : '') + '"><b>同伴甲簿</b><div class="soft">' + (S.ledgersBlotted ? '已吸净' : ROLE_NAMES[S.signer]) + '</div></div><div class="ledger-book' + (S.ledgersBlotted ? ' blotted' : '') + '"><b>主公簿</b><div class="gold">' + (S.ledgersBlotted ? '总签名已断' : ROLE_NAMES[S.signer]) + '</div></div><div class="ledger-book' + (S.ledgersBlotted ? ' blotted' : '') + '"><b>同伴乙簿</b><div class="soft">' + (S.ledgersBlotted ? '已吸净' : ROLE_NAMES[S.signer]) + '</div></div></div>' + (S.ledgersBlotted ? '<div class="chip gold">三本已划名，前往钟楼击败噬页钟兽并交卷后生效。</div>' : '<button type="button" class="btn primary" data-act="doBlot">压下吸墨纸，划断总签名</button>') + '</div></div></div>';
    }
  }

  function renderModal() {
    if (!ui.modal) { modalEl.innerHTML = ''; return; }
    hideAreaBanner();
    unlockEl.classList.remove('on');
    var m = ui.modal;

    // 1. 《另一个伊甸》立体连通世界地图
    if (m === 'map') {
      var wmSvg = MinimapRenderer.renderWorldMapSvg(DATA.mapV2, {
        currentZone: S.zone,
        questZone: currentQuestZone(),
        unlockedZones: S.unlockedZones,
        visitedZones: S.visitedZones,
        discoveredSecrets: S.discoveredSecrets,
        openedChests: S.openedChests,
        sealedBoxes: S.sealedBoxes,
        defeatedFears: S.defeatedFears
      });
      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel"><div class="panel-head"><div><h2>雾灯世界地图 · 立体箱庭路线图</h2><div class="soft" style="font-size:12px">点击任一已解锁区域节点直接传送 · 显示探索度、暗路秘匣与 FEAR 讨伐状态</div></div><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div><div class="worldmap-stage">' + wmSvg + '</div></div></div>';
      return;
    }

    // 2. 通用五维属性分配 + 二级衍生面板 + 4槽装备 + 灵油与古籍圣物
    if (m === 'party') {
      var calc = computeTotalStats(), tot = calc.stats;
      var powerScore = calc.maxHp + (tot.atk + tot.def + tot.spd + tot.lck) * 14 + calc.borrowBonus * 10 + calc.perks.startBlock * 6 + calc.perks.firstTurnEnergy * 35;
      var avImgP = S.hero === 'lantern' ? imgs.expr_keeper : imgs.expr_friends;
      var avShiftP = S.hero === 'painter' ? 'translate3d(0,-50%,0)' : 'translate3d(0,0,0)';
      var statRows = PROG.stat_defs.map(function (sd) {
        var val = tot[sd.id] || 0, alloc = S.allocatedStats[sd.id] || 0;
        return '<div class="stat-row"><div class="row"><span class="stat-icon-box">' + renderStatSvg(sd.id, 24) + '</span><div><b style="color:' + sd.color + '">' + sd.name + ' (' + sd.short + ')</b><div class="dim" style="font-size:11px">' + esc(sd.effect) + '</div></div></div><div class="row"><b style="font-size:18px;min-width:24px;text-align:right">' + val + '</b><span class="dim" style="font-size:11px">(+' + alloc + ')</span><button type="button" class="stat-plus" data-act="addStat" data-k="' + sd.id + '"' + (S.freeStatPts > 0 ? '' : ' disabled') + '>+</button></div></div>';
      }).join('');

      var slotCards = ['cloak', 'tool', 'bookmark', 'relic'].map(function (sl) {
        var gid = S.equippedGear[sl], g = gid ? GEAR_MAP[gid] : null;
        return '<div class="equip-slot' + (g ? ' rar-' + g.rarity : '') + '"><div class="row between"><small class="dim">' + SLOT_LABEL[sl] + '</small>' + (g ? '<span class="rar-pill ' + g.rarity + '">' + RARITY_LABEL[g.rarity] + '</span>' : '<span class="dim" style="font-size:11px">空槽</span>') + '</div><b>' + (g ? esc(g.name) : '尚未装备') + '</b><small class="soft">' + (g ? esc(g.perk) : '探索掉落或工坊锻造解锁') + '</small></div>';
      }).join('');

      var invHtml = PROG.equipment_catalog.map(function (g) {
        var owned = S.ownedGear.indexOf(g.id) >= 0, eq = S.equippedGear[g.slot] === g.id;
        var forgeCost = { common: 60, rare: 160, epic: 300, legendary: 500 }[g.rarity] || 200;
        return '<div class="gear-item rar-' + g.rarity + ' row"><div><div class="row"><span class="rar-pill ' + g.rarity + '">' + RARITY_LABEL[g.rarity] + '</span><b>' + esc(g.name) + '</b><span class="dim" style="font-size:11px">' + SLOT_LABEL[g.slot] + '</span></div><div class="soft" style="font-size:11.5px;margin-top:3px">' + esc(g.perk) + '</div><div class="dim" style="font-size:11px">「' + esc(g.story) + '」</div></div>' +
          (owned ? '<button type="button" class="btn ' + (eq ? 'subtle' : 'primary') + '" style="min-height:36px;padding:0 12px;font-size:12px" data-act="equipGear" data-k="' + g.id + '"' + (eq ? ' disabled' : '') + '>' + (eq ? '已穿戴' : '穿戴') + '</button>' : '<button type="button" class="btn subtle" style="min-height:36px;padding:0 12px;font-size:12px" data-act="forgeGear" data-k="' + g.id + '">锻造 ✦' + forgeCost + '</button>') +
        '</div>';
      }).join('');

      var oilsRow = S.oils.map(function (oid, idx) {
        var o = oid ? combat.getOil(oid) : null;
        return '<span class="chip" style="gap:5px;display:inline-flex;align-items:center">' + (o ? (renderOilSvg(oid, 18) + esc(o.name)) : ('灵油槽 ' + (idx + 1) + '：空')) + '</span>';
      }).join('');
      var blessRow = S.ancientBlessings.length
        ? S.ancientBlessings.map(function (bid) { var bl = combat.getBlessing(bid); return bl ? '<span class="chip gold">★ ' + esc(bl.name) + '</span>' : ''; }).join('')
        : '<span class="dim" style="font-size:11.5px">尚未缔结（击败夜班 Boss 后三选一）</span>';

      modalEl.innerHTML =
        '<div class="backdrop"><div class="glass panel">' +
          '<div class="panel-head"><div><h2>角色成长 · 通用五维属性 & 4 槽装备</h2><div class="soft" style="font-size:12px">Lv.' + S.level + ' (EXP ' + S.xp + '/' + (S.level * 100) + ') · 可分配属性点：<b class="gold">' + S.freeStatPts + '</b> · 星页残卷：✦' + S.shards + '</div></div>' +
          '<div class="row">' + ROLES.map(function (r) { return '<button type="button" class="tier-chip' + (S.hero === r ? ' on' : '') + '" data-act="switchHero" data-k="' + r + '">' + ROLE_NAMES[r] + '</button>'; }).join('') + '<button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div></div>' +
          '<div class="panel-body">' +
            '<div class="split-left scroll">' +
              '<div class="party-hero-card"><div class="party-hero-ava">' + (avImgP ? '<img src="' + avImgP.src + '" style="transform:' + avShiftP + '" alt="">' : '') + '</div><div style="flex:1;min-width:0"><div class="row between"><b class="serif gold" style="font-size:16px">' + esc(PROG.character_chronicles[S.hero].name) + '</b><span class="chip gold">战力 ' + powerScore + '</span></div><div class="dim" style="font-size:11.5px;margin-top:2px">' + esc(ROLE_DESC[S.hero]) + '</div></div></div>' +
              '<div class="row between"><b class="gold">五维加点</b><div class="row"><button type="button" class="btn primary" style="min-height:30px;padding:0 10px;font-size:11.5px" data-act="autoAllocStats"' + (S.freeStatPts > 0 ? '' : ' disabled') + '>推荐一键加点</button><button type="button" class="btn subtle" style="min-height:30px;padding:0 10px;font-size:11.5px" data-act="respecStats">免费洗点</button></div></div>' +
              statRows +
              '<div class="derived-grid">' +
                '<div class="derived-cell"><small>最大生命</small><b>' + calc.maxHp + '</b></div>' +
                '<div class="derived-cell"><small>攻击加成</small><b>+' + calc.atkBonus + '</b></div>' +
                '<div class="derived-cell"><small>防御/抗破甲</small><b>+' + calc.defBonus + ' / -' + calc.shredResist + '</b></div>' +
                '<div class="derived-cell"><small>暴击/暴伤</small><b>' + calc.critChance + '% / ' + calc.critDamagePct + '%</b></div>' +
                '<div class="derived-cell"><small>破势加成</small><b>+' + calc.breakBonus + '</b></div>' +
                '<div class="derived-cell"><small>共鸣速率</small><b>+' + calc.resonanceEfficiencyPct + '%</b></div>' +
                '<div class="derived-cell"><small>首轮抽牌</small><b>' + calc.firstTurnHandSize + ' 张</b></div>' +
                '<div class="derived-cell"><small>残卷倍率</small><b>+' + calc.shardDropBonusPct + '%</b></div>' +
              '</div>' +
            '</div>' +
            '<div class="split-right scroll">' +
              '<b class="gold">当前 4 槽穿戴（披风 / 执具 / 书签 / 奇物）</b><div class="equip-slots">' + slotCards + '</div>' +
              '<div class="word-card"><b>3 槽雾灯灵油腰带</b><div class="row wrap">' + oilsRow + '</div><b>古籍圣物赐福</b><div class="row wrap">' + blessRow + '</div></div>' +
              '<b class="gold">工坊装备库（通关掉落或消耗星页残卷锻造）</b><div style="display:flex;flex-direction:column;gap:8px">' + invHtml + '</div>' +
            '</div>' +
          '</div>' +
        '</div></div>';
      return;
    }

    // 3. 雾灯牌匣 · 抽卡 / 编组 / 卡牌升+ / 真言火漆附魔
    if (m === 'gacha') {
      var deck = S.customDecks[S.hero] || defaultDeckFor(S.hero);
      var bodyHtml = '';
      if (ui.gachaTab === 'pull') {
        var resHtml = ui.gachaResults.length
          ? '<div class="gacha-results">' + ui.gachaResults.map(function (r) {
              var c = r.card;
              var artSvg = (typeof renderCardIllustrationSvg === 'function') ? renderCardIllustrationSvg(c.id, cardArtTag(c), c.rarity) : '';
              return '<div class="gacha-card rar-' + c.rarity + '"><div class="gacha-plate">' + artSvg + '</div><div class="row between"><span class="rar-pill ' + c.rarity + '">' + RARITY_LABEL[c.rarity] + '</span><span class="gold" style="font-size:11px">' + (r.isNew ? 'NEW!' : '+35✦') + '</span></div><b>' + esc(c.name) + ' (' + c.cost + '费)</b><small>' + esc(c.description) + '</small></div>';
            }).join('') + '</div>'
          : '<div class="word-card" style="text-align:center;padding:34px"><b class="serif gold" style="font-size:20px">雾灯牌匣 · 抽取精良、史诗与传说强卡</b><div class="soft" style="margin-top:8px">概率公示：传说 14% · 史诗 30% · 精良 56%（五连抽必出史诗或传说！）<br>已收录抽卡池强卡：' + S.ownedGachaCards.length + ' / ' + PROG.gacha_cards.length + ' 张</div></div>';
        bodyHtml = '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:14px">' + resHtml +
          '<div class="row" style="justify-content:center;margin-top:auto"><button type="button" class="btn" data-act="pullGacha" data-k="1">单抽一次（✦100）</button><button type="button" class="btn primary" data-act="pullGacha" data-k="5">五连抽 · 保底史诗+（✦450）</button><button type="button" class="btn subtle" data-act="gachaTab" data-k="deck">编组与真言附魔 (' + deck.length + '张) ▸</button></div></div>';
      } else {
        var allOwned = PROG.gacha_cards.filter(function (c) { return S.ownedGachaCards.indexOf(c.id) >= 0; });
        var schools = wordForge.getAllSchools();
        var sealStrip = '<div class="seal-strip">' + schools.map(function (sc) {
          var cnt = S.wordForge.seals[sc.id] || 0;
          return '<button type="button" class="seal-pill' + (ui.selectedSealSchool === sc.id ? ' sel' : '') + '" data-act="pickSealSchool" data-k="' + sc.id + '" title="' + esc(sc.combat_effect.summary_zh) + '">' + renderEnchantSvg(sc.id, 15) + esc(sc.name_zh) + ' ×' + cnt + '</button>';
        }).join('') + '</div>';
        var atkCnt = 0, grdCnt = 0, costSum = 0;
        for (var di = 0; di < deck.length; di++) {
          var dc = combat.getCard(deck[di].id, deck[di].upgraded, deck[di].enchant);
          if (!dc) continue;
          costSum += (dc.cost || 0);
          if (dc.tags && dc.tags.indexOf('attack') >= 0) atkCnt++;
          if (dc.tags && dc.tags.indexOf('guard') >= 0) grdCnt++;
        }
        var miniArt = function (c) { return (typeof renderCardIllustrationSvg === 'function') ? '<div class="deck-mini-svg">' + renderCardIllustrationSvg(c.id, cardArtTag(c), c.rarity || 'common') + '</div>' : ''; };
        var selSch = wordForge.getSchoolById(ui.selectedSealSchool);
        bodyHtml =
          sealStrip +
          '<div class="panel-body">' +
            '<div class="split-left scroll">' +
              '<div class="row between"><b class="gold">' + ROLE_NAMES[S.hero] + ' 出战牌组（' + deck.length + ' 张）</b><button type="button" class="btn subtle" style="min-height:28px;font-size:11.5px" data-act="resetDeck">恢复默认</button></div>' +
              '<div class="deck-curve"><span>⚔ 攻 <b>' + atkCnt + '</b></span><span>🛡 防 <b>' + grdCnt + '</b></span><span>✦ 均费 <b>' + (deck.length ? (costSum / deck.length).toFixed(2) : '0') + '</b></span></div>' +
              deck.map(function (inst, idx) {
                var c = combat.getCard(inst.id, inst.upgraded, inst.enchant);
                return '<div class="stat-row rar-' + (c.rarity || 'common') + '" style="flex-wrap:wrap"><div class="row">' + miniArt(c) + '<div><b style="color:' + (inst.upgraded ? '#9effc6' : '#fff0c8') + '">' + esc(c.name) + '</b> <span class="dim">(' + c.cost + '费)</span>' + (inst.enchant ? (' <span class="chip gold" style="padding:1px 5px">' + renderEnchantSvg(inst.enchant, 12) + ' ' + esc(wordForge.getSchoolById(inst.enchant).name_zh) + '</span>') : '') + '</div></div>' +
                  '<div class="row" style="gap:4px">' +
                    (!inst.upgraded ? '<button type="button" class="btn subtle" style="min-height:28px;min-width:54px;font-size:11px;padding:0 7px" data-act="upgradeDeckCard" data-k="' + idx + '">✦60升+</button>' : '') +
                    '<button type="button" class="btn subtle" style="min-height:28px;min-width:44px;font-size:11px;padding:0 7px" data-act="enchantDeckCard" data-k="' + idx + '">镶' + esc(selSch ? selSch.name_zh.slice(0, 2) : '印') + '</button>' +
                    (inst.enchant ? '<button type="button" class="btn subtle" style="min-height:28px;min-width:38px;font-size:11px;padding:0 6px" data-act="unEnchantDeckCard" data-k="' + idx + '">卸印</button>' : '') +
                    '<button type="button" class="btn subtle" style="min-height:28px;min-width:38px;font-size:11px;padding:0 6px" data-act="removeDeckCard" data-k="' + idx + '">移</button>' +
                  '</div></div>';
              }).join('') +
            '</div>' +
            '<div class="split-right scroll">' +
              '<div class="word-card"><b class="gold">当前选中：' + esc(selSch ? (selSch.seal_name_zh + ' — ' + selSch.combat_effect.summary_zh) : '') + '</b><div class="dim">每掌握 3 个同学派英文词自动铸 1 枚火漆印 · 改镶或卸印无损退回！</div></div>' +
              '<b class="gold">已抽到的强力卡牌库</b>' +
              (allOwned.length ? allOwned.map(function (c) { return '<div class="gear-item rar-' + c.rarity + ' row"><div class="row">' + miniArt(c) + '<div><span class="rar-pill ' + c.rarity + '">' + RARITY_LABEL[c.rarity] + '</span> <b>' + esc(c.name) + '</b> (' + c.cost + '费)<div class="soft" style="font-size:11.5px">' + esc(c.description) + '</div></div></div><button type="button" class="btn primary" style="min-height:34px;font-size:12px;padding:0 12px;flex-shrink:0" data-act="addDeckCard" data-k="' + c.id + '">加入牌组</button></div>'; }).join('') : '<div class="soft">尚未抽到新牌，切回「雾灯抽卡」用星页残卷试试手气吧！</div>') +
            '</div>' +
          '</div>';
      }
      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel"><div class="panel-head"><div><h2>雾灯牌匣 · 抽卡、升级与真言火漆附魔</h2><div class="soft" style="font-size:12px">当前星页残卷：<b class="gold">✦ ' + S.shards + '</b> · 掌握英文单词铸造真言火漆印</div></div><div class="row"><button type="button" class="tier-chip' + (ui.gachaTab === 'pull' ? ' on' : '') + '" data-act="gachaTab" data-k="pull">雾灯抽卡</button><button type="button" class="tier-chip' + (ui.gachaTab === 'deck' ? ' on' : '') + '" data-act="gachaTab" data-k="deck">编组/附魔</button><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div></div>' + bodyHtml + '</div></div>';
      return;
    }

    // 4. 阅览桌营地 · 书卷精读锻造（答英文阅读题免费升 +）
    if (m === 'smith') {
      var st = ui.smithState, dk = S.customDecks[S.hero] || [];
      var smithBody = '';
      if (!st.question) {
        smithBody = '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:10px">' +
          '<div class="soft">选择一张未升级卡牌，挑战 1 道情景短阅读英文题：<b class="gold">答对免费升格「+」并奖残卷</b>；答错收入错题本且可二选一（温习回血 +25% HP / ✦35 保底锻造）。</div>' +
          '<div class="map-grid" style="grid-template-columns:repeat(3,1fr)">' + dk.map(function (inst, idx) {
            if (inst.upgraded) return '';
            var cd = combat.getCard(inst.id, false, inst.enchant);
            var up = combat.getCard(inst.id, true, inst.enchant);
            return '<button type="button" class="gear-item' + (st.cardIdx === idx ? ' rar-legendary' : '') + '" style="flex-direction:column;align-items:flex-start;gap:4px" data-act="pickSmithCard" data-k="' + idx + '"><b>' + esc(cd.name) + ' → <span style="color:#9effc6">' + esc(up.name) + '</span></b><small class="soft">' + esc(up.description) + '</small></button>';
          }).join('') + '</div>' +
          '<div class="row" style="justify-content:flex-end;margin-top:auto"><button type="button" class="btn primary" data-act="startSmithQuiz"' + (st.cardIdx < 0 ? ' disabled' : '') + '>翻开锻造英文卷 ▸</button></div>' +
        '</div>';
      } else if (!st.feedback) {
        smithBody = '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:14px">' +
          '<div class="exam-prompt">' + esc(st.question.prompt) + '</div>' +
          '<div class="opt-grid">' + st.question.options.map(function (o, i) { return '<button type="button" class="opt-btn" data-act="answerSmithQuiz" data-k="' + i + '"><i>' + 'ABCD'[i] + '</i><span>' + esc(o) + '</span></button>'; }).join('') + '</div>' +
        '</div>';
      } else {
        var fb = st.feedback;
        smithBody = '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:14px">' +
          '<div class="word-card"><div class="word-head"><strong>' + esc(fb.word) + '</strong><span class="soft">' + esc(fb.phonetic) + '</span><span class="gold">' + esc(fb.pos) + ' · ' + esc(fb.meaning_zh) + '</span><span class="status-tag ' + (fb.correct ? 'mastered' : 'wrong') + '">' + (fb.correct ? '精读成功 · 免费升+' : '已入错题本') + '</span></div><div>' + esc(fb.explanation) + '</div><div class="soft">' + esc(fb.example_en) + '<br>' + esc(fb.example_zh) + '</div></div>' +
          (st.fallbackTicket
            ? '<div class="row" style="justify-content:center;gap:16px"><button type="button" class="btn" data-act="smithFallback" data-k="comfort_heal">温习小憩回血 (+' + st.fallbackOpts.comfort_heal.healHp + ' HP)</button><button type="button" class="btn primary" data-act="smithFallback" data-k="shard_smith">消耗 ✦' + st.fallbackOpts.shard_smith.costShards + ' 保底升+</button></div>'
            : '<div class="row" style="justify-content:flex-end"><button type="button" class="btn primary" data-act="closeModal">完成锻造，返回长廊 ▸</button></div>') +
        '</div>';
      }
      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel"><div class="panel-head"><h2>阅览桌营地 · 书卷精读锻造台</h2><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div>' + smithBody + '</div></div>';
      return;
    }

    // 5. 《另一个伊甸》风双语《雾灯博物图鉴》（12 条目 + 24 核心词单练直跳）
    if (m === 'bestiary') {
      var entries = wordForge.getBestiaryEntries(ui.bestiaryCat === 'ALL' ? null : { category: ui.bestiaryCat });
      var pickedB = wordForge.getBestiaryEntry(ui.bestiaryPick) || entries[0] || DATA.bestiary.entries[0];
      var encMap = (S.wordForge && S.wordForge.bestiarySeen) ? S.wordForge.bestiarySeen : {};
      var bRec = encMap[pickedB.id] || { seen: 0, defeated: 0 };
      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel">' +
        '<div class="panel-head"><div><h2>雾灯博物图鉴 · 双语生态与弱点档案</h2><div class="soft" style="font-size:12px">收录全普通怪 / 双怪编队 / ▲FEAR 强敌 / ★夜班 Boss · 每条绑定 2 个地道核心英文词</div></div><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div>' +
        '<div class="panel-body">' +
          '<div class="split-left"><div class="row wrap">' + ['ALL', 'road', 'elite', 'dual_formation', 'fear', 'boss'].map(function (c) { return '<button type="button" class="tier-chip' + (ui.bestiaryCat === c ? ' on' : '') + '" data-act="bestiaryCat" data-k="' + c + '">' + BESTIARY_CAT_LABEL[c] + '</button>'; }).join('') + '</div>' +
          '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:6px">' + entries.map(function (e) {
            var er = encMap[e.id] || { seen: 0, defeated: 0 };
            return '<button type="button" class="vocab-row' + (pickedB.id === e.id ? ' on' : '') + '" data-act="bestiaryPick" data-k="' + e.id + '"><div><b>' + esc(e.name) + '</b> <span class="dim" style="font-size:11px">' + esc(e.en_name) + '</span></div><span class="status-tag ' + (e.is_fear ? 'wrong' : (er.defeated > 0 ? 'mastered' : 'learning')) + '">' + (e.is_fear ? 'FEAR' : (er.defeated > 0 ? ('已讨伐×' + er.defeated) : e.location_zh.slice(0, 3))) + '</span></button>';
          }).join('') + '</div></div>' +
          '<div class="split-right scroll" style="gap:9px;padding:12px 16px">' +
            '<div class="row between"><div><b class="serif gold" style="font-size:20px">' + esc(pickedB.name) + '</b> <span class="soft">' + esc(pickedB.en_name) + '</span></div><span class="chip">' + esc(pickedB.location_zh) + ' · 击破 ' + bRec.defeated + '</span></div>' +
            '<div class="derived-grid"><div class="derived-cell"><small>HP</small><b>' + pickedB.base_stats.hp + '</b></div><div class="derived-cell"><small>ATK</small><b>' + pickedB.base_stats.atk + '</b></div><div class="derived-cell"><small>DEF</small><b>' + pickedB.base_stats.def + '</b></div><div class="derived-cell"><small>破势线</small><b>' + (pickedB.base_stats.break_threshold || '无') + '</b></div></div>' +
            '<div class="word-card" style="padding:10px 12px"><b class="gold">绑定核心英文词（点击直跳单练）</b><div class="row wrap">' + pickedB.keywords.map(function (kw, idx) {
              return '<button type="button" class="btn primary" style="min-height:36px;font-size:12px;padding:0 12px" data-act="trainBestiaryWord" data-k="' + pickedB.id + '|' + idx + '">' + esc(kw.word) + ' (' + kw.tier + ' · ' + esc(kw.meaning_zh) + ') ▸</button>';
            }).join('') + '</div></div>' +
            '<div class="word-card" style="padding:10px 12px"><b class="gold">弱点与破势攻略</b><div>' + esc(pickedB.weakness_and_break_tip.zh) + '</div><div class="dim" style="font-size:11.5px">' + esc(pickedB.weakness_and_break_tip.en) + '</div></div>' +
            '<div class="word-card" style="padding:10px 12px"><b>双语风味档案 · ' + esc(pickedB.bilingual_lore.title_zh) + '</b><div class="soft" style="font-size:12.5px">' + esc(pickedB.bilingual_lore.entry_zh) + '</div><div class="dim" style="font-family:Georgia,serif;font-size:12px">' + esc(pickedB.bilingual_lore.entry_en) + '</div></div>' +
          '</div>' +
        '</div>' +
      '</div></div>';
      return;
    }

    if (m === 'quest') {
      var clues = [
        ['开场序幕与角色档案', S.onboardingDone],
        ['第一夜 · 签下续借条（' + ROLE_NAMES[S.signer] + '）', S.signed],
        ['系统解锁 · 装备与通用五维属性', S.systems.equip],
        ['系统解锁 · 雾灯牌匣抽卡与真言附魔', S.systems.gacha],
        ['隐藏道路发现（' + Object.keys(S.discoveredSecrets).length + ' / 6）', Object.keys(S.discoveredSecrets).length > 0],
        ['FEAR 强敌讨伐（' + Object.keys(S.defeatedFears).length + ' / 3）', Object.keys(S.defeatedFears).length > 0],
        ['第二夜 · 铜管「两短一长」与三本划名', S.bellUnlocked && S.ledgersBlotted],
        ['第三夜 · 三根带子与钟盘前任守灯人', S.formerCleared],
        ['真结局 · 三联送还《让码头来接你》', S.hiddenEndingDone]
      ];
      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel"><div class="panel-head"><h2>任务日志与箱庭进度</h2><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div><div class="panel-body"><div class="split-left scroll"><div class="word-card"><b class="gold">当前主线目标（第 ' + S.night + ' 夜）</b><div>' + esc(currentQuestText()) + '</div></div><div class="word-card"><b>已收集馆藏（' + S.collections.length + ' / 3）</b><div class="soft">' + (S.collections.length ? S.collections.join(' · ') : '尚未解封英文封印箱') + '</div></div><div class="word-card"><b>直切章节体验</b><div class="row wrap" style="margin-top:6px"><button type="button" class="btn subtle" data-act="setNight" data-k="1">第一夜</button><button type="button" class="btn subtle" data-act="setNight" data-k="2">第二夜</button><button type="button" class="btn subtle" data-act="setNight" data-k="3">第三夜</button></div></div></div><div class="split-right scroll"><b class="gold">里程碑与探索线索</b>' +
        clues.map(function (c) { return '<div class="row between" style="padding:8px 12px;border-radius:6px;background:rgba(14,24,42,0.8);border:1px solid var(--line-soft)"><span>' + esc(c[0]) + '</span><span class="status-tag ' + (c[1] ? 'mastered' : 'learning') + '">' + (c[1] ? '已达成' : '待探索') + '</span></div>'; }).join('') +
      '</div></div></div></div>';
      return;
    }

    if (m === 'vocab') {
      var list = Q_ALL.filter(function (q) {
        if (ui.vocabTier !== 'ALL' && q.tier !== ui.vocabTier) return false;
        var rec = S.vocab[q.id], st = rec ? rec.status : 'new';
        if (ui.vocabStatus !== 'ALL' && st !== ui.vocabStatus) return false;
        return true;
      });
      var picked = Q_MAP[ui.vocabPick] || list[0] || Q_ALL[0];
      var pRec = S.vocab[picked.id];
      var pSchId = wordForge.getSchoolForQuestion(picked.id);
      var pSch = wordForge.getSchoolById(pSchId);
      var wrongIds = Q_ALL.filter(function (q) { return S.vocab[q.id] && S.vocab[q.id].status === 'wrong'; }).map(function (q) { return q.id; });
      var carriedBoxes = DATA.english.sealed_boxes.filter(function (b) { return S.sealedBoxes[b.id] && S.sealedBoxes[b.id].carried && S.sealedBoxes[b.id].status !== 'opened'; });

      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel"><div class="panel-head"><div><h2>150 词全英文单词本 · 真言词缀联动</h2><div class="soft" style="font-size:12px">已收录 ' + Object.keys(S.vocab).length + '/150 · 每掌握 3 个同学派词铸造 1 枚火漆印，每掌握 5 词额外 +1 属性点！</div></div><div class="row"><button type="button" class="btn subtle" data-act="openModal" data-k="bestiary">博物图鉴 ▸</button><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div></div><div class="panel-body"><div class="split-left"><div class="row wrap">' +
        ['ALL', 'L1', 'L2', 'L3'].map(function (t) { return '<button type="button" class="tier-chip' + (ui.vocabTier === t ? ' on' : '') + '" data-act="vTier" data-k="' + t + '">' + (t === 'ALL' ? '全部150' : t) + '</button>'; }).join('') +
        ['ALL', 'wrong', 'learning', 'mastered'].map(function (s) { return '<button type="button" class="tier-chip' + (ui.vocabStatus === s ? ' on' : '') + '" data-act="vStatus" data-k="' + s + '">' + ({ ALL: '全态', wrong: '错题', learning: '学习中', mastered: '已掌握' }[s]) + '</button>'; }).join('') +
      '</div><div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:6px">' +
        (list.length ? list.slice(0, 80).map(function (q) {
          var r = S.vocab[q.id], st = r ? r.status : 'new';
          return '<button type="button" class="vocab-row' + (picked.id === q.id ? ' on' : '') + '" data-act="vPick" data-k="' + q.id + '"><div><b>' + esc(q.word) + '</b> <span class="dim" style="font-size:12px">' + esc(q.meaning_zh) + '</span></div><span class="status-tag ' + (st === 'new' ? 'learning' : st) + '">' + ({ wrong: '错题', learning: '学习中', mastered: '已掌握', new: q.tier }[st]) + '</span></button>';
        }).join('') : '<div class="word-card soft" style="text-align:center;padding:24px">当前筛选下暂无词条，去答几道英文题或切换筛选条件吧！</div>') +
      '</div></div><div class="split-right scroll">' +
        '<div class="word-head"><strong>' + esc(picked.word) + '</strong><span class="soft">' + esc(picked.phonetic) + '</span><span class="tier-pill ' + picked.tier + '">' + picked.tier + ' ' + esc(picked.tier_label) + '</span>' + (pSch ? ('<span class="chip gold">' + renderEnchantSvg(pSch.id, 13) + ' ' + esc(pSch.name_zh) + '</span>') : '') + '</div>' +
        '<div class="gold">' + esc(picked.pos) + ' · ' + esc(picked.meaning_zh) + '</div>' +
        '<div class="soft" style="font-size:13px">' + (pRec ? '练习 ' + pRec.seen + ' 次（对' + pRec.right + '/错' + pRec.wrong + '/连对' + pRec.streak + '）' : '尚未作答') + '</div>' +
        '<div class="word-card"><div><b>搭配：</b>' + esc(picked.collocation) + '</div><div><b>例句：</b>' + esc(picked.example_en) + '</div><div class="soft">' + esc(picked.example_zh) + '</div><div class="dim">' + esc(picked.explanation) + '</div></div>' +
        (carriedBoxes.length ? '<div class="word-card"><b class="gold">随身待解封封印箱</b><div class="row wrap">' + carriedBoxes.map(function (bx) { return '<button type="button" class="btn subtle" data-act="openCarriedBox" data-k="' + bx.id + '">解封：' + esc(bx.title) + '</button>'; }).join('') + '</div></div>' : '') +
        '<div class="row wrap" style="margin-top:auto"><button type="button" class="btn primary" data-act="startWrongReview">' + (wrongIds.length ? '错题专项复习（' + Math.min(5, wrongIds.length) + ' 题）' : '按 ' + S.tier + ' 练 3 题赚残卷') + '</button><button type="button" class="btn subtle" data-act="practiceSingleWord" data-k="' + picked.id + '">单练此词</button></div>' +
      '</div></div></div></div>';
      return;
    }

    if (m === 'system') {
      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel" style="width:780px;height:520px"><div class="panel-head"><h2>系统与测试设置 (v1.0)</h2><button type="button" class="btn subtle" data-act="closeModal">返回</button></div><div class="pipe-stage" style="align-items:stretch">' +
        '<div class="row between"><span>音频与连击递进音效</span><button type="button" class="btn subtle" data-act="toggleMute">' + (S.mute ? '已静音 · 开启' : '开启中 · 静音') + '</button></div>' +
        '<div class="row between"><span>一键全解锁体验（含 600 残卷 + 5 属性点 + 2 枚真言火漆印）</span><button type="button" class="btn primary" data-act="unlockAllDemo">一键全解锁</button></div>' +
        '<div class="row between"><span>重看开场动画 → 角色档案 → 入职手册</span><button type="button" class="btn subtle" data-act="startFreshOnboarding">重温完整开场</button></div>' +
        '<div class="row between"><span>回到标题扉页</span><button type="button" class="btn" data-act="backToCover">返回扉页</button></div>' +
        '<div class="row between"><span>清空存档重头开始</span><button type="button" class="btn danger" data-act="resetSave">清空重开</button></div>' +
      '</div></div></div>';
    }
  }

  // === 虚拟摇杆（严格松手即停 + 双击/长按/外圈奔跑） ===
  var joyPid = null, joyCenterX = 0, joyMaxR = 44;
  function registerDirTap(dir) {
    var now = performance.now();
    if (ui.lastTap.dir === dir && (now - ui.lastTap.at) < 340) ui.doubleTapSprint = true;
    ui.lastTap = { dir: dir, at: now };
  }
  function stopMotion() {
    joyPid = null; ui.joyAxis = 0; ui.joyMode = 'idle'; ui.speed = 0;
    ui.walkTargetX = null; ui.sprinting = false; ui.doubleTapSprint = false; ui.moveHoldSec = 0; ui.keys = {};
    if (partyTrain) partyTrain.stopImmediately();
    updateJoystickVisual();
  }
  function updateJoystickVisual() {
    var knob = document.getElementById('joy-knob'), base = document.getElementById('joy-base'), gait = document.getElementById('joy-gait');
    if (knob) knob.style.transform = 'translate3d(' + Math.round(ui.joyAxis * joyMaxR) + 'px,0,0)';
    var isRun = ui.sprinting || ui.joyMode === 'run';
    var isWalk = !isRun && (ui.joyMode === 'walk' || ui.speed > 0.05);
    if (base) { base.classList.toggle('walk', isWalk); base.classList.toggle('run', isRun); }
    if (gait) { gait.classList.toggle('on', isWalk || isRun); gait.classList.toggle('run', isRun); gait.textContent = isRun ? '疾跑' : '漫步'; }
  }
  function applyJoyPointer(clientX, isInitialDown) {
    var rect = stage.getBoundingClientRect(), scale = rect.width / (ui.stageW || 1280);
    var dx = (clientX - joyCenterX) / (scale || 1), norm = Math.max(-1, Math.min(1, dx / joyMaxR));
    if (Math.abs(norm) < 0.14) { ui.joyAxis = 0; ui.joyMode = 'idle'; }
    else {
      var d = norm < 0 ? -1 : 1;
      if (isInitialDown) registerDirTap(d);
      ui.joyAxis = norm;
      ui.joyMode = (Math.abs(norm) >= 0.72 || ui.doubleTapSprint || ui.moveHoldSec >= 0.55) ? 'run' : 'walk';
      S.dir = d;
    }
    updateJoystickVisual();
  }

  function cardStageCenter(el) {
    var sr = stage.getBoundingClientRect(), sw = ui.stageW || 1280;
    if (!el || !sr.width) return { x: sw * 0.5, y: 580 };
    var er = el.getBoundingClientRect();
    return { x: ((er.left + er.width * 0.5) - sr.left) / sr.width * sw, y: ((er.top + er.height * 0.5) - sr.top) / sr.height * 720 };
  }

  function updateCombatPreview(slot, cardEl) {
    if (ui.screen !== 'combat' || !ui.battle) return;
    ui.hoverSlot = slot;
    var b = ui.battle, pv = slot >= 0 ? combat.previewPlay(b, slot, ui.targetIdx) : null;
    var box = document.getElementById('combat-preview');
    if (box) {
      if (pv) {
        var pts = ['【' + pv.card.name + '】'];
        if (pv.hpDmg > 0) pts.push('预计 ' + pv.hpDmg + ' 伤');
        if (pv.gainBlock > 0) pts.push('护盾 +' + pv.gainBlock);
        if (pv.willShatterArmor) pts.push('💥破甲');
        if (pv.willBreak) pts.push('⚡破势');
        if (pv.isLethal) pts.push('☠可斩杀!');
        box.textContent = pts.join(' · ');
      } else box.textContent = b.log;
    }
    if (world.setBattleHover) {
      if (pv && pv.canAfford && !b.result && !ui.enemyActing && !b.pendingScry) {
        var el = cardEl || overlayEl.querySelector('[data-slot="' + slot + '"]');
        var pt = cardStageCenter(el);
        var isAtk = pv.card.tags && pv.card.tags.indexOf('attack') >= 0;
        var lFlags = [false, false, false];
        if (Array.isArray(pv.targets)) for (var k = 0; k < pv.targets.length; k++) lFlags[pv.targets[k].enemyIndex] = !!pv.targets[k].isLethal;
        world.setBattleHover(slot, pt.x, pt.y, isAtk, pv.card.rarity === 'legendary', pv.targetIndex, !!pv.isLethal, lFlags);
      } else world.setBattleHover(-1);
    }
  }

  function refreshEnemyTargetPreviewOverlays(slot) {
    var b = ui.battle;
    if (!b) return;
    var pv = slot >= 0 ? combat.previewPlay(b, slot, ui.targetIdx) : null;
    var pvMap = {};
    if (pv && pv.targets) for (var i = 0; i < pv.targets.length; i++) pvMap[pv.targets[i].enemyIndex] = pv.targets[i];
    for (var fi = 0; fi < b.enemies.length; fi++) {
      var foe = b.enemies[fi];
      var plate = overlayEl.querySelector('[data-enemy-plate="' + fi + '"]');
      if (!plate || !foe.alive) continue;
      plate.classList.toggle('targeted', fi === ui.targetIdx);
      var meter = plate.querySelector('.meter');
      var oldCut = meter ? meter.querySelector('.meter-preview-cut') : null;
      if (oldCut) oldCut.parentNode.removeChild(oldCut);
      var tProj = pvMap[fi];
      if (meter && tProj && tProj.projectedHpLoss > 0) {
        var hpPct = Math.max(0, Math.min(100, Math.round(100 * foe.hp / Math.max(1, foe.maxHp))));
        var afterPct = Math.max(0, Math.min(100, Math.round(100 * tProj.projectedHpAfter / Math.max(1, foe.maxHp))));
        var div = document.createElement('div');
        div.className = 'meter-preview-cut';
        div.style.left = afterPct + '%';
        div.style.width = Math.max(2, hpPct - afterPct) + '%';
        meter.appendChild(div);
      }
    }
  }

  // === 双模出牌手势：零门槛点击出牌 + 尖塔式拖拽磁吸瞄准多敌人 ===
  var dragCard = null;
  function findClosestEnemyByScreenX(clientX) {
    var sr = stage.getBoundingClientRect();
    if (!sr.width || !ui.battle) return ui.targetIdx;
    var sx = (clientX - sr.left) / sr.width * (ui.stageW || 1280);
    var bestIdx = ui.targetIdx, bestD = 9999;
    var eCount = ui.battle.enemies.length;
    for (var i = 0; i < eCount; i++) {
      if (!ui.battle.enemies[i].alive) continue;
      var pos = world.getBattleSlotPos(i, eCount);
      var d = Math.abs(pos.x - sx);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    return bestIdx;
  }

  stage.addEventListener('pointerdown', function (e) {
    audio.unlock();
    var jz = e.target.closest('#joy-zone');
    if (jz && ui.screen === 'explore' && !ui.modal) {
      e.preventDefault();
      ui.walkTargetX = null;
      var r = jz.getBoundingClientRect();
      joyCenterX = r.left + r.width * 0.5; joyPid = e.pointerId;
      if (jz.setPointerCapture) { try { jz.setPointerCapture(e.pointerId); } catch (err) {} }
      applyJoyPointer(e.clientX, true);
      return;
    }
    var cb = e.target.closest('[data-slot]');
    if (cb && ui.screen === 'combat' && !cb.disabled) {
      var sl = Number(cb.getAttribute('data-slot'));
      dragCard = { slot: sl, el: cb, startX: e.clientX, startY: e.clientY, active: false, pointerId: e.pointerId };
      updateCombatPreview(sl, cb);
      refreshEnemyTargetPreviewOverlays(sl);
    }
  });
  stage.addEventListener('pointermove', function (e) {
    if (joyPid !== null && e.pointerId === joyPid) { e.preventDefault(); applyJoyPointer(e.clientX); return; }
    if (dragCard && e.pointerId === dragCard.pointerId && ui.screen === 'combat' && ui.battle) {
      if (dragCard.startY - e.clientY > 28) dragCard.active = true;
      if (dragCard.active) {
        var nearE = findClosestEnemyByScreenX(e.clientX);
        if (nearE !== ui.targetIdx) {
          ui.targetIdx = nearE;
          refreshEnemyTargetPreviewOverlays(dragCard.slot);
        }
        updateCombatPreview(dragCard.slot, dragCard.el);
      }
    }
  });
  function releasePointers(e) {
    if (joyPid !== null && (!e || e.pointerId === joyPid)) stopMotion();
    if (dragCard && (!e || e.pointerId === dragCard.pointerId)) {
      var dc = dragCard;
      dragCard = null;
      if (dc.active && e && (dc.startY - e.clientY) > 48 && ui.screen === 'combat' && ui.battle && !ui.enemyActing) {
        ui.suppressClickUntil = performance.now() + 260;
        handleAction('playCard', String(dc.slot));
      }
    }
  }
  window.addEventListener('pointerup', releasePointers);
  window.addEventListener('pointercancel', releasePointers);
  window.addEventListener('lostpointercapture', releasePointers);
  window.addEventListener('blur', function () { stopMotion(); if (partyTrain) partyTrain.onBlur(); audio.suspend(true); });
  window.addEventListener('focus', function () { audio.suspend(false); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { stopMotion(); if (partyTrain) partyTrain.onBlur(); audio.suspend(true); } else audio.suspend(false); });
  stage.addEventListener('mouseover', function (e) {
    var cb = e.target.closest('[data-slot]');
    if (cb && ui.screen === 'combat') {
      var sl = Number(cb.getAttribute('data-slot'));
      if (ui.hoverSlot !== sl) { updateCombatPreview(sl, cb); refreshEnemyTargetPreviewOverlays(sl); }
    } else if (ui.screen === 'combat' && ui.hoverSlot >= 0 && !e.target.closest('#hand-fan')) {
      updateCombatPreview(-1);
      refreshEnemyTargetPreviewOverlays(-1);
    }
  });

  stage.addEventListener('click', function (e) {
    if (performance.now() < ui.suppressClickUntil) return;
    var entBtn = e.target.closest('[data-ent]');
    if (entBtn && ui.screen === 'explore' && !ui.modal) {
      var eid = entBtn.getAttribute('data-ent'), list = getExploreEntitiesWithRoam();
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === eid) {
          if (Math.abs(list[i].x - S.x) <= 185 && (list[i].lane || 'main') === (S.lane || 'main')) interactEntity(list[i]);
          else toast('请走近「' + list[i].label + '」再互动');
          return;
        }
      }
    }
    var btn = e.target.closest('[data-act]');
    if (btn) {
      if (btn.disabled) return;
      handleAction(btn.getAttribute('data-act'), btn.getAttribute('data-k'));
      return;
    }
    if (e.target.closest('.dlg-box')) {
      if (ui.screen === 'cutscene' && ui.cutscene) { handleAction('nextCutscene', ''); return; }
      if (ui.screen === 'dialogue' && ui.dialogue) {
        var isLastD = ui.dialogue.idx >= ui.dialogue.lines.length - 1;
        if (!(isLastD && ui.dialogue.choices && ui.dialogue.choices.length)) handleAction('nextDialogue', '');
      }
      return;
    }
    if (ui.screen === 'explore' && !ui.modal && !e.target.closest('#joy-zone') && !e.target.closest('button') && ui.screenToWorldX) {
      var srTap = stage.getBoundingClientRect();
      if (srTap.width > 0 && srTap.height > 0) {
        var tapX = (e.clientX - srTap.left) / srTap.width * (ui.stageW || 1280);
        var tapY = (e.clientY - srTap.top) / srTap.height * 720;
        if (tapY >= 240 && tapY <= 685) {
          var lCfg = NaturalNav.getLaneConfig(DATA.mapV2, S.zone, S.lane || 'main', currentSubStage());
          var wxTap = Math.max(lCfg.minX, Math.min(lCfg.maxX, ui.screenToWorldX(tapX)));
          if (Math.abs(wxTap - S.x) > 16) { ui.walkTargetX = wxTap; audio.sfx('click'); }
        }
      }
    }
  });

  function enableFullDemo(openModalName) {
    S.started = true; S.onboardingDone = true; S.prologueDone = true; S.signed = true;
    S.systems.worldMap = true; S.systems.equip = true; S.systems.gacha = true;
    S.unlockedZones = { hall: true, street: true, corridor: true, vault: true, bridge: true, bookbinder: true };
    if (S.shards < 600) S.shards = 600;
    if (S.freeStatPts < 5) S.freeStatPts = 5;
    if (S.ownedGear.indexOf('cloak_starfold') < 0) S.ownedGear.push('cloak_starfold');
    if (S.ownedGear.indexOf('tool_azure_quill') < 0) S.ownedGear.push('tool_azure_quill');
    if ((S.wordForge.seals.swift || 0) < 1) S.wordForge.seals.swift = 1;
    if ((S.wordForge.seals.piercing || 0) < 1) S.wordForge.seals.piercing = 1;
    if (!S.oils[0]) S.oils[0] = 'oil_amber_spark';
    if (!S.oils[1]) S.oils[1] = 'oil_star_shield';
    if (!S.oils[2]) S.oils[2] = 'oil_doom_ink';
    persist();
    ui.screen = 'explore';
    ui.entities = buildZoneEntities();
    ui.modal = openModalName || '';
    renderAll();
  }

  function handleAction(act, k) {
    audio.unlock();
    if (act === 'startGame') { audio.sfx('open'); if (!S.onboardingDone) return startNewPlayerOnboarding(); return travelTo(S.zone || 'street', S.x, { indoorWorkshop: S.indoorWorkshop, atClockBack: S.atClockBack, deepCorridor: S.deepCorridor, lane: S.lane }); }
    if (act === 'startFreshOnboarding') { ui.modal = ''; return startNewPlayerOnboarding(); }
    if (act === 'fullPreviewStart') { enableFullDemo(''); toast('已开启 v1.0 全系统体验（含 600 残卷、3 瓶灵油与 2 枚真言火漆印）', 3200); return; }
    if (act === 'openFullEquip') { enableFullDemo('party'); return; }
    if (act === 'openFullGacha') { enableFullDemo('gacha'); return; }
    if (act === 'openCoverBestiary') { ui.screen = 'explore'; ui.entities = buildZoneEntities(); ui.modal = 'bestiary'; renderAll(); return; }
    if (act === 'unlockAllDemo') { enableFullDemo(''); showUnlock('★ v1.0 全系统解锁（含 600 残卷 / 3 瓶灵油 / 火漆印）'); return; }

    if (act === 'pickChar') { ui.charPick = k; audio.sfx('click'); renderOverlay(); return; }
    if (act === 'confirmChar') return finishCharSelectAndShowGuide();
    if (act === 'nextGuide') { ui.guidePage = Math.min(PROG.onboarding_handbook.length - 1, ui.guidePage + 1); audio.sfx('turn'); renderOverlay(); return; }
    if (act === 'prevGuide') { ui.guidePage = Math.max(0, ui.guidePage - 1); audio.sfx('turn'); renderOverlay(); return; }
    if (act === 'finishGuide') return finishGuideAndEnterStreet();

    if (act === 'setTier') { S.tier = k; persist(); toast('已切换英语难度：' + k); renderAll(); return; }
    if (act === 'cycleTime') { S.timeOfDay = S.timeOfDay === 'night' ? 'dawn' : (S.timeOfDay === 'dawn' ? 'day' : 'night'); persist(); renderHud(); return; }
    if (act === 'openModal') { stopMotion(); toastEl.classList.remove('on'); unlockEl.classList.remove('on'); hideAreaBanner(); ui.modal = k; audio.sfx('click'); renderModal(); return; }
    if (act === 'closeModal') { ui.modal = ''; audio.sfx('click'); renderAll(); return; }
    if (act === 'interactNear') { if (ui.nearEntity) interactEntity(ui.nearEntity); return; }

    // === 通用五维加点 / 洗点 / 装备穿戴与锻造 ===
    if (act === 'addStat') {
      if (S.freeStatPts <= 0) return;
      S.freeStatPts--;
      S.allocatedStats[k] = (S.allocatedStats[k] || 0) + 1;
      if (k === 'vit') S.hp += 6;
      audio.sfx('chime'); persist(); renderModal(); renderHud(); return;
    }
    if (act === 'autoAllocStats') {
      if (S.freeStatPts <= 0) return;
      var prio = { lantern: ['def', 'vit', 'atk'], painter: ['atk', 'lck', 'spd'], clockmaker: ['spd', 'atk', 'lck'] }[S.hero] || ['atk', 'def', 'spd'];
      var nPts = S.freeStatPts;
      for (var pi = 0; pi < nPts; pi++) {
        var keyP = prio[pi % prio.length];
        S.allocatedStats[keyP] = (S.allocatedStats[keyP] || 0) + 1;
        if (keyP === 'vit') S.hp += 6;
      }
      S.freeStatPts = 0;
      audio.sfx('chime'); persist(); toast('已按「' + ROLE_NAMES[S.hero] + '」流派一键分配 ' + nPts + ' 点！'); renderModal(); renderHud(); return;
    }
    if (act === 'respecStats') {
      var back = 0, sk = Object.keys(S.allocatedStats);
      for (var ri = 0; ri < sk.length; ri++) { back += (S.allocatedStats[sk[ri]] || 0); S.allocatedStats[sk[ri]] = 0; }
      S.freeStatPts += back;
      S.hp = Math.min(computeTotalStats().maxHp, S.hp);
      audio.sfx('turn'); persist(); toast('已免费返还全部 ' + back + ' 点属性点'); renderModal(); renderHud(); return;
    }
    if (act === 'equipGear') {
      var g = GEAR_MAP[k]; if (!g) return;
      var oldMax = computeTotalStats().maxHp;
      S.equippedGear[g.slot] = g.id;
      var newMax = computeTotalStats().maxHp;
      S.hp = Math.max(1, Math.min(newMax, S.hp + Math.max(0, newMax - oldMax)));
      audio.sfx('equip'); persist(); toast('已穿戴「' + g.name + '」'); renderAll(); return;
    }
    if (act === 'forgeGear') {
      var fg = GEAR_MAP[k]; if (!fg) return;
      var cost = { common: 60, rare: 160, epic: 300, legendary: 500 }[fg.rarity] || 200;
      if (S.shards < cost) { toast('星页残卷不足（需 ✦' + cost + '）'); return; }
      S.shards -= cost; S.ownedGear.push(fg.id); S.equippedGear[fg.slot] = fg.id;
      audio.sfx('win'); persist(); toast('工坊锻造成功并穿戴「' + fg.name + '」！'); renderAll(); return;
    }

    // === 抽卡、编组、升+ 与真言火漆印附魔 ===
    if (act === 'gachaTab') { ui.gachaTab = k; renderModal(); return; }
    if (act === 'pullGacha') { doGachaPull(Number(k)); return; }
    if (act === 'pickSealSchool') { ui.selectedSealSchool = k; audio.sfx('click'); renderModal(); return; }
    if (act === 'upgradeDeckCard') {
      var dkU = S.customDecks[S.hero], uiIdx = Number(k);
      if (!dkU[uiIdx] || dkU[uiIdx].upgraded) return;
      if (S.shards < 60) { toast('星页残卷不足（需 ✦60）'); return; }
      S.shards -= 60;
      dkU[uiIdx].upgraded = true;
      audio.sfx('win'); persist(); toast('已将「' + combat.getCard(dkU[uiIdx].id, true).name + '」锻造升级为 + 版！'); renderModal(); renderHud(); return;
    }
    if (act === 'enchantDeckCard') {
      var dkE = S.customDecks[S.hero], eiIdx = Number(k);
      var app = wordForge.applyEnchantment(S.wordForge, dkE[eiIdx], ui.selectedSealSchool);
      if (!app.ok) {
        var reasons = { no_seal_available: '当前学派火漆印不足（掌握 3 个同学派英文词即可铸 1 枚）', incompatible_card_tag: '此真言学派仅限攻击牌镶嵌！', same_enchant: '该卡牌已镶嵌同一学派真言' };
        toast(reasons[app.reason] || '无法镶嵌该火漆印');
        return;
      }
      S.wordForge = app.state;
      dkE[eiIdx] = app.card;
      audio.sfx('chime'); persist();
      toast('真言附魔成功！' + (app.refundedSchool ? '（旧火漆印已无损退回）' : ''));
      renderModal(); return;
    }
    if (act === 'unEnchantDeckCard') {
      var dkR = S.customDecks[S.hero], riIdx = Number(k);
      var rem = wordForge.removeEnchantment(S.wordForge, dkR[riIdx]);
      if (rem.ok) { S.wordForge = rem.state; dkR[riIdx] = rem.card; audio.sfx('turn'); persist(); toast('已无损卸下火漆印'); renderModal(); }
      return;
    }
    if (act === 'addDeckCard') {
      var dk = S.customDecks[S.hero];
      if (dk.length >= 16) { toast('出战牌组上限 16 张，请先移出一张旧牌'); return; }
      dk.unshift(normalizeCardInst(k, S.hero));
      audio.sfx('equip'); persist(); toast('已将「' + combat.getCard(k).name + '」编入出战牌组'); renderModal(); return;
    }
    if (act === 'removeDeckCard') {
      var dk2 = S.customDecks[S.hero];
      if (dk2.length <= 8) { toast('出战牌组至少保留 8 张牌'); return; }
      dk2.splice(Number(k), 1); audio.sfx('click'); persist(); renderModal(); return;
    }
    if (act === 'resetDeck') { S.customDecks[S.hero] = defaultDeckFor(S.hero); persist(); toast('已恢复默认职业牌组'); renderModal(); return; }

    // === 阅览桌营地书卷精读锻造 ===
    if (act === 'pickSmithCard') { ui.smithState.cardIdx = Number(k); audio.sfx('click'); renderModal(); return; }
    if (act === 'startSmithQuiz') {
      var cInst = S.customDecks[S.hero][ui.smithState.cardIdx];
      var campId = 'camp_corridor_night' + S.night + '_' + Date.now();
      var resSm = wordForge.startTomeSmithing(S.wordForge, campId, cInst, S.vocab, S.tier);
      if (!resSm.ok) { toast('暂无法发起锻造：' + resSm.reason); return; }
      S.wordForge = resSm.state;
      ui.smithState.ticket = resSm.view.ticket;
      ui.smithState.question = resSm.view.question;
      ui.smithState.feedback = null;
      renderModal(); return;
    }
    if (act === 'answerSmithQuiz') {
      var smIdx = ui.smithState.cardIdx, dkS = S.customDecks[S.hero];
      var calcS = computeTotalStats();
      var subRes = wordForge.submitTomeSmithing(S.wordForge, ui.smithState.ticket, Number(k), dkS[smIdx], { maxHp: calcS.maxHp, shards: S.shards });
      if (!subRes.ok) { toast('提交异常：' + subRes.reason); return; }
      S.wordForge = subRes.state;
      ui.smithState.feedback = subRes.feedback;
      recordVocabAnswer(subRes.notebookEvent.question_id, !!subRes.correct);
      if (subRes.correct) {
        dkS[smIdx] = subRes.card;
        S.shards += subRes.bonusShards || 0;
        audio.sfx('win');
        toast('精读答对！免费升级「' + combat.getCard(dkS[smIdx].id, true).name + '」并获 ✦' + (subRes.bonusShards || 0));
      } else {
        ui.smithState.fallbackTicket = subRes.fallbackTicket;
        ui.smithState.fallbackOpts = subRes.fallbackOptions;
        audio.sfx('wrong');
      }
      persist(); renderModal(); renderHud(); return;
    }
    if (act === 'smithFallback') {
      var fiIdx = ui.smithState.cardIdx, dkF = S.customDecks[S.hero], calcF = computeTotalStats();
      var fbRes = wordForge.applyFallbackSmithing(S.wordForge, ui.smithState.fallbackTicket, k, dkF[fiIdx], { hp: S.hp, maxHp: calcF.maxHp, shards: S.shards });
      if (!fbRes.ok) { toast(fbRes.reason === 'insufficient_shards' ? '星页残卷不足（需 ✦35）' : '无法执行'); return; }
      S.wordForge = fbRes.state;
      ui.smithState.fallbackTicket = '';
      if (fbRes.choice === 'comfort_heal') {
        S.hp = Math.min(calcF.maxHp, S.hp + (fbRes.targetHealHp || fbRes.healedHp || 0));
        toast('温习小憩回血 +' + (fbRes.targetHealHp || fbRes.healedHp || 0) + ' HP！');
      } else {
        S.shards -= fbRes.shardsSpent;
        dkF[fiIdx] = fbRes.card;
        toast('消耗 ✦' + fbRes.shardsSpent + ' 完成保底升+！');
      }
      audio.sfx('chime'); persist(); ui.modal = ''; renderAll(); return;
    }

    // === 博物图鉴 ===
    if (act === 'bestiaryCat') { ui.bestiaryCat = k; renderModal(); return; }
    if (act === 'bestiaryPick') { ui.bestiaryPick = k; renderModal(); return; }
    if (act === 'trainBestiaryWord') {
      var parts = String(k).split('|');
      var qInfo = wordForge.getBestiaryTrainingQuestion(parts[0], Number(parts[1]));
      if (qInfo && qInfo.question) {
        ui.modal = '';
        openExam('review', { title: '博物图鉴 · 词条单练', sub: '答对赢星页残卷并解锁真言火漆印', qids: [qInfo.question.id] });
      } else {
        toast('暂未找到该词条题目');
      }
      return;
    }

    // === 演出与对话 ===
    if (act === 'nextCutscene') {
      if (ui.cutscene) {
        var cs = ui.cutscene, sh = cs.shots[cs.shotIdx], ln = sh.lines[cs.lineIdx];
        if (cs.typed < ln.text.length) { cs.typed = ln.text.length; renderOverlay(); return; }
        audio.sfx('turn');
        if (cs.lineIdx < sh.lines.length - 1) { cs.lineIdx++; cs.typed = 0; renderOverlay(); return; }
        if (cs.shotIdx < cs.shots.length - 1) { cs.shotIdx++; cs.lineIdx = 0; cs.typed = 0; cs.shotAge = 0; renderOverlay(); return; }
        var done = cs.onFinish; ui.cutscene = null;
        if (done) done();
        if (ui.screen === 'cutscene' && !ui.cutscene) { ui.screen = 'explore'; renderAll(); }
        return;
      }
      ui.screen = 'explore'; renderAll(); return;
    }
    if (act === 'skipCutscene') {
      var ds = ui.cutscene ? ui.cutscene.onFinish : null;
      ui.cutscene = null;
      if (ds) ds();
      if (ui.screen === 'cutscene' && !ui.cutscene) { ui.screen = 'explore'; renderAll(); }
      return;
    }
    if (act === 'nextDialogue') {
      audio.sfx('click');
      if (ui.dialogue && ui.dialogue.idx < ui.dialogue.lines.length - 1) { ui.dialogue.idx++; renderOverlay(); return; }
      var cb = ui.dialogue ? ui.dialogue.onDone : null;
      ui.dialogue = null; ui.screen = 'explore';
      if (cb) cb();
      if (ui.screen === 'explore' && !ui.dialogue) renderAll();
      return;
    }
    if (act === 'dlgChoice') {
      var ch = ui.dialogue && ui.dialogue.choices ? ui.dialogue.choices[Number(k)] : null;
      ui.dialogue = null;
      if (ch && ch.act) { ch.act(); if (ui.screen === 'dialogue' && !ui.dialogue) { ui.screen = 'explore'; renderAll(); } }
      else { ui.screen = 'explore'; renderAll(); }
      return;
    }

    // === v1.0 深度战斗交互 ===
    if (act === 'selectEnemy' && ui.battle) {
      var idxE = Number(k);
      if (ui.battle.enemies[idxE] && ui.battle.enemies[idxE].alive) {
        ui.targetIdx = idxE; audio.sfx('click'); renderOverlay();
      }
      return;
    }
    if (act === 'toggleDeckPeek' && ui.battle) { ui.deckPeekOpen = !ui.deckPeekOpen; audio.sfx('click'); renderOverlay(); return; }
    if (act === 'openPileTab' && ui.battle) {
      if (ui.deckPeekOpen && ui.pileViewTab === k) ui.deckPeekOpen = false;
      else { ui.deckPeekOpen = true; ui.pileViewTab = k; }
      audio.sfx('click'); renderOverlay(); return;
    }
    if (act === 'swapVC' && ui.battle && !ui.enemyActing) {
      var vcRes = combat.swapCompanionVC(ui.battle, k);
      if (vcRes) {
        ui.hoverSlot = -1;
        world.triggerBattleEvents(vcRes.events, { roleId: vcRes.toRole, enemyCount: ui.battle.enemies.length });
        audio.sfx('vc_horn');
        renderOverlay();
      }
      return;
    }
    if (act === 'useOil' && ui.battle && !ui.enemyActing) {
      var oRes = combat.useOil(ui.battle, Number(k), ui.targetIdx);
      if (oRes) {
        S.oils = ui.battle.oils.slice(); persist();
        world.triggerBattleEvents(oRes.events, { roleId: ui.battle.roleId, enemyCount: ui.battle.enemies.length });
        audio.sfx('potion_drink');
        if (ui.battle.result === 'win') setTimeout(function () { audio.sfx('win'); }, 240);
        renderOverlay();
      }
      return;
    }
    if (act === 'toggleScryPick' && ui.battle && ui.battle.pendingScry) {
      var scI = Number(k);
      ui.scryDiscard[scI] = !ui.scryDiscard[scI];
      audio.sfx('click'); renderOverlay(); return;
    }
    if (act === 'confirmScry' && ui.battle && ui.battle.pendingScry) {
      var disArr = [];
      for (var si2 = 0; si2 < ui.battle.pendingScry.cards.length; si2++) if (ui.scryDiscard[si2]) disArr.push(si2);
      ui.scryDiscard = {};
      combat.resolveScry(ui.battle, disArr);
      audio.sfx('turn'); renderOverlay(); return;
    }
    if (act === 'castResonance' && ui.battle && !ui.enemyActing) {
      var rRes = combat.triggerResonance(ui.battle);
      if (rRes) {
        ui.deckPeekOpen = false; ui.hoverSlot = -1;
        world.setBattleHover(-1);
        world.triggerBattleEvents(rRes.events, { roleId: ui.battle.roleId, enemyCount: ui.battle.enemies.length });
        audio.sfx('legendary');
        if (ui.battle.result === 'win') setTimeout(function () { audio.sfx('win'); }, 280);
        renderOverlay();
      }
      return;
    }
    if (act === 'playCard' && ui.battle && !ui.enemyActing && !ui.battle.pendingScry) {
      ui.deckPeekOpen = false;
      var slotIdx = Number(k), cardEl = overlayEl.querySelector('[data-slot="' + slotIdx + '"]'), fromPt = cardStageCenter(cardEl);
      var res = combat.playCard(ui.battle, slotIdx, ui.targetIdx, { interactiveScry: true });
      if (res) {
        ui.scryDiscard = {};
        world.setBattleHover(-1);
        world.triggerBattleEvents(res.events, { roleId: ui.battle.roleId, enemyCount: ui.battle.enemies.length, cardX: fromPt.x, cardY: fromPt.y });
        if (res.crit || res.broke) audio.sfx('crit');
        else if (res.finalDmg > 0) audio.sfx('slash');
        else audio.sfx('guard');
        if (ui.battle.result === 'win') setTimeout(function () { audio.sfx('win'); }, 260);
        ui.hoverSlot = -1;
        renderOverlay();
      }
      return;
    }
    if (act === 'endTurn' && ui.battle && !ui.enemyActing && !ui.battle.pendingScry) {
      ui.enemyActing = true; ui.hoverSlot = -1;
      world.setBattleHover(-1);
      world.triggerEnemyWindup();
      renderOverlay();
      setTimeout(function () {
        if (ui.screen !== 'combat' || !ui.battle) { ui.enemyActing = false; return; }
        var keepSlot = ui.battle.roleId === 'clockmaker' && ui.battle.hand.length ? 0 : -1;
        var er = combat.endTurn(ui.battle, keepSlot);
        if (er) {
          world.triggerBattleEvents(er.events, { roleId: ui.battle.roleId, enemyCount: ui.battle.enemies.length });
          if (er.doomExecutions && er.doomExecutions.length) audio.sfx('doom_execute');
          else audio.sfx(er.totalHurt > 0 ? 'hurt' : 'block_hit');
        }
        if (ui.battle.result === 'lose') audio.sfx('fail');
        ui.enemyActing = false;
        ui.battleDealAnim = !ui.battle.result;
        renderOverlay();
      }, 170);
      return;
    }
    if (act === 'battleWinContinue' && ui.battleContext) {
      S.oils = ui.battle.oils.slice();
      if (ui.battle.bonusShards > 0) { S.shards += ui.battle.bonusShards; }
      recordBestiarySeen(ui.battle.encounterId, true);
      persist();
      if (ui.battleContext.isBoss && !ui.pendingBlessings) {
        var offers = combat.offerAncientBlessings(Date.now() & 0xffff, S.ancientBlessings);
        if (offers && offers.length) { ui.pendingBlessings = offers; renderOverlay(); return; }
      }
      var onW = ui.battleContext.onWin;
      audio.setMode(world.getZone(S.zone).music);
      if (onW) onW();
      return;
    }
    if (act === 'pickBlessing' && ui.battleContext) {
      combat.applyAncientBlessing(S, k);
      persist();
      toast('已缔结古籍圣物：「' + combat.getBlessing(k).name + '」', 3000);
      ui.pendingBlessings = null;
      var onWb = ui.battleContext.onWin;
      audio.setMode(world.getZone(S.zone).music);
      if (onWb) onWb();
      return;
    }
    if (act === 'skipBlessing' && ui.battleContext) {
      ui.pendingBlessings = null;
      var onWs = ui.battleContext.onWin;
      audio.setMode(world.getZone(S.zone).music);
      if (onWs) onWs();
      return;
    }
    if (act === 'battleRetry' && ui.battle) { S.hp = computeTotalStats().maxHp; openBattle(ui.battle.encounterId, ui.battleContext); return; }
    if (act === 'battleRetreat') {
      var wasRoam = ui.battleContext && ui.battleContext.roamingId;
      ui.battle = null; ui.pendingBlessings = null; ui.screen = 'explore';
      if (wasRoam) { ui.roamCooldown = 2.4; S.x = Math.max(140, S.x - S.dir * 52); }
      audio.setMode(world.getZone(S.zone).music);
      renderAll(); return;
    }

    // === 书卷 / 解谜 / 单词本 ===
    if (act === 'examPick' && ui.exam && !ui.exam.checked) { ui.exam.sel = Number(k); audio.sfx('click'); renderOverlay(); return; }
    if (act === 'examConfirm' && ui.exam && !ui.exam.checked && ui.exam.sel >= 0) {
      var q = Q_MAP[ui.exam.qids[ui.exam.idx]], ok = ui.exam.sel === q.answer_index;
      ui.exam.checked = true; if (ok) ui.exam.rightCount++;
      recordVocabAnswer(q.id, ok); audio.sfx(ok ? 'right' : 'wrong'); renderOverlay(); return;
    }
    if (act === 'examNext' && ui.exam) {
      if (ui.exam.idx < ui.exam.qids.length - 1) { ui.exam.idx++; ui.exam.sel = -1; ui.exam.checked = false; audio.sfx('turn'); renderOverlay(); return; }
      var rc = ui.exam.rightCount, tot = ui.exam.qids.length, fn = ui.exam.onFinish, md = ui.exam.mode; ui.exam = null;
      if (fn) fn(rc, tot); else { ui.screen = 'explore'; if (md === 'review') ui.modal = 'vocab'; toast('练习完成：答对 ' + rc + '/' + tot); renderAll(); }
      return;
    }
    if (act === 'examExit') { var wr = ui.exam && ui.exam.mode === 'review'; ui.exam = null; ui.screen = 'explore'; if (wr) ui.modal = 'vocab'; renderAll(); return; }

    if (act === 'closePuzzle') { ui.puzzle = null; ui.screen = 'explore'; renderAll(); return; }
    if (act === 'cabinetPush') {
      if (k === 'bow') { ui.puzzle.wrongPush = true; audio.sfx('wrong'); renderOverlay(); return; }
      S.cabinetAligned = true; S.unlockedZones.vault = true; persist(); ui.puzzle = null; ui.entities = buildZoneEntities(); audio.sfx('win');
      openDialogue([{ speaker: '隐藏书库之门开启', face: '', text: '从船尾推齐了桅杆与船帆！隐藏书库「纸码头」已永久敞开。' }], [{ label: '步入隐藏书库', act: function () { travelTo('vault', 260); } }, { label: '留在长廊', act: function () { ui.screen = 'explore'; renderAll(); } }]);
      return;
    }
    if (act === 'rotatePipe') { S.pipeJoint = (S.pipeJoint + 1) % 3; ui.puzzle.seq = []; audio.sfx('click'); persist(); renderOverlay(); return; }
    if (act === 'demoPattern') { audio.sfx('pattern_demo'); toast('示范拍子：短（●）— 短（●）— 长（━━━）'); return; }
    if (act === 'resetKnock') { ui.puzzle.seq = []; renderOverlay(); return; }
    if (act === 'tapKnock') {
      audio.sfx(k === 'long' ? 'knock_long' : 'knock_short');
      if (S.pipeJoint !== 2) { toast('请先转动接头接通「余烬工坊门灯」'); return; }
      ui.puzzle.seq.push(k);
      if (ui.puzzle.seq[ui.puzzle.seq.length - 1] !== ['short', 'short', 'long'][ui.puzzle.seq.length - 1]) { ui.puzzle.seq = []; toast('拍子顺序不对，按「短→短→长」再试'); renderOverlay(); return; }
      if (ui.puzzle.seq.length === 3) {
        S.bellUnlocked = true; persist(); ui.puzzle = null; ui.entities = buildZoneEntities(); audio.sfx('win');
        openDialogue([{ speaker: '余烬工坊门开了！', face: 'apprentice', expr: 0, text: '屋里回敲两下推门而出：「师傅！这回我记得把葱挑出来啦！」' }], null, function () { travelTo('bridge', 260, { indoorWorkshop: true }); });
        return;
      }
      renderOverlay(); return;
    }
    if (act === 'doBlot') { S.ledgersBlotted = true; persist(); audio.sfx('stamp'); ui.entities = buildZoneEntities(); toast('三本公簿总签名已吸墨划断！'); renderOverlay(); return; }

    if (act === 'fastTravel') return travelTo(k);
    if (act === 'setNight') { S.night = Number(k); persist(); toast('切换主线追踪：第 ' + k + ' 夜'); renderModal(); renderHud(); return; }
    if (act === 'switchHero') {
      S.hero = k; S.hp = Math.min(computeTotalStats().maxHp, S.hp);
      partyTrain.resetAt(S.zone, S.x, S.lane, S.dir, currentSubStage(), { leaderRole: S.hero, companions: getCompanions() });
      persist(); ui.entities = buildZoneEntities(); toast('已切换领队角色：' + ROLE_NAMES[k]); renderAll(); return;
    }
    if (act === 'vTier' || act === 'vStatus') {
      if (act === 'vTier') ui.vocabTier = k; else ui.vocabStatus = k;
      var matched = Q_ALL.filter(function (q) {
        if (ui.vocabTier !== 'ALL' && q.tier !== ui.vocabTier) return false;
        var st = S.vocab[q.id] ? S.vocab[q.id].status : 'new';
        if (ui.vocabStatus !== 'ALL' && st !== ui.vocabStatus) return false;
        return true;
      });
      if (matched.length && !matched.some(function (q) { return q.id === ui.vocabPick; })) ui.vocabPick = matched[0].id;
      renderModal(); return;
    }
    if (act === 'vPick') { ui.vocabPick = k; renderModal(); return; }
    if (act === 'practiceSingleWord') { openExam('review', { title: '单词本 · 单词精练', sub: '答对赚取星页残卷与真言火漆印', qids: [k] }); return; }
    if (act === 'startWrongReview') {
      var wids = Q_ALL.filter(function (q) { return S.vocab[q.id] && S.vocab[q.id].status === 'wrong'; }).map(function (q) { return q.id; });
      openExam('review', wids.length ? { title: '单词本 · 错题专项复习', sub: '答对移出错题队列并赚星页残卷', qids: wids.slice(0, 5) } : { title: '单词本 · 每日三题练习', sub: '当前档位 ' + S.tier, tier: S.tier, count: 3 });
      return;
    }
    if (act === 'openCarriedBox') { ui.modal = ''; triggerSealedBox(k); return; }
    if (act === 'toggleMute') { S.mute = !S.mute; audio.setMute(S.mute); persist(); renderModal(); return; }
    if (act === 'backToCover') { ui.modal = ''; ui.screen = 'cover'; persist(); renderAll(); return; }
    if (act === 'resetSave') { try { localStorage.removeItem(STORAGE_KEY); } catch (e) {} S = freshSave(); partyTrain.resetAt(S.zone, S.x, S.lane, S.dir, currentSubStage(), { leaderRole: S.hero, companions: getCompanions() }); rebuildEcology(); ui.modal = ''; ui.screen = 'cover'; toast('已清空存档'); renderAll(); return; }
  }

  document.addEventListener('keydown', function (e) {
    if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && !ui.keys.left) { ui.keys.left = true; ui.walkTargetX = null; registerDirTap(-1); }
    if ((e.code === 'ArrowRight' || e.code === 'KeyD') && !ui.keys.right) { ui.keys.right = true; ui.walkTargetX = null; registerDirTap(1); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') ui.keys.shift = true;
    if (e.code === 'KeyE' && ui.screen === 'explore' && !ui.modal && ui.nearEntity) interactEntity(ui.nearEntity);
    if ((e.code === 'Space' || e.code === 'Enter') && !ui.modal) {
      if (ui.screen === 'cutscene' && ui.cutscene) { e.preventDefault(); handleAction('nextCutscene', ''); return; }
      if (ui.screen === 'dialogue' && ui.dialogue) {
        var atEnd = ui.dialogue.idx >= ui.dialogue.lines.length - 1;
        if (!(atEnd && ui.dialogue.choices && ui.dialogue.choices.length)) { e.preventDefault(); handleAction('nextDialogue', ''); return; }
      }
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      if (ui.modal) { ui.modal = ''; renderAll(); }
      else if (ui.screen === 'puzzle') { ui.puzzle = null; ui.screen = 'explore'; renderAll(); }
      else if (ui.screen === 'dialogue') { ui.dialogue = null; ui.screen = 'explore'; renderAll(); }
      else if (ui.screen === 'explore') { ui.modal = 'system'; renderModal(); }
    }
  });
  document.addEventListener('keyup', function (e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { ui.keys.left = false; if (!ui.keys.right) { ui.doubleTapSprint = false; ui.moveHoldSec = 0; } }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { ui.keys.right = false; if (!ui.keys.left) { ui.doubleTapSprint = false; ui.moveHoldSec = 0; } }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') ui.keys.shift = false;
  });

  function fitStage() {
    var w = window.innerWidth, h = window.innerHeight, portrait = w < h;
    wrap.classList.toggle('portrait', portrait);
    if (portrait) { stopMotion(); audio.suspend(true); return; }
    audio.suspend(false);
    var aspect = Math.max(1280 / 720, Math.min(1680 / 720, w / Math.max(1, h)));
    var stageW = Math.round(720 * aspect);
    ui.stageW = stageW;
    stage.style.width = stageW + 'px';
    stage.style.height = '720px';
    var sc = Math.min(w / stageW, h / 720);
    stage.style.transform = 'translate3d(-50%,-50%,0) scale(' + sc.toFixed(5) + ')';
    world.setViewport(stageW, 720);
  }
  window.addEventListener('resize', fitStage);

  var lastTs = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    ui.t += dt;

    if (ui.screen === 'cover' || ui.screen === 'char_select' || ui.screen === 'handbook') {
      world.renderCover(S.hero, isWearingCloak(), ui.t, dt);
    } else if (ui.screen === 'cutscene' && ui.cutscene) {
      var sh = ui.cutscene.shots[ui.cutscene.shotIdx], ln = sh.lines[ui.cutscene.lineIdx];
      ui.cutscene.shotAge = (ui.cutscene.shotAge || 0) + dt;
      var prevLen = Math.floor(ui.cutscene.typed);
      ui.cutscene.typed = Math.min(ln.text.length, ui.cutscene.typed + dt * 32);
      if (Math.floor(ui.cutscene.typed) !== prevLen) {
        var ct = document.getElementById('cine-text');
        if (ct) ct.textContent = ln.text.slice(0, Math.floor(ui.cutscene.typed));
      }
      world.renderCutscene(sh.bg, { zoom: sh.zoom || 1.05, dx: Math.sin(ui.t * 0.4) * 14, dy: 0 }, ui.t, dt, {
        scene: sh.scene || '', speakerFace: ln.face || '', hero: S.hero, shotAge: ui.cutscene.shotAge
      });
    } else if (ui.screen === 'combat' && ui.battle) {
      world.renderBattle(ui.battle, isWearingCloak(), ui.t, dt, ui.targetIdx);
    } else {
      if (ui.edgeCooldown > 0) ui.edgeCooldown = Math.max(0, ui.edgeCooldown - dt);
      if (ui.roamCooldown > 0) ui.roamCooldown = Math.max(0, ui.roamCooldown - dt);

      var sub = currentSubStage();
      var laneNow = S.lane === 'back' ? 'back' : 'main';
      var laneCfg = NaturalNav.getLaneConfig(DATA.mapV2, S.zone, laneNow, sub);
      var axis = ui.joyAxis, fromKeys = false;
      if (axis === 0 && ui.screen === 'explore' && !ui.modal) {
        if (ui.keys.left && !ui.keys.right) { axis = -0.55; fromKeys = true; }
        else if (ui.keys.right && !ui.keys.left) { axis = 0.55; fromKeys = true; }
      }

      if (ui.laneTrans) {
        ui.laneTrans.u += dt / 0.36;
        if (ui.laneTrans.u >= 1) {
          S.lane = ui.laneTrans.to;
          laneNow = S.lane;
          ui.laneTrans = null;
          persist();
          renderHud();
        }
      }

      var prevX = S.x, prevSprint = ui.sprinting, prevSpeed = ui.speed, moveDir = 0;
      if (ui.screen === 'explore' && !ui.modal && !ui.laneTrans && Math.abs(axis) >= 0.14) {
        ui.walkTargetX = null;
        ui.moveHoldSec += dt;
        ui.sprinting = !!(ui.doubleTapSprint || ui.moveHoldSec >= 0.55 || Math.abs(axis) >= 0.72 || (fromKeys && ui.keys.shift));
        moveDir = axis < 0 ? -1 : 1;
        S.x = Math.max(laneCfg.minX, Math.min(laneCfg.maxX, S.x + moveDir * (ui.sprinting ? 345 : 165) * dt));
        S.dir = moveDir;
        ui.speed = ui.sprinting ? 1.0 : 0.45;
        ui.stepTimer -= dt;
        if (ui.stepTimer <= 0 && Math.abs(S.x - prevX) > 0.2) { audio.sfx(ui.sprinting ? 'step_run' : 'step_walk'); ui.stepTimer = ui.sprinting ? 0.24 : 0.42; }
      } else if (ui.screen === 'explore' && !ui.modal && !ui.laneTrans && typeof ui.walkTargetX === 'number') {
        var diffTap = ui.walkTargetX - S.x;
        if (Math.abs(diffTap) <= 12) { ui.walkTargetX = null; ui.speed = 0; ui.sprinting = false; }
        else {
          moveDir = diffTap < 0 ? -1 : 1;
          var runTap = Math.abs(diffTap) > 240, stepV = (runTap ? 320 : 175) * dt;
          if (stepV >= Math.abs(diffTap)) { S.x = Math.max(laneCfg.minX, Math.min(laneCfg.maxX, ui.walkTargetX)); ui.walkTargetX = null; }
          else S.x = Math.max(laneCfg.minX, Math.min(laneCfg.maxX, S.x + moveDir * stepV));
          S.dir = moveDir; ui.sprinting = runTap; ui.speed = runTap ? 1.0 : 0.48;
          ui.stepTimer -= dt;
          if (ui.stepTimer <= 0 && Math.abs(S.x - prevX) > 0.2) { audio.sfx(runTap ? 'step_run' : 'step_walk'); ui.stepTimer = runTap ? 0.24 : 0.42; }
        }
      } else {
        ui.speed = 0; ui.sprinting = false; ui.moveHoldSec = 0; ui.stepTimer = 0.08;
      }

      if (prevSprint !== ui.sprinting || (prevSpeed > 0) !== (ui.speed > 0)) updateJoystickVisual();

      // 边缘无缝迈步过图（main 层）
      if (ui.screen === 'explore' && !ui.modal && !ui.laneTrans && moveDir !== 0) {
        var edge = NaturalNav.checkEdgeExit(DATA.mapV2, S.zone, laneNow, S.x, moveDir, sub, ui.edgeCooldown);
        if (edge) {
          ui.edgeCooldown = 1.2;
          travelTo(edge.toZone, edge.toX, {
            deepCorridor: edge.toSubStage === 'deep',
            indoorWorkshop: edge.toSubStage === 'indoor',
            atClockBack: edge.toSubStage === 'clockBack',
            lane: edge.toLane || 'main',
            dir: edge.toDir || 1
          });
        }
      }

      var ptSnap = partyTrain.update(dt, { x: S.x, lane: laneNow, subStage: sub, dir: S.dir, speed: ui.speed, sprinting: ui.sprinting });
      if (ui.screen === 'explore' && !ui.modal && !ui.laneTrans && ecology) {
        var ecoRes = ecology.update(dt, { x: S.x, lane: laneNow, subStage: sub });
        ui.roamingActors = ecoRes.actors || [];
        if (ecoRes.triggered && ui.roamCooldown <= 0) startRoamingBattle(ecoRes.triggered);
      } else if (ecology) {
        ui.roamingActors = ecology.getActors();
      }

      var allEnts = getExploreEntitiesWithRoam();
      var dx = S.x - prevX, best = null, bestD = 128;
      for (var i = 0; i < allEnts.length; i++) {
        var eItem = allEnts[i];
        if ((eItem.lane || 'main') !== laneNow) continue;
        var d = Math.abs(eItem.x - S.x);
        if (d < bestD) { bestD = d; best = eItem; }
      }
      var changedNear = (best && best.id) !== (ui.nearEntity && ui.nearEntity.id);
      ui.nearEntity = best;

      var hasSec = false;
      var zSecs = NaturalNav.getStageSecretPaths(DATA.mapV2, S.zone, sub);
      for (var zs = 0; zs < zSecs.length; zs++) if (S.discoveredSecrets[zSecs[zs].id]) hasSec = true;

      var info = world.renderExplore({
        zone: S.zone, lane: laneNow, laneTrans: ui.laneTrans, mapV2: DATA.mapV2,
        partyMembers: ptSnap.members || [], hasDiscoveredSecretInZone: hasSec,
        x: S.x, dx: dx, dir: S.dir, speed: ui.speed, sprinting: ui.sprinting, walkTargetX: ui.walkTargetX,
        hero: S.hero, timeOfDay: S.timeOfDay, indoorWorkshop: S.indoorWorkshop, atClockBack: S.atClockBack,
        deepCorridor: S.deepCorridor, wearingCloak: isWearingCloak()
      }, allEnts, ui.t, dt);

      var camMoved = Math.abs(info.camX - ui.camX) > 0.35 || !ui.worldToScreen;
      ui.camX = info.camX;
      ui.worldToScreen = info.worldToScreen;
      ui.screenToWorldX = function (sx) { return info.camX + sx / (info.scale || 1); };
      if (ui.screen === 'explore' && (changedNear || camMoved || ui.roamingActors.length > 0)) {
        updateDynamicHud(allEnts);
      }
      if (ui.screen === 'explore') renderMinimapNow(false);
    }
    requestAnimationFrame(frame);
  }

  audio.setMute(S.mute);
  ui.entities = buildZoneEntities();
  fitStage();
  renderAll();
  requestAnimationFrame(frame);
})();
