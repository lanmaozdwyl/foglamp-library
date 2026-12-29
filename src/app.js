// 《雾灯图书馆 · 守灯人的夜班》1.4.0 · 灯影戏台
// 融合《另一个伊甸》自然箱庭探索/前景视差/隐藏暗道/小队跟随/FEAR巡游/换阵战吼 VC
// 与《杀戮尖塔 1/2》真三堆洗牌/多敌人编队/终焉墨印/真言附魔/营地书卷锻造/六段式打击反馈
(function boot() {
  'use strict';

  var DATA = window.FOG_DATA;
  var riverRules = window.RiverRules;
  var PROG = DATA.prog;
  var SAVE_ROOT = DATA.retestStorage || 'FogLamp/mature-template/v2';
  var desk = window.NightDesk, stories = window.NightStories, song = window.PierSong;
  var notes = window.FogTurnNotes, room = window.FogReadingRoom, drafts = window.FogTurnDraft;
  var letters = window.KeeperLetters, deckCase = window.FogDeckCase, readings = window.FogReadings;
  var activeSlot = 0, previewMode = false, saveWarning = '', readBlocked = false;
  var bookStorage, storageNote = '';
  try {
    bookStorage = window.localStorage;
    var slotId = bookStorage.getItem(SAVE_ROOT + '/active');
    if (slotId === '1' || slotId === '2') activeSlot = Number(slotId);
  } catch (e) {
    // 部分浏览器不开放文件页储存。三枚书签仍可在当前窗口中独立使用。
    var sheets = Object.create(null);
    bookStorage = {
      getItem: function (key) { return key in sheets ? sheets[key] : null; },
      setItem: function (key, value) { sheets[key] = String(value); },
      removeItem: function (key) { delete sheets[key]; }
    };
    storageNote = saveWarning = '浏览器限制了本机储存。进度只在本窗口保留，关闭或刷新后会丢失。';
  }
  function slotKey(slot) { return SAVE_ROOT + (slot ? '/bookmark-' + slot : ''); }
  var STORAGE_KEY = slotKey(activeSlot);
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
    var zonesV3 = (DATA.mapV3 && Array.isArray(DATA.mapV3.zones)) ? DATA.mapV3.zones : [];
    for (var vz = 0; vz < zonesV3.length; vz++) {
      var vMaps = zonesV3[vz].maps || [];
      for (var vm = 0; vm < vMaps.length; vm++) {
        var encs = vMaps[vm].encounters || [];
        for (var ve = 0; ve < encs.length; ve++) {
          var venc = encs[ve];
          if (!venc || !venc.id || DATA.combat.encounter_groups[venc.id]) continue;
          var vgrp = Array.isArray(venc.enemyGroup) && venc.enemyGroup.length ? venc.enemyGroup : ['ink_moth'];
          DATA.combat.encounter_groups[venc.id] = {
            id: venc.id,
            name: venc.name || venc.id,
            night: venc.rewardTier === 'boss' ? 4 : (venc.isFear ? 2 : 1),
            kind: venc.rewardTier === 'boss' ? 'boss' : (venc.isFear ? 'elite' : 'road'),
            hint: '注意前后排站位、破势与终焉墨印斩杀时机。',
            members: vgrp.map(function (eid, idx) {
              return { enemyId: DATA.combat.enemies[eid] ? eid : 'ink_moth', position: idx === 0 ? 'front' : 'back' };
            })
          };
        }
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
  var WorldMapIllustrated = window.WorldMapIllustrated;
  var MinimapTerrain = window.MinimapTerrain;
  var SpireMapRenderer = window.SpireMapRenderer;
  var CutinGachaFx = window.CutinGachaFx;

  // === v1.1 29 图拓扑索引、借书人名录与第四夜叙事表 ===
  var V3_MAP_BY_ID = {};
  var V3_ZONE_BY_ID = {};
  var V3_TOTAL_MAPS = 0;
  var V3_TOTAL_HIDDEN = 0;
  var V3_TOTAL_FEARS = 0;
  var V3_HIDDEN_BY_ID = {};
  (function indexV3() {
    var zs = (DATA.mapV3 && Array.isArray(DATA.mapV3.zones)) ? DATA.mapV3.zones : [];
    for (var zi = 0; zi < zs.length; zi++) {
      var z = zs[zi];
      V3_ZONE_BY_ID[z.id] = z;
      var ms = z.maps || [];
      for (var mi = 0; mi < ms.length; mi++) {
        var mp = ms[mi];
        V3_MAP_BY_ID[mp.id] = mp;
        V3_TOTAL_MAPS++;
        var hps = mp.hiddenPaths || [];
        for (var hi = 0; hi < hps.length; hi++) {
          V3_TOTAL_HIDDEN++;
          V3_HIDDEN_BY_ID[hps[hi].id] = hps[hi];
        }
        var encs = mp.encounters || [];
        for (var ei = 0; ei < encs.length; ei++) {
          if (encs[ei].isFear && encs[ei].rewardTier !== 'boss') V3_TOTAL_FEARS++;
        }
      }
    }
  })();
  var LEGACY_ZONE_TO_V3_ZONE = { hall: 'hall', street: 'street', corridor: 'corridor', vault: 'vault', bridge: 'bridge', bookbinder: 'binder', binder: 'binder', riverside: 'riverside', highland_base: 'highland_base', highland_mid: 'highland_mid', highland_top: 'highland_top', wharf: 'wharf', trial: 'trial', waterway: 'waterway' };
  var V3_ZONE_TO_LEGACY = { hall: 'hall', street: 'street', corridor: 'corridor', vault: 'vault', bridge: 'bridge', binder: 'bookbinder', riverside: 'bridge', highland_base: 'street', highland_mid: 'street', highland_top: 'vault', wharf: 'bridge', trial: 'corridor', waterway: 'vault' };
  var BORROWER_BY_ANCHOR = {};
  var NIGHT4_POINT_BY_ANCHOR = {};
  (function indexHooks() {
    var sh = DATA.storyHooks;
    if (!sh) return;
    var entries = (sh.borrower_registry && Array.isArray(sh.borrower_registry.entries)) ? sh.borrower_registry.entries : [];
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].anchor) BORROWER_BY_ANCHOR[entries[i].anchor] = entries[i];
    }
    var acts = (sh.night4 && Array.isArray(sh.night4.acts)) ? sh.night4.acts : [];
    for (var ai = 0; ai < acts.length; ai++) {
      var nps = acts[ai].narrative_points || [];
      for (var ni = 0; ni < nps.length; ni++) {
        if (nps[ni].anchor) NIGHT4_POINT_BY_ANCHOR[nps[ni].anchor] = nps[ni];
      }
    }
  })();
  var V3_LANDMARK_TO_LEGACY = {
    lm_hall_keeper: 'hall_keeper',
    lm_hallannex_shelf: 'hall_bookshelf',
    lm_street_child: 'street_child',
    lm_street_vendor: 'street_vendor',
    lm_street_renewal: 'street_renewal',
    lm_street_lamplighter: 'street_lamplighter',
    lm_corridor_cart: 'corridor_cart',
    lm_corridor_note: 'clue_mother_note',
    lm_corridor_whale: 'clue_whale_bed',
    lm_corridor_cabinet: 'corridor_cabinet',
    lm_corridordeep_camp: 'corridor_camp',
    lm_corridordeep_stair: 'corridor_boss_gate',
    lm_vaultpier_sign: 'vault_paper_pier',
    lm_vaultpier_box: 'box_hidden_vault_01',
    lm_bridge_bell: 'bridge_pipe_puzzle',
    lm_workshop_fitting: 'workshop_fitting',
    lm_workshop_apprentice: 'workshop_apprentice',
    lm_workshop_blotting: 'workshop_blotting',
    lm_binder_grandma: 'bookbinder_family',
    lm_clockback_cloth: 'clock_dust_cloth',
    lm_clockback_former: 'former_keeper_encounter'
  };
  var spireEventList = (DATA.spireEvents && Array.isArray(DATA.spireEvents.events)) ? DATA.spireEvents.events : [];
  var spireEventMap = {};
  for (var sei = 0; sei < spireEventList.length; sei++) spireEventMap[spireEventList[sei].id] = spireEventList[sei];
  var RIDDLE_ALIAS = {
    riddle_stele_lighthouse: 'riddle_bell_inscription',
    riddle_stele_ledger: 'riddle_harbor_ledger',
    riddle_stele_clockwork: 'riddle_clock_archive'
  };
  var spireEngine = (typeof window.createSpireRunEngine === 'function')
    ? window.createSpireRunEngine(DATA.combat, DATA.cardsExpansion || { cards: [] }, {
        eventIds: spireEventList.map(function (ev) { return ev.id; }),
        eventMap: spireEventMap
      })
    : null;
  var haggleSm2 = (typeof window.createHaggleSm2Rules === 'function' && DATA.haggleSm2)
    ? window.createHaggleSm2Rules(DATA.english, DATA.wordEnchant, DATA.haggleSm2)
    : null;
  if (CutinGachaFx && typeof CutinGachaFx.getCutinGachaStyles === 'function' && !document.getElementById('fog-v110-fx')) {
    var fxStyle = document.createElement('style');
    fxStyle.id = 'fog-v110-fx';
    fxStyle.textContent = CutinGachaFx.getCutinGachaStyles();
    document.head.appendChild(fxStyle);
  }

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
    spire: 'M12 2l4 7h-2v4h3l-1 8H8l-1-8h3V9H8l4-7zm-2 15h4',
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
      v: 4,
      started: false,
      onboardingDone: false,
      night: 1,
      hero: 'lantern',
      signer: 'lantern',
      zone: 'street',
      zoneId: 'street',
      mapId: 'street_west',
      spawnId: 'street_west__hub',
      routeId: 'main',
      lane: 'main',
      x: 888,
      dir: 1,
      timeOfDay: 'night',
      indoorWorkshop: false,
      atClockBack: false,
      deepCorridor: false,
      flags: {},
      visitedMaps: { hall_entry: true, street_west: true },
      unlockedMaps: { hall_entry: true, street_west: true },
      mapDiscovery: { hall: true, street: true },
      borrowersFound: {},
      errands: {}, tracking: '', showGuidance: true,
      reduceMotion: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),
      textRate: 1, savedAt: 0, cartWard: false, trialNextWave: 0,
      trialBestWave: 0, trialCamp: 0, unfinishedLetter: null,
      wharfFactionChoice: '',
      night4Clear: false,
      legacyV3: null,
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
      deckShelves: { lantern: [], painter: [], clockmaker: [] },
      customDecks: {
        lantern: defaultDeckFor('lantern'),
        painter: defaultDeckFor('painter'),
        clockmaker: defaultDeckFor('clockmaker')
      },
      wordForge: wordForge.createInitialState(null),
      river: riverRules.normalize(),
      theatre: window.FogTheatreRules.normalize(),
      loadouts: window.FogLoadouts.normalize(),
      spireRun: null,
      spireMaxAscension: 0,
      spireClears: 0,
      haggleState: haggleSm2 ? haggleSm2.createInitialHaggleState(null) : null,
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

  function legacyZoneSubToMapId(zone, sub) {
    if (zone === 'corridor' && sub === 'deep') return 'corridor_deep';
    if (zone === 'bridge' && sub === 'indoor') return 'workshop_indoor';
    if ((zone === 'bookbinder' || zone === 'binder') && sub === 'clockBack') return 'clock_back';
    return { hall: 'hall_entry', street: 'street_west', corridor: 'corridor_front', vault: 'vault_pier', bridge: 'bridge_upper', bookbinder: 'binder_shop', binder: 'binder_shop' }[zone] || 'street_west';
  }

  // 旧版只有 main / back，桥下和装订铺阁楼后来拆成了单独地图。
  var LEGACY_BACK_ROUTES = {
    street_alley_terrace: ['street_west', 'hp_street_alley'],
    corridor_shelf_gap: ['corridor_front', 'hp_corridor_shelf_gap'],
    corridor_deep_shelf_bypass: ['corridor_deep', 'hp_corridor_deep_bypass'],
    bridge_underpass_bank: ['bridge_under', 'hp_bridge_pier_shrine'],
    bookbinder_attic_ladder: ['binder_attic', 'hp_binder_attic_ladder'],
    clockback_gear_catwalk: ['clock_back', 'hp_clockback_gear_catwalk']
  };

  // 书签列表在首次回写前也要显示实际续读地点。只计算位置，不修改原书签。
  function legacySavePosition(saved, explicitMapId) {
    var zone = saved.zone === 'binder' ? 'bookbinder' : saved.zone;
    var sub = 'main';
    if (zone === 'corridor' && saved.deepCorridor) sub = 'deep';
    if (zone === 'bridge' && saved.indoorWorkshop) sub = 'indoor';
    if (zone === 'bookbinder' && saved.atClockBack) sub = 'clockBack';
    var explicit = explicitMapId && V3_MAP_BY_ID[explicitMapId];
    var mapId = explicit ? explicitMapId : legacyZoneSubToMapId(zone, sub);
    var main = { mapId: mapId, routeId: 'main', x: saved.x };
    if (saved.lane !== 'back') return main;
    var oldZone = DATA.mapV2 && DATA.mapV2.zones && DATA.mapV2.zones[zone];
    var path = oldZone && (oldZone.secretPaths || []).find(function (p) { return p.subStage === sub; });
    var pair = path && LEGACY_BACK_ROUTES[path.id], hp = pair && V3_HIDDEN_BY_ID[pair[1]];
    if (!hp || !hp.route || !V3_MAP_BY_ID[pair[0]] || (explicit && mapId !== pair[0])) return main;
    var pts = hp.route.groundPoints;
    var t = Math.max(0, Math.min(1, (saved.x - path.entryX) / (path.exitX - path.entryX)));
    if (!isFinite(t)) t = 0.5;
    return { mapId: pair[0], routeId: hp.route.id,
      x: Math.round(pts[0][0] + t * (pts[pts.length - 1][0] - pts[0][0])) };
  }

  function migrateSaveV3toV4(base, explicitMapId) {
    var pos = legacySavePosition(base, explicitMapId), mapId = pos.mapId;
    base.legacyV3 = base.legacyV3 || { zone: base.zone, x: base.x, lane: base.lane };
    base.x = pos.x;
    base.routeId = pos.routeId;
    base.lane = pos.routeId === 'main' ? 'main' : 'back';
    if (!base.flags || typeof base.flags !== 'object') base.flags = {};
    // 发现暗道和开箱在旧版是两件事。只为确已拿过的同一奖励补收据。
    var oldZones = DATA.mapV2 && DATA.mapV2.zones || {};
    if (base.openedChests.chest_street_terrace_oil) base.openedChests.chest_street_terrace = true;
    Object.keys(oldZones).forEach(function (id) {
      var oldZone = oldZones[id];
      (oldZone.secretPaths || []).forEach(function (path) {
        var pair = LEGACY_BACK_ROUTES[path.id], hp = pair && V3_HIDDEN_BY_ID[pair[1]];
        if (!hp || !hp.reward || hp.reward.ref !== path.rewardId) return;
        if ((oldZone.chests || []).some(function (ch) { return ch.rewardId === path.rewardId && base.openedChests[ch.id]; })) {
          base.openedChests['hp_rw_' + hp.id] = true;
          base.flags[hp.flag] = base.discoveredSecrets[hp.flag] = true;
        }
      });
    });
    var mapObj = V3_MAP_BY_ID[mapId] || V3_MAP_BY_ID.street_west;
    var zId = mapObj ? mapObj.zoneId : 'street';
    base.mapId = mapId;
    base.zoneId = zId;
    base.zone = V3_ZONE_TO_LEGACY[zId] || 'street';
    base.spawnId = mapId + '__hub';
    if (base.cabinetAligned) base.flags.cabinetAligned = true;
    if (base.signed || base.night >= 2 || base.night4Clear) base.flags.night4_unlock = true;
    if (!base.mapDiscovery || typeof base.mapDiscovery !== 'object') base.mapDiscovery = { hall: true, street: true };
    var vKeys = Object.keys(base.visitedZones || {});
    for (var vi = 0; vi < vKeys.length; vi++) {
      if (base.visitedZones[vKeys[vi]]) {
        var vz = LEGACY_ZONE_TO_V3_ZONE[vKeys[vi]];
        if (vz) base.mapDiscovery[vz] = true;
      }
    }
    var uKeys = Object.keys(base.unlockedZones || {});
    for (var ui2 = 0; ui2 < uKeys.length; ui2++) {
      if (base.unlockedZones[uKeys[ui2]]) {
        var uz = LEGACY_ZONE_TO_V3_ZONE[uKeys[ui2]];
        if (uz) base.mapDiscovery[uz] = true;
      }
    }
    base.mapDiscovery[zId] = true;
    if (!base.visitedMaps || typeof base.visitedMaps !== 'object') base.visitedMaps = {};
    base.visitedMaps[mapId] = true;
    if (!base.unlockedMaps || typeof base.unlockedMaps !== 'object') base.unlockedMaps = {};
    base.unlockedMaps[mapId] = true;
    if (!base.borrowersFound || typeof base.borrowersFound !== 'object') base.borrowersFound = {};
    base.v = 4;
    return base;
  }

  function loadSave() {
    readBlocked = false;
    try {
      var raw = bookStorage.getItem(STORAGE_KEY);
      if (!raw) return freshSave();
      var parsed = JSON.parse(raw);
      if (!parsed || (parsed.v !== 2 && parsed.v !== 3 && parsed.v !== 4)) throw new Error('unrecognized save');
      var wasLegacyV2orV3 = parsed.v !== 4;
      var migrated = parsed.v === 2 ? combat.migrateSaveData(parsed) : parsed;
      var base = freshSave();
      var keys = Object.keys(base);
      for (var i = 0; i < keys.length; i++) {
        if (migrated[keys[i]] !== undefined) base[keys[i]] = migrated[keys[i]];
      }
      base.allocatedStats = combat.migrateSaveStats(base.allocatedStats);
      // 早期空词本或空词条不能传入错词统计。非空的未知格式保留原档并禁止回写。
      if (base.vocab == null || (Array.isArray(base.vocab) && !base.vocab.length)) base.vocab = {};
      if (typeof base.vocab !== 'object' || Array.isArray(base.vocab)) throw new Error('unrecognized vocabulary');
      Object.keys(base.vocab).forEach(function (qid) {
        if (base.vocab[qid] == null) delete base.vocab[qid];
      });
      base.customDecks = {
        lantern: normalizeDeckList(base.customDecks && base.customDecks.lantern, 'lantern'),
        painter: normalizeDeckList(base.customDecks && base.customDecks.painter, 'painter'),
        clockmaker: normalizeDeckList(base.customDecks && base.customDecks.clockmaker, 'clockmaker')
      };
      if (!Array.isArray(base.ownedGachaCards)) base.ownedGachaCards = [];
      var shelves = base.deckShelves;
      base.deckShelves = {};
      ROLES.forEach(function (role) {
        var list = shelves && Array.isArray(shelves[role]) ? shelves[role] : [];
        base.deckShelves[role] = list.map(function(c){ return normalizeCardInst(c,role); })
          .filter(function(c){ return c && combat.getCard(c.id); });
      });
      base.oils = Array.isArray(base.oils) ? [base.oils[0] || null, base.oils[1] || null, base.oils[2] || null] : ['oil_amber_spark', 'oil_star_shield', null];
      base.ancientBlessings = Array.isArray(base.ancientBlessings) ? base.ancientBlessings.slice() : [];
      base.wordForge = wordForge.createInitialState(migrated.wordForge || null);
      base.spireRun = (migrated.spireRun && migrated.spireRun.schemaVersion) ? migrated.spireRun : null;
      if (base.spireRun && !Array.isArray(base.spireRun.oils)) base.spireRun.oils = base.oils.slice();
      base.spireMaxAscension = typeof migrated.spireMaxAscension === 'number' ? Math.max(0, Math.min(5, Math.floor(migrated.spireMaxAscension))) : 0;
      base.spireClears = typeof migrated.spireClears === 'number' ? Math.max(0, Math.floor(migrated.spireClears)) : 0;
      base.haggleState = haggleSm2 ? haggleSm2.createInitialHaggleState(migrated.haggleState || null) : null;
      if (!base.visitedZones || typeof base.visitedZones !== 'object') base.visitedZones = { hall: true, street: true };
      if (!base.unlockedZones || typeof base.unlockedZones !== 'object') base.unlockedZones = { hall: true, street: true };
      if (!base.openedChests || typeof base.openedChests !== 'object') base.openedChests = {};
      if (!base.discoveredSecrets || typeof base.discoveredSecrets !== 'object') base.discoveredSecrets = {};
      if (wasLegacyV2orV3) base = migrateSaveV3toV4(base, migrated.mapId);
      else {
        if (!V3_MAP_BY_ID[base.mapId]) base.mapId = 'street_west';
        base.zoneId = V3_MAP_BY_ID[base.mapId].zoneId;
        base.zone = V3_ZONE_TO_LEGACY[base.zoneId] || 'street';
        if (!base.flags || typeof base.flags !== 'object') base.flags = {};
        if (base.cabinetAligned) base.flags.cabinetAligned = true;
        if (base.signed || base.night >= 2 || base.night4Clear) base.flags.night4_unlock = true;
        if (!base.mapDiscovery || typeof base.mapDiscovery !== 'object') base.mapDiscovery = { hall: true, street: true };
        base.mapDiscovery[base.zoneId] = true;
        if (!base.visitedMaps || typeof base.visitedMaps !== 'object') base.visitedMaps = {};
        base.visitedMaps[base.mapId] = true;
        if (!base.unlockedMaps || typeof base.unlockedMaps !== 'object') base.unlockedMaps = {};
        base.unlockedMaps[base.mapId] = true;
        if (!base.borrowersFound || typeof base.borrowersFound !== 'object') base.borrowersFound = {};
      }
      base.visitedZones[base.zone || 'street'] = true;
      if (!base.errands || typeof base.errands !== 'object') base.errands = {};
      if (base.hiddenEndingDone) base.night = 4;
      if (base.night4Clear) base.flags.night4_clear = true;
      if (base.night1Clears > 0 && !base.cartChoice) base.cartChoice = base.whaleDelivered ? 'whale' : 'book';
      if (base.unfinishedLetter && ([1,2,3].indexOf(base.unfinishedLetter.n)<0 ||
          ['L1','L2','L3'].indexOf(base.unfinishedLetter.tier)<0 ||
          !Array.isArray(base.unfinishedLetter.answers) || readings.unlocked(base,base.unfinishedLetter.n))) {
        base.unfinishedLetter=null;
      }
      base.river = riverRules.normalize(base.river);
      base.theatre = window.FogTheatreRules.normalize(base.theatre);
      base.loadouts = window.FogLoadouts.normalize(base.loadouts);
      deckCase.reconcile(base,DATA,normalizeCardInst);
      var synced = wordForge.syncMasterySeals(base.wordForge, base.vocab, base.night);
      if (synced && synced.ok) base.wordForge = synced.state;
      return base;
    } catch (e) {
      readBlocked = true;
      saveWarning = '这枚书签暂时无法读取，原档已保留。请换一枚书签。';
      return freshSave();
    }
  }

  var S = loadSave();
  var lastSaved = null;
  try { lastSaved = bookStorage.getItem(STORAGE_KEY); } catch (e) {}
  function persist() {
    if (previewMode || readBlocked) return false;
    try {
      if (bookStorage.getItem(STORAGE_KEY) !== lastSaved) {
        saveWarning = '另一窗口更新了这枚书签。请回扉页重新选用，避免覆盖。';
        if (ui) toast(saveWarning, 4100);
        return false;
      }
      S.savedAt = Date.now();
      var value = JSON.stringify(S);
      bookStorage.setItem(STORAGE_KEY, value);
      lastSaved = value;
      saveWarning = storageNote;
      return true;
    } catch (e) {
      saveWarning = '本次未能保存，请检查本机储存空间。';
      if (ui) toast(saveWarning, 3600);
      return false;
    }
  }
  function listBookmarks() {
    return [0, 1, 2].map(function (slot) {
      try {
        var saved = bookStorage.getItem(slotKey(slot));
        var f = saved && JSON.parse(saved);
        if (saved && (!f || [2, 3, 4].indexOf(f.v) < 0)) throw new Error('unrecognized save');
        var voyageSave = f && f.river ? riverRules.normalize(f.river) : null;
        var libraryCount = voyageSave ? riverRules.summary(voyageSave).done : 0;
        var afloat = voyageSave && voyageSave.trip;
        var tickets = window.FogTheatreRules.tally(window.FogTheatreRules.normalize(f && f.theatre));
        var atBooth = tickets.active || tickets.done;
        if (!f || !(f.onboardingDone || f.started || f.spireRun || f.spireClears || afloat || libraryCount || atBooth)) {
          return { blank:saved===null, heading: '空白页', detail: saved===null ? '等你来写第一行' : '这里已经记下了个人设置' };
        }
        var at = V3_MAP_BY_ID[f.v === 4 ? f.mapId : legacySavePosition(f, f.mapId).mapId];
        var info = f.onboardingDone ? (at ? at.name : '雾灯长街') : '尚未开始夜班';
        if (f.spireRun) {
          var mark = spireBookmark(f.spireRun);
          info += ' · 塔 ' + (f.spireRun.currentFloor || 1) + ' 层' +
            (mark ? ' / 回合 ' + mark.battle.turn : (f.spireRun.pendingDraft && !f.spireRun.pendingDraft.resolved ? ' / 待选牌' : ''));
        }
        if (afloat || libraryCount) info += ' · 归架 ' + libraryCount + '/4' +
          (afloat ? ' · ' + DATA.river.books[afloat.book].place + '系船' : '');
        if (atBooth) info += ' · 戏票 ' + tickets.done + '/12' + (tickets.active ? ' · 可续演' : '');
        return { played: true, heading: f.onboardingDone ? desk.labelNight(f) + ' · ' + desk.names[f.hero] :
          (afloat || libraryCount ? '夜航书局' : f.spireRun || f.spireClears ? '钟楼尖塔' : '灯影戏台'), detail: info };
      } catch (e) { return { invalid: true, heading: '无法读取', detail: '请选择其他书签' }; }
    });
  }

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
      if (gid && GEAR_MAP[gid]) list.push(riverRules.gear(S,GEAR_MAP[gid]));
    }
    return list;
  }

  // === 核心通用五维衍生计算（委托 combat_engine_v3） ===
  function computeTotalStats(roleId) {
    var eqList = getEquippedList();
    var derived = combat.computeDerivedStats(S.allocatedStats, {
      roleId: roleId || S.hero,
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

  function grantReward(xpAdd, shardsAdd, gearId, noRest) {
    var calc = computeTotalStats();
    var mult = 1 + (calc.stats.lck || 0) * 0.08;
    var realShards = Math.round((shardsAdd || 0) * mult);
    S.shards += realShards;
    S.xp += (xpAdd || 0);
    var leveled = 0;
    while (S.xp >= S.level * 100) {
      S.xp -= S.level * 100;
      S.level++;
      S.freeStatPts += 3;
      leveled++;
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
    if (!noRest) S.hp = Math.min(computeTotalStats().maxHp, S.hp + calc.postBattleHeal);
    persist();
    var parts = [];
    if (realShards > 0) parts.push('星页残卷 +' + realShards);
    if (leveled) parts.push('升至 Lv.' + S.level + '（属性点 +' + (3 * leveled) + '）');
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
  // === v1.1 地图引擎 v3 + 严格零漂移小队跟随队列 + 层隔离巡逻生态 ===
  var routes = window.createLampRoutes(DATA.mapV3);
  var navV3 = makeNavigation();
  function makeNavigation() {
    var n = window.createNavV3(DATA.mapV3, {}, {
      flags: S.flags || {}, useVerticalIntent: true, optionalPaths: true, walkSpeed: 165, runSpeed: 310
    });
    n.loadMap(V3_MAP_BY_ID[S.mapId] ? S.mapId : 'street_west', S.spawnId || null);
    n.setPosition(S.routeId || 'main', S.x, S.dir || 1);
    return n;
  }

  function createPartyTrainV3() {
    var comps = getCompanions();
    var members = [];
    var trail = [];
    function resetAt(x, y, routeId, dir, scale) {
      comps = getCompanions();
      trail = [];
      members = comps.map(function (rid, idx) {
        var offset = (idx + 1) * 76;
        return {
          roleId: rid, x: x - dir * offset, y: y, routeId: routeId || 'main', lane: routeId || 'main',
          dir: dir || 1, scale: scale || 0.58, speed: 0, sprinting: false, settled: true
        };
      });
    }
    var st0 = navV3.state();
    var rt0 = navV3.getCurrentRoute();
    resetAt(st0.x, st0.y, st0.routeId, st0.dir, (rt0 && rt0.scale) || 0.6);
    return {
      resetAt: function (_z, x, routeId, dir) {
        var st = navV3.state();
        var rt = navV3.getCurrentRoute();
        resetAt(typeof x === 'number' ? x : st.x, st.y, routeId || st.routeId, dir || st.dir, (rt && rt.scale) || 0.6);
      },
      stopImmediately: function () {
        for (var i = 0; i < members.length; i++) {
          members[i].speed = 0; members[i].sprinting = false; members[i].settled = true;
        }
      },
      onBlur: function () {
        for (var i = 0; i < members.length; i++) {
          members[i].speed = 0; members[i].sprinting = false; members[i].settled = true;
        }
      },
      update: function (_dt, leader) {
        var moving = leader.speed > 0.05;
        if (moving) {
          var prev = trail.length ? trail[0] : null;
          if (!prev || Math.abs(prev.x - leader.x) > 3 || prev.routeId !== leader.routeId) {
            trail.unshift({ x: leader.x, y: leader.y, routeId: leader.routeId, dir: leader.dir, scale: leader.scale || 0.6 });
            if (trail.length > 90) trail.pop();
          }
          for (var i = 0; i < members.length; i++) {
            var wantDist = (i + 1) * 76;
            var acc = 0, target = null;
            for (var ti = 1; ti < trail.length; ti++) {
              acc += Math.abs(trail[ti].x - trail[ti - 1].x) + (trail[ti].routeId !== trail[ti - 1].routeId ? 24 : 0);
              if (acc >= wantDist) { target = trail[ti]; break; }
            }
            if (!target && trail.length) target = trail[trail.length - 1];
            if (target) {
              var m = members[i];
              m.x += (target.x - m.x) * 0.28;
              m.y += (target.y - m.y) * 0.35;
              m.routeId = target.routeId;
              m.lane = target.routeId;
              m.scale = target.scale;
              m.dir = target.dir;
              m.speed = leader.speed;
              m.sprinting = leader.sprinting;
              m.settled = false;
            }
          }
        } else {
          for (var j = 0; j < members.length; j++) {
            members[j].speed = 0; members[j].sprinting = false; members[j].settled = true;
          }
        }
        return { leader: leader, members: members };
      },
      getSnapshot: function () { return { members: members }; }
    };
  }
  var partyTrain = createPartyTrainV3();

  var ecology = null;
  function rebuildEcology() {
    var curMap = navV3.currentMap();
    var encs = (curMap && Array.isArray(curMap.encounters)) ? curMap.encounters : [];
    // 灯罩的合像由守望者的对话唤醒，不能在翻看手记时被路过的巡逻判定提前结算。
    if (curMap && curMap.id === 'lighthouse_top') encs = encs.filter(function (e) { return e.id !== 'boss_lighthouse_tide'; });
    if (curMap && curMap.id === 'corridor_of_light') encs = encs.filter(function (e) { return e.id !== 'boss_trial_warden'; });
    if (curMap && curMap.id === 'corridor_deep' && !S.mothCleared) {
      encs = encs.filter(function (e) { return e.id !== 'enc_corridordeep_moths'; });
    }
    if (curMap && (curMap.id === 'workshop_indoor' || (!S.signed && (curMap.zoneId === 'street' || curMap.zoneId === 'hall')))) encs = [];
    ecology = window.attachEcology(navV3, encs, {});
    for (var i = 0; i < encs.length; i++) {
      var eid = encs[i].id;
      if ((S.defeatedRoaming && S.defeatedRoaming[eid]) || (S.defeatedFears && S.defeatedFears[eid])) {
        ecology.markDefeated(eid);
      }
    }
  }
  rebuildEcology();

  var ui = {
    screen: 'cover',
    journalTab: 'trail', borrowerPage: '', cartPick: 'book', spireRolePick: S.hero,
    spireFromCover: false, handbookReturn: '', walkAction: null, nextDirectionAt: 0,
    modal: '',
    gachaTab: 'pull',
    gachaResults: [],
    gachaRevealed: [],
    gachaStageOpen: false,
    vcCutin: null,
    vcCutinTimer: 0,
    statusTooltip: null,
    vocabTab: 'list',
    spireAscensionPick: 0,
    spireView: 'map',
    spireEvent: null,
    spireHaggle: null,
    spireCamp: null,
    spireMerchantRemoveOpen: false,
    spireTreasure: null,
    loadout: null, caseState: null, letterRole: '', letterPhase: '', letterReturn: '',
    charPick: S.hero, showBio: false, voices: [],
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
    joyAxisY: 0,
    joyMode: 'idle',
    keys: {},
    doubleTapSprint: false,
    moveHoldSec: 0,
    sprinting: false,
    lastTap: { dir: 0, at: 0 },
    stepTimer: 0,
    trialWaveIdx: -1
  };

  var toastTimer = 0;
  var theatre = window.createShadowStage({
    state: function () { return S; },
    roster: function () { return ui.screen==='char_select'; },
    label: function () {
      if (ui.theatreOrigin==='quest') return '回夜班簿';
      if (ui.theatreOrigin==='receipt') return '回续借条';
      if (ui.screen==='handbook') return '回手册';
      if (ui.screen==='char_select') return '回去选领队';
      return ui.screen==='cover'?'回扉页':'回夜班';
    },
    storage: function () {
      if (previewMode) return '自由体验　·　戏票与出牌记录只保留到本次试读结束';
      return '书签 '+(activeSlot+1)+'　·　'+esc(saveWarning || '每一步都会记下');
    },
    persist:persist, print:cardPrint, draw:renderModal, message:toast, record:recordVocabAnswer,
    mayTrack:function () { return ui.screen==='explore'; },
    track:function (job) {
      if (ui.modal!=='theatre' || ui.screen!=='explore') return;
      ui.modal=''; ui.theatreOrigin='';
      handleAction('traceErrand',job);
    },
    sound:function (id) { audio.sfx(id); },
    exit:function () {
      ui.modal=ui.theatreOrigin||''; ui.theatreOrigin='';
      if (ui.screen==='explore') { ui.entities=buildZoneEntities(); ui.nearEntity=null; }
      audio.sfx('turn'); renderAll();
      if (ui.theatreKeyboard) {
        var entries=document.querySelectorAll((ui.modal?'#modal':'#overlay')+' [data-act="shadowOpen"]:not(:disabled)');
        // 夜班簿的戏台按钮和四封回信共用动作名。重绘后按原入口找回焦点。
        var back=Array.prototype.find.call(entries,function (el) {
          return el.getAttribute('data-k')===ui.theatreReturnKey;
        }) || entries[0];
        if (back) back.focus();
      }
      ui.theatreKeyboard=false; ui.theatreReturnKey=null;
    }
  });
  function enterTheatre(key, keyboard) {
    if (readBlocked && !previewMode) { ui.modal='files'; renderModal(); return; }
    if (['char_select','cover','explore','handbook'].indexOf(ui.screen)<0 || (ui.modal && ui.modal!=='quest' && ui.modal!=='receipt')) return;
    var roster=ui.screen==='char_select';
    var entry=document.activeElement;
    var fromButton=entry && entry.getAttribute('data-act')==='shadowOpen';
    if (keyboard==null && fromButton) {
      try { keyboard=entry.matches(':focus-visible'); } catch (ignore) { keyboard=false; }
    }
    ui.theatreKeyboard=!!keyboard && !!fromButton;
    ui.theatreReturnKey=ui.theatreKeyboard?entry.getAttribute('data-k'):null;
    stopMotion(); hideAreaBanner();
    ui.theatreOrigin=ui.modal||''; ui.modal='theatre';
    var trial=roster?ROLES.indexOf(ui.charPick):key==='signed'?ROLES.indexOf(S.signer):undefined;
    theatre.open(trial,roster||key==='first'||key==='signed',key,!!keyboard);
    audio.sfx('turn'); renderModal();
  }
  var voyage = window.createRiverRoom({
    state: function () { return S; },
    question: function (qid) { return Q_MAP[qid] || null; },
    chooseQuestion: function (seed) {
      if (S.river.focus && Q_MAP[S.river.focus]) return Q_MAP[S.river.focus];
      var queue = haggleSm2 && typeof haggleSm2.pickSm2ReviewQueue==='function' && haggleSm2.pickSm2ReviewQueue(S.vocab, 1, S.tier, Date.now());
      if (queue && queue.length && Q_MAP[queue[0].questionId]) return Q_MAP[queue[0].questionId];
      var tier = Q_ALL.filter(function (q) { return q.tier === S.tier; });
      var pool = tier.length ? tier : Q_ALL;
      var minSeen = pool.reduce(function (n,q) {return Math.min(n,(S.vocab[q.id]||{}).seen || 0);}, Infinity);
      var least = pool.filter(function (q) {return ((S.vocab[q.id]||{}).seen || 0) === minSeen;});
      return least[seed % least.length];
    },
    record: recordVocabAnswer, persist: persist,
    mayTrack:function () { return ui.riverOrigin && ui.riverOrigin.screen==='explore' && !ui.riverOrigin.previewOnly; },
    track:function(anchor) {
      if (!BORROWER_BY_ANCHOR[anchor] || !ui.riverOrigin || ui.riverOrigin.screen!=='explore') return;
      ui.riverOrigin=null;ui.screen='explore';ui.modal='';ui.borrowerPage=anchor;
      handleAction('borrowerTrack',anchor);
    },
    wearing: function (g) { return GEAR_MAP[S.equippedGear[g.slot]] || null; },
    equipped: function (g) { return S.equippedGear[g.slot] === g.id; },
    gearChanged: function () { S.hp = Math.min(S.hp, computeTotalStats().maxHp); },
    battle: function (trip) { openBattle(riverRules.encounter(trip), { voyage:true, tempCards:[] }); },
    sound: function (id) { audio.sfx(id); },
    exitLabel: function () {
      if (ui.riverOrigin && ui.riverOrigin.previewOnly) return '结束试读';
      if (ui.riverOrigin && ui.riverOrigin.modal==='borrowers') return '回名录';
      return ui.riverOrigin && ui.riverOrigin.modal === 'vocab' ? '回词本' :
        (ui.riverOrigin && ui.riverOrigin.screen === 'cover' ? '回扉页' : '回夜班');
    },
    bookmark: function () {
      if (previewMode) return '试读中 · 离开试读不保存';
      return '书签 ' + (activeSlot + 1) + '　' + esc(saveWarning || '沿途自动记下进度');
    },
    draw: function () { audio.setMode(voyage.soundscape()); renderOverlay(); },
    exit: function () {
      var origin = ui.riverOrigin || { screen:'cover',modal:'' };
      ui.screen=origin.screen; ui.modal=origin.modal; ui.riverOrigin=null;
      if (origin.previewOnly && previewMode) {previewMode=false; ui.screen='cover'; selectBookmark(activeSlot); return;}
      if(ui.screen==='explore') {ui.entities=buildZoneEntities();ui.nearEntity=null;}
      audio.setMode(soundtrack()); renderAll();
      var list=document.getElementById('river-vocab-list');
      if (list && origin.scroll) list.scrollTop=origin.scroll;
    }
  });
  function enterRiver(readerIndex,direct,previewOnly) {
    if (readBlocked && !previewMode) { ui.modal='files'; renderModal(); return; }
    if (ui.screen !== 'cover' && ui.screen !== 'explore') return;
    stopMotion(); hideAreaBanner();
    var list = document.getElementById('river-vocab-list');
    ui.riverOrigin = {screen:ui.screen,modal:ui.modal,scroll:list ? list.scrollTop : 0,previewOnly:!!previewOnly};
    ui.screen='river'; ui.modal='';
    voyage.open(readerIndex);
    if (direct && S.river.trip) {
      renderHud(); renderModal(); voyage.action('resume'); return;
    }
    audio.setMode(voyage.soundscape()); audio.sfx('turn'); renderAll();
  }
  function toast(msg, ms) {
    clearTimeout(toastTimer);
    toastEl.classList.toggle('low', !!ui.modal || ui.screen === 'explore');
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, ms || 2500);
  }

  function wrongVocabCount() {
    var n = 0, ks = Object.keys(S.vocab);
    for (var i = 0; i < ks.length; i++) if (S.vocab[ks[i]].status === 'wrong') n++;
    return n;
  }

  var borrowerEntries = DATA.storyHooks.borrower_registry.entries;
  var mapNames = {}, landmarks = {}, fearIds = [];
  Object.keys(V3_MAP_BY_ID).forEach(function (id) {
    var map = V3_MAP_BY_ID[id];
    mapNames[id] = map.name;
    (map.landmarks || []).forEach(function (l) {
      landmarks[l.id] = { mapId: id, routeId: l.route || 'main', x: l.x };
    });
    (map.encounters || []).forEach(function (enc) {
      if (enc.isFear && enc.rewardTier !== 'boss') fearIds.push(enc.id);
    });
  });
  function extraLandmark(id, map, x) { landmarks[id] = { mapId: map, routeId: 'main', x: x }; }
  extraLandmark('battle_moth', 'corridor_deep', 425);
  extraLandmark('battle_page_beast', 'bridge_upper', 1850);
  extraLandmark('clue_pinhole_receipt', 'corridor_front', 790);
  extraLandmark('deliver_bookbinder_slip', 'binder_shop', 1180);

  function countBorrowers() {
    return borrowerEntries.filter(function (entry) { return !!S.borrowersFound[entry.anchor]; }).length;
  }
  function goalForSave() {
    var goal = song.target(S, S.tracking), br = BORROWER_BY_ANCHOR[S.tracking];
    if (br) {
      goal = { type: 'borrower', anchor: br.anchor, label: '寻访' + br.name.split(' · ')[0], title: '借书人名录 · 第 ' + br.index + ' 页',
        hint: '寻找标着书页的借还记录，看看这本书在谁家过了一夜。' };
    } else if (S.tracking && !goal) {
      var list = window.FogErrands.list(S);
      for (var i = 0; i < list.length; i++) {
        if (!list[i].done && list[i].id === S.tracking) goal = Object.assign({ type: 'errand' }, list[i]);
      }
    }
    if (!goal) goal = desk.mainGoal(S, borrowerEntries);
    return Object.assign({}, landmarks[goal.anchor], goal);
  }
  function nearestStop(goal) {
    if (!S.systems.worldMap || goal.mapId === S.mapId) return '';
    var dest = V3_MAP_BY_ID[goal.mapId];
    if (!dest) return '';
    if (S.visitedMaps[goal.mapId]) return goal.mapId;
    var zone = V3_ZONE_BY_ID[dest.zoneId];
    if (!zone || !S.mapDiscovery[dest.zoneId] || S.zoneId === dest.zoneId) return '';
    return zone.maps[0].id;
  }
  function journalContext() {
    var g = goalForSave(), progress = [], d = S.finalDeliveries;
    var n = countBorrowers(), hidden = Object.keys(V3_HIDDEN_BY_ID).filter(function (k) { return S.flags[V3_HIDDEN_BY_ID[k].flag]; }).length;
    var count = function (keys, obj) { return keys.filter(function (k) { return !!obj[k]; }).length; };
    if (!S.signed) progress.push(['蓝皮绘本', '书背上有一道没缝完的白线。']);
    else progress.push([desk.names[S.signer] + '的续借条', S.cartChoice === 'whale' ? '纸鲸先走了一步，书由我们亲手带回。' : (S.cartChoice === 'book' ? '书沿铜轨滑回了摊上。' : '孩子把归还日期藏在了拇指底下。')]);
    if (S.formerCleared) {
      progress.push(['三户的记号', [d.bookstall ? '✓ 旧书摊' : '○ 旧书摊', d.workshop ? '✓ 工坊' : '○ 工坊', d.bookbinder ? '✓ 装订铺' : '○ 装订铺'].join('　')]);
    } else if (S.night2Cleared) progress.push(['忘记名字以后', S.clockClothPulled ? '针孔对上了，灯后还有一个人。' : (S.corridorPinholeSeen ? '车底的回执上有三枚针孔。' : '第三根带子还一直空着。')]);
    else if (S.night1Clears) progress.push(['约好的拍子', S.ledgersBlotted ? '三本公簿上的总签名一同淡了。' : (S.bellUnlocked ? '有人从门里接上了最后一拍。' : '桥头门铃，短、短、长。')]);
    else progress.push(['夹在扉页的便条', S.noteRead ? '他往下编的那一段，比书上好听。' : '点地图上的人物或光点，就能走过去查看。']);
    if (S.night4Clear) progress.push(['守望者的委托', S.flags.pierLetterRead ? '一大一小两行字，往下一页去了。' : (n === borrowerEntries.length ? '还书口传来了两声轻响。' : '名录里还空着 ' + (borrowerEntries.length - n) + ' 页。')]);
    else if (S.hiddenEndingDone) progress.push(['山路上的灯', S.flags.shrineVow ? '愿灯等到我回来。' : (S.flags.gateRubbing ? '门环上的拓片还带着铜锈。' : '沿着最后一行字，上山。')]);
    else progress.push(['纸码头', S.paperPierWatched ? '小鲸不动，七盏灯就来找它。' : (S.cabinetAligned ? '矮柜后露出一座书桥。' : '长廊前段，矮柜的木缝里漏出一线蓝光。')]);
    return {
      tab: ui.journalTab, hasVoices: ui.voices.length>0, target: g, route: routes.plan(S, g, S.flags), canTravel: !!nearestStop(g),
      mapName: mapNames[S.mapId], destination: mapNames[g.mapId], found: n, entries: progress,
      errands: window.FogErrands.list(S), memories: stories.library(S, DATA),
      counts: [['足迹', count(Object.keys(mapNames), S.visitedMaps), V3_TOTAL_MAPS], ['暗道', hidden, V3_TOTAL_HIDDEN],
        ['强敌', count(fearIds, S.defeatedFears), V3_TOTAL_FEARS], ['借书人', n, borrowerEntries.length]]
    };
  }
  function deskContext() {
    return { slot: activeSlot, demo: previewMode, inCover: ui.screen === 'cover', target: goalForSave(), copyTo:ui.copyTo,
      saveWarning: saveWarning, mapName: mapNames[S.mapId], files: (ui.modal === 'files' || ui.modal === 'erase' || ui.modal === 'copyFile') ? listBookmarks() : [] };
  }
  function resetSession() {
    ++travelSeq;
    stopMotion();
    hideAreaBanner();
    fadeEl.classList.remove('on');
    unlockEl.classList.remove('on');
    toastEl.classList.remove('on');
    clearTimeout(ui.vcCutinTimer);
    ui.screen = 'cover'; ui.modal = ''; ui.journalTab = 'trail'; ui.borrowerPage = '';
    ui.showBio = false; ui.voices = [];
    ui.charPick = S.hero; ui.spireRolePick = S.hero; ui.spireFromCover = false; ui.spireView = 'map';
    ui.spireEvent = ui.spireHaggle = ui.spireCamp = ui.spireTreasure = null;
    ui.spireMerchantRemoveOpen = false; ui.spireAscensionPick = 0; ui.confirmNewTower = false;
    ui.gachaResults = []; ui.gachaRevealed = []; ui.gachaStageOpen = false; ui.gachaTab = 'pull';
    ui.loadout=null; ui.riverOrigin=null; ui.caseState = null; ui.letterRole = ui.letterPhase = ui.letterReturn = '';
    ui.reading = null; ui.showTranslation = false;
    ui.vocabTab = 'list'; ui.vocabTier = ui.vocabStatus = 'ALL'; ui.vocabPick = Q_ALL[0].id;
    ui.bestiaryCat = 'ALL'; ui.bestiaryPick = 'ink_moth'; ui.trialWaveIdx = -1;
    ui.battle = ui.battleContext = ui.pendingBlessings = ui.dialogue = ui.cutscene = ui.exam = ui.puzzle = null;
    ui.nearEntity = ui.worldToScreen = ui.screenToWorldX = null;
    ui.roamingActors = [];
    navV3 = makeNavigation();
    partyTrain = createPartyTrainV3();
    rebuildEcology();
    ui.entities = buildZoneEntities();
    audio.setMute(S.mute); audio.setMode('street');
    world.resetCamera();
    renderAll();
  }
  function selectBookmark(slot) {
    if ([0, 1, 2].indexOf(slot) < 0 || previewMode || ui.screen !== 'cover') return;
    activeSlot = slot; STORAGE_KEY = slotKey(slot); saveWarning = storageNote; lastSaved = null;
    S = loadSave();
    try {
      lastSaved = bookStorage.getItem(STORAGE_KEY);
      if (!readBlocked) bookStorage.setItem(SAVE_ROOT + '/active', String(slot));
    } catch (e) { saveWarning = '储存不可用，无法记住书签。'; }
    resetSession();
  }
  function closePanel() {
    if (ui.modal==='theatre') { theatre.action('exit'); return; }
    if (ui.modal==='outfit') {outfitAction('close');return;}
    if (ui.modal==='copyFile') {ui.modal='files';ui.copyTo=-1;renderModal();return;}
    if (ui.modal === 'transcript') {
      ui.modal=ui.screen==='explore'?'quest':''; audio.sfx('turn'); renderModal(); return;
    }
    if (ui.modal === 'morning') { ui.modal='lastPage'; audio.sfx('turn'); renderModal(); return; }
    if (ui.modal === 'reading') { ui.reading=null; ui.modal='quest'; ui.journalTab='memories'; audio.sfx('turn'); renderModal(); return; }
    if (ui.modal === 'letters') { ui.modal = ui.letterReturn; audio.sfx('turn'); renderModal(); return; }
    if (ui.modal === 'gacha' && ui.caseState && ui.caseState.confirm) {
      ui.caseState.confirm = false; renderModal(); return;
    }
    if (ui.modal === 'spire' && ui.confirmNewTower) {
      ui.confirmNewTower = false; audio.sfx('click'); renderModal(); return;
    }
    if (ui.modal === 'spire' && ui.spireFromCover) {
      ui.screen = 'cover'; ui.spireFromCover = false;
    }
    ui.modal = ''; audio.sfx('click'); renderAll();
  }
  function browseOpening() {
    ui.guidePage = 0; ui.handbookReturn = ui.modal || ''; ui.handbookOrigin=ui.screen;
    stopMotion();
    ui.modal = ''; ui.screen = 'handbook'; renderAll();
  }
  function startNewPlayerOnboarding() {
    openCutscene('序幕', stories.prologue(DATA), function () {
      ui.charPick = S.hero; ui.showBio = false;
      ui.screen = 'char_select';
      renderAll();
    });
  }
  function confirmKeeper() {
    if (S.onboardingDone || ui.screen !== 'char_select') return;
    S.hero = ui.charPick; S.signer = ui.charPick;
    S.hp = computeTotalStats().maxHp;
    partyTrain = createPartyTrainV3();
    audio.sfx('turn');
    openCutscene('雾灯长街', stories.street(S, DATA), function () {
      S.started = S.prologueDone = S.onboardingDone = true;
      S.mapId = 'street_west'; S.routeId = 'main'; S.x = 888; S.dir = -1;
      persist();
      travelTo(S.mapId, S.x, { dir: -1 });
    });
  }
  function endHandbook() {
    ui.screen = ui.handbookOrigin || 'explore'; ui.modal = ui.handbookReturn || '';
    ui.handbookReturn = ''; renderAll();
  }

  function grantMapReward(reward, label) {
    if (!reward) return;
    var rType = reward.type || 'shards';
    var rRef = reward.ref;
    if (rType === 'shards') {
      var amt = Number(reward.amount) || Number(rRef) || 60;
      grantReward(35, amt, null);
      toast((label ? label + '：' : '') + '获得星页残卷 +' + amt + '！', 2800);
    } else if (rType === 'oil') {
      var oilId = (rRef && combat.getOil(rRef)) ? rRef : 'oil_amber_spark';
      addOilToBelt(oilId, label || '');
      grantReward(35, 65, null);
    } else if (rType === 'enchant_item' || rType === 'seal') {
      var sKey = (S.wordForge && S.wordForge.seals && (rRef === 'swift' || rRef === 'piercing' || rRef === 'hardened' || rRef === 'resonant' || rRef === 'gilded' || rRef === 'corrupted')) ? rRef : 'hardened';
      S.wordForge.seals[sKey] = (S.wordForge.seals[sKey] || 0) + 1;
      grantReward(45, 90, null);
      toast((label ? label + '：' : '') + '获真言火漆印「' + wordForge.getSchoolById(sKey).name_zh + '」+1！', 3000);
    } else if (rType === 'gear' && GEAR_MAP[rRef]) {
      grantReward(60, 80, rRef);
    } else if (rType === 'material') {
      grantReward(45, 95, null);
      toast((label ? label + '：' : '') + '收集锻造素材并获星页残卷 +95！', 2800);
    } else {
      grantReward(40, 80, null);
      toast((label ? label + '：' : '') + '收录雾夜档案手记（残卷 +80）！', 2800);
    }
  }

  function landmarkSpriteFor(lm) {
    var id = lm.id || '';
    if (id === 'lm_street_child') return 'kid';
    if (id === 'lm_street_vendor') return 'vendor';
    if (id === 'lm_hall_keeper' || id === 'lm_street_lamplighter') return 'lampmaker';
    if (id === 'lm_workshop_apprentice') return 'apprentice';
    if (id === 'lm_corridor_cart' || id === 'lm_hallannex_cart') return 'cart';
    if (id === 'lm_vaultpier_box' || id === 'box_corridor_alcove_02' || id === 'box_bridge_atelier_03' || id === 'hall_gacha') return 'box';
    return 'glow';
  }

  function buildZoneEntities() {
    var list = [];
    var m = navV3.currentMap();
    var goal = goalForSave();
    if (!m) return list;
    var lms = Array.isArray(m.landmarks) ? m.landmarks : [];
    for (var i = 0; i < lms.length; i++) {
      var lm = lms[i];
      var legId = V3_LANDMARK_TO_LEGACY[lm.id] || lm.id;
      var lbl = lm.label || lm.id;
      var kind = (lm.kind === 'npc' || lm.kind === 'shop' || lm.kind === 'camp') ? 'npc' : 'clue';
      if (legId === 'street_child') {
        lbl = S.hiddenEndingDone ? '孩子 · 第八码头' : (S.forgottenState && !S.formerCleared ? '孩子 · 暖灯纸条' : '旧书摊 · 捧书的孩子');
      } else if (legId === 'street_renewal') {
        lbl = !S.signed ? '蓝皮书旁的续借条' : (S.hiddenEndingDone && !S.flags.towerLetter ? '最后一行灰字' : '我的续借条');
      } else if (legId === 'corridor_cart') {
        lbl = S.cartChoice ? '还书车（' + (S.cartChoice === 'book' ? '已送书' : '已开闸') + '）' : '双轨还书车 · 抉择';
      } else if (legId === 'clue_mother_note') {
        lbl = S.noteRead ? '右架凹处 · 母亲笔迹（已读）' : '右架凹处 · 看笔迹';
      } else if (legId === 'corridor_cabinet') {
        lbl = S.cabinetAligned ? '隐藏书库暗门（已对齐）' : '漏光矮柜 · 错开的帆';
      } else if (legId === 'bridge_pipe_puzzle') {
        lbl = S.bellUnlocked ? '铜管门铃（已通）' : '桥头铜管 · 两短一长解谜';
      } else if (legId === 'workshop_blotting') {
        lbl = S.ledgersBlotted ? '三本夜班公簿（已划名）' : '灯下夜班单 · 三本公簿划名';
      } else if (legId === 'clock_dust_cloth') {
        lbl = S.clockClothPulled ? '旧护布残页（已查）' : '用第三根带子拉下旧护布';
      } else if (song.byAnchor[lm.id]) {
        var bell = song.byAnchor[lm.id];
        lbl = (song.found(S, bell) ? '已听过 · ' : '听一听 · ') + bell.name;
      }
      list.push({
        id: legId, v3Id: lm.id, x: lm.x, route: lm.route || 'main', lane: lm.route || 'main',
        sprite: landmarkSpriteFor(lm), kind: kind, label: lbl, isQuest: goal.anchor === lm.id,
        clip: (legId === 'street_child' && S.signed) ? 'answer' : 'idle',
        landmarkData: lm
      });
    }

    if (m.id==='street_west') {
      var booth=window.FogShadowBooth.sceneState(S);
      list.push({id:'shadow_booth',x:145,route:'main',lane:'main',sprite:'shadow_booth',kind:'shop',show:booth,
        label:booth.waiting?'灯影戏台 · 有回信':booth.done?'灯影戏台 · '+booth.done+'/12':'蓝布底下的小戏台'});
    }
    if (m.id==='hall_annex') {
      var mail=window.RiverLending.deliveryCount(S.river.loans);
      list.push({ id:'river_stall',x:540,route:'main',lane:'main',sprite:'river_stall',kind:'shop',
        river:S.river,quiet:S.reduceMotion,mail:mail,label:window.RiverViews.names[S.river.name]+(mail?' · 有回笺':' · 夜航') });
    }
    // 补充各剧情图专属功能实体（保留本地全部 v1.0/v1.1 战斗、封印箱与抽卡入口）
    if (m.id === 'hall_entry' && S.systems.gacha) {
      list.push({ id: 'hall_gacha', x: 720, route: 'main', lane: 'main', sprite: 'box', kind: 'clue', label: '雾灯牌匣 · 抽卡与真言附魔' });
    } else if (m.id === 'corridor_deep') {
      list.push({ id: 'battle_moth', x: 425, route: 'main', lane: 'main', sprite: 'moth', kind: 'npc', label: S.mothCleared ? '长廊墨蚀蛾（再战）' : '遭遇 · 长廊墨蚀蛾', isQuest: !S.mothCleared });
      list.push({ id: 'box_corridor_alcove_02', x: 740, route: 'main', lane: 'main', sprite: 'box', kind: 'clue', label: '壁龛 · 英文封印箱（L2）' });
      list.push({ id: 'battle_sentry', x: 1120, route: 'main', lane: 'main', sprite: 'paper_sentry', kind: 'npc', label: S.sentryCleared ? '长廊巡逻小队（再战）' : '1v2 遭遇 · 长廊巡逻小队' });
    } else if (m.id === 'corridor_front' && (S.night === 3 || S.night2Cleared)) {
      list.push({ id: 'clue_pinhole_receipt', x: 790, route: 'main', lane: 'main', sprite: 'glow', kind: 'clue', label: '车底旧回执 · 三枚针孔' });
    } else if (m.id === 'vault_pier') {
      list.push({ id: 'battle_vault_ambush', x: 1080, route: 'main', lane: 'main', sprite: 'fog_wisp', kind: 'npc', label: '1v3 试炼 · 暗室三影伏击' });
    } else if (m.id === 'bridge_upper') {
      list.push({ id: 'box_bridge_atelier_03', x: 1245, route: 'main', lane: 'main', sprite: 'box', kind: 'clue', label: '桥头余烬箱 · 英文封印箱（L3）' });
      list.push({ id: 'battle_page_beast', x: 1850, route: 'main', lane: 'main', sprite: 'boss_bellbeast', kind: 'portal', label: '第二夜钟楼 · 噬页钟兽 Boss ↑', isQuest: S.ledgersBlotted && !S.night2Cleared });
    } else if (m.id === 'binder_shop' && S.formerCleared && !S.finalDeliveries.bookbinder) {
      list.push({ id: 'deliver_bookbinder_slip', x: 1180, route: 'main', lane: 'main', sprite: 'glow', kind: 'clue', label: '系回第三联末页 · 装订铺', isQuest: true });
    }

    // 注入当前图未开启的宝箱
    var chests = Array.isArray(m.chests) ? m.chests : [];
    for (var ci = 0; ci < chests.length; ci++) {
      var ch = chests[ci];
      if (S.openedChests[ch.id]) continue;
      list.push({
        id: 'chest_' + ch.id, chestData: ch, x: ch.x, route: ch.route || 'main', lane: ch.route || 'main',
        sprite: 'box', isSecretChest: true, kind: 'clue', label: ch.label || '秘匣宝箱'
      });
    }

    // 为图内 up/down 支路楼梯额外挂载轻量可点气泡（手机端既可推摇杆上/下，也可轻触直达）
    var exits = Array.isArray(m.exits) ? m.exits : [];
    for (var ei = 0; ei < exits.length; ei++) {
      var ex = exits[ei];
      if (ex.toRoute && (ex.side === 'up' || ex.side === 'down')) {
        list.push({
          id: 'v3ex_' + ex.id, exitId: ex.id, x: ex.pos[0], route: ex.route || 'main', lane: ex.route || 'main',
          sprite: 'glow', kind: 'v3_exit', doorKind: ex.kind,
          label: (ex.side === 'up' ? '▲ 登往' : '▼ 降至') + ' · ' + (function (rid) {
            var rts = m.groundRoutes || [];
            for (var r2 = 0; r2 < rts.length; r2++) if (rts[r2].id === rid) return rts[r2].label || rid;
            return rid;
          })(ex.toRoute)
        });
      }
    }

    var hidden = m.hiddenPaths || [];
    for (var h = 0; h < hidden.length; h++) {
      var hp = hidden[h];
      list.push({ id: 'passage_' + hp.id, hiddenId: hp.id, x: hp.entry.x, lane: hp.entry.route, route: hp.entry.route,
        kind: 'passage', sprite: 'glow', label: S.flags[hp.flag] ? '走入' + hp.name : '察看微光下的缝隙' });
      (hp.exits || []).forEach(function (ex) {
        list.push({ id: 'v3ex_' + ex.id, exitId: ex.id, x: ex.pos[0], lane: ex.route, route: ex.route,
          kind: 'v3_exit', sprite: 'glow', label: '离开暗道' });
      });
    }
    list.forEach(function (item) { item.isQuest = goal.anchor === (item.v3Id || item.id); });
    return list;
  }

  function syncAfterNavMapLoad(mapId, spawnId, showFade) {
    var m = navV3.currentMap();
    if (!m) return;
    var st = navV3.state();
    ui.walkTargetX = ui.walkAction = null;
    ui.nearEntity = null;
    ui.worldToScreen = ui.screenToWorldX = null;
    S.mapId = m.id;
    S.zoneId = m.zoneId;
    S.zone = V3_ZONE_TO_LEGACY[m.zoneId] || 'street';
    S.routeId = st.routeId;
    S.lane = st.routeId === 'main' ? 'main' : 'back';
    S.x = st.x;
    S.dir = st.dir;
    S.spawnId = spawnId || S.spawnId || (m.id + '__hub');
    S.indoorWorkshop = m.id === 'workshop_indoor';
    S.atClockBack = m.id === 'clock_back';
    S.deepCorridor = m.id === 'corridor_deep';
    S.visitedMaps[m.id] = true;
    S.unlockedMaps[m.id] = true;
    S.mapDiscovery[m.zoneId] = true;
    S.visitedZones[S.zone] = true;
    S.unlockedZones[S.zone] = true;
    if (m.id === 'workshop_indoor' && !S.systems.equip) {
      unlockSystem('equip', '装备系统与通用五维属性点！');
    }
    ui.laneTrans = null;
    ui.edgeCooldown = 0.45;
    ui.roamCooldown = Math.max(ui.roamCooldown, 0.9);
    ui.lastMinimapAt = 0;
    world.resetCamera();
    partyTrain.resetAt(S.zone, S.x, S.routeId, S.dir);
    rebuildEcology();
    ui.roamingActors = ecology.list();
    audio.setMode(world.getZone(S.zoneId).music);
    ui.screen = 'explore';
    ui.modal = '';
    ui.entities = buildZoneEntities();
    persist();
    renderAll();
    showAreaBanner(m.name || m.id, m.sub || '');
    if (showFade) {
      fadeEl.classList.add('on');
      setTimeout(function () { fadeEl.classList.remove('on'); }, 140);
    }
  }

  var travelSeq = 0;
  function travelTo(mapOrZoneId, spawnIdOrX, opts) {
    opts = opts || {};
    var seq = ++travelSeq;
    stopMotion();
    var targetMapId = mapOrZoneId;
    var targetSpawnId = typeof spawnIdOrX === 'string' ? spawnIdOrX : null;
    if (!V3_MAP_BY_ID[targetMapId]) {
      var sub = opts.deepCorridor ? 'deep' : (opts.indoorWorkshop ? 'indoor' : (opts.atClockBack ? 'clockBack' : 'main'));
      targetMapId = legacyZoneSubToMapId(mapOrZoneId || 'street', sub);
      var zObj = V3_ZONE_BY_ID[LEGACY_ZONE_TO_V3_ZONE[mapOrZoneId] || ''];
      if (zObj && !V3_MAP_BY_ID[targetMapId] && zObj.maps && zObj.maps[0]) targetMapId = zObj.maps[0].id;
    }
    if (!V3_MAP_BY_ID[targetMapId]) targetMapId = 'street_west';
    if (!targetSpawnId) targetSpawnId = targetMapId + '__hub';
    fadeEl.classList.add('on');
    audio.sfx('turn');
    setTimeout(function () {
      if (seq !== travelSeq) return;
      navV3.loadMap(targetMapId, targetSpawnId);
      if (typeof spawnIdOrX === 'number') {
        navV3.setPosition(opts.routeId || 'main', spawnIdOrX, typeof opts.dir === 'number' ? opts.dir : 1);
      } else if (typeof opts.dir === 'number') {
        var stNow = navV3.state();
        navV3.setPosition(stNow.routeId, stNow.x, opts.dir);
      }
      syncAfterNavMapLoad(targetMapId, targetSpawnId, false);
      setTimeout(function () { fadeEl.classList.remove('on'); }, 90);
    }, 150);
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
    ui.cutscene = { title: title, shots: shots, shotIdx: 0, lineIdx: 0, typed: 0, shotAge: 0, auto: false, hold: 0, onFinish: onFinish };
    renderAll();
  }

  function openDialogue(lines, choices, onDone) {
    stopMotion();
    ui.screen = 'dialogue'; ui.modal='';
    ui.dialogue = { lines: lines, idx: 0, choices: choices || null, onDone: onDone || null };
    renderAll();
  }

  function openExam(mode, opts) {
    stopMotion();
    hideAreaBanner();
    opts = opts || {};
    var qids = [];
    var reading = opts.reading || (opts.letter ? readings.build(opts.letter,opts.tier || S.tier) : null);
    if (reading) qids = reading.rows.map(function(row){return row.id;});
    else if (opts.qids && opts.qids.length) qids = opts.qids.slice();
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
      reading: reading, hint: false, canPause: mode==='main' && !!reading && !previewMode,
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
    if (haggleSm2 && typeof haggleSm2.updateSm2Record === 'function') {
      S.vocab[qid] = haggleSm2.updateSm2Record(S.vocab[qid], !!correct, Date.now());
    } else {
      var rec = S.vocab[qid] || { seen: 0, right: 0, wrong: 0, streak: 0, status: 'learning' };
      rec.seen++;
      if (correct) {
        rec.right++; rec.streak++;
        rec.status = rec.streak >= 2 ? 'mastered' : 'learning';
      } else {
        rec.wrong++; rec.streak = 0; rec.status = 'wrong';
      }
      S.vocab[qid] = rec;
    }
    if (correct) {
      var calc = computeTotalStats();
      grantReward(15, 25 + calc.perks.quizShardBonus, null, true);
    }
    syncSealsAndNotify();
    persist();
  }

  var ROAMING_TO_BESTIARY = {
    patrol_corridor_moth: 'duo_moth_pair',
    corridor_patrol: 'duo_sentry_moth',
    patrol_bookbinder_moth: 'duo_puppet_weaver',
    fear_corridor_warden: 'fear_bell_warden',
    fear_bridge_sentinel: 'fear_tidelock_hound',
    fear_clock_phantom: 'fear_archive_specter'
  };

  function recordBestiarySeen(encounterId, defeated) {
    if (!encounterId) return;
    var ids = [];
    var seen = {};
    function addId(id) {
      if (id && !seen[id] && wordForge.getBestiaryEntry(id)) {
        seen[id] = true;
        ids.push(id);
      }
    }
    addId(encounterId);
    if (ROAMING_TO_BESTIARY[encounterId]) {
      addId(ROAMING_TO_BESTIARY[encounterId]);
    }
    if (ui.battle && Array.isArray(ui.battle.enemies)) {
      for (var i = 0; i < ui.battle.enemies.length; i++) {
        addId(ui.battle.enemies[i].id);
      }
    }
    for (var j = 0; j < ids.length; j++) {
      S.wordForge = wordForge.recordBestiaryEncounter(S.wordForge, ids[j], !!defeated).state;
    }
  }

  function recordBattleWinOnce() {
    if (ui.battleContext && ui.battleContext.voyage) return;
    if (ui.battle && ui.battle.result === 'win' && !ui.battle._bestiaryWinDone) {
      ui.battle._bestiaryWinDone = true;
      recordBestiarySeen(ui.battle.encounterId, true);
      persist();
    }
  }

  // 只持久化引擎数据。重返节点时由原来的入口重新绑定结算和奇遇回调。
  function spireBookmark(run) {
    if (!run || run.status !== 'active' || (run.pendingDraft && !run.pendingDraft.resolved)) return null;
    var mark = run.battleBookmark, b = mark && mark.battle;
    if (!b || mark.nodeId !== run.currentNodeId || b.schemaVersion !== 'foglamp.combat.v3' ||
        !b.turn || !Array.isArray(b.enemies) || !b.enemies.length || !Array.isArray(b.oils) ||
        !Array.isArray(b.hand) || !Array.isArray(b.drawPile) || !Array.isArray(b.discardPile) ||
        !Array.isArray(b.exhaustPile) || !b.derived || !b.heroStatuses) return null;
    return mark;
  }

  // 塔内和江上各自持有一枚回合书签。分开保存，避免暂停夜航覆盖正在进行的爬塔。
  function rememberBattle() {
    var ctx = ui.battleContext, run = S.spireRun;
    if (ctx && ctx.voyage) {
      var t = S.river.trip;
      if (!t || t.phase !== 'battle' || ctx.settled || ui.screen !== 'combat' ||
          !ui.battle || ui.enemyActing || riverRules.encounter(t)!==ui.battle.encounterId) return;
      var snap = JSON.stringify({battle:ui.battle, targetIdx:ui.targetIdx, scryDiscard:ui.scryDiscard});
      if (ctx.savedBattle===snap) return;
      t.fight=JSON.parse(snap);
      if (persist() || previewMode) ctx.savedBattle=snap;
      return;
    }
    if (!ctx || !ctx.spireNodeId || ctx.settled || !run || ctx.spireNodeId !== run.currentNodeId ||
        ui.screen !== 'combat' || !ui.battle || ui.enemyActing || run.status !== 'active') return;
    var mark = {
      nodeId: ctx.spireNodeId, eventChoice: ctx.eventChoice, battle: ui.battle,
      targetIdx: ui.targetIdx, scryDiscard: ui.scryDiscard
    };
    // 切换词条、看牌堆等操作也会重绘战斗界面，书签只在战局变化时写入。
    var content = JSON.stringify(mark);
    if (content === ctx.savedBattle) return;
    run.battleBookmark = mark;
    if (persist() || previewMode) ctx.savedBattle = content;
  }

  function openBattle(encounterId, ctx) {
    stopMotion();
    hideAreaBanner();
    clearTimeout(ui.vcCutinTimer);
    ui.vcCutin = null;
    ui.statusTooltip = null;
    ctx = ctx || {};
    var isSpire = !!ctx.spireNodeId && !!S.spireRun;
    var runRef = isSpire ? S.spireRun : null;
    var water = ctx.voyage && S.river.trip;
    var battleRole = water ? water.role : isSpire ? runRef.roleId : S.hero;
    var calc = computeTotalStats(battleRole);
    ui.screen = 'combat';
    ui.modal = '';
    ui.hoverSlot = -1;
    ui.targetIdx = 0;
    ui.enemyActing = false;
    ui.deckPeekOpen = false;
    ui.scryDiscard = {};
    ui.pendingBlessings = null;
    ui.battleDealAnim = true;
    ui.turnSheet = ''; ui.cardView = null; ui.pileViewTab = 'draw';
    ui.draft = ui.writtenPlay = ui.suggestion = null;
    ctx.settled = false; ctx.savedBattle = '';
    if (!isSpire && !ctx.tempCards) {
      ctx.tempCards = S.campTempCards.slice();
      S.campTempCards = [];
    }
    var mark = water ? water.fight : isSpire && spireBookmark(runRef);
    var resume = mark && (water || mark.nodeId === ctx.spireNodeId) && mark.battle.encounterId === encounterId;
    if (resume) {
      ui.battle = water ? JSON.parse(JSON.stringify(mark.battle)) : mark.battle;
      ui.targetIdx = mark.targetIdx || 0;
      ui.scryDiscard = mark.scryDiscard || {};
      ui.battleDealAnim = false;
    } else {
      ui.battle = combat.startBattle(
        battleRole,
        encounterId,
        0, // 披风加成由下方 equipmentList 统一计算。
        isSpire ? [] : ctx.tempCards,
        water ? calc.maxHp : isSpire ? runRef.hp : S.hp,
        {
          stats: S.allocatedStats,
          includeRoleBase: true,
          equipmentList: calc.equipmentList,
          maxHp: isSpire ? runRef.maxHp : calc.maxHp,
          seed: water ? water.seed : undefined,
          customDeck: isSpire ? runRef.deck : riverRules.deck(S,battleRole),
          oils: water ? ['oil_amber_spark','oil_star_shield',null] : isSpire ? runRef.oils : S.oils,
          blessings: isSpire ? runRef.blessings : S.ancientBlessings
        }
      );
      ui.battle.wornAtStart = Object.assign({},S.equippedGear);
      if (S.equippedGear.relic === 'relic_amber_compass') {
        var empty = ui.battle.oils.indexOf(null), oils = Object.keys(DATA.combat.oils);
        if (empty >= 0 && oils.length) {
          var gift = oils[water ? water.seed % oils.length : Math.floor(Math.random() * oils.length)];
          ui.battle.oils[empty] = gift;
          ui.battle.log = '罗盘送来了' + combat.getOil(gift).name + '。' + ui.battle.log;
        }
      }
      if (isSpire && ctx.spireBattleOpts && typeof ctx.spireBattleOpts.applyToBattle === 'function') {
        ctx.spireBattleOpts.applyToBattle(ui.battle);
      }
    }
    if (ctx.trialNumber > 1) {
      ui.battle.energy += 1;
      ui.battle.perks.firstTurnEnergy = (ui.battle.perks.firstTurnEnergy || 0) + 1;
      ui.battle.log = '第 ' + ctx.trialNumber + ' 潮 · 续灯，首回合能量 +1';
    }
    if (!water && !isSpire && (S.cartWard || ctx.cartWard)) {
      ui.battle.block += 12;
      ui.battle.log = '孩子把书抱在怀里。回执亮起，护盾 +12。';
      ctx.cartWard = true; S.cartWard = false; persist();
    }
    if (!isSpire && ctx.tempCards.length) persist();
    ui.battleContext = ctx;
    ui.heroTrailPct = Math.round(100 * ui.battle.heroHp / ui.battle.heroMaxHp);
    ui.enemyTrailPcts = [100, 100, 100];
    if (!water && !resume) recordBestiarySeen(encounterId, false);
    world.resetBattleFx();
    audio.setMode('combat');
    audio.sfx('open');
    renderAll();
  }

  function leaveRiverBattle(result) {
    var trip = S.river.trip;
    if (!trip || trip.phase !== 'battle') return;
    if (result === 'suspend') rememberBattle();
    else {
      trip.fight=null;
      trip.storm=result==='win';
      trip.phase=trip.storm?'loot':'harbor';
      persist();
    }
    clearTimeout(ui.vcCutinTimer); releasePointers(); world.resetBattleFx();
    ui.battle = ui.battleContext = ui.pendingBlessings = ui.vcCutin = ui.statusTooltip = ui.cardView = null;
    ui.screen='river'; ui.modal=''; ui.turnSheet=''; ui.enemyActing=false;
    ui.deckPeekOpen=false; ui.scryDiscard={}; ui.hoverSlot=-1;
    renderHud(); renderModal(); voyage.backFromBattle(result==='suspend');
  }

  function bankBattleWin() {
    var ctx = ui.battleContext, b = ui.battle;
    if (ui.screen !== 'combat' || !ctx || ctx.settled || !b || b.result !== 'win') return;
    ctx.settled = true;
    if (ctx.voyage) { leaveRiverBattle('win'); return; }
    if (ctx.spireNodeId && S.spireRun) delete S.spireRun.battleBookmark;
    ui.pendingBlessings = null; ui.turnSheet = '';
    if (!ctx.spireNodeId) {
      S.oils = b.oils.slice();
      S.shards += b.bonusShards || 0;
      S.hp = b.heroHp;
    }
    audio.setMode(fieldMusic());
    if (ctx.onWin) ctx.onWin();
    else { ui.screen = 'explore'; renderAll(); }
    persist();
  }

  function openPuzzle(kind) {
    stopMotion();
    hideAreaBanner();
    ui.screen = 'puzzle';
    ui.modal = '';
    ui.puzzle = window.FogStoryPuzzles.create(kind, S);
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

  function cardPrint(card) {
    return renderCardIllustrationSvg(card.id, cardArtTag(card), card.rarity || 'common');
  }
  function openOutfit(role) {
    if (ROLES.indexOf(role)<0 || ui.screen==='combat') return;
    ui.loadout=window.FogLoadouts.create(S,role,ui.modal);
    ui.modal='outfit'; audio.sfx('turn'); renderModal();
  }
  function outfitAction(key) {
    if (!ui.loadout || ui.modal!=='outfit') return;
    var box=document.getElementById('out-list');
    var pos=box ? box.scrollTop : 0;
    var result=window.FogLoadouts.handle(S,ui.loadout,key);
    if(result.close) {
      ui.modal=ui.loadout.from;ui.loadout=null;
      audio.sfx('turn');renderAll();return;
    }
    if(result.changed) {
      S.hp=Math.min(S.hp,computeTotalStats().maxHp);
      if(ui.loadout.from==='gacha') ui.caseState=deckCase.create(S,ui.loadout.role);
    }
    if(result.save) persist();
    audio.sfx(result.save?'equip':'click');renderModal();
    box=document.getElementById('out-list');
    if(box && result.detail) box.scrollTop=pos;
  }
  function openDeckCase(role, focus) {
    ui.modal = 'gacha'; ui.gachaTab = 'deck'; ui.gachaStageOpen = false;
    ui.caseState = deckCase.create(S,role,focus);
    audio.sfx('turn'); renderModal();
  }
  function deckAction(act, k) {
    var state = ui.caseState;
    if (!state || ui.modal !== 'gacha' || ui.gachaTab !== 'deck') return;
    if (act === 'caseRole' && ROLES.indexOf(k) >= 0) return openDeckCase(k);
    var pool = deckCase.pools(S,state), card = deckCase.selected(S,state);
    var nodes = ['dc-active','dc-shelf','dc-detail'];
    var scroll = nodes.map(function(id) { var el=document.getElementById(id); return el ? el.scrollTop : 0; });
    var message = '', sound = 'click';
    if (act === 'caseCard') {
      var match = /^(active|shelf)-([0-9]+)$/.exec(k);
      if (!match || !pool[match[1]][Number(match[2])]) return;
      deckCase.position(state,match[1],Number(match[2]));
      scroll[2]=0;
    } else if (act === 'caseMove') {
      if (!deckCase.move(S,state)) return;
      scroll[state.list==='active'?0:1]=scroll[2]=0;
      message = state.list==='active'?'已加入出战牌组。':'已收进备牌，强化和火漆印一并保留。';
      sound = 'equip';
    } else if (act === 'caseReset') {
      state.confirm = true;
    } else if (act === 'caseRestore' && state.confirm) {
      if (!deckCase.restore(S,state,DATA)) return;
      scroll=[0,0,0]; message = '出战牌组已整理，其他卡牌留在备牌中。'; sound = 'turn';
    } else if (act === 'caseCancel') {
      state.confirm = false;
    } else if (act === 'caseUpgrade') {
      if (!card || card.upgraded || S.shards < 60) return;
      card.upgraded = true; S.shards -= 60;
      message = '已锻造「' + combat.getCard(card.id,true).name + '」。'; sound = 'win';
    } else if (act === 'caseSeal' && wordForge.getSchoolById(k)) {
      state.seal = k;
    } else if (act === 'caseApply' || act === 'caseUnseal') {
      var effect = act === 'caseApply' ? wordForge.applyEnchantment(S.wordForge,card,state.seal) : wordForge.removeEnchantment(S.wordForge,card);
      if (!effect.ok) {
        var reason = { no_seal_available: '每掌握三个同学派单词，可获得一枚火漆印。', incompatible_card_tag: '这种印只适合攻击牌，试试另一枚。', same_enchant: '这张牌已经镶了同一枚印。' };
        toast(reason[effect.reason] || '这张牌暂时无法更改火漆印。'); return;
      }
      S.wordForge=effect.state;
      pool[state.list][state.index]=effect.card;
      message = act==='caseUnseal' ? '已收回火漆印。' : (effect.refundedSchool ? '已改镶，旧印已收回。' : '火漆印已镶好。');
      sound = 'chime';
    } else return;
    if (message) { persist(); renderHud(); }
    audio.sfx(sound); renderModal();
    nodes.forEach(function(id,i) { var el=document.getElementById(id); if(el) el.scrollTop=scroll[i]; });
    if (message && !saveWarning) toast(message);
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
      results.push({
        id: chosen.id,
        name: chosen.name,
        rarity: chosen.rarity || 'rare',
        cost: chosen.cost,
        desc: chosen.description,
        isNew: isNew,
        refundShards: isNew ? 0 : 35,
        card: chosen
      });
    }
    deckCase.reconcile(S,DATA,normalizeCardInst);
    ui.gachaResults = results;
    ui.gachaRevealed = [];
    for (var gi = 0; gi < results.length; gi++) ui.gachaRevealed.push(false);
    ui.gachaStageOpen = true;
    persist();
    audio.sfx('open');
    renderModal();
    renderHud();
  }

  function startRoamingBattle(trigger) {
    if (!trigger) return;
    var eid = trigger.encounterId || trigger.id;
    openBattle(eid, {
      isFear: !!trigger.isFear,
      isBoss: trigger.rewardTier === 'boss',
      roamingId: eid,
      onWin: function () {
        S.hp = ui.battle.heroHp;
        if (ecology) ecology.markDefeated(eid);
        if (trigger.rewardTier === 'boss') {
          S.defeatedFears[eid] = true;
          grantReward(240, 480, 'relic_amber_compass');
          showUnlock('★ 击破区域 Boss：' + (trigger.name || eid));
        } else if (trigger.isFear) {
          S.defeatedFears[eid] = true;
          grantReward(175, 320, eid === 'fear_corridor_warden' ? 'mark_doom_ribbon' : 'relic_amber_compass');
          addOilToBelt('oil_doom_ink', '终焉蓝油');
          showUnlock('★ 讨伐 FEAR 强敌成功！' + (trigger.name || eid));
        } else {
          S.defeatedRoaming[eid] = true;
          if (eid === 'patrol_bridge_puppet' || eid === 'enc_bridgeupper_puppet') {
            var firstPup = !S.puppetCleared;
            S.puppetCleared = true;
            grantReward(125, 220, firstPup ? 'relic_copper_fork' : null);
          } else {
            grantReward(85, 130, null);
          }
        }
        ui.roamCooldown = 1.6;
        persist();
        ui.screen = 'explore';
        renderAll();
      }
    });
  }

  function revealTowerLine() {
    var point = NIGHT4_POINT_BY_ANCHOR.lm_street_renewal;
    var child = DATA.storyHooks.night4.acts[0].dialogue_points[0];
    openDialogue([{ speaker: point.title, text: point.beat, face: '' },
      { speaker: child.speaker, face: 'kid', expr: 1, text: child.lines[0] + '\n' + child.lines[1] }], [
      { label: '把纸条带上山，替他问一声', act: function () {
        S.flags.towerLetter = true; S.night = 4; S.timeOfDay = 'night';
        S.flags.night4_unlock = true; navV3.setFlag('night4_unlock', true);
        ui.entities = buildZoneEntities(); persist();
        openDialogue([{ speaker: '捧书的孩子', face: 'kid', expr: 3, text: '「露台右边那条坡道，走七步就有一盏灯。替我看看，最后一盏是谁点的。」' }]);
      } },
      { label: '让字迹再晾一会儿', act: function () {} }
    ]);
  }

  function visitTowerClue(anchor) {
    var a = DATA.storyHooks.night4.acts, data, flag, lead = [];
    if (anchor === 'lm_gate_puppet') {
      data = a[0].dialogue_points[1]; flag = 'gateRubbing';
      lead.push({ speaker: '门环拓片', text: NIGHT4_POINT_BY_ANCHOR.lm_gate_ring.beat });
    } else if (anchor === 'lm_ridge_rope') {
      data = a[1].dialogue_points[0]; flag = 'ridgeNote';
    } else if (anchor === 'lm_shrine_ema') {
      data = a[1].dialogue_points[1]; flag = 'shrineVow';
      lead.push({ speaker: '旧灯龛', text: NIGHT4_POINT_BY_ANCHOR.lm_shrine_niche.beat });
    } else {
      if (!S.flags.shrineVow && !S.night4Clear) return pointToStory('潮湿的手记', '最后两行透着红色的线头。或许旧灯龛祈签架上的字能补全它。');
      data = { speaker: '手记的最后一页', lines: [NIGHT4_POINT_BY_ANCHOR.lm_lamptop_journal.beat] }; flag = 'tideJournal';
    }
    lead.push({ speaker: data.speaker, text: data.lines.join('\n'), face: '' });
    openDialogue(lead, null, function () {
      var first = !S.flags[flag];
      S.flags[flag] = true; persist(); ui.entities = buildZoneEntities();
      if (first) {
        audio.sfx('turn');
        toast({ gateRubbing: '收好门环拓片 · 下一处是旧灯龛', ridgeNote: '沿兽径微光，可以绕开雾林里的巡林者。', shrineVow: '祈签上的字，恰好能填满潮湿的手记。', tideJournal: '手记读完了。守望者就在灯旁。' }[flag]);
      }
    });
  }
  function talkToKeeper() {
    if (S.night4Clear) return openDialogue([{ speaker: '灯塔守望者', face: 'former_keeper', expr: 1,
      text: S.flags.pierLetterRead ? '「那双筷子我洗过了。等你有空，咱们再吃一次粽子。」' :
        '「把十二个人的名字收好。等你回到还书口，也许能听见整座城的敲门声。」' }]);
    if (!S.hiddenEndingDone || !S.flags.towerLetter) return pointToStory('灯室的主人', '「你手里的那张续借条，还有没写完的地方。去看看摊上那盏留给讲故事的人的灯吧。」');
    if (!S.flags.gateRubbing || !S.flags.shrineVow || !S.flags.tideJournal) {
      return pointToStory('灯室的主人', '「把门环的拓片和山上那张祈签夹进手记，你会读到最后一行。」');
    }
    var meeting = DATA.storyHooks.night4.acts[2].dialogue_points[0];
    function ask(flag, label, text) {
      return { label: (S.flags[flag] ? '✓ ' : '') + label, act: function () {
        S.flags[flag] = true;
        if (flag === 'askedLight') S.hp = computeTotalStats().maxHp;
        persist();
        openDialogue([{ speaker: meeting.speaker, face: 'former_keeper', text: text }], null, talkToKeeper);
      } };
    }
    var options = [
      ask('askedName', '还记得自己的名字吗？', '「先借我一支铅笔。写得出第一个字，我就知道该往哪儿走了。」\n笔尖悬了很久。最后，他画了一盏灯。'),
      ask('askedFormer', '钟盘后那位，也来过这里？', '「每次都给我带一张干纸。他自己的帽子能拧出水，那张纸却永远是干的。」'),
      ask('askedLight', '为什么一直留灯？　·　恢复生命', '「有人等你，回家的路就短一点。坐一会儿，灯油还够。」\n一碗热汤让你恢复了全部生命。'),
      { label: '举起续借条，迎战雾潮合像', act: function () {
        openBattle('boss_lighthouse_tide', { isBoss: true, onWin: finishLighthouse });
      } },
      { label: '等我准备好再来', act: function () {} }
    ];
    var told = S.flags.askedName || S.flags.askedLight || S.flags.askedFormer;
    openDialogue([{ speaker: meeting.speaker, face: 'former_keeper', text: told ? '「还有想问的吗？等雾退了，我想睡上一会儿。」' : meeting.lines.join(' ') }], options);
  }
  function finishLighthouse() {
    if (!S.night4Clear) {
      S.night4Clear = true; S.flags.night4_clear = true;
      S.defeatedFears.boss_lighthouse_tide = true;
      navV3.setFlag('night4_clear', true);
      S.mapDiscovery.trial = true;
      S.hp = ui.battle.heroHp;
      grantReward(280, 560, 'relic_blank_card');
    }
    openCutscene('第四夜', stories.lighthouse(S), function () {
      S.timeOfDay = 'dawn';
      ui.screen = 'explore'; ui.entities = buildZoneEntities(); persist(); renderAll();
      showUnlock('灯塔回廊已经开放。翻开夜班簿的「回忆」，看看他写给早班的信。');
    });
  }
  function offerTideTrial() {
    if (!S.night4Clear && !previewMode) return pointToStory('潮声里的石碑', '要等灯塔守望者睡着，这扇门才会打开。');
    if (S.trialCamp === 4 || S.trialCamp === 8) return tideCamp(S.trialCamp);
    var trial = DATA.trialWaves.waves;
    var resume = S.trialNextWave > 0 && S.trialNextWave < trial.length ? S.trialNextWave : 0;
    var choices = [{ label: resume ? '接着迎战 · ' + trial[resume].name : '听第一声潮 · 开始试炼', act: function () { startTrialWave(resume); } }];
    if (resume) choices.push({ label: '重新从第一潮开始', act: function () { S.trialNextWave = 0; persist(); startTrialWave(0); } });
    choices.push({ label: '先在灯下歇一会儿', act: function () {} });
    openDialogue([{ speaker: '回廊石碑 · 八潮同鸣', text: '石碑上已有 ' + S.trialBestWave + ' / ' + trial.length +
      ' 道潮痕。潮间恢复两成生命，下一潮起手能量 +1。第四、八潮后可扎营。\n' + trial[resume].hint }], choices);
  }
  function afterTide(message) {
    var waves = DATA.trialWaves.waves, next = S.trialNextWave;
    if (!next) {
      openDialogue([{ speaker: '第八盏长明灯', text: message + '\n' + DATA.trialWaves.clear_reward.lore }], [
        { label: '回到清晨的长街', act: function () { S.timeOfDay = 'dawn'; travelTo('street_west',420); } },
        { label: '在回廊再站一会儿', act: function () {} }
      ]);
      return;
    }
    openDialogue([{ speaker: waves[next-1].name + ' · 退潮', text: message + '\n' + waves[next].hint }], [
      { label: '迎战 · ' + waves[next].name, act: function () { startTrialWave(next); } },
      { label: '保留潮痕，稍后再来', act: function () {} }
    ]);
  }
  function tideCamp(number) {
    var closing = number === 8, max = computeTotalStats().maxHp;
    var sit = Math.max(0,Math.min(max-S.hp,Math.ceil(max*.3)));
    function choose(key) {
      if (S.trialCamp !== number) return;
      S.trialCamp = 0;
      var reply;
      if (key === 'rest') {
        S.hp = Math.min(max,S.hp+sit);
        reply = sit ? '热汤下肚，生命 +' + sit + '。' : '你坐了一会儿，等炉火慢慢熄灭。';
        audio.sfx('potion_drink');
      } else {
        S.campTempCards = [key]; audio.sfx('turn');
        reply = '收好了「' + (key==='mirror_page' ? '镜页反照' : '余火终章') + '」，下一场探索战起手可用。';
      }
      persist(); afterTide(reply);
    }
    openDialogue([{ speaker: closing ? '第八潮 · 朝阳下的炉火' : '第四潮 · 背风的壁龛',
      text: (closing ? '壁龛里的灯芯亮了一整夜。天光从纸窗斜照进来。' : '海水退到第四根柱子，石壁转开，炉上刚好煨着一小锅汤。') +
        '\n生命 ' + S.hp + ' / ' + max + '。歇脚或带走一张临时牌，选好就收营。' }], [
      { label: sit ? '喝一碗汤　·　再恢复 ' + sit + ' 点生命' : '在炉边暖暖手　·　生命已满', act: function () { choose('rest'); } },
      { label: '捎上「镜页反照」　·　把护盾化成伤害', act: function () { choose('mirror_page'); } },
      { label: '捎上「余火终章」　·　用尽能量打出重击', act: function () { choose('last_spark'); } },
      { label: '先离开，下次再收营', act: function () {} }
    ]);
  }
  function startTrialWave(idx) {
    var waves = DATA.trialWaves.waves;
    var wave = waves[idx];
    if (!wave || !wave.members || wave.members.length === 0) return;
    var group = 'tide_trial_wave_' + wave.wave;
    DATA.combat.encounter_groups[group] = {
      id: group, name: wave.name, hint: wave.hint, night: 4,
      kind: idx === waves.length - 1 ? 'boss' : 'elite', members: wave.members
    };
    ui.trialWaveIdx = idx;
    openBattle(group, {
      isBoss: idx === waves.length - 1, trialNumber: idx + 1,
      onWin: function () {
        var first = idx + 1 > S.trialBestWave, finalWave = idx + 1 === waves.length;
        var max = computeTotalStats().maxHp;
        var healed = Math.min(max-ui.battle.heroHp,Math.ceil(max*.2));
        S.hp = ui.battle.heroHp + healed;
        S.trialBestWave = Math.max(S.trialBestWave,idx+1);
        S.trialNextWave = finalWave ? 0 : idx+1;
        S.trialCamp = (idx === 3 || finalWave) ? idx+1 : 0;
        var reward = DATA.trialWaves.clear_reward;
        if (finalWave) S.flags.tideClear = true;
        var firstClear = finalWave && S.ownedGear.indexOf(reward.relic_id) < 0;
        grantReward(first ? 90 + idx*20 : 45, (first ? 120 + idx*30 : 60) + (firstClear ? reward.shards : 0),
          firstClear ? reward.relic_id : null, true);
        ui.trialWaveIdx = -1; ui.entities = buildZoneEntities();
        if (S.trialCamp) {
          if (firstClear) showUnlock('八潮同鸣 · 获得奇物「潮汐灯芯」，可以在装备中穿戴。');
          tideCamp(S.trialCamp);
        } else {
          afterTide((healed ? '生命 +' + healed : '生命已满') + '，潮痕已记下。下一潮起手能量 +1。');
        }
      }
    });
  }

  function handleNavEvents(evs) {
    if (!evs || !evs.length) return;
    for (var i = 0; i < evs.length; i++) {
      var ev = evs[i];
      if (!ev) continue;
      if (ev.type === 'exit') {
        audio.sfx('turn');
        syncAfterNavMapLoad(ev.toMap, ev.toSpawn, true);
        return;
      }
      if (ev.type === 'levelChange') {
        ui.walkAction = ui.walkTargetX = null; ui.nearEntity = null;
        var stL = navV3.state();
        S.routeId = stL.routeId;
        S.lane = stL.routeId === 'main' ? 'main' : 'back';
        S.x = stL.x; persist();
        audio.sfx('step_walk');
        ui.lastMinimapAt = 0;
        renderHud();
      } else if (ev.type === 'discovery') {
        var hpObj = V3_HIDDEN_BY_ID[ev.id];
        if (ev.flag) { S.flags[ev.flag] = true; S.discoveredSecrets[ev.flag] = true; }
        showUnlock('★ 发现隐藏路径：' + ((hpObj && hpObj.name) || ev.id));
        if (hpObj && hpObj.reward && !S.openedChests['hp_rw_' + ev.id]) {
          S.openedChests['hp_rw_' + ev.id] = true;
          grantMapReward(hpObj.reward, hpObj.name || '暗道秘宝');
        }
        persist();
      } else if (ev.type === 'hiddenEnter' || ev.type === 'hiddenExit') {
        ui.walkAction = ui.walkTargetX = null; ui.nearEntity = null;
        var stH = navV3.state();
        S.routeId = stH.routeId;
        S.lane = stH.routeId === 'main' ? 'main' : 'back';
        S.x = stH.x; ui.entities = buildZoneEntities(); persist();
        audio.sfx('turn');
        ui.lastMinimapAt = 0;
        renderHud();
      } else if (ev.type === 'locked') {
        stopMotion();
        var hint = ev.lockedHint || '此门暂未开启。';
        if (ev.exitId === 'ex_corridorfront_vault') {
          openDialogue([{ speaker: '漏光矮柜', face: '', text: hint }], [
            { label: '推齐矮柜船帆', act: function () { openPuzzle('cabinet'); } },
            { label: '稍后再试', act: function () { ui.screen = 'explore'; renderAll(); } }
          ]);
        } else {
          openDialogue([{ speaker: '暂未开启', face: '', text: hint }]);
        }
      }
    }
  }

  function offerErrand(ent, q) {
    var scene = window.FogErrands.scene(q);
    var opts = scene.choices.map(function (option) {
      return { label: option.label, act: function () {
        var result = window.FogErrands.advance(q, option.key, S);
        if (!result) return;
        var reward = result.reward;
        if (reward) {
          if (S.tracking === q.id) S.tracking = '';
          S.flags[reward.lore] = true;
          if (reward.seal) S.wordForge.seals[reward.seal] = (S.wordForge.seals[reward.seal] || 0) + 1;
          grantReward(50, reward.shards || 0, null);
          if (reward.oil) addOilToBelt(reward.oil);
          var record = window.FogErrands.list(S).filter(function (item) { return item.id === q.id; })[0];
          var post=window.FogShadowBooth.sideFor(S,record);
          result.lines.push({ speaker: '夜班簿 · 街坊委托', face: '', text: '收好「' + record.keepsake + '」。' +
            (reward.seal ? '另得一枚' + wordForge.getSchoolById(reward.seal).name_zh + '火漆印。' : '') +
            (post && post.ready ? '　'+post.from+'把回信夹进了藏票。可以在夜班簿的「街坊委托」里拆开。' : '') });
          audio.sfx('stamp');
        } else {
          S.tracking = q.id;
          var next = goalForSave();
          result.lines.push({ speaker: '夜班簿 · ' + q.title, text: next.hint, face: '' });
          audio.sfx('turn');
        }
        persist(); ui.entities = buildZoneEntities();
        openDialogue(result.lines);
      } };
    });
    opts.push({ label: '先做别的事', act: function () { interactEntity(ent, true); } });
    openDialogue(scene.lines, opts);
  }

  function interactEntity(ent, ordinary) {
    if (!ent) return;
    stopMotion();
    audio.sfx('click');
    var id = ent.id;
    if (ent.hiddenId) {
      if (Math.abs(S.x - ent.x) > 28) { walkToward(ent.x, { id: ent.id }); return; }
      handleNavEvents(navV3.enterHidden(ent.hiddenId)); return;
    }
    if (id === 'lm_bridgeunder_door') {
      if (Math.abs(S.x - 2000) > 125) walkToward(2000, { exitId: 'ex_bridgeunder_workshop_door' });
      else handleNavEvents(navV3.triggerExitById('ex_bridgeunder_workshop_door'));
      return;
    }
    var anchor = ent.v3Id || id;
    if (!ordinary && ent.landmarkData) {
      var side = window.FogErrands.list(S).filter(function (q) { return !q.done && q.anchor === anchor; })[0];
      var main = desk.mainGoal(S, borrowerEntries);
      if (side && (S.tracking === side.id || (main.anchor !== anchor && (!S.tracking || anchor === 'lm_wharf_notice')))) {
        return offerErrand(ent, side);
      }
    }

    // 图内垂直楼梯/暗梯快速点击触发
    if (ent.kind === 'v3_exit' && ent.exitId) {
      handleNavEvents(navV3.triggerExitById(ent.exitId));
      return;
    }

    // 宝箱（全奖励类型支持）
    if (ent.chestData) {
      var ch = ent.chestData;
      S.openedChests[ch.id] = true;
      grantMapReward(ch.reward || { type: 'shards', ref: 100 }, ch.label || '秘匣');
      persist();
      audio.sfx('win');
      ui.entities = buildZoneEntities();
      renderAll();
      return;
    }

    // 可见巡逻怪与 FEAR 主动接战
    if (ent.isRoaming || ent.isFear) {
      var listR = ecology ? ecology.list() : [];
      var foundR = null;
      for (var ri = 0; ri < listR.length; ri++) if (listR[ri].id === ent.id) { foundR = listR[ri]; break; }
      if (foundR && !foundR.defeated) startRoamingBattle({ encounterId: foundR.id, name: foundR.name, isFear: foundR.isFear, rewardTier: foundR.rewardTier });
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

    if (id==='shadow_booth') {
      var mail=window.FogShadowBooth.inbox(S),theatreData=S.theatre;
      var stageLine=theatreData.ending?window.FogShadowViews.ending[theatreData.ending][3]:
        theatreData.trim?'「你挂的那块『'+window.FogPlays.acts[theatreData.trim-1].paper+'』，风一吹，影子都跟着动了。要不要来一场？」':
        '「你站这边帮我提线，我就能空出一只手，给娘也搬张凳子。选哪一场都行。」';
      function show(key,keyboard){ui.screen='explore';ui.modal='';renderAll();enterTheatre(key,keyboard);}
      var choices=[{label:'掀起蓝布，挑一场戏',act:function(keyboard){show('bill',keyboard);}}];
      if(mail.length) choices.unshift({label:'拆开'+mail[0].from+'的回信',act:function(keyboard){show('post:'+mail[0].act,keyboard);}});
      else if(window.FogTheatreRules.tally(theatreData).done) choices.push({label:'看藏票和戏布',act:function(keyboard){show('book',keyboard);}});
      choices.push({label:'把凳子留给下一位',act:function(){}});
      return openDialogue([{speaker:theatreData.ending?'灯影戏台':'捧书的孩子',face:theatreData.ending?'':'kid',text:stageLine}],choices);
    }
    if (id==='river_stall') {
      enterRiver(window.RiverLending.deliveryCount(S.river.loans)?window.RiverLending.choose(S):undefined); return;
    }
    if (id === 'hall_bookshelf') { ui.modal = 'vocab'; renderAll(); return; }
    if (id === 'hall_gacha') { ui.modal = 'gacha'; ui.gachaTab = 'pull'; renderAll(); return; }
    if (id === 'hall_keeper') {
      return openDialogue([
        { speaker: '老馆员', face: 'lampmaker', expr: 0, text: '「各家把怕忘的事借放在馆里。你赢下的星页残卷能在大厅抽取强卡，掌握 3 个同系英文词还能凝出真言火漆印为卡牌附魔。」' }
      ], [
        { label: S.river.trip ? '接着上一次夜航' : '去夜航书局折一艘纸船', act: function () { ui.screen='explore'; ui.dialogue=null; ui.modal=''; enterRiver(undefined,!!S.river.trip); } },
        { label: '打开双语《雾灯博物图鉴》', act: function () { ui.screen = 'explore'; ui.modal = 'bestiary'; renderAll(); } },
        { label: '翻阅守夜手册', act: browseOpening },
        { label: '打开单词本 (150 词)', act: function () { ui.screen = 'explore'; ui.modal = 'vocab'; renderAll(); } },
        { label: '稍后再来', act: function () { ui.screen = 'explore'; renderAll(); } }
      ]);
    }

    if (id === 'street_child') {
      if (window.PierPage.allowed(S)) {
        var complete = window.PierPage.valid(S.flags.lastPage);
        return openDialogue([{ speaker:'捧书的孩子', face:'kid', expr:3, text:complete ?
          '「小鲸把书带回来了。你添的那一笔，我娘读了三回。」' :
          '「我数到了。海水拍着窗台，整整八下。你看，我留了一点地方，咱们一起把第八码头画完吧。」' }], [
          { label:complete ? '再看看一起画的那一页' : '把绘本摊开在膝上', act:function () {
              ui.pagePick = S.flags.lastPage || (S.signer === 'painter' ? 'sail' : S.signer === 'clockmaker' ? 'seat' : 'lamp');
              ui.screen='explore'; ui.modal='lastPage'; renderAll();
          } },
          { label:'晚一点再来', act:function () {} }
        ]);
      }
      if (S.formerCleared && !S.finalDeliveries.bookstall) {
        return openDialogue([
          { speaker: '旁白', face: '', text: '你把第一联签收纸夹进蓝皮绘本。孩子先在上面画了一双大人的鞋。' },
          { speaker: '捧书的孩子', face: 'kid', expr: 3, text: '「你看，一只摆得特别正。另一只歪一点，刚好给我的拖鞋腾个地方。」' }
        ], null, function () { S.finalDeliveries.bookstall = true; persist(); checkHiddenEndingReunion(); });
      }
      if (S.hiddenEndingDone && !S.flags.towerLetter && !S.night4Clear) return revealTowerLine();
      if (S.hiddenEndingDone) return openDialogue([{ speaker: '捧书的孩子', face: 'kid', expr: 3, text: '「我编到第八码头啦。你今天有空坐下来听吗？」' }]);
      if (S.forgottenState && !S.formerCleared) return openDialogue([{ speaker: '捧书的孩子', face: 'kid', expr: 1,
        text: '孩子把桌上的小灯往外推了一寸，灯下压着纸条「留给讲故事的人」。\n「客人，我也不知道是谁。反正说好了，我在这儿等。」' }]);
      if (!S.signed) {
        return openDialogue([
          { speaker: '捧书的孩子', face: 'kid', text: '「我娘每次念到第七码头就睡着了。今天我想换过来，念给她听。」' },
          { speaker: '捧书的孩子', face: 'kid', expr: 1, text: '「可最后一页叫钟楼收走了。能不能帮我找找那辆蓝白条纹的还书车？」' }
        ], [
          { label: '接过他手里的续借条', act: function () { ui.screen = 'explore'; ui.modal = 'receipt'; renderAll(); } },
          { label: '先在街上转转', act: function () { ui.screen = 'explore'; renderAll(); } }
        ]);
      }
      var answer = !S.night1Clears ? (S.cartChoice ? '「嘘，我在数车轮的声音。走到第七响就该翻页了。」' : '「车在钟楼那头，漆着蓝白条纹。你顺着长街往右走就能看到。」') :
        (S.cartChoice === 'whale' ? '「小鲸游到她枕边了。我娘翻身的时候，它就藏到她耳朵后面。」' : '「我把书翻到最后一页的时候，娘还在听。她说再讲一段。」');
      return openDialogue([{ speaker: '捧书的孩子', face: 'kid', expr: 3, text: answer }]);
    }
    if (id === 'street_renewal') {
      if (!S.signed) return interactEntity({ id: 'street_child' });
      if (S.hiddenEndingDone && !S.flags.towerLetter && !S.night4Clear) return revealTowerLine();
      ui.modal = 'receipt'; renderAll(); return;
    }

    if (id === 'street_vendor' && S.flags.towerLetter) return openDialogue([{ speaker: '旧书摊摊主', face: 'vendor', text: NIGHT4_POINT_BY_ANCHOR.lm_street_vendor.beat }]);
    if (id === 'street_vendor') return openDialogue([{ speaker: '旧书摊摊主', face: 'vendor', expr: 0, text: '「蓝布皮，白针脚。摊布后那道窄巷石阶通向二楼露台，雾夜里常有好东西。」' }]);
    if (id === 'street_lamplighter') return openDialogue([{ speaker: '修灯匠', face: 'lampmaker', expr: 0, text: '「我徒弟听见敲门就往汤里下葱，后来教我敲『两短一长』——过余烬拱桥时留神桥面上的 FEAR 傀儡，顺桥西麻绳还能从桥洞下面绕过去！」' }]);

    if (id === 'clue_whale_bed') {
      return openDialogue([{ speaker: '旧书长廊 · 左窗', face: '', text: S.reachedDesk ? '从阅览桌折返过来，月光恰好落到床底——一双大人的鞋，一只摆得端端正正，另一只横着给小拖鞋腾了位置。' : '窗上的小鲸驮着一张床，床头歪着盏灯。走到尽头阅览桌再折返看看。' }]);
    }
    if (id === 'corridor_cart') {
      if (!S.signed) return pointToStory('还书车', '车把上扣着一把小锁。钥匙孔细得只容得下一张续借条。');
      if (!S.cartChoice) { ui.cartPick = 'book'; ui.modal = 'cart'; renderAll(); return; }
      if (S.night2Cleared && !S.corridorPinholeSeen) return interactEntity({ id: 'clue_pinhole_receipt' });
      return openDialogue([{ speaker: '双轨还书车', face: '', text: S.cartChoice === 'whale' ?
        '纸鲸的尾巴还翘在铜闸上。那道近闸从此留了一条能容人通过的缝。' :
        '蓝白条纹的车已经回到旧书摊，空轨上留着一枚孩子贴的纸星。' }],
        S.cartChoice === 'whale' ? [{ label: '穿过近闸，前往阅览桌', act: function () { travelTo('corridor_deep', 320); } },
          { label: '留在这儿', act: function () {} }] : null);
    }
    if (id === 'clue_mother_note') {
      return openDialogue([{ speaker: '右架凹处 · 母亲的笔迹', face: '', text: '木纹里嵌着铅笔字：「第七码头，记得闭眼。他往下编的那段，比书上好听。」\n底下的波浪一直画向尽头的阅览桌。' }], null, function () { S.noteRead = true; persist(); ui.entities = buildZoneEntities(); toast('发现线索：母亲的笔迹'); });
    }
    if (id === 'clue_pinhole_receipt') {
      return openDialogue([{ speaker: '旧书长廊 · 车底旧回执', face: '', text: '三枚细小针孔围着空白，迎光透出「留底」。' }], null, function () { S.corridorPinholeSeen = true; if (S.clockClothPulled) S.secretRouteUnlocked = true; persist(); toast('发现第三夜线索：车底针孔底联'); });
    }
    if (id === 'corridor_cabinet') { if (S.cabinetAligned) return travelTo('vault_gallery', 'vault_gallery__from_corridor'); return openPuzzle('cabinet'); }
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
      return openCutscene('隐藏书库', stories.paperPier(), function () {
        S.paperPierWatched = true; persist(); ui.screen = 'explore'; renderAll();
      });
    }
    if (id.indexOf('box_') === 0) return triggerSealedBox(id);

    if (id === 'battle_moth') {
      if (!S.cartChoice && !S.night1Clears) return pointToStory('墨蚀蛾', '它抱着一片潮湿的书角。先弄清还书车要把书送去哪里，才知道哪面朝上。');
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
      if (!S.signed || !S.cartChoice) return pointToStory('盘梯上的守书者', '「你的续借条还没打过车票孔。那辆蓝白条纹的还书车，今晚往哪一边走？」');
      if (!S.mothCleared && !S.night1Clears) return pointToStory('散开的书页', '页角还在墨蚀蛾的翅膀底下。带上它，守书者才肯认这本书。');
      return openDialogue([
        { speaker: '余烬守书者', face: '', text: S.cartChoice === 'book' ? '「你把书送回去了。书里那一页空白，打算拿什么填？」' : '「车已经走了。你还把这本书捂在怀里，不怕雨淋湿它？」' },
        { speaker: desk.names[S.signer], face: S.signer, text: S.cartChoice === 'book' ? '「有人有一整晚的故事要讲。我只来替他取回那一页。」' : '「一页一页烘干，总好过让两个人白等。」' }
      ], [
        { label: S.night1Clears ? '重温这场对决' : '把续借条递进灯里', act: function () { openBattle('keeper_court', { isBoss: true, onWin: finishFirstBattle }); } },
        { label: '去阅览桌歇一会儿', act: function () { travelTo('corridor_deep', 510); } }
      ]);
    }

    if (id === 'bridge_pipe_puzzle') return openPuzzle('bell');
    if (id === 'workshop_fitting') { unlockSystem('equip', '装备与五维加点'); ui.modal = 'party'; renderAll(); return; }
    if (id === 'workshop_apprentice') {
      if (S.formerCleared && !S.finalDeliveries.workshop) {
        return openDialogue([{ speaker: '修灯匠学徒', face: 'apprentice', expr: 0, text: '你轻敲两短音，门内补完长音！学徒蘸着灯油在第二联点下两短一长的记号。' }], null, function () { S.finalDeliveries.workshop = true; persist(); checkHiddenEndingReunion(); });
      }
      return openDialogue([{ speaker: '修灯匠学徒', face: 'apprentice', expr: 0, text: S.forgottenState ? '「头一回来吧？名字写这儿就行！」' : '「师傅总说我听见敲门就下葱，所以约定了两短一长！旁边的试衣灯圈能免费洗点和穿戴 4 槽装备。」' }]);
    }
    if (id === 'workshop_blotting') {
      if (!S.night1Clears || !S.bellUnlocked) return pointToStory('公簿上的锁', '三根麻绳拴在炉门上。绳结要等学徒听见约定的拍子才肯松开。');
      return openPuzzle('blotting');
    }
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
      if (!S.night1Clears || !S.bellUnlocked || !S.ledgersBlotted) return pointToStory('桥心的钟声', '铜管里传来翻页声。三扇窗里只要还有一处写着总签名，钟兽就能再翻回这一页。');
      return openBattle('clock_sanctum', { isBoss:true, onWin:function(){ openNightLetter(2); } });
    }
    if (id === 'bookbinder_family') {
      if (!S.night2Cleared) return openDialogue([{ speaker: '装订铺祖母', face: 'grandmother', text: '「带子不用剪齐。以后谁借了新书，说不定还要打个大大的结。」' }]);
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
      if (!S.night2Cleared || !S.ribbonEvidenceFound) return pointToStory('旧护布', '缺了带子，铜扣怎么也够不到。装订铺的祖孙俩或许知道该用哪一根。');
      if (!S.corridorPinholeSeen && !S.secretRouteUnlocked) return pointToStory('三个小孔', '带子的一端有三枚针孔。另一端曾钉在长廊的还书车底下。');
      return openDialogue([
        { speaker: '钟盘背面', face: '', text: '你把第三根带子穿过铜环。护布滑下来，焦边残页的三枚针孔与底联严丝合缝。' },
        { speaker: '残页背面', face: '', text: '「我把三家人的名字合成了一个。谁能帮我拆回来？」' }
      ], null, function () { S.clockClothPulled = true; S.secretRouteUnlocked = true; persist(); ui.entities = buildZoneEntities(); });
    }
    if (id === 'former_keeper_encounter') {
      if (S.formerCleared) return openDialogue([{ speaker: '上一任守灯人', face: 'former_keeper', text: S.hiddenEndingDone ? '「街上多给我留了个位置。明儿，一起去吧。」' : '「别替他们填名字。等他们自己接过去。」' }]);
      if (!S.night2Cleared || !S.secretRouteUnlocked || !S.clockClothPulled) return pointToStory('门槛旁的铜灯', '旧护布还挡在门前。找到装订铺的织带和车底的针孔回执，就能把它拉开。');
      var act11 = DATA.night3.acts[2];
      return openDialogue(act11.opening_lines.map(function (l) {
        return { speaker: l.speaker === 'former_keeper' ? '上一任守灯人' : '旁白', face: l.speaker === 'former_keeper' ? 'former_keeper' : '', expr: 0, text: l.text };
      }), [
        {
          label: '接受「借来的灯」对决',
          act: function () {
            openBattle('former_keeper', { isBoss:true, onWin:function(){ openNightLetter(3); } });
          }
        },
        { label: '整备卡组与装备再战', act: function () { ui.screen = 'explore'; renderAll(); } }
      ]);
    }

    var rawLmId = ent.v3Id || id;
    if (rawLmId === 'lm_hall_slot' && S.night4Clear && S.hiddenEndingDone && countBorrowers() === borrowerEntries.length) {
      return openDialogue([{ speaker: '还书口', face: '', text: S.flags.pierLetterRead ?
        '信纸上的十二道折痕还在。要再听一遍小鲸的故事吗？' : '没有邮戳，没有寄信人。信封里有两样硬东西，轻轻一碰就响。' }], [
        { label: '打开没有署名的信', act: function () {
          openCutscene('第七码头', window.FogBorrowerBook.epilogue(desk.names[S.signer]), function () {
            var first = !S.flags.pierLetterRead;
            S.flags.pierLetterRead = true; S.timeOfDay = 'dawn';
            if (first) grantReward(120, 240, 'mark_seven_lamps');
            ui.screen = 'explore'; ui.entities = buildZoneEntities(); persist(); renderAll();
            if (first) showUnlock('《第七码头》已夹进夜班簿的回忆页。');
          });
        } },
        { label: '把信留在这里', act: function () {} }
      ]);
    }
    if (rawLmId === 'lm_lamptop_keeper') return talkToKeeper();
    if (rawLmId === 'lm_trial_stele') return offerTideTrial();
    if (rawLmId === 'lm_wharf_notice') {
      var faction = { blue: '蓝色账页压在玻璃底下，防潮的油纸已经换过了。', red: '红章盖在最后一只木箱上。夜航的小船都回到了港里。', both: '章印一红一蓝，隔着一条细缝。檐下那盏灯再也没灭过。' };
      return openDialogue([{ speaker: '码头告示', face: '', text: faction[S.wharfFactionChoice] || '两本潮账等人核对。要接着查下去，可以翻开夜班簿里的街坊委托。' }]);
    }
    if (song.byAnchor[rawLmId]) {
      var source = song.byAnchor[rawLmId], firstTone = !song.found(S, source);
      S.flags['sound_' + source.index] = true;
      if (S.tracking === rawLmId) S.tracking = '';
      ui.entities = buildZoneEntities(); persist();
      song.play(S, rawLmId, audio);
      var tones = song.count(S);
      var lines = [{ speaker: source.name + ' · ' + source.pitch, text: source.text }];
      if (firstTone && tones === 7) lines.push({ speaker: '八音盒里的小纸条', text: '盖子弹开了。\n「七盏灯唱七个音。第八个呢？第八个留给听歌的人，打个哈欠就行。」' });
      return openDialogue(lines, [
        { label: (firstTone ? '把回声夹进夜班簿' : '翻开八音盒') + '　' + tones + ' / 7', act: function () {
          ui.screen = 'explore'; ui.journalTab = 'music'; ui.modal = 'quest'; renderAll();
        } },
        { label: '继续走', act: function () {} }
      ]);
    }
    if (BORROWER_BY_ANCHOR[rawLmId]) {
      var br = BORROWER_BY_ANCHOR[rawLmId];
      var firstBr = !S.borrowersFound[rawLmId];
      if (S.tracking === rawLmId) S.tracking = '';
      if (firstBr) {
        S.borrowersFound[rawLmId] = true;
        if (countBorrowers() === borrowerEntries.length) S.flags.registry_complete = true;
        grantReward(45, 75, null);
      }
      ui.borrowerPage = rawLmId; ui.entities = buildZoneEntities(); persist();
      var words = window.FogBorrowerBook.lines(br);
      if (firstBr && S.flags.registry_complete) words.push({ speaker: '十二张书签', face: '',
        text: S.night4Clear && S.hiddenEndingDone ? '翻到最后一页，借还台的方向响了两声。去还书口看看吧。' : '名录收齐了。等灯塔的雾潮退去，去大厅的还书口看看吧。' });
      return openDialogue(words, [
        { label: '翻开名录　' + countBorrowers() + ' / ' + borrowerEntries.length, act: function () {
          ui.screen = 'explore'; ui.modal = 'borrowers'; renderAll();
        } },
        { label: '看看寄给书局的借诗笺', act:function () {
          ui.screen='explore'; ui.modal=''; enterRiver(window.RiverLending.indexFor(rawLmId));
        } },
        { label: '收好书签，继续走', act: function () {} }
      ]);
    }
    if (rawLmId === 'lm_gate_puppet' || rawLmId === 'lm_shrine_ema' || rawLmId === 'lm_lamptop_journal' || rawLmId === 'lm_ridge_rope') {
      return visitTowerClue(rawLmId);
    }
    if (NIGHT4_POINT_BY_ANCHOR[rawLmId]) {
      var np = NIGHT4_POINT_BY_ANCHOR[rawLmId];
      return openDialogue([{ speaker: np.title, face: '', text: np.beat }], null, function () {
        S.flags[np.id] = true; persist();
      });
    }
    if (rawLmId.indexOf('_save') >= 0) {
      var maxS = computeTotalStats().maxHp;
      S.hp = maxS; persist(); audio.sfx('chime');
      toast('在值夜灯旁小憩：生命已回满 ' + maxS + ' 并保存进度！', 2800);
      renderHud(); return;
    }
    if (ent.landmarkData && ent.landmarkData.label) {
      var landmark = ent.landmarkData;
      var phrase = stories.inspect(rawLmId,S) || landmark.note || landmark.desc || landmark.label;
      var look = [{ speaker: landmark.label, text: phrase }], action = null;
      if (rawLmId === 'lm_hall_compass') {
        action = { label: S.systems.worldMap ? '把航图铺在罗盘上' : '翻开夜班簿，找旧书摊', act: function () {
          ui.screen = 'explore'; ui.modal = S.systems.worldMap ? 'map' : 'quest'; ui.journalTab = 'trail'; renderAll();
        } };
      } else if (rawLmId === 'lm_workshop_soup') {
        action = { label: '坐下喝汤　·　回满生命', act: function () {
          S.hp = computeTotalStats().maxHp; persist(); audio.sfx('potion_drink');
          openDialogue([{ speaker: '修灯匠学徒', face: 'apprentice', expr: 1, text: S.finalDeliveries.workshop ?
            '「你的这碗没下葱。记起来了吧？下回再来，认碗就行。」' : '「别急着走，碗底还有两只小馄饨。」' }]);
        } };
      } else if (rawLmId === 'lm_vaultgallery_mirror' || rawLmId === 'lm_corridordeep_burn') {
        var mirror = rawLmId === 'lm_vaultgallery_mirror';
        action = { label: mirror ? '带上「镜页反照」　·　下一战' : '带上「余火终章」　·　下一战', act: function () {
          S.campTempCards = [mirror ? 'mirror_page' : 'last_spark']; persist(); audio.sfx('ring');
          toast('已换好临时牌，下一场探索战斗生效。');
        } };
      } else if (rawLmId === 'lm_trial_end' && S.trialBestWave >= 8) {
        action = { label: '把晨光带回旧书摊', act: function () { S.timeOfDay = 'dawn'; travelTo('street_west',430); } };
      } else if (rawLmId === 'lm_trial_wave4' || rawLmId === 'lm_trial_niche' || rawLmId === 'lm_trial_end') {
        action = { label: '在此听潮　·　打开试炼', act: offerTideTrial };
      } else if (rawLmId === 'lm_grotto_echo') {
        action = { label: '听石壁里的拍子', act: function () { audio.sfx('pattern_demo'); toast('短，短，长。'); } };
      } else if (rawLmId === 'lm_hallannex_cart' || rawLmId === 'lm_street_east_sign' || rawLmId === 'lm_culvert_board') {
        var ride = { lm_hallannex_cart:'corridor_front', lm_street_east_sign:'binder_shop', lm_culvert_board:'algae_canal' }[rawLmId];
        if (S.visitedMaps[ride]) action = { label: '搭个便车　·　' + mapNames[ride], act: function () { travelTo(ride,ride+'__hub'); } };
      } else if (rawLmId === 'lm_attic_photo' || rawLmId === 'lm_corridormid_lamp') {
        var flip = rawLmId === 'lm_attic_photo' ? 'memories' : 'music';
        action = { label: flip === 'music' ? '拿出纸码头的八音盒' : '翻开夹在书里的回忆', act: function () {
          ui.screen = 'explore'; ui.journalTab = flip; ui.modal = 'quest'; renderAll();
        } };
      }
      return openDialogue(look,action ? [action, { label: '离开', act: function () {} }] : null);
    }
  }

  function finishFirstBattle() { openNightLetter(1); }

  // 胜利和读信分开落笔。正文和题目从词库重建，只保存选过的词，不保存回调。
  function openNightLetter(number) {
    var mark=S.unfinishedLetter;
    var cleared=readings.unlocked(S,number);
    var tier=mark && mark.n===number ? mark.tier : S.tier;
    var reading=!cleared && readings.build(number,tier);
    if (reading && (!mark || mark.n!==number)) {
      mark=S.unfinishedLetter={n:number,tier:tier,idx:0,answers:[]};
      persist();
    }
    openExam('main',{
      reading:reading, title:DATA.readings[number-1].title, count:cleared?1:3,
      sub:'读完这一页，没认出的词会夹进词本。',
      onFinish:function(){ finishNightLetter(number); }
    });
    if (reading) {
      var ex=ui.exam;
      ex.idx=Math.max(0,Math.min(reading.rows.length-1,Math.floor(mark.idx)||0));
      ex.rightCount=reading.rows.filter(function(row,i){return row.word===mark.answers[i];}).length;
      ex.sel=reading.rows[ex.idx].options.indexOf(mark.answers[ex.idx]);
      ex.checked=ex.sel>=0;
      renderOverlay();
    }
  }

  function finishNightLetter(number) {
    S.unfinishedLetter=null;
    if (number===1) {
      var first=S.night1Clears===0;
      S.night1Clears++;
      if (S.cartChoice==='whale') S.whaleDelivered=true;
      else S.bookDelivered=true;
      S.night=Math.max(S.night,2);
      S.unlockedZones.bridge=S.mapDiscovery.bridge=true;
      S.systems.equip=S.systems.gacha=true;
      grantReward(140,first?450:120,'cloak_starfold');
      if (!first) { ui.screen='explore'; renderAll(); return; }
      S.equippedGear.cloak='cloak_starfold';
      S.hp=computeTotalStats().maxHp;
      persist();
      return openCutscene('第一夜',stories.firstReturn(S),function(){
        travelTo('street_west',430);
        toast('已披上折星披风。翻开夜班簿的「同伴夜话」，听听大家想说的话。',4400);
      });
    }
    if (number===2) {
      var newBell=!S.night2Cleared;
      S.night2Cleared=true; S.night=Math.max(S.night,3);
      if (newBell) S.forgottenState=true;
      S.unlockedZones.bookbinder=true; S.mapDiscovery.binder=true;
      grantReward(180,newBell?450:120,'cloak_tide_legend');
      if (!newBell) { ui.screen='explore'; renderAll(); return; }
      return openCutscene('第二夜',stories.second(S),function(){
        travelTo('binder_shop',290);
        toast('装订铺的窗里还亮着灯。「同伴夜话」里有新回信。',3800);
      });
    }
    S.formerCleared=true;
    grantReward(240,600,'relic_blank_card');
    openCutscene('没有落款的人',stories.former(DATA),function(){ travelTo('binder_shop',940); });
  }

  function pointToStory(speaker, message) {
    openDialogue([{ speaker: speaker, face: '', text: message }], [
      { label: '打开夜班簿，看看下一步', act: function () {
        if (S.tracking) { S.tracking = ''; persist(); }
        ui.journalTab = 'trail'; ui.screen = 'explore'; ui.modal = 'quest'; ui.entities = buildZoneEntities(); renderAll();
      } },
      { label: '先在附近看看', act: function () {} }
    ]);
  }

  function signAs(roleId) {
    if (S.signed) return;
    S.hero = roleId; S.signer = roleId; S.signed = true;
    S.flags.night4_unlock = true; navV3.setFlag('night4_unlock', true);
    S.unlockedZones.corridor = S.unlockedZones.bridge = true;
    S.mapDiscovery.corridor = S.mapDiscovery.bridge = true;
    S.freeStatPts += 2; S.systems.worldMap = true;
    rebuildEcology(); ui.roamingActors = ecology.list();
    partyTrain.resetAt(S.zone, S.x, S.routeId, S.dir);
    ui.entities = buildZoneEntities();
    ui.screen = 'explore';
    persist(); audio.sfx('stamp'); renderAll();
    ui.nearEntity=null;
  }
  function allLeavesHome() {
    return S.finalDeliveries.bookstall && S.finalDeliveries.workshop && S.finalDeliveries.bookbinder;
  }
  function checkHiddenEndingReunion() {
    if (allLeavesHome() && !S.hiddenEndingDone) {
      openCutscene('让码头来接你', stories.reunion(S), function () {
        S.hiddenEndingDone = true; S.forgottenState = false; S.timeOfDay = 'dawn'; S.night = 4; persist();
        travelTo('street_west', 690, { dir: -1 });
        toast('天亮了。旧书摊的续借条上，浮出一行新的字。', 3800);
      });
    } else {
      ui.screen = 'explore'; ui.entities = buildZoneEntities(); renderAll();
      toast('已经收回 ' + Object.keys(S.finalDeliveries).filter(function (k) { return S.finalDeliveries[k]; }).length + ' / 3 份签收记号。');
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
  function renderAll() {
    stage.classList.toggle('nd-calm', !!S.reduceMotion);
    renderHud(); renderOverlay(); renderModal();
  }

  function getExploreEntitiesWithRoam() {
    var combined = ui.entities.slice();
    var curMap = navV3.currentMap();
    for (var i = 0; i < ui.roamingActors.length; i++) {
      var ra = ui.roamingActors[i];
      if (!ra || ra.state === 'defeated') continue;
      var ry = 780;
      try { ry = navV3.routeGroundY(ra.route || 'main', ra.x); } catch (err) {}
      var spr = (ra.enemyGroup && ra.enemyGroup[0]) || 'ink_moth';
      if (ra.isFear && curMap && curMap.id === 'bridge_upper') spr = 'fear_tidelock_hound';
      else if (ra.isFear && (curMap && (curMap.id === 'corridor_deep' || curMap.id === 'clock_back'))) spr = 'fear_archive_specter';
      combined.push({
        id: ra.id, x: ra.x, y: ry, route: ra.route || 'main', lane: ra.route || 'main', dir: ra.dir,
        sprite: spr, isRoaming: true, isFear: ra.isFear, state: ra.state,
        aggroRadius: ra.aggroRadius, kind: ra.isFear ? 'fear' : 'npc', label: ra.name
      });
    }
    return combined;
  }

  function renderMinimapNow(force) {
    var dock = document.getElementById('minimap-dock');
    if (!dock || ui.screen !== 'explore') return;
    if (!force && (ui.t - ui.lastMinimapAt) < 0.14 && Math.abs(S.x - ui.lastMinimapX) < 8 && S.routeId === ui.lastMinimapLane) return;
    ui.lastMinimapAt = ui.t;
    ui.lastMinimapX = S.x;
    ui.lastMinimapLane = S.routeId;
    var curMap = navV3.currentMap();
    if (MinimapTerrain && curMap) {
      dock.innerHTML = MinimapTerrain.renderMinimapTerrain(curMap, {
        routeId: S.routeId || 'main',
        x: S.x,
        dir: S.dir,
        flags: S.flags || S.discoveredSecrets
      });
    }
  }

  function walkToward(x, action) {
    stopMotion();
    ui.walkAction = Object.assign({ mapId: S.mapId, routeId: S.routeId }, action || {});
    ui.walkTargetX = x;
    ui.nextDirectionAt = 0;
    audio.sfx('click');
  }
  function arriveAtAction() {
    var action = ui.walkAction;
    if (!action || ui.screen !== 'explore' || ui.modal) return;
    if (action.mapId !== S.mapId || action.routeId !== S.routeId) { ui.walkAction = ui.walkTargetX = null; return; }
    var ent;
    if (action.id) {
      var all = getExploreEntitiesWithRoam();
      for (var i = 0; i < all.length; i++) {
        if ((all[i].id === action.id || all[i].v3Id === action.id) && all[i].route === S.routeId) { ent = all[i]; break; }
      }
      if (!ent) { ui.walkAction = ui.walkTargetX = null; return; }
      if (ent.isRoaming) ui.walkTargetX = ent.x;
    }
    var tolerance = ent ? (ent.hiddenId ? 22 : ent.exitId ? 32 : 77) : 18;
    if (Math.abs(ui.walkTargetX - S.x) > tolerance) return;
    ui.walkAction = ui.walkTargetX = null;
    if (ent) {
      if (action.guide && (ent.id === 'battle_moth' || ent.id === 'battle_page_beast' || ent.id === 'corridor_boss_gate')) {
        toast('已经到了。准备好后，点金色标记迎战。'); return;
      }
      interactEntity(ent);
    } else if (action.exitId) {
      handleNavEvents(navV3.triggerExitById(action.exitId));
    } else if (action.hiddenId) {
      handleNavEvents(navV3.enterHidden(action.hiddenId));
    }
  }
  function followLamp() {
    if (ui.screen !== 'explore') return;
    if (ui.walkAction && !ui.modal) { stopMotion(); ui.nextDirectionAt = 0; return; }
    var g = goalForSave(), way = routes.plan(S, g, S.flags), step = way.next;
    if (ui.modal) { ui.modal = ''; renderAll(); }
    if (!step) { toast('先回到主路，再打开夜班簿看看。'); return; }
    if (step.lockedHint) { toast(step.lockedHint, 3500); return; }
    if (step.exitId) walkToward(step.x, { exitId: step.exitId, guide: true });
    else if (step.toRoute) {
      var options = navV3.currentMap().hiddenPaths || [];
      for (var h = 0; h < options.length; h++) {
        if (options[h].route.id === step.toRoute) walkToward(step.x, { hiddenId: options[h].id, guide: true });
      }
    } else walkToward(g.x, { id: g.anchor, guide: true });
    arriveAtAction();
  }
  function refreshDirection(force) {
    if (!S.showGuidance || ui.screen !== 'explore' || ui.modal || (!force && ui.t < ui.nextDirectionAt)) return;
    var el = document.getElementById('nd-lamp-guide');
    if (!el) return;
    ui.nextDirectionAt = ui.t + .18;
    var goal = goalForSave(), step = routes.plan(S, goal, S.flags).next;
    if (!step) { el.hidden = true; return; }
    el.hidden = false;
    var dir = step.direction;
    var icon = dir === 'left' ? '←' : dir === 'right' ? '→' : (step.side === 'up' ? '↑' : step.side === 'down' ? '↓' : '◇');
    var copy = step.toMap || step.toRoute ? step.text : goal.label;
    var tip = ui.walkAction ? '轻点停下' : (step.lockedHint ? '查看条件' : (dir === 'here' ? '查看' : '带路'));
    var markup = '<i>' + (ui.walkAction ? '‖' : icon) + '</i><span>' + esc(copy) + '</span><small>' + tip + '</small>';
    if (el._lastLabel !== markup) { el.innerHTML = markup; el._lastLabel = markup; }
  }

  function renderHud() {
    if (ui.screen !== 'explore') { hudEl.innerHTML = ''; return; }
    var curMap = navV3.currentMap();
    var goal = goalForSave();
    var z = world.getZone(S.zoneId || S.zone);
    var calc = computeTotalStats();
    var wCount = wrongVocabCount();
    var subName = (curMap && curMap.name) || z.name;
    var isStreetZone = S.zoneId === 'street';
    var dayToggle = isStreetZone ? '<button type="button" class="btn subtle" data-act="cycleTime">' + ({ night: '雾夜', dawn: '晨光', day: '晴昼' }[S.timeOfDay]) + '</button>' : '';
    var curRt = navV3.getCurrentRoute();
    var laneTag = (curRt && curRt.id !== 'main') ? ('<span class="lane-pill">' + esc(curRt.hidden ? ('暗道·' + (curRt.label || '夹层')) : (curRt.label || '支层')) + '</span>') : '';

    var navHtml = '';
    if (S.systems.worldMap) navHtml += '<button type="button" class="circ" data-act="openModal" data-k="map" title="立体世界地图">' + svgIcon('map') + '<span>地图</span></button>';
    navHtml += '<button type="button" class="circ" data-act="openModal" data-k="spire" title="钟楼尖塔分支爬塔试炼">' + svgIcon('spire') + '<span>尖塔</span></button>';
    navHtml += '<button type="button" class="circ" data-act="openModal" data-k="quest" title="任务日志">' + svgIcon('quest') + '<span>夜班簿</span></button>';
    if (S.systems.equip) navHtml += '<button type="button" class="circ" data-act="openModal" data-k="party" title="五维属性与装备">' + svgIcon('party') + '<span>装备</span>' + (S.freeStatPts > 0 ? '<i class="badge">' + S.freeStatPts + '</i>' : '') + '</button>';
    if (S.systems.gacha) navHtml += '<button type="button" class="circ" data-act="openModal" data-k="gacha" title="抽卡与真言附魔">' + svgIcon('gacha') + '<span>牌匣</span></button>';
    navHtml += '<button type="button" class="circ" data-act="openModal" data-k="vocab" title="英文单词本">' + svgIcon('vocab') + '<span>词本</span>' + (wCount > 0 ? '<i class="badge">' + wCount + '</i>' : '') + '</button>';
    navHtml += '<button type="button" class="circ" data-act="openModal" data-k="bestiary" title="雾灯博物图鉴">' + svgIcon('bestiary') + '<span>图鉴</span></button>';
    navHtml += '<button type="button" class="circ" data-act="openModal" data-k="system" title="系统菜单">' + svgIcon('menu') + '<span>系统</span></button>';

    hudEl.innerHTML =
      '<div id="hud-bubbles"></div>' +
      (S.showGuidance ? '<button type="button" class="nd-lamp-guide" id="nd-lamp-guide" data-act="followLamp"></button>' : '') +
      '<div class="hud-top-left">' +
        '<div class="zone-ribbon"><b>' + esc(subName) + '</b><small>第 ' + S.night + ' 夜 · Lv.' + S.level + '</small>' + laneTag + dayToggle + (previewMode || saveWarning ? '<span class="nd-save-badge">' + (previewMode ? '自由体验' : (storageNote ? '仅本窗口' : '未保存')) + '</span>' : '') + '</div>' +
        '<button type="button" class="quest-pill" data-act="openModal" data-k="quest"><i class="quest-dot"></i><span>' + esc(goal.label) + '</span></button>' +
      '</div>' +
      '<div class="hud-top-right">' +
        '<div class="party-chip"><b>' + ROLE_NAMES[S.hero] + '</b><span>HP ' + S.hp + '/' + calc.maxHp + '</span><span class="gold">✦' + S.shards + '</span></div>' +
        navHtml +
      '</div>' +
      '<button type="button" class="minimap-dock" id="minimap-dock" data-act="openModal" data-k="map" title="点击展开雾灯屿航图"></button>' +
      '<div class="joy-zone" id="joy-zone">' +
        '<div class="joy-gait" id="joy-gait">漫步</div>' +
        '<div class="joy-base" id="joy-base"><div class="joy-arrows"><span>◀</span><span>▶</span></div><div class="joy-knob" id="joy-knob"></div></div>' +
        '<div class="joy-label" id="joy-label">拖动走跑 · 上下换层</div>' +
      '</div>' +
      '<div class="action-orb-wrap"><button type="button" class="action-orb" id="action-orb" data-act="interactNear" disabled>靠近互动</button></div>';
    renderMinimapNow(true);
    refreshDirection(true);
    updateDynamicHud(getExploreEntitiesWithRoam());
    updateJoystickVisual();
  }

  function updateDynamicHud(allEnts) {
    if (ui.screen !== 'explore') return;
    var bBox = document.getElementById('hud-bubbles');
    var orb = document.getElementById('action-orb');
    if (!bBox) return;
    var list = allEnts || getExploreEntitiesWithRoam();
    var z = world.getZone(S.zone), near = ui.nearEntity;
    // 保留按钮节点，巡逻怪移动时也能接到同一次按下和松手。
    var pins = bBox._pins || (bBox._pins = Object.create(null)), visible = Object.create(null);
    var w2s = ui.worldToScreen, sw = ui.stageW || 1280;
    var sub = currentSubStage();
    if (w2s) {
      var placedMarkers = [];
      var curM = navV3.currentMap();
      var rMap = {};
      if (curM) {
        var rts = curM.groundRoutes || [];
        for (var rmi = 0; rmi < rts.length; rmi++) rMap[rts[rmi].id] = rts[rmi];
        var hps = curM.hiddenPaths || [];
        for (var hmi = 0; hmi < hps.length; hmi++) if (hps[hmi].route) rMap[hps[hmi].route.id] = hps[hmi].route;
      }
      var hRid = S.routeId || 'main';
      var hRt = rMap[hRid];
      var heroScale = (hRt && hRt.scale) || z.heroScale;
      var heroGy = navV3.state().y;
      var heroHatPt = w2s(S.x, heroGy - 355 * heroScale);
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        var eRid = e.route || e.lane || 'main';
        if (eRid !== hRid && (e.kind === 'v3_exit' || e.hiddenId || (rMap[eRid] && rMap[eRid].hidden))) continue;
        var isNear = near && near.id === e.id;
        var eRt = rMap[eRid];
        var eScale = (eRt && eRt.scale) || z.heroScale;
        var eGy = typeof e.y === 'number' ? e.y : (function () { try { return navV3.routeGroundY(eRid, e.x); } catch (er) { return heroGy; } })();
        var headH = (e.sprite === 'glow' || e.sprite === 'box' || e.sprite === 'cart') ? (isNear ? 355 : 175) : (e.sprite === 'kid' ? 255 : (e.isFear ? 320 : 295));
        if (e.id === 'river_stall') headH = 328;
        if (e.id === 'former_keeper_encounter') headH = 385;
        var pt = w2s(e.x, eGy - headH * eScale);
        if (pt.x < 44 || pt.x > sw - 44) continue;
        var topPx = Math.max(92, Math.round(pt.y));
        if (pt.x > sw - 284) topPx = Math.max(178, topPx);
        if (isNear && Math.abs(e.x - S.x) < 120 && eRid === hRid) {
          topPx = Math.max(pt.x > sw - 284 ? 178 : 92, Math.min(topPx, Math.round(heroHatPt.y - 14)));
        }
        // 以原坐标为中心向两边试排，避免三个以上标记在两个位置间反复跳动。
        var markerW = isNear ? Math.max(98, Math.min(295, String(e.label || '').length * 15 + 38)) : 44;
        var markerH = 44;
        pt.x = Math.max(markerW / 2 + 12, Math.min(sw - markerW / 2 - 12, pt.x));
        var markerMinBottom = pt.x > sw - 284 ? 178 : 92;
        var anchor = topPx;
        for (var markerTry = 0; markerTry <= placedMarkers.length * 2; markerTry++) {
          var candidate = anchor + (markerTry % 2 ? -1 : 1) * Math.ceil(markerTry / 2) * 48;
          if (candidate < markerMinBottom || candidate > 678) continue;
          var markerCollision = false;
          var markerCenterY = candidate - markerH / 2;
          for (var pm = 0; pm < placedMarkers.length; pm++) {
            var placed = placedMarkers[pm];
            if (Math.abs(pt.x - placed.x) < (markerW + placed.w) / 2 + 3 && Math.abs(markerCenterY - placed.y) < (markerH + placed.h) / 2 + 5) {
              markerCollision = true;
              break;
            }
          }
          if (!markerCollision) { topPx = candidate; break; }
        }
        placedMarkers.push({ x: pt.x, y: topPx - markerH / 2, w: markerW, h: markerH });
        var type = e.isFear ? ' fear' : e.isQuest ? ' quest' : e.hiddenId ? ' secret' :
          (e.kind === 'portal' || e.kind === 'v3_exit' ? ' portal' : (e.kind === 'clue' ? ' clue' : ''));
        var glyph = e.isFear ? '▲' : e.isQuest ? '!' : BORROWER_BY_ANCHOR[e.v3Id] ? '册' :
          (e.hiddenId ? '◈' : (e.kind === 'v3_exit' ? '↕' : e.kind === 'portal' ? '▸' : e.kind === 'clue' ? '✦' : '···'));
        var button = pins[e.id];
        if (!button) {
          button = document.createElement('button'); button.type = 'button'; button.setAttribute('data-ent', e.id);
          pins[e.id] = button; bBox.appendChild(button);
        }
        visible[e.id] = true;
        var klass = (isNear ? 'bubble near' : 'pin-icon') + type;
        var txt = isNear ? e.label : glyph;
        if (button.className !== klass) button.className = klass;
        if (button.textContent !== txt) button.textContent = txt;
        if (button.title !== e.label) { button.title = e.label; button.setAttribute('aria-label', e.label); }
        var left = Math.round(pt.x) + 'px', top = topPx + 'px';
        if (button.style.left !== left) button.style.left = left;
        if (button.style.top !== top) button.style.top = top;
      }
    }
    Object.keys(pins).forEach(function (id) {
      if (!visible[id]) { bBox.removeChild(pins[id]); delete pins[id]; }
    });
    if (orb) {
      orb.disabled = !near;
      orb.className = 'action-orb' + (near ? ' lit' : '');
      if (!near) orb.textContent = '靠近互动';
      else if (near.kind === 'v3_exit') orb.textContent = '换层';
      else if (near.hiddenId) orb.textContent = '探查微光';
      else if (near.isFear || near.isRoaming) orb.textContent = '迎战';
      else if (near.kind === 'portal') orb.textContent = '前往';
      else if (near.kind === 'clue') orb.textContent = '检视';
      else orb.textContent = '对话';
    }
  }

  function renderStatusChips(statuses, ownerName) {
    if (!statuses) return '';
    var keys = ['strength', 'dexterity', 'vigor', 'thorns', 'vulnerable', 'weak', 'doom'];
    var out = '';
    var who = ownerName || '';
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], val = statuses[k] || 0;
      if (val <= 0) continue;
      var cls = 'status-chip-icon' + (k === 'doom' ? ' doom' : ((k === 'vulnerable' || k === 'weak') ? ' debuff' : ''));
      out += '<button type="button" class="' + cls + '" data-act="showStatusTip" data-k="' + k + '|' + val + '|' + esc(who) + '" title="' + STATUS_LABEL[k] + ' ' + val + '（点击查看公式）">' + renderStatusSvg(k, 13) + '<b>' + val + '</b></button>';
    }
    return out;
  }

  function draftIdea(d) {
    if (!drafts.cue(d,combat)) toast('这时没有稳妥的提词，可以换个目标、看看灵油或换阵。',3100);
  }
  function showDraft(request) {
    var b=ui.battle, detail=ui.turnSheet==='inspect'?ui.cardView:null;
    if (!b || b.result || ui.enemyActing || b.pendingScry || ui.pendingBlessings ||
        (ui.turnSheet && ui.turnSheet!=='inspect' && ui.turnSheet!=='overview'))return;
    ui.draft=drafts.start(b,detail?detail.target:ui.targetIdx,ui.turnSheet,detail?detail.slot:-1);
    if(request==='resume' && ui.writtenPlay)drafts.resume(ui.draft,ui.writtenPlay,combat);
    else if(request==='idea' && ui.suggestion)drafts.cue(ui.draft,combat,ui.suggestion);
    ui.turnSheet='draft';ui.statusTooltip=null;ui.deckPeekOpen=false;ui.hoverSlot=-1;
    world.setBattleHover(-1);audio.sfx('turn');renderOverlay();
  }
  function editDraft(key) {
    if(!ui.draft || !key)return;
    var d=ui.draft;
    if(key==='close' || key==='pin') {
      if(key==='pin') {
        if(!d.pos||drafts.current(d).pendingScry)return;
        ui.writtenPlay=drafts.pin(d,ui.battle);
        ui.turnSheet='';ui.cardView=null;
        if(!ui.writtenPlay)toast('战况变了，请按现在的手牌重排。');
      } else ui.turnSheet=d.source;
      ui.draft=null;audio.sfx(key==='pin'?'stamp':'turn');renderOverlay();return;
    }
    if(key==='idea')draftIdea(d);
    else if(!drafts.move(d,key,combat))return;
    audio.sfx(key==='place'?'turn':'click');renderOverlay();
  }
  function draftKeys(e){
    if(e.ctrlKey || e.metaKey || e.altKey)return;
    var d=ui.draft, b=d && drafts.current(d);if(!b)return;
    if(e.key==='Tab') {
      var buttons=overlayEl.querySelectorAll('.rp-sheet [data-act="draft"]:not(:disabled)');
      var idx=Array.prototype.indexOf.call(buttons,document.activeElement);
      if(buttons.length && (idx<0 || idx===0 && e.shiftKey || idx===buttons.length-1 && !e.shiftKey)){
        e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();
      }
      return;
    }
    var key='';
    if(e.key==='Escape')key=d.op?'cancel':'close';
    else if((e.key==='Enter'||e.key===' ') && e.target && e.target.closest('[data-act="draft"]')){
      if(e.repeat)e.preventDefault();return;
    } else if(/^[1-7]$/.test(e.key))key=(b.pendingScry?'discard:':'card:')+(Number(e.key)-1);
    else if(e.key==='Enter')key='place';
    else if(e.key===' ')key='end';
    else if(e.code==='KeyZ')key='undo';
    else if(e.code==='KeyY')key='redo';
    else if(e.code==='KeyH')key='idea';
    else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      var n=d.target;
      for(var j=0;j<b.enemies.length;j++){
        n=(n+(e.key==='ArrowRight'?1:-1)+b.enemies.length)%b.enemies.length;
        if(b.enemies[n].alive){key='aim:'+n;break;}
      }
    }
    if(key){e.preventDefault();if(!e.repeat)editDraft(key);}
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
    if (pv && pv.canAfford && Array.isArray(pv.targets)) {
      for (var pti = 0; pti < pv.targets.length; pti++) pvByEnemy[pv.targets[pti].enemyIndex] = pv.targets[pti];
    }

    var marked=ui.writtenPlay && drafts.follow(ui.writtenPlay,b);
    if(!marked)ui.writtenPlay=null;
    var coach=drafts.liveCoach(S,ui.battleContext), available=!ui.enemyActing && !b.result && !b.pendingScry;
    ui.suggestion=coach && available && !marked && !ui.turnSheet?drafts.advise(b,combat,ui.targetIdx):null;
    var idea=marked || ui.suggestion, instruction=idea && idea.op;
    function flagged(type,key) {
      if(!instruction || instruction.type!==type || ui.enemyActing)return '';
      return key===undefined || instruction.key===key?' rp-marked':'';
    }
    var onDeck=instruction && instruction.target>=0 && instruction.target!==ui.targetIdx;
    var draftLabel=instruction ? (marked?'便笺 '+marked.number+'/'+marked.total:'提词')+(onDeck?'　·　先换目标':'　·　试排') : '纸上试排';
    var draftLine=instruction && instruction.name+(instruction.who?' › '+instruction.who:'');
    var trialButton='<button type="button" data-act="startDraft" data-k="'+(marked?'resume':ui.suggestion?'idea':'')+
      '" class="rp-open'+(instruction?' guided':'')+'"'+(!available?' disabled':'')+'>'+
      (instruction?'<small>'+draftLabel+'</small><strong>'+esc(draftLine)+'</strong>':desk.icon('pages')+'纸上试排')+'</button>';
    var pvText = b.log;
    if (!S.flags.turnNotesSeen && !b.result && b.turn === 1 && !b.cardsPlayedThisTurn && !ui.battleContext.cartWard) {
      pvText = '点牌出招，长按看大牌，点回合数看战况';
    }
    if (pv) pvText = notes.preview(pv);

    // 顶栏 3 槽雾灯灵油
    var oilsHtml = '<div class="combat-oils">';
    for (var oi = 0; oi < 3; oi++) {
      var oid = b.oils[oi];
      var oilDef = oid ? combat.getOil(oid) : null;
      if (oilDef) {
        oilsHtml += '<button type="button" class="oil-slot'+flagged('oil',oi)+'" data-act="useOil" data-k="' + oi + '" title="' + esc(oilDef.name + '：' + oilDef.desc) + '"' + (b.result || ui.enemyActing ? ' disabled' : '') + '>' + renderOilSvg(oid, 28) + '</button>';
      } else {
        oilsHtml += '<span class="oil-slot empty" title="空灵油槽"></span>';
      }
    }
    oilsHtml += '</div>';

    // 左上角常驻 4 槽装备/遗物徽章 + 后备同伴换阵战吼 VC + 能力光环
    var relicSlots = ['cloak', 'tool', 'bookmark', 'relic'];
    var relicStripHtml = '<div class="combat-relics" id="combat-relics">' + relicSlots.map(function (sl) {
      var battleGear = b.wornAtStart || S.equippedGear;
      var gid = battleGear[sl], g = gid ? riverRules.gear(S,GEAR_MAP[gid]) : null;
      var pulsed = b.lastRelicPulse && b.lastRelicPulse.indexOf(sl) >= 0;
      return '<div class="relic-medallion' + (g ? ' rar-' + g.rarity : ' empty') + (pulsed ? ' pulse' : '') + '" data-relic="' + sl + '" title="' + esc(g ? (SLOT_LABEL[sl] + ' · ' + g.name + '：' + g.perk) : (SLOT_LABEL[sl] + ' · 空')) + '">' + svgIcon(sl) + '</div>';
    }).join('') + '</div>';

    var reserveRoles = (b.partyRoles||ROLES).filter(function (r) { return r !== b.roleId; });
    var vcHtml = '<div class="combat-vc-dock" id="combat-vc-dock">' + reserveRoles.map(function (rr) {
      var vc = DATA.combat.roles[rr].valor_chant;
      var dis = b.vcCooldown > 0 || !!b.result || ui.enemyActing;
      return '<button type="button" class="vc-btn'+flagged('swap',rr)+'" data-act="swapVC" data-k="' + rr + '" title="' + esc(ROLE_NAMES[rr] + ' 换阵战吼【' + vc.name + '】：' + vc.desc) + '"' + (dis ? ' disabled' : '') + '><span>' + ROLE_NAMES[rr] + '</span><span class="vc-tag">' + (b.vcCooldown > 0 ? ('CD' + b.vcCooldown) : 'VC') + '</span></button>';
    }).join('') + '</div>';

    var powersHtml = (b.activePowers && b.activePowers.length)
      ? '<div class="power-strip">' + b.activePowers.map(function (pw) {
          return '<button type="button" class="chip gold" style="pointer-events:auto;cursor:pointer" data-act="showStatusTip" data-k="power|' + b.activePowers.length + '|' + esc(pw.name) + '">✦ ' + esc(pw.name) + '</button>';
        }).join('') + '</div>'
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

      var indicated=instruction && instruction.target===fi && !ui.enemyActing;
      var tProj = pvByEnemy[fi] || null;
      var cutHtml = '';
      var lethalHtml = '';
      if (tProj && tProj.projectedHpLoss > 0) {
        var afterPct = Math.max(0, Math.min(100, Math.round(100 * tProj.projectedHpAfter / Math.max(1, foe.maxHp))));
        cutHtml = '<div class="meter-preview-cut" style="left:' + afterPct + '%;width:' + Math.max(2, hpPct - afterPct) + '%"></div>';
      }
      var doomPct = (foe.statuses && foe.statuses.doom > 0) ? Math.min(100, Math.round(100 * foe.statuses.doom / Math.max(1, foe.maxHp))) : 0;
      var doomHtml = doomPct > 0 ? '<div class="meter-doom" style="width:' + doomPct + '%"></div>' : '';
      var outcomeLabel = notes.badge(foe, pv && pv.canAfford ? tProj : null);
      lethalHtml = '<div class="lethal-pill' + (outcomeLabel.indexOf('墨印')>=0 ? ' doom' : '') + '"' +
        (outcomeLabel ? '' : ' hidden') + '>' + outcomeLabel + '</div>';

      var isTargeted = fi === ui.targetIdx && !b.result;
      var plateCls = 'fighter-plate enemy' + (eCount === 2 ? ' compact' : (eCount >= 3 ? ' compact-3' : '')) + (isTargeted ? ' targeted' : '');
      if(indicated)plateCls+=' rp-aimed';
      var plateTop = Math.round(pos.y + 4);

      foesHtml +=
        '<button type="button" class="enemy-hit-zone' + (isTargeted ? ' targeted' : '') + '" data-act="selectEnemy" data-k="' + fi + '" style="left:' + leftPct + '%;top:' + Math.round(pos.y) + 'px" aria-label="锁定 ' + esc(foe.name) + '"></button>' +
        (!b.result ? '<div class="' + intentCls + '" style="left:' + leftPct + '%;top:' + intentTop + 'px"><span class="intent-icon">' + (intent.break_at ? '⚡' : (totalIn > 0 ? '⚔' : '🛡')) + '</span><span>' + esc(intentTxt) + '</span>' + breakChip + '</div>' : '') +
        '<div class="' + plateCls + '" data-enemy-plate="' + fi + '" style="left:' + leftPct + '%;top:' + plateTop + 'px">' +
          lethalHtml + (indicated?'<span class="rp-goal">'+(onDeck?'请点这里':'当前目标')+'</span>':'') +
          '<div class="fp-head"><b>' + esc(foe.name) + '</b><span class="fp-hp-num">' + foe.hp + '/' + foe.maxHp + '</span></div>' +
          '<div class="meter"><div class="meter-trail" data-etrail="' + fi + '" style="width:' + prevPct + '%"></div>' + doomHtml + cutHtml + '<div class="meter-fill" style="width:' + hpPct + '%"></div></div>' +
          '<div class="status-row">' +
            (foe.inPhase2 ? '<span class="chip phase2">二阶段</span>' : '') +
            (foe.armor > 0 ? '<span class="chip block">甲' + foe.armor + '</span>' : '') +
            (fi === 0 && b.ink > 0 ? '<button type="button" class="chip ink" style="pointer-events:auto;cursor:pointer" data-act="showStatusTip" data-k="ink|' + b.ink + '|主角墨痕">墨×' + b.ink + '</button>' : '') +
            (foe.broken || foe.brokenActive ? '<span class="chip gold">⚡破</span>' : '') +
            renderStatusChips(foe.statuses, foe.name) +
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
        (!cpv.canAfford ? ' energy-short' : '') + flagged('card',s) +
        (cpv.borrowTriggered ? ' lit' : '') +
        (entry.affliction === 'lamp_lit' ? ' lamp-slot' : '');
      var badges = '';
      if (cpv.projectedHpLoss + cpv.armorAbsorb > 0) badges += '<span class="card-mini-badge">伤 <b class="num-buff">' + (cpv.projectedHpLoss + cpv.armorAbsorb) + '</b></span>';
      if (cpv.gainBlock > 0) badges += '<span class="card-mini-badge">盾 <b class="num-buff">+' + cpv.gainBlock + '</b></span>';
      if (c.exhaust) badges += '<span class="card-mini-badge">消耗</span>';
      if (c.retain || entry.fromKept) badges += '<span class="card-mini-badge kept">保留</span>';
      if (!badges) badges = '<span class="card-mini-badge">' + RARITY_LABEL[rar] + '</span>';

      if(!cpv.canAfford)badges='<span class="card-mini-badge rp-lack">还差 '+(cpv.effectiveCost-b.energy)+' 能量</span>';
      var enchantHtml = entry.enchant ? '<span class="card-enchant-seal" title="真言附魔">' + renderEnchantSvg(entry.enchant, 18) + '</span>' : '';
      var afflictHtml = '';
      if (entry.affliction === 'ink_lock') afflictHtml = '<span class="card-afflict-tag">墨封 +1费</span>';
      else if (entry.affliction === 'fog_burn') afflictHtml = '<span class="card-afflict-tag">灼烧 -3</span>';
      else if (entry.affliction === 'lamp_lit') afflictHtml = '<span class="card-afflict-tag lamp_lit">💡留灯+10盾</span>';

      cardsHtml +=
        '<button type="button" class="' + cls + '" data-act="'+(cpv.canAfford?'playCard':'inspectCard')+'" data-k="' + s + '" data-slot="' + s + '" aria-label="'+
          esc(c.name+'，消耗 '+cpv.effectiveCost+' 能量。'+(cpv.canAfford?'点按打出，长按查看':'能量不足，点按查看'))+'"' +
          (!b.result && !ui.enemyActing && !b.pendingScry && !ui.turnSheet ? '' : ' disabled') + '>' +
          '<span class="card-frame-corner tl"></span><span class="card-frame-corner tr"></span><span class="card-frame-corner bl"></span><span class="card-frame-corner br"></span>' +
          '<span class="card-cost">' + cpv.effectiveCost + '</span>' +
          (flagged('card',s)?'<span class="rp-ribbon">'+(marked?'第 '+marked.number+' 手':'提词')+'</span>':'') +
          enchantHtml + afflictHtml +
          '<div class="card-plate">' + artSvg + '<span class="card-rarity-gem ' + rar + '"></span></div>' +
          '<div class="card-banner"><span class="card-name">' + esc(c.name) + '</span><span class="card-type-tag">' + typeLabel + '</span></div>' +
          '<div class="card-body"><div class="card-desc">' + esc(c.description) + '</div><div class="card-meta-row">' + badges + '</div></div>' +
        '</button>';
    }

    // 三堆查看浮层（#deck-peek）
    var deckPeekHtml = '';
    if (ui.deckPeekOpen && !b.result && !ui.turnSheet) {
      var tabPile = ui.pileViewTab === 'discard' ? b.discardPile : (ui.pileViewTab === 'exhaust' ? b.exhaustPile : b.drawPile);
      var pileTitle = ui.pileViewTab === 'discard' ? '弃牌堆' : (ui.pileViewTab === 'exhaust' ? '消耗堆' : '抽牌堆');
      deckPeekHtml = '<div class="glass deck-peek" id="deck-peek">' +
        '<div class="row between"><b class="gold" style="font-size:12.5px">' + pileTitle + ' (' + tabPile.length + ')</b><button type="button" class="btn subtle" style="min-height:24px;min-width:24px;padding:0 6px;font-size:11px" data-act="toggleDeckPeek">✕</button></div>' +
        '<div class="scroll" style="display:flex;flex-direction:column;gap:4px">' +
          (tabPile.length
            ? tabPile.map(function (it) {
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
        (flagged('scry')?'<div class="rp-scry-note">便笺　'+esc(instruction.name)+'</div>':'')+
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
        '<div class="panel-head"><div><h2>收下一件古籍圣物</h2><div class="soft" style="font-size:12px">带走一件旧物。此后每次迎战，它都会陪着你。</div></div><button type="button" class="btn subtle" data-act="skipBlessing">暂不契约 ▸</button></div>' +
        '<div class="blessing-grid">' + ui.pendingBlessings.map(function (bl) {
          return '<button type="button" class="blessing-card" data-act="pickBlessing" data-k="' + bl.id + '"><div><span class="chip gold">' + esc(bl.epithet || '古籍圣物') + '</span><h3 class="serif gold" style="margin:10px 0 6px;font-size:20px">' + esc(bl.name) + '</h3><div class="soft" style="font-size:13px;line-height:1.6">' + esc(bl.desc) + '</div></div><span class="btn primary" style="min-height:38px;font-size:13px;width:100%">缔结契约 ▸</span></button>';
        }).join('') + '</div></div></div>';
    }

    var maxE = (b.blessings && b.blessings.indexOf('blessing_endless_wick') >= 0 ? 4 : 3) + (b.turn === 1 ? (b.perks.firstTurnEnergy || 0) : 0);
    var resPct = Math.max(0, Math.min(100, Math.round(b.resonance || 0)));
    var resReady = resPct >= 100 && !b.result && !ui.enemyActing && !b.pendingScry;
    var onRiver = ui.battleContext.voyage;
    var retreatName = onRiver ? '退到渡口' : ui.battleContext.spireNodeId ? '退回塔图' : '回去整备';
    var sheet = !b.result && !b.pendingScry && !ui.enemyActing && ui.turnSheet;
    var sheetHtml = sheet==='draft' && ui.draft?window.FogTurnDraftView.render(ui.draft,combat,cardPrint):
      sheet === 'inspect' && ui.cardView ? notes.inspect(b,combat,cardPrint,ui.cardView) :
      (sheet === 'keep' ? notes.keep(b,combat,flagged('end')?instruction.key:null) :
        (sheet === 'overview' ? notes.overview(b,combat,ui.targetIdx,coach,!!marked) : ''));
    var bottomArea = b.result
      ? '<div class="glass combat-result-dock">' +
          '<div><b class="serif gold" style="font-size:20px">' + (b.result === 'win' ? '★ 战斗胜利 · 雾灯常明' : '夜灯暂熄 · 重整旗鼓') + '</b><div class="soft" style="font-size:12px;margin-top:3px">共历 ' + b.turn + ' 回合 · 剩余生命 ' + b.heroHp + '/' + b.heroMaxHp + (onRiver ? (b.result === 'win' ? ' · 多带一根金线' : ' · 两联仍在船上') : b.bonusShards > 0 ? (' · 额外残卷 +' + b.bonusShards) : '') + '</div></div>' +
          (b.result === 'win' ? '<button type="button" class="btn primary" data-act="battleWinContinue">' + (onRiver?'靠岸选织纹':'收灯，继续前行') + '</button>' :
            '<button type="button" class="btn subtle" data-act="battleRetreat">'+retreatName+'</button>' +
            '<button type="button" class="btn primary" data-act="battleRetry">重整再战</button>') +
        '</div>'
      : deckPeekHtml +
        '<div class="combat-orb-dock">' +
          '<div class="energy-orb' + (b.energy <= 0 ? ' empty' : '') + '"><strong>' + b.energy + '/' + maxE + '</strong><span>能量</span></div>' +
          '<div class="orb-stack">' +
            '<button type="button" class="res-btn' + flagged('burst') + (resReady ? ' ready' : '') + '" id="res-btn" data-act="castResonance"' + (resReady ? '' : ' disabled') + '>' +
              '<div class="res-top"><span>' + (resReady ? '★ 雾灯照彻!' : '✦ 雾灯共鸣') + '</span><span>' + resPct + '%</span></div>' +
              '<div class="res-bar"><div class="res-fill" style="width:' + resPct + '%"></div></div>' +
            '</button>' +
            '<button type="button" class="pile-badge" data-act="toggleDeckPeek"><span>牌库 <b>' + b.drawPile.length + '</b> 张</span><span class="dim" style="font-size:10.5px">' + (ui.deckPeekOpen ? '收起 ▾' : '牌序 ▴') + '</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="' + fanCls + '" id="hand-fan">' + cardsHtml + '</div>' +
        '<div class="combat-act-dock">' + trialButton +
          '<button type="button" class="end-turn-btn'+flagged('end')+'" data-act="endTurn"' + (ui.enemyActing || b.pendingScry ? ' disabled' : '') + '>' + (ui.enemyActing ? '敌方行动中…' : (notes.canSave(b) ? '选择留牌 ▸' : '结束回合 ▸')) + '</button>' +
          '<button type="button" class="btn subtle" data-act="battleRetreat"' + (ui.enemyActing ? ' disabled' : '') + '>' + (onRiver ? '暂存回书局' : ui.battleContext.spireNodeId ? '暂存回塔图' : '撤回探索') + '</button>' +
        '</div>';

    var statusTipHtml = (ui.statusTooltip && CutinGachaFx)
      ? '<div class="st-tooltip-dock">' + CutinGachaFx.renderStatusTooltipHtml(ui.statusTooltip.id, ui.statusTooltip.stacks, ui.statusTooltip.extra) + '</div>'
      : '';
    var vcCutinHtml = (ui.vcCutin && CutinGachaFx)
      ? CutinGachaFx.renderVcCutinHtml(ui.vcCutin.roleId, ui.vcCutin.name, ui.vcCutin.desc, ui.vcCutin.portraitSrc, ui.vcCutin.shiftStyle)
      : '';
    var spireTagHtml = onRiver ? '<span class="chip gold" style="flex-shrink:0">夜航 · '+DATA.river.books[S.river.trip.book].place+'</span>' :
      (ui.battleContext && ui.battleContext.spireNodeId && S.spireRun)
      ? '<span class="chip gold" style="flex-shrink:0">尖塔 ' + S.spireRun.currentFloor + 'F·A' + S.spireRun.ascension + '</span>'
      : '';

    overlayEl.innerHTML =
      '<div class="combat-root">' +
        relicStripHtml + vcHtml + powersHtml + pilesTopHtml +
        '<div class="combat-top-bar">' +
          '<button type="button" class="combat-turn-tag" data-act="turnNotes"' + (ui.enemyActing || b.result || b.pendingScry ? ' disabled' : '') + '>第 ' + b.turn + ' 回合　战况</button>' +
          spireTagHtml +
          '<div class="combat-log-text" id="combat-preview">' + esc(pvText) + '</div>' +
          oilsHtml +
        '</div>' +
        statusTipHtml + vcCutinHtml +
        foesHtml +
        '<div class="fighter-plate hero">' +
          '<div class="fp-head"><b>' + ROLE_NAMES[b.roleId] + ' Lv.' + S.level + '</b><span class="fp-hp-num">' + b.heroHp + '/' + b.heroMaxHp + '</span></div>' +
          '<div class="meter"><div class="meter-trail" id="hero-hp-trail" style="width:' + prevHeroPct + '%"></div><div class="meter-fill hero" style="width:' + curHeroPct + '%"></div></div>' +
          '<div class="status-row">' +
            (b.block > 0 ? '<span class="chip block">🛡' + b.block + '</span>' : '<span class="chip">盾0</span>') +
            '<span class="chip">攻+' + b.stats.atk + '</span>' +
            '<span class="chip">暴' + b.critChance + '%</span>' +
            renderStatusChips(b.heroStatuses, ROLE_NAMES[b.roleId]) +
          '</div>' +
        '</div>' +
        bottomArea + scryHtml + blessingHtml + sheetHtml +
      '</div>';

    if(sheet==='draft') {
      var scrollPane=overlayEl.querySelector('.rp-steps'), stepEl=scrollPane && scrollPane.querySelector('.now');
      if(stepEl)scrollPane.scrollTop=stepEl.offsetTop+stepEl.offsetHeight-scrollPane.clientHeight+4;
    }
    ui.heroTrailPct = curHeroPct;
    ui.enemyTrailPcts = newEnemyTrails;
    rememberBattle();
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
    if (ui.screen === 'river') { overlayEl.innerHTML=voyage.render(); voyage.paint(); return; }
    if (ui.screen === 'cover') {
      overlayEl.innerHTML = desk.cover(S, deskContext());
      return;
    }

    if (ui.screen === 'char_select') {
      overlayEl.innerHTML = room.pick(ui.charPick,ui.showBio,combat,renderPortrait,cardPrint,renderStatSvg);
      return;
    }

    if (ui.screen === 'handbook') {
      var pages = PROG.onboarding_handbook, pg = pages[ui.guidePage] || pages[0];
      var art = imgs[pg.scene] || imgs.hall_night, isLast = ui.guidePage >= pages.length - 1;
      var guideIndex = ['上路','寻路','战斗','词本','牌匣','攀塔'].map(function(label,i) {
        return '<button type="button" class="nd-choice'+(ui.guidePage===i?' on':'')+'" data-act="guideIndex" data-k="'+i+'">'+label+'</button>';
      }).join('');
      overlayEl.innerHTML =
        '<div class="onboard-wrap">' +
          '<div class="onboard-head"><div><h2>' + esc(pg.title) + '</h2><div class="soft" style="font-size:13px">' + esc(pg.badge) + '</div></div>' +
          '<div class="row">'+(ui.guidePage===2?'<button type="button" class="btn subtle" data-act="shadowOpen">去戏台练练</button>':'')+'<span class="chip gold">守夜手册 (' + (ui.guidePage + 1) + '/' + pages.length + ')</span><button type="button" class="btn subtle" data-act="finishGuide">合上手册</button></div></div>' +
          '<div class="guide-body"><div class="guide-art">' + (art ? '<img src="' + art.src + '" alt="">' : '') + '<div class="ga-cap">雾灯图书馆 · 夜班馆员入职手册</div></div><div class="guide-copy">' +
            pg.points.map(function (pt) { return '<div class="guide-point">' + esc(pt) + '</div>'; }).join('') +
          '</div></div>' +
          '<div class="row between"><button type="button" class="btn subtle" data-act="prevGuide"' + (ui.guidePage === 0 ? ' disabled' : '') + '>◂ 上一页</button><nav class="row">'+guideIndex+'</nav><button type="button" class="btn primary" data-act="' + (isLast ? 'finishGuide' : 'nextGuide') + '">' + (isLast ? '读完了' : '下一页 ▸') + '</button></div>' +
        '</div>';
      return;
    }

    if (ui.screen === 'cutscene' && ui.cutscene) {
      var cs = ui.cutscene, sh = cs.shots[cs.shotIdx], ln = sh.lines[cs.lineIdx];
      var isLastLine = cs.lineIdx >= sh.lines.length - 1, shown = ln.text.slice(0, Math.max(1, Math.floor(cs.typed)));
      room.speak(ui,cs,cs.shotIdx+'/'+cs.lineIdx,ln);
      var atLast = isLastLine && cs.shotIdx === cs.shots.length-1;
      if (atLast) cs.auto = false;
      var autoButton = atLast ? '' : '<button type="button" class="btn subtle'+(cs.auto?' auto-on':'')+'" data-act="autoScene" aria-pressed="'+cs.auto+'">'+(cs.auto?'暂停自动':'自动翻页')+'</button>';
      var faceHtml = renderPortrait(ln.face, ln.expr);
      overlayEl.innerHTML =
        '<div class="lbox-top"></div><div class="lbox-bot"></div>' +
        '<div class="cine-bar"><div class="cine-tag">' + esc(cs.title) + '　·　' + esc(sh.title) + '</div><div class="row">'+autoButton+'<button type="button" class="btn subtle" data-act="transcript">回看对白</button><button type="button" class="btn subtle" data-act="skipCutscene">跳过演出 ▸</button></div></div>' +
        '<div class="dlg-wrap in-cine"><div class="glass dlg-box' + (faceHtml ? '' : ' no-face') + '">' +
          faceHtml + '<div class="dlg-name">' + esc(ln.speaker) + '</div><p class="dlg-text" id="cine-text">' + esc(shown) + '</p>' +
          '<div class="dlg-foot"><span class="fn-meter">' + (cs.shotIdx + 1) + ' / ' + cs.shots.length + (cs.auto?'　·　自动翻页中':'') + '</span><button type="button" class="btn primary" data-act="nextCutscene">' + (isLastLine ? esc(sh.cta || '继续') : '下一句 ▸') + '</button></div>' +
        '</div></div>';
      return;
    }

    if (ui.screen === 'dialogue' && ui.dialogue) {
      var dl = ui.dialogue, line = dl.lines[dl.idx], isEnd = dl.idx >= dl.lines.length - 1, fHtml = renderPortrait(line.face, line.expr);
      room.speak(ui,dl,dl.idx,line);
      var chHtml = (isEnd && dl.choices && dl.choices.length)
        ? '<div class="dlg-choices">' + dl.choices.map(function (c, i) { return '<button type="button" class="choice-blade" data-act="dlgChoice" data-k="' + i + '"><span>' + esc(c.label) + '</span><span>▸</span></button>'; }).join('') + '</div>'
        : '';
      overlayEl.innerHTML = chHtml + '<div class="dlg-wrap"><div class="glass dlg-box' + (fHtml ? '' : ' no-face') + '">' + fHtml + '<div class="dlg-name">' + esc(line.speaker) + '</div><p class="dlg-text">' + esc(line.text) + '</p><div class="dlg-foot"><div class="row"><button type="button" class="btn subtle" data-act="transcript">回看对白</button><span class="fn-meter">' + (dl.idx + 1) + ' / ' + dl.lines.length + '</span></div>' + (isEnd && dl.choices && dl.choices.length ? '<span class="gold" style="font-size:13px">请在上方选择</span>' : '<button type="button" class="btn primary" data-act="nextDialogue">' + (isEnd ? '结束对话' : '继续 ▸') + '</button>') + '</div></div></div>';
      return;
    }

    if (ui.screen === 'combat' && ui.battle) { renderCombatOverlay(); return; }

    if (ui.screen === 'exam' && ui.exam) {
      if (ui.exam.reading) { overlayEl.innerHTML=readings.render(ui.exam); return; }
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
    overlayEl.innerHTML = window.FogStoryPuzzles.render(ui.puzzle, S, {
      signerName: desk.names[S.signer], heroName: desk.names[S.hero], reduceMotion: S.reduceMotion
    });
  }

  function readingMusic() { return ui.modal === 'quest' && ui.journalTab === 'music'; }
  function fieldMusic() {
    if (S.zoneId === 'highland_top' || S.zoneId === 'highland_base' || S.zoneId === 'highland_mid') return 'summit';
    if (S.zoneId === 'wharf' || S.zoneId === 'waterway' || S.zoneId === 'riverside') return 'estuary';
    return world.getZone(S.zoneId || S.zone).music;
  }
  function soundtrack() {
    if (ui.screen === 'river') return voyage.soundscape();
    if (ui.modal === 'morning') return song.count(S) === 7 ? 'lullaby' : 'reunion';
    if (readingMusic()) return 'listening';
    if (ui.screen === 'combat') return 'combat';
    if (ui.screen === 'cover') return S.flags.songCover && song.count(S) === 7 ? 'lullaby' : 'street';
    if (ui.screen === 'cutscene' && ui.cutscene) {
      var scene = ui.cutscene.shots[ui.cutscene.shotIdx].scene;
      if (scene === 'knock' || scene === 'receipt_holes') return 'listening';
      if (scene === 'paper_pier' || scene === 'reunion_dawn') return 'reunion';
      if (scene === 'tower_beam') return 'summit';
    }
    return fieldMusic();
  }
  function setSongPlaying(yes) {
    var sequence = yes ? song.sequence(S) : [];
    ui.songTrack = sequence.length ? { notes: sequence, step: 0, next: ui.t } : null;
    var button = modalEl.querySelector('[data-act="songPlay"]');
    if (button) button.textContent = ui.songTrack ? '停止演奏' : (song.count(S) === 7 ? '听完整首' : '听已收集的片段');
  }
  function tickSong(now) {
    var track = ui.songTrack;
    if (track && ui.t >= track.next) {
      if (track.step >= track.notes.length) setSongPlaying(false);
      else {
        var n = track.notes[track.step++];
        if (n) song.play(S, song.lamps[n - 1].anchor, audio, modalEl);
        track.next += .345;
      }
    }
    var active = modalEl.querySelectorAll('.ps-key.sounding');
    for (var i=0;i<active.length;i++) {
      if (Number(active[i].getAttribute('data-fade')) <= now) active[i].classList.remove('sounding');
    }
  }
  function renderModal() {
    if (!readingMusic()) ui.songTrack = null;
    audio.setMode(soundtrack());
    if (!ui.modal) { modalEl.innerHTML = ''; return; }
    hideAreaBanner();
    unlockEl.classList.remove('on');
    var m = ui.modal;
    if (m === 'theatre') { theatre.render(modalEl); return; }
    if (m === 'outfit' && ui.loadout) {
      modalEl.innerHTML=window.FogLoadouts.render(S,ui.loadout,combat,wordForge,cardPrint);
      return;
    }
    if (m === 'transcript') {
      var cinema = ui.screen==='cutscene' && ui.cutscene;
      modalEl.innerHTML=room.transcript(ui.voices,cinema?cinema.title:mapNames[S.mapId],!!cinema,ui.screen==='explore');
      var linesPane=modalEl.querySelector('.fn-log article');
      linesPane.focus({preventScroll:true});
      linesPane.scrollTop=linesPane.scrollHeight;
      return;
    }
    if (m === 'reading' && ui.reading) {
      modalEl.innerHTML=readings.libraryPage(S,ui.reading,ui.showTranslation); return;
    }
    if (m === 'letters') {
      modalEl.innerHTML = letters.render(S,ui.letterRole,ui.letterPhase,combat,cardPrint,renderPortrait,
        ui.letterReturn === 'gacha' ? '回牌匣' : '回夜班簿');
      return;
    }
    if (m === 'lastPage') { modalEl.innerHTML = window.PierPage.render(S,ui.pagePick); return; }
    if (m === 'morning') { modalEl.innerHTML = window.PierPage.morning(S,ui.morningIndex); return; }
    if (m === 'system') { modalEl.innerHTML = desk.settings(S, deskContext()); return; }
    if (m === 'sandbox') { modalEl.innerHTML = desk.sandbox(); return; }
    if (m === 'files' || m === 'erase' || m === 'copyFile') { modalEl.innerHTML = desk[m](deskContext()); return; }
    if (m === 'receipt') { modalEl.innerHTML = desk.receipt(S); return; }
    if (m === 'cart') { modalEl.innerHTML = desk.cart(S, ui.cartPick); return; }
    if (m === 'quest') { modalEl.innerHTML = desk.journal(S, journalContext()); return; }
    if (m === 'borrowers') {
      modalEl.innerHTML = '<div class="backdrop nd-shade">' + window.FogBorrowerBook.render(borrowerEntries, S.borrowersFound,
        ui.borrowerPage, { loanStatus: function (anchor) {
          var n=window.RiverLending.indexFor(anchor); return n<0 ? '' : window.RiverLending.status(S,n);
        }, mapNames: mapNames, signerName: desk.names[S.signer], letterRead: S.flags.pierLetterRead, night4Clear: S.night4Clear }) + '</div>';
      return;
    }

    // 1. 《另一个伊甸》13 区域手绘插画世界地图（WorldMapIllustrated）
    if (m === 'map') {
      var wmSvg = WorldMapIllustrated
        ? WorldMapIllustrated.renderWorldMap({ zones: DATA.mapV3.zones }, S.mapDiscovery || { hall: true, street: true }, { currentZone: S.zoneId || 'street' })
        : '';
      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel"><div class="panel-head"><div><h2>雾灯屿立体航图 · 13 区域手绘海图</h2><div class="soft" style="font-size:12px">已发现 ' + Object.keys(S.mapDiscovery || {}).filter(function (zk) { return S.mapDiscovery[zk]; }).length + ' / 13 区域 · 点击已点亮节点直接快传 · 已探索 ' + Object.keys(S.visitedMaps || {}).length + ' / ' + V3_TOTAL_MAPS + ' 张地图</div></div><div class="row"><button type="button" class="btn primary" data-act="openModal" data-k="spire">🗼 钟楼尖塔爬塔试炼 ▸</button><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div></div><div class="worldmap-stage">' + wmSvg + '</div></div></div>';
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
        var gid = S.equippedGear[sl], g = gid ? riverRules.gear(S,GEAR_MAP[gid]) : null;
        return '<div class="equip-slot' + (g ? ' rar-' + g.rarity : '') + '"><div class="row between"><small class="dim">' + SLOT_LABEL[sl] + '</small>' + (g ? '<span class="rar-pill ' + g.rarity + '">' + RARITY_LABEL[g.rarity] + '</span>' : '<span class="dim" style="font-size:11px">空槽</span>') + '</div><b>' + (g ? esc(g.name) : '尚未装备') + '</b><small class="soft">' + (g ? esc(g.perk) : '探索掉落或工坊锻造解锁') + '</small></div>';
      }).join('');

      var invHtml = PROG.equipment_catalog.map(function (g) {
        g = riverRules.gear(S,g);
        var owned = S.ownedGear.indexOf(g.id) >= 0, eq = S.equippedGear[g.slot] === g.id;
        var forgeCost = { common: 60, rare: 160, epic: 300, legendary: 500 }[g.rarity] || 200;
        return '<div class="gear-item rar-' + g.rarity + ' row"><div><div class="row"><span class="rar-pill ' + g.rarity + '">' + RARITY_LABEL[g.rarity] + '</span><b>' + esc(g.name) + '</b><span class="dim" style="font-size:11px">' + SLOT_LABEL[g.slot] + '</span></div><div class="soft" style="font-size:11.5px;margin-top:3px">' + esc(g.perk) + '</div><div class="dim" style="font-size:11px">「' + esc(g.story) + '」</div></div>' +
          (owned ? '<button type="button" class="btn ' + (eq ? 'subtle' : 'primary') + '" style="min-height:36px;padding:0 12px;font-size:12px" data-act="equipGear" data-k="' + g.id + '"' + (eq ? ' disabled' : '') + '>' + (eq ? '已穿戴' : '穿戴') + '</button>' : g.reward_only ? '<span class="chip gold">' + esc(g.reward_only) + '</span>' : '<button type="button" class="btn subtle" style="min-height:36px;padding:0 12px;font-size:12px" data-act="forgeGear" data-k="' + g.id + '">锻造 ✦' + forgeCost + '</button>') +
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
          '<div class="row">' + ROLES.map(function (r) { return '<button type="button" class="tier-chip' + (S.hero === r ? ' on' : '') + '" data-act="switchHero" data-k="' + r + '">' + ROLE_NAMES[r] + '</button>'; }).join('') + '<button type="button" class="btn subtle" data-act="openOutfit" data-k="'+S.hero+'">随行牌谱</button><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div></div>' +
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
        if (ui.gachaStageOpen && ui.gachaResults.length && CutinGachaFx) {
          bodyHtml = '<div class="gacha-stage-wrap">' +
            CutinGachaFx.renderGachaStageHtml(ui.gachaResults, ui.gachaRevealed, function (item) {
              return (typeof renderCardIllustrationSvg === 'function')
                ? renderCardIllustrationSvg(item.id, cardArtTag(item.card || item), item.rarity || 'rare')
                : '';
            }) +
          '</div>';
        } else {
          var resHtml = ui.gachaResults.length
            ? '<div class="gacha-results">' + ui.gachaResults.map(function (r) {
                var c = r.card || r;
                var artSvg = (typeof renderCardIllustrationSvg === 'function') ? renderCardIllustrationSvg(c.id, cardArtTag(c), c.rarity) : '';
                return '<div class="gacha-card rar-' + c.rarity + '"><div class="gacha-plate">' + artSvg + '</div><div class="row between"><span class="rar-pill ' + c.rarity + '">' + RARITY_LABEL[c.rarity] + '</span><span class="gold" style="font-size:11px">' + (r.isNew ? 'NEW!' : '+35✦') + '</span></div><b>' + esc(c.name) + ' (' + c.cost + '费)</b><small>' + esc(c.description || r.desc || '') + '</small></div>';
              }).join('') + '</div>'
            : '<div class="word-card" style="text-align:center;padding:34px"><b class="serif gold" style="font-size:20px">雾灯牌匣 · 用星页残卷换一页新故事</b><div class="soft" style="margin-top:8px">每张新牌，三位领队各收一份。重复牌折回 35 残卷。<br>普通抽取　传说 14%　史诗 30%　精良 56%<br>五连的第五张　传说 32%　史诗 68%<br>已收录　' + S.ownedGachaCards.length + ' / ' + PROG.gacha_cards.length + ' 张</div></div>';
          bodyHtml = '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:14px">' + resHtml +
            '<div class="row" style="justify-content:center;margin-top:auto"><button type="button" class="btn" data-act="pullGacha" data-k="1">单抽一次（✦100）</button><button type="button" class="btn primary" data-act="pullGacha" data-k="5">五连抽 · 保底史诗+（✦450）</button><button type="button" class="btn subtle" data-act="gachaTab" data-k="deck">编组与真言附魔 (' + deck.length + '张) ▸</button></div></div>';
        }
      } else {
        if (!ui.caseState) ui.caseState = deckCase.create(S,S.hero);
        modalEl.innerHTML = deckCase.render(S,ui.caseState,combat,wordForge,cardPrint,renderEnchantSvg);
        return;
      }
      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel"><div class="panel-head"><div><h2>雾灯牌匣</h2><div class="soft" style="font-size:12px">当前星页残卷：<b class="gold">✦ ' + S.shards + '</b> · 掌握英文单词铸造真言火漆印</div></div><div class="row"><button type="button" class="tier-chip' + (ui.gachaTab === 'pull' ? ' on' : '') + '" data-act="gachaTab" data-k="pull">雾灯抽卡</button><button type="button" class="tier-chip' + (ui.gachaTab === 'deck' ? ' on' : '') + '" data-act="gachaTab" data-k="deck">编组/附魔</button><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div></div>' + bodyHtml + '</div></div>';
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
      var bRec = encMap[pickedB.id] || null;
      var bDefeated = bRec ? (typeof bRec.defeatedCount === 'number' ? bRec.defeatedCount : (bRec.defeated || 0)) : 0;
      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel">' +
        '<div class="panel-head"><div><h2>雾灯博物图鉴 · 双语生态与弱点档案</h2><div class="soft" style="font-size:12px">收录全普通怪 / 双怪编队 / ▲FEAR 强敌 / ★夜班 Boss · 每条绑定 2 个地道核心英文词</div></div><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div>' +
        '<div class="panel-body">' +
          '<div class="split-left"><div class="row wrap">' + ['ALL', 'road', 'elite', 'dual_formation', 'fear', 'boss'].map(function (c) { return '<button type="button" class="tier-chip' + (ui.bestiaryCat === c ? ' on' : '') + '" data-act="bestiaryCat" data-k="' + c + '">' + BESTIARY_CAT_LABEL[c] + '</button>'; }).join('') + '</div>' +
          '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:6px">' + entries.map(function (e) {
            var er = encMap[e.id] || null;
            var eDefeated = er ? (typeof er.defeatedCount === 'number' ? er.defeatedCount : (er.defeated || 0)) : 0;
            var tagCls = e.is_fear ? (eDefeated > 0 ? 'mastered' : 'wrong') : (eDefeated > 0 ? 'mastered' : 'learning');
            var tagTxt = e.is_fear ? (eDefeated > 0 ? ('FEAR·已讨伐×' + eDefeated) : 'FEAR') : (eDefeated > 0 ? ('已讨伐×' + eDefeated) : e.location_zh.slice(0, 3));
            return '<button type="button" class="vocab-row' + (pickedB.id === e.id ? ' on' : '') + '" data-act="bestiaryPick" data-k="' + e.id + '"><div><b>' + esc(e.name) + '</b> <span class="dim" style="font-size:11px">' + esc(e.en_name) + '</span></div><span class="status-tag ' + tagCls + '">' + tagTxt + '</span></button>';
          }).join('') + '</div></div>' +
          '<div class="split-right scroll" style="gap:9px;padding:12px 16px">' +
            '<div class="row between"><div><b class="serif gold" style="font-size:20px">' + esc(pickedB.name) + '</b> <span class="soft">' + esc(pickedB.en_name) + '</span></div><span class="chip">' + esc(pickedB.location_zh) + ' · 击破 ' + bDefeated + '</span></div>' +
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

    // 5.5 钟楼尖塔 · 分支爬塔试炼（10层选路 / 战后三选一 / 12雾夜奇遇与石碑谜题 / 游商英文砍价与删牌 / 营地精读 / 进阶 A0~A5）
    if (m === 'spire' && spireEngine) {
      var run = S.spireRun;
      if (!run) {
        var ascMax = spireAscensionLimit();
        var ascPick = selectedSpireAscension();
        var ascBtns = '';
        for (var alv = 0; alv <= 5; alv++) {
          var unlockedA = alv <= ascMax;
          var aCfg = spireEngine.ASCENSION_TABLE[alv];
          ascBtns += '<button type="button" class="tier-chip' + (ascPick === alv ? ' on' : '') + '" data-act="spirePickAsc" data-k="' + alv + '"' + (unlockedA ? '' : ' disabled') + ' title="' + esc(aCfg.label) + '">A' + alv + (unlockedA ? '' : '🔒') + '</button>';
        }
        var curAscCfg = spireEngine.ASCENSION_TABLE[ascPick] || spireEngine.ASCENSION_TABLE[0];
        modalEl.innerHTML =
          '<div class="backdrop"><div class="glass panel">' +
            '<div class="panel-head"><div><h2>钟楼尖塔 · 今夜谁来守钟</h2><div class="soft" style="font-size:12px">十层岔路，战后选牌。读懂碑文，解开奇遇。答对游商的问题，货物打七折。已登顶 ' + (S.spireClears || 0) + ' 次</div></div><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div>' +
            '<div class="spire-event-box" style="justify-content:center;align-items:center;text-align:center;gap:16px">' +
              '<div class="chip gold">已解锁最高进阶：A' + S.spireMaxAscension + (S.flags.spirePreview ? ' · 体验模式可试玩 A0–A5' : '') + '</div>' +
              '<h3 class="serif gold" style="margin:0;font-size:24px">选择出战守夜人与进阶难度</h3>' +
              '<div class="row wrap" style="justify-content:center">' +
                ROLES.map(function (r) {
                  return '<button type="button" class="btn ' + (ui.spireRolePick === r ? 'primary' : 'subtle') + '" data-act="spirePickHero" data-k="' + r + '">' + ROLE_NAMES[r] + ' · ' + esc(DATA.combat.roles[r].style) + '</button>';
                }).join('') +
              '</div>' +
              '<div class="row wrap" style="justify-content:center"><span class="soft" style="font-size:13px">进阶难度：</span>' + ascBtns + '</div>' +
              '<div class="word-card" style="max-width:680px;width:100%"><b class="gold">' + esc(curAscCfg.label) + '</b><div class="soft" style="font-size:12.5px">敌方生命 ×' + curAscCfg.enemyHpMult + '（Boss ×' + curAscCfg.bossHpMult + '） · 攻击 +' + curAscCfg.enemyAtkBonus + ' · 初始甲 +' + curAscCfg.extraStartArmor + ' · 残卷倍率 ×' + curAscCfg.shardRewardMult + (curAscCfg.startAffliction ? ' · 精英/Boss 开局附加手牌灾厄' : '') + '</div></div>' +
              '<button type="button" class="btn primary" style="min-height:50px;padding:0 36px;font-size:17px" data-act="spireStartRun">🗼 提灯入塔 · 第一层 ▸</button>' +
            '</div>' +
          '</div></div>';
        return;
      }

      // pendingDraft 是运行存档的一部分。刷新后 UI 默认回到地图，必须优先恢复
      // 三选一页面，否则未结算的卡牌和跳过补偿会被地图入口遮住。
      if (run.status === 'active' && run.pendingDraft && !run.pendingDraft.resolved && ui.spireView !== 'draft') ui.spireView = 'draft';

      if (ui.confirmNewTower && run.status === 'active') {
        modalEl.innerHTML = desk.confirmTower(run); return;
      }
      var heldFight = spireBookmark(run);
      var spireHp = heldFight ? heldFight.battle.heroHp : run.hp;
      var statusBarHtml =
        '<div class="spire-bar">' +
          '<div class="row"><b class="gold">' + ROLE_NAMES[run.roleId] + '</b><span class="chip">第 ' + run.currentFloor + '/10 层</span><span class="chip gold">A' + run.ascension + '</span><span>生命 <b>' + spireHp + '/' + run.maxHp + '</b></span><span class="gold">✦ ' + run.shards + '</span><span>卡组 <b>' + run.deck.length + '</b> 张</span><span>圣物 <b>' + run.blessings.length + '</b></span></div>' +
          '<div class="row">' +
            (ui.spireView !== 'map' && run.status === 'active' && !run.pendingDraft ? '<button type="button" class="btn subtle" style="min-height:30px;font-size:11.5px" data-act="spireBackToMap">查看地图</button>' : '') +
            '<button type="button" class="btn subtle" style="min-height:30px;font-size:11.5px" data-act="spireAbandonRun">重新开塔</button>' +
          '</div>' +
        '</div>';

      var spBody = '', resumeHere = false;
      if (run.status === 'victory' || run.status === 'defeat' || ui.spireView === 'summary') {
        var isWin = run.status === 'victory';
        spBody =
          '<div class="spire-event-box" style="align-items:center;justify-content:center;text-align:center;gap:14px">' +
            '<div class="chip ' + (isWin ? 'gold' : '') + '">' + (isWin ? '★ 钟楼尖塔登顶胜利 ★' : '试炼暂歇 · 夜灯重燃') + '</div>' +
            '<h3 class="serif gold" style="margin:0;font-size:26px">' + (isWin ? '成功通关 10 层钟楼尖塔（A' + run.ascension + '）！' : '止步第 ' + run.currentFloor + ' 层 · 再接再厉') + '</h3>' +
            '<div class="derived-grid" style="max-width:680px;width:100%">' +
              '<div class="derived-cell"><small>攀升层数</small><b>' + run.currentFloor + ' / 10</b></div>' +
              '<div class="derived-cell"><small>胜场/精英</small><b>' + run.stats.battlesWon + ' / ' + run.stats.elitesWon + '</b></div>' +
              '<div class="derived-cell"><small>选牌/删牌</small><b>+' + run.stats.cardsDrafted + ' / -' + run.stats.cardsRemoved + '</b></div>' +
              '<div class="derived-cell"><small>奇遇解谜</small><b>' + run.stats.eventsResolved + ' 次</b></div>' +
            '</div>' +
            '<div class="soft" style="font-size:13px">' + (isWin ? '已解锁更高进阶难度（当前最高 A' + S.spireMaxAscension + '），永久星页残卷与经验已结算入主档案！' : '本次实战积累的英文单词熟练度与 SM-2 记录已全部保留。') + '</div>' +
            '<div class="row"><button type="button" class="btn primary" data-act="spireAbandonRun">开启新一轮攀塔 ▸</button><button type="button" class="btn subtle" data-act="closeModal">返回雾灯图书馆</button></div>' +
          '</div>';
      } else if (ui.spireView === 'draft' && run.pendingDraft && !run.pendingDraft.resolved) {
        var dChoices = run.pendingDraft.choices || [];
        spBody =
          '<div class="row between"><b class="serif gold" style="font-size:18px">战利品选牌 · 三选一加入本轮尖塔卡组</b><button type="button" class="btn subtle" data-act="spireSkipDraft">跳过选牌（+✦15 残卷）</button></div>' +
          '<div class="spire-draft-grid">' + dChoices.map(function (dc) {
            var fullC = combat.getCard(dc.id, !!dc.upgraded) || dc;
            var artSvg = (typeof renderCardIllustrationSvg === 'function') ? renderCardIllustrationSvg(dc.id, cardArtTag(fullC), dc.rarity || 'common') : '';
            return '<button type="button" class="spire-draft-card rar-' + (dc.rarity || 'common') + '" data-act="spirePickDraft" data-k="' + esc(dc.id) + '">' +
              '<div>' +
                '<div class="row between" style="margin-bottom:6px"><span class="rar-pill ' + (dc.rarity || 'common') + '">' + RARITY_LABEL[dc.rarity || 'common'] + '</span><span class="chip gold">' + dc.cost + ' 费' + (dc.isExpansion ? ' · NEW 流派' : (dc.isNew ? ' · 未拥有' : '')) + '</span></div>' +
                '<div class="spire-draft-art">' + artSvg + '</div>' +
                '<div class="serif" style="font-size:18px;font-weight:700;margin-top:8px;color:' + (dc.upgraded ? '#9effc6' : '#ffedc0') + '">' + esc(dc.name) + '</div>' +
                '<div class="soft" style="font-size:12.5px;line-height:1.5;margin-top:4px">' + esc(dc.description) + '</div>' +
              '</div>' +
              '<span class="btn primary" style="min-height:36px;width:100%;font-size:13px">收入卡组 ▸</span>' +
            '</button>';
          }).join('') + '</div>';
      } else if (ui.spireView === 'event' && ui.spireEvent) {
        var se = ui.spireEvent, evObj = se.event;
        var evContent = '';
        if (se.riddleQuestion && !se.riddleFeedback) {
          evContent =
            '<div class="word-card"><div class="soft">' + esc(evObj.atmosphere) + '</div>' +
              '<div class="gold">答对可得 ' + esc(spireRiddleRewards(run, se.riddleEffects.onSuccess, se.riddleTargets)) + '</div></div>' +
            '<div class="exam-prompt" style="font-size:15px">' + esc(se.riddleQuestion.prompt) + '</div>' +
            '<div class="opt-grid">' + se.riddleQuestion.options.map(function (o, i) {
              return '<button type="button" class="opt-btn" data-act="spireAnswerRiddle" data-k="' + i + '"><i>' + 'ABCD'[i] + '</i><span>' + esc(o) + '</span></button>';
            }).join('') + '</div>';
        } else if (se.riddleFeedback) {
          var rfb = se.riddleFeedback;
          evContent =
            '<div class="word-card"><div class="word-head"><strong>' + esc(rfb.word) + '</strong><span class="soft">' + esc(rfb.phonetic) + '</span><span class="gold">' + esc(rfb.pos) + ' · ' + esc(rfb.meaning_zh) + '</span><span class="status-tag ' + (rfb.correct ? 'mastered' : 'wrong') + '">' + (rfb.correct ? '解碑成功！' : '已入错题本') + '</span></div><div>' + esc(rfb.explanation) + '</div><div class="soft">' + esc(rfb.example_en) + ' — ' + esc(rfb.example_zh) + '</div></div>' +
            '<div class="spire-event-prose">' + esc(se.outcomeText) + '</div>' +
            '<div class="row" style="justify-content:flex-end;margin-top:auto"><button type="button" class="btn primary" data-act="spireFinishEvent">收下结果，继续攀塔 ▸</button></div>';
        } else if (se.outcomeText) {
          evContent =
            '<div class="spire-event-prose">' + esc(se.outcomeText) + '</div>' +
            '<div class="row" style="justify-content:flex-end;margin-top:auto"><button type="button" class="btn primary" data-act="spireFinishEvent">继续攀塔 ▸</button></div>';
        } else {
          evContent =
            '<div class="spire-event-prose">' + esc(evObj.atmosphere) + '</div>' +
            '<div class="spire-choice-list">' + evObj.choices.map(function (ch, idx) {
              var offer = spireEventOffer(run, ch);
              return '<button type="button" class="spire-choice-btn" data-act="spireEventChoice" data-k="' + idx + '"' + (offer.blocked ? ' disabled' : '') + '>' +
                '<div><b>' + esc(offer.label) + '</b></div><span class="chip gold" style="flex-shrink:0">' + esc(offer.tag) + '</span>' +
              '</button>';
            }).join('') + '</div>';
        }
        spBody = '<div class="spire-event-box scroll"><div class="row between"><div><b class="serif gold" style="font-size:20px">? ' + esc(evObj.title) + '</b> <span class="soft" style="font-size:12.5px">' + esc(evObj.subtitle || '') + '</span></div><span class="chip">雾夜奇遇</span></div>' + evContent + '</div>';
      } else if (ui.spireView === 'merchant' && run.merchantInventory) {
        var inv = run.merchantInventory;
        var hagUsed = !!run.merchantHaggleUsedByNode[run.currentNodeId];
        var mContent = '';
        if (ui.spireHaggle && ui.spireHaggle.phase === 'question') {
          var hq = ui.spireHaggle.question;
          mContent =
            '<div class="spire-event-box scroll">' +
              '<div class="row between"><b class="serif gold" style="font-size:19px">🗣 游商英文砍价试炼（答对全场 7 折！）</b><span class="tier-pill ' + hq.tier + '">' + hq.tier + '</span></div>' +
              '<div class="exam-prompt" style="font-size:15px">' + esc(hq.prompt) + '</div>' +
              '<div class="opt-grid">' + hq.options.map(function (o, i) {
                return '<button type="button" class="opt-btn" data-act="spireAnswerHaggle" data-k="' + i + '"><i>' + 'ABCD'[i] + '</i><span>' + esc(o) + '</span></button>';
              }).join('') + '</div>' +
            '</div>';
        } else {
          var hagBanner = '';
          if (ui.spireHaggle && ui.spireHaggle.feedback) {
            var hfb = ui.spireHaggle.feedback;
            hagBanner = '<div class="word-card" style="padding:8px 12px"><div class="row between"><span><b class="gold">' + esc(ui.spireHaggle.messageZh) + '</b> · ' + esc(hfb.word) + ' (' + esc(hfb.meaning_zh) + ')</span><span class="status-tag ' + (hfb.correct ? 'mastered' : 'wrong') + '">' + (hfb.correct ? '全场 7 折生效' : '可原价选购') + '</span></div></div>';
          }
          var removePanel = '';
          if (ui.spireMerchantRemoveOpen && !inv.removeUsedThisVisit) {
            removePanel = '<div class="word-card"><div class="row between"><b class="gold">选择要永久删去的 1 张卡牌（费用 ✦' + inv.removeCost + '）</b><button type="button" class="btn subtle" style="min-height:26px;font-size:11px" data-act="spireToggleRemove">收起</button></div><div class="row wrap">' +
              run.deck.map(function (inst) {
                var dc = combat.getCard(inst.id, inst.upgraded, inst.enchant);
                return '<button type="button" class="btn subtle" style="min-height:32px;font-size:11.5px;padding:0 10px" data-act="spireRemoveCard" data-k="' + esc(inst.uid) + '">✂ ' + esc(dc ? dc.name : inst.id) + '</button>';
              }).join('') + '</div></div>';
          }
          var priceTag = function (it) {
            if (inv.discountPct > 0 && it.finalPrice < it.basePrice) {
              return '<span class="price-old">✦' + it.basePrice + '</span><span class="price-disc">✦' + it.finalPrice + '</span>';
            }
            return '✦' + it.finalPrice;
          };
          mContent =
            '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:10px">' +
              hagBanner +
              '<div class="row between wrap">' +
                '<div class="row">' +
                  (!hagUsed
                    ? '<button type="button" class="btn primary" style="min-height:36px;font-size:12.5px" data-act="spireStartHaggle">🗣 英文砍价试炼（答对全场 7 折！）</button>'
                    : '<span class="chip gold">' + (inv.discountPct > 0 ? '★ 英文砍价成功 · 全场 7 折中' : '本次摊位已砍价') + '</span>') +
                  '<button type="button" class="btn subtle" style="min-height:36px;font-size:12.5px" data-act="spireToggleRemove"' + (inv.removeUsedThisVisit || run.deck.length <= 4 ? ' disabled' : '') + '>✂ 删牌服务 (' + (inv.removeUsedThisVisit ? '已用' : ('✦' + inv.removeCost)) + ')</button>' +
                '</div>' +
                '<button type="button" class="btn primary" style="min-height:36px;font-size:12.5px" data-act="spireLeaveMerchant">离开游商，继续攀塔 ▸</button>' +
              '</div>' +
              removePanel +
              '<div class="merchant-grid">' + inv.items.map(function (it) {
                var art = '';
                if (it.kind === 'card') {
                  var cm = combat.getCard(it.id);
                  art = (typeof renderCardIllustrationSvg === 'function' && cm) ? renderCardIllustrationSvg(cm.id, cardArtTag(cm), it.rarity) : '';
                } else if (it.kind === 'oil') {
                  art = renderOilSvg(it.id, 46);
                } else {
                  art = '<span style="font-size:30px;color:#ffe28a">★</span>';
                }
                var cantBuy = it.sold || run.shards < it.finalPrice;
                return '<div class="merchant-item rar-' + it.rarity + (it.sold ? ' sold' : '') + '">' +
                  '<div><div class="row between"><span class="rar-pill ' + it.rarity + '">' + ({ card: '卡牌', oil: '灵油', blessing: '古籍圣物' }[it.kind] || '货品') + '</span><span class="gold" style="font-size:12px">' + priceTag(it) + '</span></div>' +
                  '<div class="merchant-art" style="margin:6px 0">' + art + '</div>' +
                  '<b style="font-size:13px">' + esc(it.name) + '</b><div class="dim" style="font-size:11px;line-height:1.35;margin-top:2px">' + esc(it.desc) + '</div></div>' +
                  '<button type="button" class="btn ' + (it.sold ? 'subtle' : 'primary') + '" style="min-height:32px;font-size:12px;width:100%" data-act="spireBuyItem" data-k="' + esc(it.key) + '"' + (cantBuy ? ' disabled' : '') + '>' + (it.sold ? '已售罄' : '购买') + '</button>' +
                '</div>';
              }).join('') + '</div>' +
            '</div>';
        }
        spBody = mContent;
      } else if (ui.spireView === 'camp' && ui.spireCamp) {
        var sc = ui.spireCamp;
        var healAmt = Math.max(12, Math.round(run.maxHp * 0.35));
        if (sc.mode === 'menu') {
          spBody =
            '<div class="spire-event-box" style="justify-content:center;align-items:center;text-align:center;gap:14px">' +
              '<h3 class="serif gold" style="margin:0;font-size:22px">⛺ 钟楼营地 · 休整或书卷精读锻造</h3>' +
              '<div class="soft" style="font-size:13px">当前生命 ' + run.hp + '/' + run.maxHp + ' · 在迎战下一层前选择一项营地行动：</div>' +
              '<div class="row" style="gap:16px">' +
                '<button type="button" class="btn primary" style="min-height:54px;padding:0 24px" data-act="spireCampHeal">🔥 炉火休整（回复 +' + healAmt + ' HP）</button>' +
                '<button type="button" class="btn" style="min-height:54px;padding:0 24px" data-act="spireCampOpenSmith">📖 书卷精读锻造（答英文题免费升+）</button>' +
              '</div>' +
            '</div>';
        } else if (!sc.question) {
          spBody =
            '<div class="soft">选择一张本轮未升级卡牌，答对 1 道英文阅读题免费锻造「+」：</div>' +
            '<div class="map-grid scroll" style="min-height:0;grid-auto-rows:max-content;align-content:start">' + run.deck.map(function (inst, idx) {
              if (inst.upgraded) return '';
              var cd = combat.getCard(inst.id, false, inst.enchant);
              var up = combat.getCard(inst.id, true, inst.enchant);
              return '<button type="button" class="gear-item' + (sc.cardIdx === idx ? ' rar-legendary' : '') + '" style="flex-direction:column;align-items:flex-start;gap:4px" data-act="spireCampPickCard" data-k="' + idx + '"><b>' + esc(cd.name) + ' → <span style="color:#9effc6">' + esc(up.name) + '</span></b><small class="soft">' + esc(up.description) + '</small></button>';
            }).join('') + '</div>' +
            '<div class="row between"><button type="button" class="btn subtle" data-act="spireCampHeal">改为直接回血 +' + healAmt + ' HP</button><button type="button" class="btn primary" data-act="spireCampStartQuiz"' + (sc.cardIdx < 0 ? ' disabled' : '') + '>翻开精读英文题 ▸</button></div>';
        } else if (!sc.feedback) {
          spBody =
            '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:14px">' +
              '<div class="exam-prompt">' + esc(sc.question.prompt) + '</div>' +
              '<div class="opt-grid">' + sc.question.options.map(function (o, i) { return '<button type="button" class="opt-btn" data-act="spireCampAnswerQuiz" data-k="' + i + '"><i>' + 'ABCD'[i] + '</i><span>' + esc(o) + '</span></button>'; }).join('') + '</div>' +
            '</div>';
        } else {
          var cfb = sc.feedback;
          spBody =
            '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:14px">' +
              '<div class="word-card"><div class="word-head"><strong>' + esc(cfb.word) + '</strong><span class="gold">' + esc(cfb.meaning_zh) + '</span><span class="status-tag ' + (cfb.correct ? 'mastered' : 'wrong') + '">' + (cfb.correct ? '精读升+成功！' : '已入错题本') + '</span></div><div>' + esc(cfb.explanation) + '</div></div>' +
              (sc.fallbackTicket
                ? '<div class="row" style="justify-content:center;gap:14px"><button type="button" class="btn" data-act="spireCampFallback" data-k="comfort_heal">温习小憩回血 (+' + sc.fallbackOpts.comfort_heal.healHp + ' HP)</button><button type="button" class="btn primary" data-act="spireCampFallback" data-k="shard_smith">消耗 ✦' + sc.fallbackOpts.shard_smith.costShards + ' 保底升+</button></div>'
                : '<div class="row" style="justify-content:flex-end"><button type="button" class="btn primary" data-act="spireLeaveTreasure">完成营地整备，继续攀塔 ▸</button></div>') +
            '</div>';
        }
      } else if (ui.spireView === 'treasure' && ui.spireTreasure) {
        var tr = ui.spireTreasure;
        spBody =
          '<div class="spire-event-box" style="justify-content:center;align-items:center;text-align:center;gap:14px">' +
            '<div class="chip gold">🎁 第 ' + run.currentFloor + ' 层 · 钟楼秘宝箱</div>' +
            '<h3 class="serif gold" style="margin:0;font-size:24px">' + (tr.blessing ? ('获得古籍圣物「' + esc(tr.blessing.name) + '」') : '获得大量星页残卷！') + '</h3>' +
            (tr.blessing ? '<div class="word-card" style="max-width:560px"><b>' + esc(tr.blessing.epithet || '古籍圣物') + '</b><div class="soft">' + esc(tr.blessing.desc) + '</div></div>' : '') +
            '<div class="gold" style="font-size:16px;font-weight:700">+ ✦' + (tr.shards || 60) + ' 星页残卷</div>' +
            '<button type="button" class="btn primary" data-act="spireLeaveTreasure">收入行囊，继续攀塔 ▸</button>' +
          '</div>';
      } else {
        var reachableIds = spireEngine.getReachableNodeIds(run);
        resumeHere = reachableIds.indexOf(run.currentNodeId) >= 0;
        var spSvg = SpireMapRenderer ? SpireMapRenderer.renderSpireMapSvg(run, { reachableNodeIds: reachableIds }) : '';
        spBody = '<div class="spire-map-stage">' + spSvg + '</div>';
      }

      modalEl.innerHTML =
        '<div class="backdrop"><div class="glass panel">' +
          '<div class="panel-head"><div><h2>钟楼尖塔 · 分支爬塔试炼</h2><div class="soft" style="font-size:12px">' + (resumeHere ? '第 ' + run.currentFloor + ' 层' +
            (heldFight ? ' · ' + esc(heldFight.battle.encounterName) + ' · 第 ' + heldFight.battle.turn + ' 回合，点金环接续。' : '尚未完成，点金环继续。') :
            '第五层有宝箱或营地，第九层可休整，第十层见守钟人。') + '</div></div><button type="button" class="btn subtle" data-act="closeModal">暂离尖塔 ✕</button></div>' +
          statusBarHtml + spBody +
        '</div></div>';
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
      var dash = (haggleSm2 && typeof haggleSm2.getStudyDashboard === 'function') ? haggleSm2.getStudyDashboard(S.vocab, Date.now()) : null;
      var dueQueue = (haggleSm2 && typeof haggleSm2.pickSm2ReviewQueue === 'function') ? haggleSm2.pickSm2ReviewQueue(S.vocab, 5, 'all', Date.now()) : [];

      var vocabBodyHtml = '';
      if (ui.vocabTab === 'dashboard' && dash) {
        var tierBars = ['L1', 'L2', 'L3'].map(function (tk) {
          var tb = dash.byTier[tk];
          var col = tk === 'L1' ? '#7be0d3' : (tk === 'L2' ? '#78b8ff' : '#d2a2ff');
          return '<div class="sm2-bar-row"><div class="row between"><b>' + tk + ' 词库 (' + tb.mastered + '/' + tb.total + ')</b><span class="gold">' + tb.masteryPct + '% · 待复习 ' + tb.dueCount + '</span></div><div class="sm2-bar-track"><div class="sm2-bar-fill" style="width:' + tb.masteryPct + '%;background:' + col + '"></div></div></div>';
        }).join('');
        var schoolBars = dash.bySchool.map(function (sb) {
          return '<div class="sm2-bar-row"><div class="row between"><span class="row" style="gap:5px">' + renderEnchantSvg(sb.schoolId, 15) + '<b>' + esc(sb.nameZh) + '</b></span><span class="soft" style="font-size:11.5px">' + sb.mastered + '/' + sb.total + ' · 已铸印 ' + sb.unlockedMilestones + '</span></div><div class="sm2-bar-track"><div class="sm2-bar-fill" style="width:' + sb.masteryPct + '%;background:' + sb.color + '"></div></div><div class="dim" style="font-size:10.5px">' + (sb.nextSealRemaining > 0 ? ('再掌握 ' + sb.nextSealRemaining + ' 词铸下枚火漆印') : '本学派火漆印已全满') + '</div></div>';
        }).join('');
        var duePreview = dueQueue.length
          ? dueQueue.map(function (dq) { return '<span class="chip' + (dq.isWrong ? ' phase2' : ' gold') + '">' + esc(dq.word) + ' · ' + esc(dq.reasonZh) + '</span>'; }).join('')
          : '<span class="soft" style="font-size:12px">当前无到期错题，点击下方即可按 ' + S.tier + ' 巩固新词！</span>';

        vocabBodyHtml =
          '<div class="scroll" style="flex:1;display:flex;flex-direction:column;gap:12px">' +
            '<div class="sm2-kpi-grid">' +
              '<div class="sm2-kpi-card"><div class="row"><span class="sm2-grade-badge">' + esc(dash.dailyGrade.grade) + '</span><div><b style="font-size:15px">' + esc(dash.dailyGrade.titleZh) + '</b><div class="dim" style="font-size:11px">' + esc(dash.dailyGrade.summaryZh) + '</div></div></div></div>' +
              '<div class="sm2-kpi-card"><small class="dim">总掌握率 (SM-2)</small><b>' + dash.overallMasteryPct + '%</b><small class="soft">' + dash.counts.mastered + ' / ' + dash.totalWords + ' 词已掌握</small></div>' +
              '<div class="sm2-kpi-card"><small class="dim">今日到期复习</small><b style="color:' + (dash.dueReviewCount > 0 ? '#ff9d8c' : '#7ef5b4') + '">' + dash.dueReviewCount + ' 词</b><small class="soft">错题 ' + dash.counts.wrong + ' · 学习中 ' + dash.counts.learning + '</small></div>' +
              '<div class="sm2-kpi-card"><small class="dim">24h 复习统计</small><b>' + dash.reviewedTodayCount + ' 次</b><small class="soft">含今日达标 ' + dash.masteredTodayCount + ' 词</small></div>' +
            '</div>' +
            '<div class="row" style="gap:12px;align-items:stretch">' +
              '<div style="flex:1;display:flex;flex-direction:column;gap:8px"><b class="gold">L1 / L2 / L3 分级掌握进度</b>' + tierBars + '</div>' +
              '<div style="flex:1.4;display:flex;flex-direction:column;gap:8px"><b class="gold">六大真言学派 × 火漆印铸造进度</b><div class="sm2-school-grid">' + schoolBars + '</div></div>' +
            '</div>' +
            '<div class="word-card"><div class="row between"><b class="gold">SM-2 智能优先复习队列</b><button type="button" class="btn primary" style="min-height:38px;font-size:13px" data-act="startSm2Review">⚡ SM-2 智能间隔复习（' + (dueQueue.length || 3) + ' 题）▸</button></div><div class="row wrap">' + duePreview + '</div></div>' +
          '</div>';
      } else {
        vocabBodyHtml =
          '<div class="panel-body"><div class="split-left"><div class="row wrap">' +
            ['ALL', 'L1', 'L2', 'L3'].map(function (t) { return '<button type="button" class="tier-chip' + (ui.vocabTier === t ? ' on' : '') + '" data-act="vTier" data-k="' + t + '">' + (t === 'ALL' ? '全部150' : t) + '</button>'; }).join('') +
            ['ALL', 'wrong', 'learning', 'mastered'].map(function (s) { return '<button type="button" class="tier-chip' + (ui.vocabStatus === s ? ' on' : '') + '" data-act="vStatus" data-k="' + s + '">' + ({ ALL: '全态', wrong: '错题', learning: '学习中', mastered: '已掌握' }[s]) + '</button>'; }).join('') +
          '</div><div class="scroll" id="river-vocab-list" style="flex:1;display:flex;flex-direction:column;gap:6px">' +
            (list.length ? list.map(function (q) {
              var r = S.vocab[q.id], st = r ? r.status : 'new';
              return '<button type="button" class="vocab-row' + (picked.id === q.id ? ' on' : '') + '" data-act="vPick" data-k="' + q.id + '"><div><b>' + esc(q.word) + '</b> <span class="dim" style="font-size:12px">' + esc(q.meaning_zh) + '</span></div><span class="status-tag ' + (st === 'new' ? 'learning' : st) + '">' + ({ wrong: '错题', learning: '学习中', mastered: '已掌握', new: q.tier }[st]) + '</span></button>';
            }).join('') : '<div class="word-card soft" style="text-align:center;padding:24px">当前筛选下暂无词条，去答几道英文题或切换筛选条件吧！</div>') +
          '</div></div><div class="split-right scroll">' +
            '<div class="word-head"><strong>' + esc(picked.word) + '</strong><span class="soft">' + esc(picked.phonetic) + '</span><span class="tier-pill ' + picked.tier + '">' + picked.tier + ' ' + esc(picked.tier_label) + '</span>' + (pSch ? ('<span class="chip gold">' + renderEnchantSvg(pSch.id, 13) + ' ' + esc(pSch.name_zh) + '</span>') : '') + '</div>' +
            '<div class="gold">' + esc(picked.pos) + ' · ' + esc(picked.meaning_zh) + '</div>' +
            '<div class="soft" style="font-size:13px">' + (pRec ? '练习 ' + pRec.seen + ' 次（对' + pRec.right + '/错' + pRec.wrong + '/连对' + pRec.streak + (typeof pRec.intervalDays === 'number' ? (' · SM-2 间隔 ' + pRec.intervalDays + ' 天') : '') + '）' : '尚未作答') + '</div>' +
            '<div class="word-card"><div><b>搭配：</b>' + esc(picked.collocation) + '</div><div><b>例句：</b>' + esc(picked.example_en) + '</div><div class="soft">' + esc(picked.example_zh) + '</div><div class="dim">' + esc(picked.explanation) + '</div></div>' +
            '<div class="rv-carry"><div><b>漂流词瓶</b><small>' +
              (S.river.focus && Q_MAP[S.river.focus] ? '下次启航带上 ' + esc(Q_MAP[S.river.focus].word) : '下次启航可把一个词装进瓶子') +
              (S.river.trip?'　·　本航不变':'') + '</small></div>' +
              '<button type="button" class="btn" data-act="riverFocus" data-k="'+esc(picked.id)+'">'+(S.river.focus===picked.id?'取出这个词':'带上船')+'</button>' +
              '<button type="button" class="btn subtle" data-act="riverOpen">去书局</button></div>' +
            (carriedBoxes.length ? '<div class="word-card"><b class="gold">随身待解封封印箱</b><div class="row wrap">' + carriedBoxes.map(function (bx) { return '<button type="button" class="btn subtle" data-act="openCarriedBox" data-k="' + bx.id + '">解封：' + esc(bx.title) + '</button>'; }).join('') + '</div></div>' : '') +
            '<div class="row wrap" style="margin-top:auto"><button type="button" class="btn primary" data-act="startSm2Review">⚡ SM-2 智能间隔复习（' + (dueQueue.length || 3) + ' 题）</button><button type="button" class="btn subtle" data-act="startWrongReview">' + (wrongIds.length ? '错题专项（' + Math.min(5, wrongIds.length) + ' 题）' : '按 ' + S.tier + ' 练 3 题') + '</button><button type="button" class="btn subtle" data-act="practiceSingleWord" data-k="' + picked.id + '">单练此词</button></div>' +
          '</div></div>';
      }

      modalEl.innerHTML = '<div class="backdrop"><div class="glass panel"><div class="panel-head"><div><h2>150 词全英文单词本 · SM-2 间隔复习 & 真言联动</h2><div class="soft" style="font-size:12px">已收录 ' + Object.keys(S.vocab).length + '/150 · 每掌握 3 个同学派词铸造 1 枚火漆印，每掌握 5 词额外 +1 属性点！</div></div><div class="row"><button type="button" class="tier-chip' + (ui.vocabTab === 'list' ? ' on' : '') + '" data-act="vocabTab" data-k="list">📖 词条浏览</button><button type="button" class="tier-chip' + (ui.vocabTab === 'dashboard' ? ' on' : '') + '" data-act="vocabTab" data-k="dashboard">📊 SM-2 学习看板' + (dash && dash.dueReviewCount > 0 ? ' (' + dash.dueReviewCount + ')' : '') + '</button><button type="button" class="btn subtle" data-act="openModal" data-k="bestiary">博物图鉴 ▸</button><button type="button" class="btn subtle" data-act="closeModal">关闭 ✕</button></div></div>' + vocabBodyHtml + '</div></div>';
      return;
    }

  }

  // === 虚拟摇杆（严格松手即停 + 左右走跑 + 上下倾角爬楼梯换层） ===
  var joyPid = null, joyCenterX = 0, joyCenterY = 0, joyMaxR = 44;
  function registerDirTap(dir) {
    var now = performance.now();
    if (ui.lastTap.dir === dir && (now - ui.lastTap.at) < 340) ui.doubleTapSprint = true;
    ui.lastTap = { dir: dir, at: now };
  }
  function stopMotion() {
    joyPid = null; ui.joyAxis = 0; ui.joyAxisY = 0; ui.joyMode = 'idle'; ui.speed = 0;
    ui.walkAction = ui.walkTargetX = null; ui.sprinting = false; ui.doubleTapSprint = false; ui.moveHoldSec = 0; ui.keys = {};
    if (navV3) { navV3.setInputAxis(0); navV3.setVerticalAxis(0); }
    if (partyTrain) partyTrain.stopImmediately();
    updateJoystickVisual();
  }
  function updateJoystickVisual() {
    var knob = document.getElementById('joy-knob'), base = document.getElementById('joy-base'), gait = document.getElementById('joy-gait');
    if (knob) knob.style.transform = 'translate3d(' + Math.round(ui.joyAxis * joyMaxR) + 'px,' + Math.round((ui.joyAxisY || 0) * 18) + 'px,0)';
    var isRun = ui.sprinting || ui.joyMode === 'run';
    var isWalk = !isRun && (ui.joyMode === 'walk' || ui.speed > 0.05);
    if (base) { base.classList.toggle('walk', isWalk); base.classList.toggle('run', isRun); }
    if (gait) { gait.classList.toggle('on', isWalk || isRun); gait.classList.toggle('run', isRun); gait.textContent = isRun ? '疾跑' : '漫步'; }
  }
  function applyJoyPointer(clientX, clientY, isInitialDown) {
    var rect = stage.getBoundingClientRect(), scale = rect.width / (ui.stageW || 1280);
    var dx = (clientX - joyCenterX) / (scale || 1), norm = Math.max(-1, Math.min(1, dx / joyMaxR));
    var dy = typeof clientY === 'number' ? (clientY - joyCenterY) / (scale || 1) : 0;
    var normY = Math.max(-1, Math.min(1, dy / joyMaxR));
    ui.joyAxisY = Math.abs(normY) < 0.2 ? 0 : normY;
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
    if (box) box.textContent = pv ? notes.preview(pv) : b.log;
    if (world.setBattleHover) {
      if (pv && pv.canAfford && !b.result && !ui.enemyActing && !b.pendingScry) {
        var el = cardEl || overlayEl.querySelector('[data-slot="' + slot + '"]');
        var pt = cardStageCenter(el);
        var isAtk = pv.card.tags && pv.card.tags.indexOf('attack') >= 0;
        var lFlags = [false, false, false];
        if (Array.isArray(pv.targets)) for (var k = 0; k < pv.targets.length; k++) lFlags[pv.targets[k].enemyIndex] = pv.targets[k].projectedHpAfter <= 0;
        world.setBattleHover(slot, pt.x, pt.y, isAtk, pv.card.rarity === 'legendary', pv.targetIndex, notes.instant(pv), lFlags);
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
      var tProj = pv && pv.canAfford ? pvMap[fi] : null;
      var badge = plate.querySelector('.lethal-pill');
      if (badge) {
        var label = notes.badge(foe, tProj);
        badge.hidden = !label;
        badge.classList.toggle('doom', label.indexOf('墨印') >= 0);
        if (badge.textContent !== label) badge.textContent = label;
      }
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
      ui.walkAction = ui.walkTargetX = null;
      var r = jz.getBoundingClientRect();
      joyCenterX = r.left + r.width * 0.5; joyCenterY = r.top + r.height * 0.5; joyPid = e.pointerId;
      if (jz.setPointerCapture) { try { jz.setPointerCapture(e.pointerId); } catch (err) {} }
      applyJoyPointer(e.clientX, e.clientY, true);
      return;
    }
    var cb = e.target.closest('[data-slot]');
    if (cb && ui.screen === 'combat' && !cb.disabled && !dragCard && e.button===0 && !ui.turnSheet) {
      var sl = Number(cb.getAttribute('data-slot'));
      var held = dragCard = { slot: sl, originalTarget: ui.targetIdx, el: cb, startX: e.clientX, startY: e.clientY,
        active: false, pointerId: e.pointerId, inspectOnly: cb.getAttribute('data-act')==='inspectCard' };
      var heldBattle=ui.battle, heldEntry=heldBattle.hand[sl];
      held.timer=setTimeout(function(){
        if (dragCard!==held || held.active || ui.battle!==heldBattle || heldBattle.hand[sl]!==heldEntry ||
            ui.screen!=='combat' || ui.turnSheet || ui.enemyActing || heldBattle.pendingScry || heldBattle.result) return;
        // 在替换手牌节点前标记本次按住，松手时吞掉随后的合成点击。
        held.reading=true; ui.suppressClickUntil=performance.now()+250;
        handleAction('inspectCard',String(sl));
      },425);
      updateCombatPreview(sl, cb);
      refreshEnemyTargetPreviewOverlays(sl);
    }
  });
  stage.addEventListener('contextmenu', function (e) {
    var card=e.target.closest('[data-slot]');
    if (!card || ui.screen!=='combat') return;
    e.preventDefault();
    if (!card.disabled && !dragCard && !ui.turnSheet) handleAction('inspectCard',card.getAttribute('data-slot'));
  });
  stage.addEventListener('pointermove', function (e) {
    if (joyPid !== null && e.pointerId === joyPid) { e.preventDefault(); applyJoyPointer(e.clientX, e.clientY, false); return; }
    if (dragCard && e.pointerId === dragCard.pointerId && ui.screen === 'combat' && ui.battle) {
      if (dragCard.reading || ui.turnSheet) return;
      if (Math.abs(dragCard.startY-e.clientY)>12 || Math.abs(dragCard.startX-e.clientX)>12) clearTimeout(dragCard.timer);
      if (dragCard.startY - e.clientY > 28) dragCard.active = true;
      if (dragCard.active && !dragCard.inspectOnly) {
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
      clearTimeout(dc.timer); dragCard = null;
      if (dc.reading) { ui.suppressClickUntil=performance.now()+230; return; }
      // 已向上拖起的手牌，拉回时不要让浏览器的合成点击把牌打出去。
      if (dc.active) {
        ui.suppressClickUntil = performance.now() + 260;
        if (!dc.inspectOnly && !ui.turnSheet && e && e.type === 'pointerup' && (dc.startY - e.clientY) > 48 && ui.screen === 'combat' && ui.battle && !ui.enemyActing) {
          handleAction('playCard', String(dc.slot));
        } else if (ui.screen==='combat' && ui.battle) {
          ui.targetIdx = dc.originalTarget;
          updateCombatPreview(-1); refreshEnemyTargetPreviewOverlays(-1);
        }
      }
    }
  }
  window.addEventListener('pointerup', releasePointers);
  window.addEventListener('pointercancel', releasePointers);
  window.addEventListener('lostpointercapture', releasePointers);
  function pauseInput() {
    if (ui.modal==='theatre') theatre.pause();
    if (ui.screen === 'river') voyage.pause();
    if (ui.screen==='cutscene' && ui.cutscene && ui.cutscene.auto) {
      ui.cutscene.auto=false; ui.cutscene.hold=0; renderOverlay();
    }
    if (dragCard) { dragCard.active = true; releasePointers(); }
    stopMotion();
    if (partyTrain) partyTrain.onBlur();
  }
  function pauseGame() {
    pauseInput();
    // 敌方行动期间保留上一步完整战局，完成结算后自动更新。
    if (ui.screen === 'combat') { rememberBattle(); return; }
    if (ui.screen !== 'explore' || !lastSaved) return;
    try {
      if (bookStorage.getItem(STORAGE_KEY) === lastSaved) persist();
    } catch (e) {}
  }
  window.addEventListener('pagehide', pauseGame);
  window.addEventListener('blur', function () { pauseInput(); audio.suspend(true); });
  window.addEventListener('focus', function () { audio.suspend(false); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pauseGame();
    audio.suspend(document.hidden);
  });
  stage.addEventListener('mouseover', function (e) {
    var cb = e.target.closest('[data-slot]');
    if (cb && ui.screen === 'combat' && !ui.turnSheet && !cb.disabled) {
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
          var eRidC = list[i].route || list[i].lane || 'main';
          if (eRidC !== (S.routeId || 'main')) {
            var routeHint = routes.plan(S, { mapId: S.mapId, routeId: eRidC, x: list[i].x, label: list[i].label }, S.flags).next;
            toast(routeHint ? routeHint.text + '，再靠近' + list[i].label : '这里隔着一层，先找附近的楼梯。');
          } else if (Math.abs(list[i].x - S.x) <= 120) interactEntity(list[i]);
          else walkToward(list[i].x, { id: eid });
          return;
        }
      }
    }
    var btn = e.target.closest('[data-act]');
    if (btn) {
      if (btn.disabled) return;
      // 键盘或辅助技术触发的原生 click 没有指针点击次数。换掉入口节点前传递输入方式。
      handleAction(btn.getAttribute('data-act'), btn.getAttribute('data-k'), e.detail===0 && !e.pointerType);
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
          var rtTap = navV3.getCurrentRoute();
          var tPts = (rtTap && rtTap.groundPoints) || [[60, 780], [1800, 780]];
          var wxTap = Math.max(tPts[0][0] + 10, Math.min(tPts[tPts.length - 1][0] - 10, ui.screenToWorldX(tapX)));
          ui.walkAction = ui.walkTargetX = null;
          if (Math.abs(wxTap - S.x) > 16) { ui.walkTargetX = wxTap; audio.sfx('click'); }
        }
      }
    }
  });

  function enableFullDemo(openModalName) {
    if (previewMode || ui.screen !== 'cover') return;
    previewMode = true;
    var own = S;
    S = freshSave();
    S.tier = own.tier; S.mute = own.mute; S.reduceMotion = own.reduceMotion; S.textRate = own.textRate;
    resetSession();
    S.started = true; S.onboardingDone = true; S.prologueDone = true; S.signed = true;
    S.systems.worldMap = true; S.systems.equip = true; S.systems.gacha = true;
    S.unlockedZones = { hall: true, street: true, corridor: true, vault: true, bridge: true, bookbinder: true };
    var allZs = (DATA.mapV3 && DATA.mapV3.zones) || [];
    for (var az = 0; az < allZs.length; az++) S.mapDiscovery[allZs[az].id] = true;
    S.flags.night4_unlock = true;
    S.flags.night4_clear = true; navV3.setFlag('night4_clear', true);
    S.flags.spirePreview = true;
    S.flags.cabinetAligned = true;
    S.cabinetAligned = true;
    navV3.setFlag('night4_unlock', true);
    navV3.setFlag('cabinetAligned', true);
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

  function spireAscensionLimit() {
    return previewMode || S.flags.spirePreview ? 5 : S.spireMaxAscension;
  }

  function selectedSpireAscension() {
    return Math.max(0, Math.min(spireAscensionLimit(), Math.floor(ui.spireAscensionPick || 0)));
  }

  // 营地锻造的未答题和答错后的二选一属于本轮，主线锻造票据单独保留。
  function spireForgeState() {
    return Object.assign({}, S.wordForge, { activeSmithing: ui.spireCamp.session || null });
  }

  function updateSpireForge(state) {
    ui.spireCamp.session = state.activeSmithing;
    S.spireRun.pendingCamp = state.activeSmithing ? ui.spireCamp : null;
    state.activeSmithing = S.wordForge.activeSmithing;
    S.wordForge = state;
  }

  // 石碑只借用英语题库。选项、题面和结算都以本次奇遇的效果及背包容量为准。
  function spireRiddleRewards(run, eff, targets) {
    var parts = [];
    if (eff.grantSeal) parts.push(wordForge.getSchoolById(eff.grantSeal).seal_name_zh);
    if (eff.addCard) parts.push('「' + combat.getCard(eff.addCard).name + '」');
    if (targets) parts.push(targets.length ? '随机升级 ' + targets.length + ' 张牌' + (eff.addCard ? '，新牌也可抽中' : '') : '已无可升级的牌');
    if (eff.shardsDelta) parts.push(eff.shardsDelta + ' 星页残卷');
    if (eff.grantOil) {
      var oilName = combat.getOil(eff.grantOil).name;
      parts.push(run.oils.every(Boolean) ? '油槽已满，无法装入' + oilName : oilName);
    }
    return parts.join('、');
  }

  function startSpireRiddle(run, se, choiceIndex, savedQuestionId) {
    var choice = se.event.choices[choiceIndex];
    var cfg = choice && choice.effects && choice.effects.triggerEnglishRiddle;
    if (!cfg || !haggleSm2) return false;
    var nodeKey = run.runId + '_' + se.nodeId;
    var result = haggleSm2.startTabletRiddle(RIDDLE_ALIAS[cfg.riddleId] || cfg.riddleId, S.vocab, cfg.tier || S.tier, nodeKey, savedQuestionId);
    if (!result.ok) return false;
    se.riddleTicket = result.ticket;
    se.riddleQuestion = result.question;
    se.riddleEffects = cfg;
    se.riddleTargets = spireEngine.eventUpgradeTargets(run, choice);
    run.pendingRiddle = { nodeId: se.nodeId, choiceIndex: choiceIndex, questionId: result.question.id };
    return true;
  }

  // 纯升级空池不能收取资源。复合奖励仍可获得火漆、卡牌等，选择前说明实际收益。
  function spireUpgradeBlocked(eff, targets) {
    return !!eff.upgradeRandomCard && (!targets || (!targets.length && !eff.addCard && !eff.grantSeal));
  }

  function spireEventOffer(run, choice) {
    var req = choice.requires || {};
    var riddle = choice.effects && choice.effects.triggerEnglishRiddle;
    var eff = riddle ? riddle.onSuccess : choice.effects || {};
    var targets = spireEngine.eventUpgradeTargets(run, choice);
    var blocked = (req.minHp && run.hp < req.minHp) || (req.minShards && run.shards < req.minShards);
    var label = choice.label, tag = choice.riskTag || '抉择';
    if (riddle) {
      label = label.split('（答对获')[0] + '（答对可得 ' + spireRiddleRewards(run, eff, targets) + '）';
    } else if (targets && targets.length < eff.upgradeRandomCard) {
      tag = targets.length ? '仅余 ' + targets.length + ' 张可升级' : '已无可升级的牌';
      if (targets.length) label = label.replace(/随机升级\s*\d+\s*张/, '升级 ' + targets.length + ' 张');
      else if (eff.grantSeal) label = label.replace(/并随机升级\s*\d+\s*张牌/, '');
      else label = label.split('（')[0];
    }
    return { label: label, tag: tag, targets: targets, blocked: !!blocked || spireUpgradeBlocked(eff, targets) };
  }

  function spireUpgradeResult(run, targets) {
    if (!targets || !targets.length) return '';
    return '已升级' + targets.map(function (slot) {
      var card = run.deck[slot];
      var upgraded = combat.getCard(card.id, true, card.enchant);
      return '第 ' + (slot + 1) + ' 张「' + (upgraded ? upgraded.name : card.id) + '」';
    }).join('、') + '。';
  }

  // 入账时同步完成节点。结果页只负责展示，暂离、刷新或返回地图均不会再发奖。
  function settleSpireEvent(run, se, eff, targets) {
    if (spireUpgradeBlocked(eff, targets)) return false;
    var result = spireEngine.completeNode(run, se.nodeId, { victory: true });
    if (!result.ok) return false;
    run.pendingRiddle = null;
    applySpireEventEffects(run, eff, targets);
    return true;
  }

  function applySpireEventEffects(run, eff, targets) {
    if (!run || !eff) return;
    if (typeof eff.hpDelta === 'number' && eff.hpDelta !== 0) {
      run.hp = Math.max(1, Math.min(run.maxHp, run.hp + eff.hpDelta));
    }
    if (typeof eff.shardsDelta === 'number' && eff.shardsDelta !== 0) {
      run.shards = Math.max(0, run.shards + eff.shardsDelta);
    }
    if (eff.addCard && combat.getCard(eff.addCard)) {
      run.nextDeckUid = (run.nextDeckUid || 0) + 1;
      run.deck.push({ uid: 'sd_ev_' + run.nextDeckUid, id: eff.addCard, upgraded: false, enchant: null });
    }
    if (targets) targets.forEach(function (slot) { run.deck[slot].upgraded = true; });
    if (eff.grantOil && combat.getOil(eff.grantOil)) {
      for (var oi2 = 0; oi2 < 3; oi2++) {
        if (!run.oils[oi2]) { run.oils[oi2] = eff.grantOil; break; }
      }
    }
    if (eff.grantSeal && S.wordForge && S.wordForge.seals) {
      S.wordForge.seals[eff.grantSeal] = (S.wordForge.seals[eff.grantSeal] || 0) + 1;
    }
    if (eff.grantBlessing && combat.getBlessing(eff.grantBlessing)) {
      if (run.blessings.indexOf(eff.grantBlessing) < 0) run.blessings.push(eff.grantBlessing);
    }
  }

  function handleAction(act, k, keyboard) {
    audio.unlock();
    if (ui.modal==='theatre') { if(act==='shadow') theatre.action(k,keyboard); return; }
    if (act==='shadowOpen') { enterTheatre(k,keyboard); return; }
    if (ui.modal==='outfit') { if(act==='outfit') outfitAction(k); return; }
    if (act==='openOutfit' && (ui.modal==='gacha' || ui.screen==='river' || ui.modal==='party')) { openOutfit(k); return; }
    if (ui.screen === 'river') { if (act === 'river') voyage.action(k); return; }
    if (act === 'riverOpen') { enterRiver(undefined,k==='resume'); return; }
    if (act === 'riverReader' && ui.modal==='borrowers' && S.borrowersFound[k]) {
      enterRiver(window.RiverLending.indexFor(k)); return;
    }
    if (ui.modal==='transcript' && act!=='closeModal' && act!=='skipCutscene') return;
    if (act === 'startGame' || act === 'openCoverSpire') {
      if (readBlocked) { ui.modal = 'files'; renderModal(); return; }
      if (ui.screen !== 'cover') return;
      audio.sfx('open');
      if (act === 'openCoverSpire') {
        ui.spireFromCover = true;
        ui.spireRolePick = S.hero;
        ui.spireView = 'map'; ui.modal = 'spire';
        var queuedFight = spireBookmark(S.spireRun);
        if (queuedFight && spireEngine.getReachableNodeIds(S.spireRun).indexOf(queuedFight.nodeId) !== -1) {
          return handleAction('spireNode', queuedFight.nodeId);
        }
        renderModal(); return;
      }
      ui.spireFromCover = false;
      if (!S.onboardingDone) return startNewPlayerOnboarding();
      if (S.unfinishedLetter) return openNightLetter(S.unfinishedLetter.n);
      if (S.formerCleared && !S.hiddenEndingDone && allLeavesHome()) return checkHiddenEndingReunion();
      return travelTo(S.mapId || 'street_west', typeof S.x === 'number' ? S.x : (S.spawnId || null), { routeId: S.routeId || 'main', dir: S.dir });
    }
    if (act === 'riverPreview' && ui.screen==='cover' && !previewMode) {
      enableFullDemo(''); enterRiver(undefined,false,true);
      toast('试读夜航 · 退出书局时回到原书签。',3200); return;
    }
    if (act === 'fullPreviewStart') { enableFullDemo(''); toast('自由体验中 · 回到扉页即结束，不会写入书签。', 3400); return; }
    if (act === 'switchFile') { selectBookmark(Number(k)); return; }
    if (act==='copyAsk' || act==='copyHere') {
      var destSlot=Number(k), ask=act==='copyAsk';
      if (ui.screen!=='cover' || readBlocked || previewMode || ui.modal!==(ask?'files':'copyFile') ||
          !lastSaved || [0,1,2].indexOf(destSlot)<0 || destSlot===activeSlot || (!ask && destSlot!==ui.copyTo)) return;
      try {
        var destKey=slotKey(destSlot);
        if (bookStorage.getItem(STORAGE_KEY)!==lastSaved || bookStorage.getItem(destKey)!==null) {
          ui.modal='files';renderModal();toast('书签刚刚有变动，已保留两份原档。请重新选用。',3800);return;
        }
        if (ask) {ui.copyTo=destSlot;ui.modal='copyFile';audio.sfx('turn');renderModal();return;}
        // 原样誊写上次保存的完整快照，当前页不切换，之后各自前进。
        bookStorage.setItem(destKey,lastSaved);
      } catch (e) {
        ui.modal='files';renderModal();toast('没能誊写这份档案，原书签还在。',3500);return;
      }
      ui.copyTo=-1;ui.modal='files';audio.sfx('stamp');renderModal();
      toast('誊本已放好。你仍在用原来的书签。',3100);return;
    }
    if (act === 'eraseFile') {
      if (ui.modal !== 'erase' || ui.screen !== 'cover' || Number(k) !== activeSlot || previewMode || readBlocked) return;
      try {
        if (bookStorage.getItem(STORAGE_KEY) !== lastSaved) { toast('书签刚刚更新，请重新选用再管理。'); return; }
        bookStorage.removeItem(STORAGE_KEY);
      } catch (e) { toast('本机无法更新这枚书签。'); return; }
      selectBookmark(activeSlot); audio.sfx('turn'); return;
    }
    if (act === 'textRate' || act === 'toggleMotion' || act === 'toggleGuidance') {
      if (act === 'textRate') S.textRate = Number(k);
      else if (act === 'toggleMotion') S.reduceMotion = !S.reduceMotion;
      else S.showGuidance = !S.showGuidance;
      persist(); audio.sfx('click'); renderAll(); return;
    }
    if (act === 'lastPage' && window.PierPage.valid(S.flags.lastPage)) {
      ui.modal='lastPage'; audio.sfx('turn'); renderModal(); return;
    }
    if (act === 'morningPage' && (ui.modal === 'lastPage' || ui.modal === 'morning') && window.PierPage.valid(S.flags.lastPage)) {
      var pageIndex=Number(k);
      if (!Number.isInteger(pageIndex) || pageIndex<0 || pageIndex>=window.PierPage.count(S)) return;
      ui.morningIndex=pageIndex; ui.modal='morning'; audio.sfx('turn'); renderModal(); return;
    }
    if (act === 'morningEnd' && ui.modal === 'morning') {
      ui.modal=''; audio.sfx('turn'); renderAll(); return;
    }
    if (act === 'pagePick' && ui.modal === 'lastPage' && !S.flags.lastPage && window.PierPage.valid(k)) {
      ui.pagePick=k; audio.sfx('turn'); renderModal(); return;
    }
    if (act === 'pageSign' && ui.modal === 'lastPage' && ui.screen === 'explore' && window.PierPage.allowed(S)
        && !S.flags.lastPage && window.PierPage.valid(k) && ui.pagePick === k) {
      S.flags.lastPage = k; S.timeOfDay = 'dawn'; S.tracking = ''; S.systems.gacha = true;
      var haveScroll = S.ownedGachaCards.indexOf('eighth_pier_scroll') >= 0;
      if (!haveScroll) S.ownedGachaCards.push('eighth_pier_scroll');
      else S.shards += 100;
      deckCase.reconcile(S,DATA,normalizeCardInst);
      persist(); audio.sfx('legendary'); ui.entities=buildZoneEntities(); renderAll();
      toast(haveScroll ? '已落款 · 同名绘卷化作 100 星页残卷。' : '已落款 ·「第八码头绘卷」已收入牌匣。',3900);
      return;
    }
    if (act === 'openLastDeck' && ui.modal === 'lastPage' && window.PierPage.valid(S.flags.lastPage)) {
      return openDeckCase(S.hero,'eighth_pier_scroll');
    }
    if (act === 'howToPlay') { browseOpening(); return; }
    if (act === 'viewReceipt' && S.signed) { ui.modal = 'receipt'; audio.sfx('turn'); renderModal(); return; }
    if (act === 'stampReceipt' && ui.modal === 'receipt' && !S.signed) {
      signAs(S.hero);
      return;
    }
    if (act==='firstRoute' && ui.screen==='explore' && ui.modal==='receipt' && S.signed && !S.cartChoice) {
      if (k!=='cart' && k!=='stall') return;
      var errand=window.FogShadowBooth.mail(S,0).q;
      if (k==='stall' && errand.done) return;
      S.tracking=k==='cart'?'':errand.id;
      S.showGuidance=true;ui.journalTab='trail';ui.entities=buildZoneEntities();
      persist();audio.sfx('turn');
      var nextStop=nearestStop(goalForSave());
      if(k==='cart' && nextStop) { travelTo(nextStop,nextStop+'__hub');return; }
      if(goalForSave().mapId===S.mapId){followLamp();return;}
      ui.modal='quest';renderAll();return;
    }
    if (act === 'cartPick' && ui.modal === 'cart' && !S.cartChoice) {
      ui.cartPick = k; audio.sfx('turn'); renderModal(); return;
    }
    if (act === 'cartSend' && ui.modal === 'cart' && !S.cartChoice && (k === 'whale' || k === 'book')) {
      S.cartChoice = k; S.cartWard = k === 'book'; ui.modal = '';
      persist(); audio.sfx('stamp'); ui.entities = buildZoneEntities();
      if (S.cartWard) {
        openDialogue([{ speaker: '还书车的铃铛', face: '', text: '叮。叮。铜轨把响声送到很远的地方。你衣袋里的存根忽然暖了起来。\n下一场街巷或长廊战斗开始时，护盾 +12。' }]);
      } else {
        openDialogue([{ speaker: '小鲸的尾巴', face: '', text: '纸鲸落在压板正中。身后传来落闸的声音，前方的阅览桌亮了起来。' }], null,
          function () { travelTo('corridor_deep', 320); });
      }
      return;
    }
    if (act === 'songNote' && readingMusic()) {
      if (ui.songTrack) setSongPlaying(false);
      song.play(S, k, audio, modalEl); return;
    }
    if (act === 'songPlay' && readingMusic()) { setSongPlaying(!ui.songTrack); return; }
    if (act === 'songUnmute' && readingMusic()) {
      S.mute = false; audio.setMute(false); persist(); setSongPlaying(false); renderModal(); return;
    }
    if (act === 'songCover' && readingMusic() && song.count(S) === 7) {
      S.flags.songCover = !S.flags.songCover; persist(); setSongPlaying(false); renderModal(); return;
    }
    if (act === 'songTrack' && readingMusic() && song.target(S,k)) {
      S.tracking = k; S.showGuidance = true; ui.journalTab = 'trail'; ui.entities = buildZoneEntities();
      persist(); audio.sfx('turn'); renderAll(); return;
    }
    if (act === 'journalTab' || act === 'borrowerBack' || act === 'clearTracking') {
      ui.songTrack = null;
      if (act === 'clearTracking') { S.tracking = ''; persist(); ui.entities = buildZoneEntities(); }
      ui.journalTab = act === 'journalTab' ? k : 'trail';
      ui.modal = 'quest'; audio.sfx('turn'); renderAll(); return;
    }
    if (act === 'openBorrowerBook' || act === 'borrowerPage') {
      if (k && BORROWER_BY_ANCHOR[k]) ui.borrowerPage = k;
      ui.modal = 'borrowers'; audio.sfx('turn'); renderModal(); return;
    }
    if (act === 'borrowerTrack' || act === 'traceErrand') {
      S.tracking = k; S.showGuidance = true; ui.journalTab = 'trail'; ui.modal = 'quest';
      ui.entities = buildZoneEntities(); persist(); audio.sfx('stamp'); renderAll(); return;
    }
    if (act === 'journalTravel') {
      var dest = nearestStop(goalForSave());
      if (dest) travelTo(dest, dest + '__hub');
      return;
    }
    if (act === 'followLamp') { followLamp(); return; }
    if (act === 'readLetter' && ui.modal==='quest' && readings.unlocked(S,Number(k))) {
      var nightIndex=Number(k);
      ui.reading=readings.build(nightIndex,S.flags['readTier'+nightIndex] || S.tier);
      if (!ui.reading) return;
      ui.showTranslation=false; ui.modal='reading'; audio.sfx('turn'); renderModal(); return;
    }
    if (ui.modal==='reading' && ui.reading) {
      if (act==='readBack') return closePanel();
      if (act==='readTier') ui.reading=readings.build(ui.reading.n,k) || ui.reading;
      if (act==='readTranslate') ui.showTranslation=!ui.showTranslation;
      if (act==='readAgain') return openExam('slip',{reading:readings.build(ui.reading.n,ui.reading.tier)});
      audio.sfx('turn'); renderModal(); return;
    }
    if (act === 'replayScene') {
      var memory = stories.library(S, DATA).filter(function (m) { return m.id === k && m.ready; })[0];
      if (!memory) return;
      return openCutscene('回忆 · ' + memory.title, memory.shots(), function () {
        ui.screen = 'explore'; ui.modal = 'quest'; ui.journalTab = 'memories'; renderAll();
      });
    }
    if (act === 'pickChar' && ui.screen==='char_select' && ROLES.indexOf(k)>=0) {
      ui.charPick=k; audio.sfx('click'); renderOverlay(); return;
    }
    if (act === 'showRoster' && ui.screen==='char_select') {
      ui.showBio=!ui.showBio; audio.sfx('turn'); renderOverlay(); return;
    }
    if (act === 'leaveRoster' && ui.screen==='char_select') {
      ui.screen='cover'; ui.charPick=S.hero; ui.voices=[]; audio.sfx('turn'); renderAll(); return;
    }
    if (act === 'confirmChar') return confirmKeeper();
    if (act === 'guideIndex' && ui.screen === 'handbook' && PROG.onboarding_handbook[Number(k)]) {
      ui.guidePage = Number(k); audio.sfx('turn'); renderOverlay(); return;
    }
    if (act === 'nextGuide') { ui.guidePage = Math.min(PROG.onboarding_handbook.length - 1, ui.guidePage + 1); audio.sfx('turn'); renderOverlay(); return; }
    if (act === 'prevGuide') { ui.guidePage = Math.max(0, ui.guidePage - 1); audio.sfx('turn'); renderOverlay(); return; }
    if (act === 'finishGuide') return endHandbook();

    if (act === 'setTier') { S.tier = k; persist(); toast('已切换英语难度：' + k); renderAll(); return; }
    if (act === 'cycleTime') { S.timeOfDay = S.timeOfDay === 'night' ? 'dawn' : (S.timeOfDay === 'dawn' ? 'day' : 'night'); persist(); renderHud(); return; }
    if (act === 'openModal') {
      if (k === 'map' && !S.systems.worldMap) { toast('去旧书摊签下续借条，摊主就会借你航图。'); return; }
      if (k === 'quest') ui.journalTab = 'trail';
      if (k === 'spire') { ui.spireRolePick = S.hero; ui.spireFromCover = false; }
      if (k === 'gacha' && ui.gachaTab === 'deck') ui.caseState=deckCase.create(S,S.hero);
      stopMotion(); toastEl.classList.remove('on'); unlockEl.classList.remove('on'); hideAreaBanner(); ui.modal = k; audio.sfx('click'); renderModal(); return; }
    if (act === 'closeModal') { closePanel(); return; }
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
      var g = GEAR_MAP[k]; if (!g || S.ownedGear.indexOf(k) < 0) return;
      var oldMax = computeTotalStats().maxHp;
      S.equippedGear[g.slot] = g.id;
      var newMax = computeTotalStats().maxHp;
      S.hp = Math.max(1, Math.min(newMax, S.hp + Math.max(0, newMax - oldMax)));
      audio.sfx('equip'); persist(); toast('已穿戴「' + g.name + '」'); renderAll(); return;
    }
    if (act === 'forgeGear') {
      var fg = GEAR_MAP[k]; if (!fg || fg.reward_only || S.ownedGear.indexOf(k) >= 0) return;
      var cost = { common: 60, rare: 160, epic: 300, legendary: 500 }[fg.rarity] || 200;
      if (S.shards < cost) { toast('星页残卷不足（需 ✦' + cost + '）'); return; }
      var priorCap = computeTotalStats().maxHp;
      S.shards -= cost; S.ownedGear.push(fg.id); S.equippedGear[fg.slot] = fg.id;
      var cap = computeTotalStats().maxHp;
      S.hp = Math.max(1,Math.min(cap,S.hp + Math.max(0,cap-priorCap)));
      audio.sfx('win'); persist(); toast('工坊锻造成功并穿戴「' + fg.name + '」！'); renderAll(); return;
    }

    // === 抽卡、开匣翻牌、编组、升+ 与真言火漆印附魔 ===
    if (act === 'letters' && (ui.modal === 'quest' || ui.modal === 'gacha')) {
      ui.letterReturn = ui.modal;
      ui.letterRole = letters.first(S); ui.letterPhase = 'first'; ui.modal = 'letters';
      audio.sfx('turn'); renderModal(); return;
    }
    if (ui.modal === 'letters') {
      if (act === 'letterBack') return closePanel();
      if (act === 'letterRole' && letters.roles.indexOf(k)>=0) { ui.letterRole=k; ui.letterPhase='first'; }
      if (act === 'letterFirst') ui.letterPhase='first';
      if (act === 'letterDeck') {
        var heard = letters.entry(S,ui.letterRole);
        if (heard.picked) return openDeckCase(ui.letterRole,ui.letterPhase==='reply' ? heard.other.card : heard.picked.card);
      }
      if (act === 'letterPick') {
        var giftId=letters.listen(S,ui.letterRole,k);
        ui.letterPhase=k==='reply'?'reply':'first';
        if (giftId) {
          deckCase.reconcile(S,DATA,normalizeCardInst); persist();
          audio.sfx('chime'); renderModal(); return;
        }
      }
      audio.sfx('turn'); renderModal(); return;
    }
    if (act === 'gachaTab') {
      if (k === 'deck') {
        var freshCard = ui.gachaResults.filter(function(r){return r.isNew;})[0];
        return openDeckCase(S.hero,freshCard && freshCard.id);
      }
      ui.gachaTab='pull'; ui.gachaStageOpen=false; ui.caseState=null; renderModal(); return;
    }
    if (act && act.indexOf('case')===0) return deckAction(act,k);
    if (act === 'pullGacha' && ui.modal === 'gacha' && (k === '1' || k === '5')) { doGachaPull(Number(k)); return; }
    if (act === 'revealGachaCard') {
      var gi = Number(k);
      if (gi >= 0 && gi < ui.gachaResults.length && !ui.gachaRevealed[gi]) {
        ui.gachaRevealed[gi] = true;
        var gItem = ui.gachaResults[gi];
        audio.sfx((gItem && (gItem.rarity === 'legendary' || gItem.rarity === 'epic')) ? 'win' : 'turn');
        renderModal();
      }
      return;
    }
    if (act === 'revealAllGacha') {
      var hasHigh = false;
      for (var riG = 0; riG < ui.gachaResults.length; riG++) {
        ui.gachaRevealed[riG] = true;
        if (ui.gachaResults[riG] && (ui.gachaResults[riG].rarity === 'legendary' || ui.gachaResults[riG].rarity === 'epic')) hasHigh = true;
      }
      audio.sfx(hasHigh ? 'win' : 'chime');
      renderModal(); return;
    }
    if (act === 'closeGachaStage') { ui.gachaStageOpen = false; audio.sfx('click'); renderModal(); return; }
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
    if (act === 'transcript' && ui.voices.length && ((ui.modal==='quest' && ui.screen==='explore') ||
        (!ui.modal && (ui.screen==='cutscene' && ui.cutscene || ui.screen==='dialogue' && ui.dialogue)))) {
      if (ui.screen==='cutscene') {
        ui.cutscene.auto=false; ui.cutscene.hold=0; renderOverlay();
      }
      ui.modal='transcript'; audio.sfx('turn'); renderModal(); return;
    }
    if (act === 'autoScene' && !ui.modal && ui.screen==='cutscene' && ui.cutscene) {
      ui.cutscene.auto=!ui.cutscene.auto; ui.cutscene.hold=0;
      audio.sfx('click'); renderOverlay(); return;
    }
    if ((act === 'nextCutscene' || act === 'skipCutscene') && ui.screen==='cutscene' && ui.cutscene) {
      if (ui.modal && (ui.modal!=='transcript' || act!=='skipCutscene')) return;
      var cs = ui.cutscene, sh = cs.shots[cs.shotIdx], ln = sh.lines[cs.lineIdx];
      cs.hold=0;
      if (act==='nextCutscene') {
        if (cs.typed < ln.text.length) { cs.typed = ln.text.length; renderOverlay(); return; }
        audio.sfx('turn');
        if (cs.lineIdx < sh.lines.length - 1) { cs.lineIdx++; cs.typed = 0; renderOverlay(); return; }
        if (cs.shotIdx < cs.shots.length - 1) { cs.shotIdx++; cs.lineIdx = 0; cs.typed = 0; cs.shotAge = 0; audio.setMode(soundtrack()); renderOverlay(); return; }
      }
      var done = cs.onFinish;
      ui.cutscene=null; ui.modal='';
      if (done) done();
      if (ui.screen === 'cutscene' && !ui.cutscene) { ui.screen = 'explore'; renderAll(); }
      return;
    }
    if (act === 'nextDialogue' && ui.screen==='dialogue' && ui.dialogue && !ui.modal) {
      audio.sfx('click');
      if (ui.dialogue.idx < ui.dialogue.lines.length - 1) { ui.dialogue.idx++; renderOverlay(); return; }
      if (ui.dialogue.choices && ui.dialogue.choices.length) return;
      var cb = ui.dialogue.onDone;
      ui.dialogue = null; ui.screen = 'explore';
      if (cb) cb();
      if (ui.screen === 'explore' && !ui.dialogue) renderAll();
      return;
    }
    if (act === 'dlgChoice' && ui.screen==='dialogue' && ui.dialogue && !ui.modal) {
      if (!ui.dialogue.choices || ui.dialogue.idx !== ui.dialogue.lines.length-1) return;
      var ch = ui.dialogue.choices[Number(k)];
      if (!ch) return;
      room.add(ui.voices,'你的选择',ch.label,true);
      ui.dialogue = null;
      if (ch.act) ch.act(keyboard);
      if (ui.screen === 'dialogue' && !ui.dialogue) { ui.screen = 'explore'; renderAll(); }
      return;
    }

    // === v1.1 深度战斗交互（含状态词条浮窗 + 换阵立绘闪切 VC） ===
    if (ui.screen==='combat' && ui.turnSheet==='draft') {
      if(act==='draft')editDraft(k);
      return;
    }
    if (ui.screen==='combat' && act==='startDraft') {showDraft(k);return;}
    if (ui.screen==='combat' && ui.turnSheet==='overview' && (act==='setCoach'||act==='discardDraft')) {
      if(act==='setCoach'){S.flags.fightCoach=!drafts.liveCoach(S,ui.battleContext);persist();}
      else ui.writtenPlay=null;
      audio.sfx('turn');renderOverlay();return;
    }
    if (act === 'closeTurnNotes' && ui.turnSheet) {
      ui.turnSheet = ui.turnSheet==='inspect' && ui.cardView && ui.cardView.origin ? 'overview' : '';
      ui.cardView = null; ui.hoverSlot = -1; audio.sfx('turn'); renderOverlay(); return;
    }
    if (act==='inspectCard' && ui.screen==='combat' && ui.battle && !ui.enemyActing &&
        !ui.battle.result && !ui.battle.pendingScry && (!ui.turnSheet || ui.turnSheet==='overview')) {
      var chosenSlot=Number(k);
      if (!Number.isInteger(chosenSlot) || !ui.battle.hand[chosenSlot]) return;
      ui.cardView={slot:chosenSlot,target:ui.targetIdx,origin:ui.turnSheet==='overview'};
      ui.turnSheet='inspect'; ui.statusTooltip=null; ui.deckPeekOpen=false; ui.hoverSlot=-1;
      world.setBattleHover(-1); audio.sfx('turn'); renderOverlay(); return;
    }
    if (ui.turnSheet==='inspect' && ui.cardView && ui.screen==='combat' && ui.battle) {
      var detail=ui.cardView, handSize=ui.battle.hand.length;
      if (act==='pageCard' && handSize && (k==='1'||k==='-1')) {
        detail.slot=(detail.slot+Number(k)+handSize)%handSize;
        audio.sfx('turn'); renderOverlay(); return;
      }
      if (act==='aimCard') {
        var newAim=ui.battle.enemies[Number(k)];
        if (newAim && newAim.alive) { detail.target=newAim.index; audio.sfx('click'); renderOverlay(); }
        return;
      }
      if (act==='playInspected' && !ui.enemyActing && !ui.battle.pendingScry && !ui.battle.result) {
        var readyCard=combat.previewPlay(ui.battle,detail.slot,detail.target);
        if (!readyCard || !readyCard.canAfford) return;
        if (readyCard.targetMode==='enemy') ui.targetIdx=readyCard.targetIndex;
        ui.turnSheet=''; ui.cardView=null;
        return handleAction('playCard', String(detail.slot));
      }
      return;
    }
    if (act === 'notesTarget' && ui.turnSheet === 'overview' && ui.battle) {
      var subject = ui.battle.enemies[Number(k)];
      if (subject && subject.alive) { ui.targetIdx = subject.index; audio.sfx('click'); renderOverlay(); }
      return;
    }
    if (act === 'turnNotes' && ui.screen === 'combat' && ui.battle && !ui.battle.result && !ui.enemyActing && !ui.battle.pendingScry) {
      if (!S.flags.turnNotesSeen) { S.flags.turnNotesSeen = true; persist(); }
      ui.statusTooltip = null; ui.deckPeekOpen = false; ui.turnSheet = 'overview'; ui.hoverSlot = -1;
      world.setBattleHover(-1); audio.sfx('turn'); renderOverlay(); return;
    }
    if (ui.screen === 'combat' && ui.turnSheet && act !== 'keepAndEnd') return;
    if (ui.screen === 'combat' && ui.pendingBlessings && act !== 'pickBlessing' && act !== 'skipBlessing') return;
    if (act === 'showStatusTip' && ui.battle) {
      var spT = String(k || '').split('|');
      var stId = spT[0] || 'strength';
      var stVal = Number(spT[1] || 1);
      var stSrc = spT[2] || '';
      if (ui.statusTooltip && ui.statusTooltip.id === stId && ((ui.statusTooltip.extra && ui.statusTooltip.extra.source) || '') === stSrc) {
        ui.statusTooltip = null;
      } else {
        ui.statusTooltip = { id: stId, stacks: isNaN(stVal) ? 1 : stVal, extra: stSrc ? { source: stSrc } : null };
      }
      audio.sfx('click');
      renderOverlay();
      return;
    }
    if (act === 'closeStatusTooltip' && ui.battle) {
      ui.statusTooltip = null;
      audio.sfx('click');
      renderOverlay();
      return;
    }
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
        ui.statusTooltip = null;
        var toRole = vcRes.toRole;
        var vcDef = DATA.combat.roles[toRole] && DATA.combat.roles[toRole].valor_chant ? DATA.combat.roles[toRole].valor_chant : { name: '换阵战吼', desc: '' };
        var pImg = toRole === 'lantern' ? imgs.expr_keeper : imgs.expr_friends;
        var pShift = toRole === 'painter'
          ? 'position:absolute;left:0;top:0;width:200%;height:200%;max-width:none;object-fit:cover;transform:translate3d(0,-50%,0)'
          : 'position:absolute;left:0;top:0;width:200%;height:200%;max-width:none;object-fit:cover;transform:translate3d(0,0,0)';
        clearTimeout(ui.vcCutinTimer);
        ui.vcCutin = {
          roleId: toRole,
          name: vcDef.name,
          desc: vcDef.desc,
          portraitSrc: pImg ? pImg.src : '',
          shiftStyle: pShift
        };
        ui.vcCutinTimer = setTimeout(function () {
          ui.vcCutin = null;
          if (ui.screen === 'combat') renderOverlay();
        }, 1150);
        world.triggerBattleEvents(vcRes.events, { roleId: toRole, enemyCount: ui.battle.enemies.length });
        audio.sfx('vc_horn');
        renderOverlay();
      }
      return;
    }
    if (act === 'useOil' && ui.battle && !ui.enemyActing) {
      var oRes = combat.useOil(ui.battle, Number(k), ui.targetIdx);
      if (oRes) {
        var oilSpireRun = ui.battleContext && ui.battleContext.spireNodeId && S.spireRun;
        if (oilSpireRun) oilSpireRun.oils = ui.battle.oils.slice();
        else if (!ui.battleContext.voyage) S.oils = ui.battle.oils.slice();
        if (!ui.battleContext.voyage) persist();
        world.triggerBattleEvents(oRes.events, { roleId: ui.battle.roleId, enemyCount: ui.battle.enemies.length });
        audio.sfx('potion_drink');
        if (ui.battle.result === 'win') { recordBattleWinOnce(); setTimeout(function () { audio.sfx('win'); }, 240); }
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
        if (ui.battle.result === 'win') { recordBattleWinOnce(); setTimeout(function () { audio.sfx('win'); }, 280); }
        renderOverlay();
      }
      return;
    }
    if (act === 'playCard' && ui.screen==='combat' && ui.battle && !ui.battle.result && !ui.enemyActing && !ui.battle.pendingScry) {
      ui.deckPeekOpen = false;
      ui.statusTooltip = null;
      var slotIdx = Number(k), cardEl = overlayEl.querySelector('[data-slot="' + slotIdx + '"]'), fromPt = cardStageCenter(cardEl);
      var res = combat.playCard(ui.battle, slotIdx, ui.targetIdx, { interactiveScry: true });
      if (res) {
        ui.scryDiscard = {};
        world.setBattleHover(-1);
        world.triggerBattleEvents(res.events, { roleId: ui.battle.roleId, enemyCount: ui.battle.enemies.length, cardX: fromPt.x, cardY: fromPt.y });
        if (res.crit || res.broke) audio.sfx('crit');
        else if (res.finalDmg > 0) audio.sfx('slash');
        else audio.sfx('guard');
        if (ui.battle.result === 'win') { recordBattleWinOnce(); setTimeout(function () { audio.sfx('win'); }, 260); }
        ui.hoverSlot = -1;
        renderOverlay();
      }
      return;
    }
    if ((act === 'endTurn' || act === 'keepAndEnd') && ui.screen === 'combat' && ui.battle &&
        !ui.battle.result && !ui.enemyActing && !ui.battle.pendingScry) {
      var turnBattle = ui.battle, keepSlot = -1;
      if (act === 'keepAndEnd') {
        if (ui.turnSheet !== 'keep' || !notes.canSave(turnBattle)) return;
        keepSlot = Number(k);
        if (!Number.isInteger(keepSlot) || keepSlot < -1 || keepSlot >= turnBattle.hand.length) return;
      } else if (notes.canSave(turnBattle)) {
        ui.turnSheet = 'keep'; ui.hoverSlot = -1; ui.deckPeekOpen = false; ui.statusTooltip = null;
        world.setBattleHover(-1); audio.sfx('turn'); renderOverlay(); return;
      }
      ui.turnSheet = ''; ui.enemyActing = true; ui.hoverSlot = -1; ui.statusTooltip = null;
      world.setBattleHover(-1);
      world.triggerEnemyWindup();
      renderOverlay();
      setTimeout(function () {
        if (ui.screen !== 'combat' || ui.battle !== turnBattle) return;
        var er = combat.endTurn(turnBattle, keepSlot);
        if (er) {
          world.triggerBattleEvents(er.events, { roleId: ui.battle.roleId, enemyCount: ui.battle.enemies.length });
          if (er.doomExecutions && er.doomExecutions.length) audio.sfx('doom_execute');
          else audio.sfx(er.totalHurt > 0 ? 'hurt' : 'block_hit');
        }
        if (ui.battle.result === 'win') { recordBattleWinOnce(); setTimeout(function () { audio.sfx('win'); }, 220); }
        if (ui.battle.result === 'lose') audio.sfx('fail');
        ui.enemyActing = false;
        ui.battleDealAnim = !ui.battle.result;
        renderOverlay();
      }, 170);
      return;
    }
    if (act === 'battleWinContinue' && ui.screen === 'combat' && ui.battle && ui.battle.result === 'win' &&
        ui.battleContext && !ui.battleContext.settled && !ui.pendingBlessings) {
      recordBattleWinOnce();
      if (!ui.battleContext.spireNodeId && ui.battleContext.isBoss) {
        var offers = combat.offerAncientBlessings(Date.now() & 0xffff, S.ancientBlessings);
        if (offers && offers.length) { ui.pendingBlessings = offers; renderOverlay(); return; }
      }
      bankBattleWin(); return;
    }
    if ((act === 'pickBlessing' || act === 'skipBlessing') && ui.screen === 'combat' &&
        ui.battle && ui.battle.result === 'win' && ui.battleContext && !ui.battleContext.settled && ui.pendingBlessings) {
      if (act === 'pickBlessing') {
        var available = ui.pendingBlessings.some(function (bl) { return bl.id === k; });
        if (!available || !combat.applyAncientBlessing(S,k)) return;
        toast('已缔结古籍圣物「' + combat.getBlessing(k).name + '」',3000);
      }
      bankBattleWin(); return;
    }
    if (act === 'battleRetry' && ui.screen === 'combat' && ui.battle && ui.battle.result === 'lose') {
      if (ui.battleContext.voyage && S.river.trip) {
        S.river.trip.fight = null;
        openBattle(ui.battle.encounterId, {voyage:true, tempCards:[]});
        return;
      }
      if (ui.battleContext && ui.battleContext.spireNodeId && S.spireRun) {
        if (Array.isArray(ui.battle.oils)) S.spireRun.oils = ui.battle.oils.slice();
        delete S.spireRun.battleBookmark;
        S.spireRun.hp = Math.max(Math.round(S.spireRun.maxHp * 0.5), S.spireRun.hp);
        persist();
        openBattle(ui.battle.encounterId, ui.battleContext);
        return;
      }
      S.hp = computeTotalStats().maxHp; openBattle(ui.battle.encounterId, ui.battleContext); return;
    }
    if (act === 'battleRetreat' && ui.screen === 'combat' && ui.battle && !ui.enemyActing && ui.battle.result !== 'win') {
      if (ui.battleContext.voyage) { leaveRiverBattle(ui.battle.result==='lose'?'retreat':'suspend'); return; }
      ui.trialWaveIdx = -1; ui.turnSheet = '';
      var wasSpireR = ui.battleContext && ui.battleContext.spireNodeId && S.spireRun;
      var wasRoam = ui.battleContext && ui.battleContext.roamingId;
      if (wasSpireR && ui.battle && Array.isArray(ui.battle.oils)) {
        wasSpireR.oils = ui.battle.oils.slice();
        if (ui.battle.result === 'lose') delete wasSpireR.battleBookmark;
        else rememberBattle();
        persist();
      }
      ui.battle = null; ui.battleContext = null; ui.pendingBlessings = null; ui.statusTooltip = null; ui.vcCutin = null; ui.screen = 'explore';
      if (wasSpireR) {
        ui.modal = 'spire'; ui.spireView = 'map';
      } else if (wasRoam) {
        ui.roamCooldown = 2.4;
        if (ecology) ecology.resume(wasRoam);
        navV3.setPosition(S.routeId, S.x - S.dir * 72, -S.dir);
        S.x = navV3.state().x; S.dir = navV3.state().dir;
      }
      audio.setMode(world.getZone(S.zone).music);
      renderAll(); return;
    }

    // === 书卷 / 解谜 / 单词本 ===
    if (act === 'pauseLetter' && ui.screen==='exam' && ui.exam && ui.exam.canPause && S.unfinishedLetter) {
      ui.exam=null; stopMotion(); persist(); ui.screen='cover'; ui.modal=''; audio.sfx('turn'); renderAll(); return;
    }
    if (act === 'readHint' && ui.exam && ui.exam.reading && !ui.exam.checked) {
      ui.exam.hint=!ui.exam.hint; audio.sfx('turn'); renderOverlay(); return;
    }
    if (act === 'examPick' && ui.exam && !ui.exam.checked) {
      var question=ui.exam.reading ? ui.exam.reading.rows[ui.exam.idx] : Q_MAP[ui.exam.qids[ui.exam.idx]];
      if (!question.options[Number(k)]) return;
      ui.exam.sel=Number(k); audio.sfx('click'); renderOverlay(); return;
    }
    if (act === 'examConfirm' && ui.exam && !ui.exam.checked && ui.exam.sel >= 0) {
      var q = ui.exam.reading ? ui.exam.reading.rows[ui.exam.idx] : Q_MAP[ui.exam.qids[ui.exam.idx]];
      var ok = ui.exam.sel === q.answer_index;
      ui.exam.checked = true; if (ok) ui.exam.rightCount++;
      if (ui.exam.mode==='main' && ui.exam.reading && S.unfinishedLetter) {
        S.unfinishedLetter.answers[ui.exam.idx]=q.options[ui.exam.sel];
      }
      recordVocabAnswer(q.id, ok); audio.sfx(ok ? 'right' : 'wrong'); renderOverlay(); return;
    }
    if (act === 'examNext' && ui.exam && ui.exam.checked) {
      ui.exam.hint=false;
      if (ui.exam.idx < ui.exam.qids.length - 1) {
        ui.exam.idx++; ui.exam.sel=-1; ui.exam.checked=false;
        if (ui.exam.mode==='main' && ui.exam.reading && S.unfinishedLetter) {
          S.unfinishedLetter.idx=ui.exam.idx; persist();
        }
        audio.sfx('turn'); renderOverlay(); return;
      }
      if (ui.exam.reading) {
        var completedPage = ui.exam.reading;
        S.flags['readTier'+completedPage.n]=completedPage.tier;
        persist();
        if (ui.exam.mode==='slip') {
          ui.reading=completedPage; ui.exam=null; ui.screen='explore'; ui.modal='reading';
          ui.showTranslation=true; audio.sfx('turn'); renderAll(); return;
        }
      }
      var rc = ui.exam.rightCount, tot = ui.exam.qids.length, fn = ui.exam.onFinish, md = ui.exam.mode; ui.exam = null;
      if (fn) fn(rc, tot); else { ui.screen = 'explore'; if (md === 'review') ui.modal = 'vocab'; toast('练习完成：答对 ' + rc + '/' + tot); renderAll(); }
      return;
    }
    if (act === 'examExit' && ui.exam && ui.exam.mode!=='main') {
      ui.modal=ui.exam.mode==='slip'?'reading':(ui.exam.mode==='review'?'vocab':'');
      ui.exam=null; ui.screen='explore'; renderAll(); return;
    }

    if (act === 'closePuzzle') { ui.puzzle = null; ui.screen = 'explore'; renderAll(); return; }
    if (ui.screen === 'puzzle' && ui.puzzle && act.indexOf('puzzle') === 0) {
      var outcome = window.FogStoryPuzzles.handle(ui.puzzle, act, k, S);
      if (!outcome || !outcome.handled) return;
      if (outcome.sound) audio.sfx(outcome.sound);
      if (typeof outcome.joint === 'number') { S.pipeJoint = outcome.joint; persist(); }
      if (outcome.solved === 'cabinet') {
        S.cabinetAligned = true; S.flags.cabinetAligned = true; navV3.setFlag('cabinetAligned', true);
        S.unlockedZones.vault = true; S.mapDiscovery.vault = true;
        ui.puzzle = null; persist(); ui.entities = buildZoneEntities();
        return openDialogue([{ speaker: '矮柜里的海', face: '', text: '帆吃满了风。小船载着一线蓝光，驶进书架后面。' }], [
          { label: '跟着小船走上书桥', act: function () { travelTo('vault_gallery', 'vault_gallery__from_corridor'); } },
          { label: '把门留着，先去长廊深处', act: function () { ui.screen = 'explore'; renderAll(); } }
        ]);
      }
      if (outcome.solved === 'bell') {
        var knew = S.bellUnlocked; S.bellUnlocked = true; ui.puzzle = null; persist();
        ui.entities = buildZoneEntities();
        if (knew) return travelTo('workshop_indoor', 290);
        return openDialogue([
          { speaker: '门内', face: '', text: '笃，笃。门闩向后一缩，汤锅的热气涌上石阶。' },
          { speaker: '修灯匠学徒', face: 'apprentice', text: '「哎，师傅没和你们一起来吗？我还特意把他那碗里的葱挑了出来。」' }
        ], null, function () { travelTo('workshop_indoor', 290); });
      }
      if (outcome.solved === 'blotting') {
        S.ledgersBlotted = true; ui.entities = buildZoneEntities(); persist();
      }
      renderOverlay(); return;
    }

    if (act === 'fastTravel') {
      var zKey = LEGACY_ZONE_TO_V3_ZONE[k] || k;
      if (!S.systems.worldMap || !S.mapDiscovery[zKey]) { toast('该区域尚在雾中，请先探索点亮！'); return; }
      var zObjFt = V3_ZONE_BY_ID[zKey];
      var destMap = (zObjFt && zObjFt.maps && zObjFt.maps[0]) ? zObjFt.maps[0].id : 'street_west';
      return travelTo(destMap, destMap + '__hub');
    }
    if (act === 'spirePickHero' && ROLES.indexOf(k) >= 0 && !S.spireRun) {
      ui.spireRolePick = k; audio.sfx('click'); renderModal(); return;
    }
    if (act === 'switchHero' && ROLES.indexOf(k) >= 0) {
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
    if ((act==='vPick' || act==='riverFocus') && ui.modal==='vocab' && Q_MAP[k]) {
      var wordList=document.getElementById('river-vocab-list');
      var top=wordList?wordList.scrollTop:0;
      var right=modalEl.querySelector('.split-right'), rightTop=right?right.scrollTop:0;
      if (act==='vPick') ui.vocabPick=k;
      else { S.river.focus=S.river.focus===k?'':k; audio.sfx('turn'); persist(); }
      renderModal();
      wordList=document.getElementById('river-vocab-list');
      if (wordList) wordList.scrollTop=top;
      right=modalEl.querySelector('.split-right');
      if(right && act==='riverFocus') right.scrollTop=rightTop;
      return;
    }
    if (act === 'practiceSingleWord') { openExam('review', { title: '单词本 · 单词精练', sub: '答对赚取星页残卷与真言火漆印', qids: [k] }); return; }
    if (act === 'vocabTab') { ui.vocabTab = k; audio.sfx('click'); renderModal(); return; }
    if (act === 'startSm2Review') {
      var due = (haggleSm2 && typeof haggleSm2.pickSm2ReviewQueue === 'function') ? haggleSm2.pickSm2ReviewQueue(S.vocab, 5, 'all', Date.now()) : [];
      var qList = due.map(function (d) { return d.questionId; });
      if (qList.length > 0) {
        openExam('review', { title: 'SM-2 智能间隔复习', sub: '按遗忘曲线优先推送错题与今日到期词汇', qids: qList });
      } else {
        openExam('review', { title: 'SM-2 新词巩固练习', sub: '当前无到期错题，按 ' + S.tier + ' 巩固 3 词', tier: S.tier, count: 3 });
      }
      return;
    }
    if (act === 'startWrongReview') {
      var wids = Q_ALL.filter(function (q) { return S.vocab[q.id] && S.vocab[q.id].status === 'wrong'; }).map(function (q) { return q.id; });
      openExam('review', wids.length ? { title: '单词本 · 错题专项复习', sub: '答对移出错题队列并赚星页残卷', qids: wids.slice(0, 5) } : { title: '单词本 · 每日三题练习', sub: '当前档位 ' + S.tier, tier: S.tier, count: 3 });
      return;
    }

    // === 钟楼尖塔 · 分支爬塔试炼全流程动作 ===
    if (act === 'spirePickAsc') { ui.spireAscensionPick = Math.max(0, Math.min(5, Number(k) || 0)); audio.sfx('click'); renderModal(); return; }
    if (act === 'spireStartRun' && spireEngine) {
      if (S.spireRun) return;
      var calcSp = computeTotalStats(ui.spireRolePick);
      var seed = (Date.now() & 0xfffffff) ^ ((S.spireClears + 1) * 7919);
      S.spireRun = spireEngine.createRun({
        roleId: ui.spireRolePick,
        ascension: selectedSpireAscension(),
        seed: seed,
        maxHp: calcSp.maxHp,
        hp: calcSp.maxHp,
        shards: 140,
        baseDeck: S.customDecks[ui.spireRolePick],
        oils: S.oils.slice(),
        blessings: S.ancientBlessings.slice()
      });
      ui.spireView = 'map';
      ui.spireEvent = null;
      ui.spireHaggle = null;
      ui.spireCamp = null;
      ui.spireTreasure = null;
      ui.spireMerchantRemoveOpen = false;
      audio.sfx('open');
      persist();
      renderModal();
      return;
    }
    if ((act === 'spireAbandonRun' || act === 'confirmTowerReset') && ui.modal === 'spire' && S.spireRun) {
      if (S.spireRun.status === 'active' && act === 'spireAbandonRun') {
        ui.confirmNewTower = true; audio.sfx('click'); renderModal(); return;
      }
      if (act === 'confirmTowerReset' && !ui.confirmNewTower) return;
      ui.confirmNewTower = false;
      S.spireRun = null;
      ui.spireView = 'map';
      ui.spireEvent = null; ui.spireHaggle = null; ui.spireCamp = null; ui.spireTreasure = null;
      persist();
      audio.sfx('turn');
      renderModal();
      return;
    }
    if (act === 'spireBackToMap') { ui.spireView = 'map'; ui.spireMerchantRemoveOpen = false; audio.sfx('click'); renderModal(); return; }
    if (act === 'spireNode' && spireEngine && S.spireRun) {
      var runN = S.spireRun;
      var entRes = spireEngine.enterNode(runN, k);
      if (!entRes.ok) { toast('该节点当前不可到达'); return; }
      var nd = entRes.node;
      persist();
      if (nd.type === 'battle' || nd.type === 'elite' || nd.type === 'boss') {
        var bOpts = entRes.battleOpts;
        openBattle(nd.encounterId, {
          isBoss: nd.type === 'boss',
          spireNodeId: nd.id,
          spireBattleOpts: bOpts,
          onWin: function () {
            var rCur = S.spireRun;
            if (!rCur) { ui.screen = 'explore'; renderAll(); return; }
            rCur.oils = ui.battle.oils.slice();
            var baseS = nd.type === 'boss' ? 160 : (nd.type === 'elite' ? 95 : 55);
            var earned = Math.round(baseS * (bOpts ? bOpts.shardRewardMult : 1)) + (ui.battle.bonusShards || 0);
            var doneRes = spireEngine.completeNode(rCur, nd.id, { victory: true, hpAfter: ui.battle.heroHp, shardsEarned: earned, skipDraft: nd.type === 'boss' });
            if (!doneRes.ok) return;
            if (doneRes.status === 'victory') {
              S.spireClears = (S.spireClears || 0) + 1;
              S.spireMaxAscension = Math.min(5, Math.max(S.spireMaxAscension || 0, rCur.ascension + 1));
              grantReward(180 + rCur.ascension * 40, 220 + rCur.ascension * 70, null);
              ui.spireView = 'summary';
            } else if (doneRes.draft) {
              ui.spireView = 'draft';
            } else {
              ui.spireView = 'map';
            }
            persist();
            ui.screen = 'explore';
            ui.modal = 'spire';
            renderAll();
          }
        });
        return;
      }
      if (nd.type === 'event') {
        var evObj = spireEventMap[nd.eventId] || spireEventList[0];
        ui.spireEvent = { nodeId: nd.id, event: evObj, outcomeText: '' };
        var eventMark = spireBookmark(runN);
        var resumeChoice = eventMark && evObj.choices[eventMark.eventChoice];
        if (resumeChoice && resumeChoice.effects && resumeChoice.effects.startBattle &&
            resumeChoice.effects.startBattle.encounterGroupId === eventMark.battle.encounterId) {
          return handleAction('spireEventChoice', String(eventMark.eventChoice));
        }
        var pendingRiddle = runN.pendingRiddle;
        if (pendingRiddle && pendingRiddle.nodeId === nd.id) {
          startSpireRiddle(runN, ui.spireEvent, pendingRiddle.choiceIndex, pendingRiddle.questionId);
        }
        ui.spireView = 'event';
        audio.sfx('turn');
        renderModal();
        return;
      }
      if (nd.type === 'merchant') {
        var pendingHaggle = S.haggleState && S.haggleState.activeHaggle;
        var resumeHaggle = pendingHaggle && pendingHaggle.shopNodeId === runN.runId + '_' + nd.id && Q_MAP[pendingHaggle.questionId];
        ui.spireHaggle = resumeHaggle ? {
          phase: 'question', ticket: pendingHaggle.ticket,
          question: { prompt: resumeHaggle.prompt, options: resumeHaggle.options, tier: resumeHaggle.tier }
        } : null;
        ui.spireMerchantRemoveOpen = false;
        ui.spireView = 'merchant';
        audio.sfx('chime');
        renderModal();
        return;
      }
      if (nd.type === 'camp') {
        var firstUp = -1;
        for (var ciS = 0; ciS < runN.deck.length; ciS++) if (!runN.deck[ciS].upgraded) { firstUp = ciS; break; }
        ui.spireCamp = runN.pendingCamp && runN.pendingCamp.nodeId === nd.id
          ? runN.pendingCamp : { nodeId: nd.id, mode: 'menu', cardIdx: firstUp };
        ui.spireView = 'camp';
        audio.sfx('turn');
        renderModal();
        return;
      }
      if (nd.type === 'treasure') {
        var trRes = spireEngine.completeNode(runN, nd.id, { victory: true });
        ui.spireTreasure = trRes.treasureReward || { blessing: null, shards: 60 };
        ui.spireView = 'treasure';
        audio.sfx('win');
        persist();
        renderModal();
        return;
      }
      return;
    }
    if (act === 'spirePickDraft' && spireEngine && S.spireRun) {
      var pdr = spireEngine.pickDraftCard(S.spireRun, k);
      if (pdr.ok) {
        audio.sfx('equip');
        toast('已收入尖塔卡组：「' + (combat.getCard(k) ? combat.getCard(k).name : k) + '」');
        ui.spireView = S.spireRun.status === 'victory' ? 'summary' : 'map';
        persist(); renderModal();
      }
      return;
    }
    if (act === 'spireSkipDraft' && spireEngine && S.spireRun) {
      var sdr = spireEngine.skipDraft(S.spireRun);
      if (sdr.ok) {
        audio.sfx('click');
        toast('已跳过选牌，获得 ✦' + sdr.bonusShards + ' 残卷');
        ui.spireView = S.spireRun.status === 'victory' ? 'summary' : 'map';
        persist(); renderModal();
      }
      return;
    }
    if (act === 'spireEventChoice' && spireEngine && S.spireRun && ui.spireEvent) {
      var evChoice = ui.spireEvent.event.choices[Number(k)];
      if (!evChoice || ui.spireEvent.outcomeText || ui.spireEvent.riddleTicket) return;
      var eventOffer = spireEventOffer(S.spireRun, evChoice);
      if (eventOffer.blocked) return;
      var eff = evChoice.effects || {};
      if (eff.triggerEnglishRiddle) {
        if (!startSpireRiddle(S.spireRun, ui.spireEvent, Number(k))) { toast('暂时无法读取碑文，请选择其他行动'); return; }
        audio.sfx('turn');
        persist(); renderModal(); return;
      }
      if (eff.startBattle) {
        var sb = eff.startBattle;
        var evNodeId = ui.spireEvent.nodeId;
        var evBOpts = spireEngine.applyAscensionToBattleOpts(S.spireRun.ascension, sb.encounterGroupId);
        openBattle(sb.encounterGroupId, {
          spireNodeId: evNodeId,
          eventChoice: Number(k),
          spireBattleOpts: evBOpts,
          onWin: function () {
            var rEv = S.spireRun;
            if (rEv) {
              rEv.oils = ui.battle.oils.slice();
              if (sb.rewardBlessing && rEv.blessings.indexOf(sb.rewardBlessing) < 0) rEv.blessings.push(sb.rewardBlessing);
              spireEngine.completeNode(rEv, evNodeId, { victory: true, hpAfter: ui.battle.heroHp, shardsEarned: sb.rewardShards || 120 });
              ui.spireEvent = null;
              ui.spireView = 'map';
              persist();
            }
            ui.screen = 'explore'; ui.modal = 'spire'; renderAll();
          }
        });
        return;
      }
      if (!settleSpireEvent(S.spireRun, ui.spireEvent, eff, eventOffer.targets)) return;
      ui.spireEvent.outcomeText = eff.outcomeText || '雾夜的钟声轻轻回荡，你整装继续前行。';
      if (eventOffer.targets) {
        if (eventOffer.targets.length < eff.upgradeRandomCard) ui.spireEvent.outcomeText = '';
        if (!eventOffer.targets.length && eff.grantSeal) {
          ui.spireEvent.outcomeText = '获得' + wordForge.getSchoolById(eff.grantSeal).seal_name_zh + '。已无可升级的牌。';
        }
        ui.spireEvent.outcomeText += spireUpgradeResult(S.spireRun, eventOffer.targets);
      }
      audio.sfx('chime');
      persist();
      renderModal();
      return;
    }
    if (act === 'spireAnswerRiddle' && haggleSm2 && S.spireRun && ui.spireEvent && ui.spireEvent.riddleTicket) {
      var rSub = haggleSm2.submitTabletRiddle(ui.spireEvent.riddleTicket, Number(k));
      if (!rSub.ok) { toast('石碑谜题已结算'); return; }
      var branchEff = rSub.correct ? ui.spireEvent.riddleEffects.onSuccess : ui.spireEvent.riddleEffects.onFail;
      var rTargets = rSub.correct ? ui.spireEvent.riddleTargets : null;
      var resultText = rSub.correct ? '碑文亮起。' + spireRiddleRewards(S.spireRun, branchEff, rTargets) + '。' : branchEff.outcomeText;
      if (!settleSpireEvent(S.spireRun, ui.spireEvent, branchEff, rTargets)) return;
      resultText += spireUpgradeResult(S.spireRun, rTargets);
      recordVocabAnswer(rSub.notebookEvent.question_id, !!rSub.correct);
      ui.spireEvent.riddleFeedback = rSub.feedback;
      ui.spireEvent.outcomeText = resultText;
      audio.sfx(rSub.correct ? 'win' : 'wrong');
      persist();
      renderModal();
      return;
    }
    if (act === 'spireFinishEvent' && spireEngine && S.spireRun && ui.spireEvent) {
      ui.spireEvent = null;
      ui.spireView = S.spireRun.status === 'active' ? 'map' : 'summary';
      audio.sfx('click');
      persist(); renderModal(); return;
    }
    if (act === 'spireStartHaggle' && haggleSm2 && S.spireRun) {
      var shopKey = S.spireRun.runId + '_' + S.spireRun.currentNodeId;
      var hRes = haggleSm2.startMerchantHaggle(S.haggleState, shopKey, S.vocab, S.tier);
      if (!hRes.ok) { toast('该摊位已完成过砍价试炼'); return; }
      S.haggleState = hRes.state;
      ui.spireHaggle = hRes.view;
      audio.sfx('turn');
      persist(); renderModal(); return;
    }
    if (act === 'spireAnswerHaggle' && haggleSm2 && spireEngine && S.spireRun && ui.spireHaggle) {
      var hs = haggleSm2.submitMerchantHaggle(S.haggleState, ui.spireHaggle.ticket, Number(k));
      if (!hs.ok) { toast('砍价试炼提交异常'); return; }
      S.haggleState = hs.state;
      spireEngine.setMerchantDiscount(S.spireRun, hs.correct ? (hs.discountPct || 30) : 0);
      recordVocabAnswer(hs.notebookEvent.question_id, !!hs.correct);
      ui.spireHaggle = { phase: 'done', feedback: hs.feedback, messageZh: hs.messageZh };
      audio.sfx(hs.correct ? 'win' : 'wrong');
      toast(hs.messageZh, 3000);
      persist(); renderModal(); return;
    }
    if (act === 'spireBuyItem' && spireEngine && S.spireRun) {
      var buy = spireEngine.buyMerchantItem(S.spireRun, k);
      if (!buy.ok) {
        var bMap = { insufficient_shards: '星页残卷不足', oils_full: '灵油腰带已满（3/3）', already_sold: '该商品已售罄' };
        toast(bMap[buy.reason] || '无法购买');
        return;
      }
      audio.sfx('equip');
      toast('购入「' + buy.item.name + '」（支付 ✦' + buy.paid + '）');
      persist(); renderModal(); return;
    }
    if (act === 'spireToggleRemove') { ui.spireMerchantRemoveOpen = !ui.spireMerchantRemoveOpen; audio.sfx('click'); renderModal(); return; }
    if (act === 'spireRemoveCard' && spireEngine && S.spireRun) {
      var rmR = spireEngine.removeDeckCardAtMerchant(S.spireRun, k);
      if (!rmR.ok) { toast(rmR.reason === 'insufficient_shards' ? '星页残卷不足' : '无法删牌'); return; }
      ui.spireMerchantRemoveOpen = false;
      audio.sfx('turn');
      toast('已精简卡组（支付 ✦' + rmR.paid + '，剩余 ' + rmR.deckSize + ' 张）');
      persist(); renderModal(); return;
    }
    if (act === 'spireLeaveMerchant' && spireEngine && S.spireRun) {
      spireEngine.completeNode(S.spireRun, S.spireRun.currentNodeId, { victory: true });
      ui.spireHaggle = null; ui.spireMerchantRemoveOpen = false; ui.spireView = 'map';
      audio.sfx('click'); persist(); renderModal(); return;
    }
    if (act === 'spireCampHeal' && spireEngine && S.spireRun && ui.spireCamp) {
      var hAdd = Math.max(12, Math.round(S.spireRun.maxHp * 0.35));
      spireEngine.completeNode(S.spireRun, ui.spireCamp.nodeId, { victory: true, healHp: hAdd });
      ui.spireCamp = null; ui.spireView = 'map';
      audio.sfx('chime'); toast('营地休整完成，生命 +' + hAdd);
      persist(); renderModal(); return;
    }
    if (act === 'spireCampOpenSmith' && ui.spireCamp) { ui.spireCamp.mode = 'smith'; audio.sfx('click'); renderModal(); return; }
    if (act === 'spireCampPickCard' && ui.spireCamp) {
      ui.spireCamp.cardIdx = Number(k);
      // 只切换选中样式，保留长牌组当前的滚动位置。
      var cards = modalEl.querySelectorAll('[data-act="spireCampPickCard"]');
      for (var ci = 0; ci < cards.length; ci++) {
        cards[ci].classList.toggle('rar-legendary', Number(cards[ci].dataset.k) === ui.spireCamp.cardIdx);
      }
      audio.sfx('click'); return;
    }
    if (act === 'spireCampStartQuiz' && S.spireRun && ui.spireCamp) {
      var cIn = S.spireRun.deck[ui.spireCamp.cardIdx];
      var resC = wordForge.startTomeSmithing(spireForgeState(), S.spireRun.runId + '_' + ui.spireCamp.nodeId, cIn, S.vocab, S.tier);
      if (!resC.ok) { toast('暂无法发起精读锻造'); return; }
      ui.spireCamp.ticket = resC.view.ticket;
      ui.spireCamp.question = resC.view.question;
      updateSpireForge(resC.state);
      persist(); renderModal(); return;
    }
    if (act === 'spireCampAnswerQuiz' && spireEngine && S.spireRun && ui.spireCamp) {
      var idxC = ui.spireCamp.cardIdx;
      var subC = wordForge.submitTomeSmithing(spireForgeState(), ui.spireCamp.ticket, Number(k), S.spireRun.deck[idxC], { maxHp: S.spireRun.maxHp, shards: S.spireRun.shards });
      if (!subC.ok) return;
      ui.spireCamp.feedback = subC.feedback;
      if (subC.correct) {
        S.spireRun.deck[idxC] = subC.card;
        S.spireRun.shards += subC.bonusShards || 0;
        spireEngine.completeNode(S.spireRun, ui.spireCamp.nodeId, { victory: true });
        audio.sfx('win');
      } else {
        ui.spireCamp.fallbackTicket = subC.fallbackTicket;
        ui.spireCamp.fallbackOpts = subC.fallbackOptions;
        audio.sfx('wrong');
      }
      updateSpireForge(subC.state);
      recordVocabAnswer(subC.notebookEvent.question_id, !!subC.correct);
      persist(); renderModal(); return;
    }
    if (act === 'spireCampFallback' && spireEngine && S.spireRun && ui.spireCamp) {
      var idxCf = ui.spireCamp.cardIdx;
      var fbC = wordForge.applyFallbackSmithing(spireForgeState(), ui.spireCamp.fallbackTicket, k, S.spireRun.deck[idxCf], { hp: S.spireRun.hp, maxHp: S.spireRun.maxHp, shards: S.spireRun.shards });
      if (!fbC.ok) { toast(fbC.reason === 'insufficient_shards' ? '星页残卷不足' : '无法执行'); return; }
      updateSpireForge(fbC.state);
      if (fbC.choice === 'comfort_heal') {
        S.spireRun.hp = Math.min(S.spireRun.maxHp, S.spireRun.hp + (fbC.targetHealHp || fbC.healedHp || 0));
      } else {
        S.spireRun.shards -= fbC.shardsSpent;
        S.spireRun.deck[idxCf] = fbC.card;
      }
      spireEngine.completeNode(S.spireRun, ui.spireCamp.nodeId, { victory: true });
      ui.spireCamp = null; ui.spireView = 'map';
      audio.sfx('chime'); persist(); renderModal(); return;
    }
    if (act === 'spireLeaveTreasure') { ui.spireTreasure = null; ui.spireCamp = null; ui.spireView = 'map'; audio.sfx('click'); renderModal(); return; }
    if (act === 'openCarriedBox') { ui.modal = ''; triggerSealedBox(k); return; }
    if (act === 'toggleMute') { S.mute = !S.mute; audio.setMute(S.mute); persist(); renderModal(); return; }
    if (act === 'backToCover') {
      if (previewMode) {
        previewMode = false; ui.screen = 'cover'; selectBookmark(activeSlot); return;
      }
      persist(); stopMotion(); ui.modal = ''; ui.screen = 'cover'; ui.spireFromCover = false;
      audio.setMode('street'); renderAll(); return;
    }
  }

  document.addEventListener('keydown', function (e) {
    if (ui.modal==='theatre') { theatre.key(e); return; }
    if(ui.modal==='outfit') {
      if(e.code==='Escape') {e.preventDefault();if(!e.repeat) closePanel();}
      return;
    }
    if (ui.screen === 'river') { voyage.key(e); return; }
    if (ui.modal==='transcript' && e.code!=='Escape') {
      if (e.code==='KeyL' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); closePanel(); }
      return;
    }
    if (!ui.modal && !e.ctrlKey && !e.metaKey && !e.altKey && (ui.screen==='cutscene' || ui.screen==='dialogue')) {
      if (e.code==='KeyL' || (e.code==='Escape' && ui.screen==='cutscene')) {
        e.preventDefault(); if(!e.repeat) handleAction('transcript',''); return;
      }
      if (e.code==='KeyP' && ui.screen==='cutscene') {
        e.preventDefault(); if(!e.repeat) handleAction('autoScene',''); return;
      }
      if (e.repeat && (e.code==='Enter' || e.code==='Space')) { e.preventDefault(); return; }
    }
    if (ui.screen==='char_select' && !ui.modal && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var move=e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:0;
      if (move || /^[1-3]$/.test(e.key)) {
        e.preventDefault();
        if (!e.repeat) handleAction('pickChar',ROLES[move?(ROLES.indexOf(ui.charPick)+move+ROLES.length)%ROLES.length:Number(e.key)-1]);
        return;
      }
      if (e.code==='Escape') { e.preventDefault(); handleAction('leaveRoster',''); return; }
      if (e.code==='Enter' && e.target.tagName!=='BUTTON') {
        e.preventDefault(); if (!e.repeat) handleAction('confirmChar',''); return;
      }
    }
    if (ui.screen==='combat' && ui.turnSheet==='draft') { draftKeys(e); return; }
    if (ui.screen==='combat' && !ui.turnSheet && !ui.modal && e.code==='KeyR' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();if(!e.repeat)showDraft(ui.writtenPlay?'resume':'');return;
    }
    if (ui.screen==='combat' && ui.turnSheet==='inspect' && (e.code==='ArrowLeft' || e.code==='ArrowRight')) {
      e.preventDefault(); if (!e.repeat) handleAction('pageCard', e.code==='ArrowRight'?'1':'-1'); return;
    }
    if (ui.screen==='combat' && !ui.turnSheet && !ui.modal && !e.ctrlKey && !e.altKey && !e.metaKey && /^[1-7]$/.test(e.key)) {
      e.preventDefault(); if(!e.repeat) handleAction('inspectCard',String(Number(e.key)-1)); return;
    }
    if (ui.modal==='morning' && (e.code==='ArrowLeft' || e.code==='ArrowRight')) {
      e.preventDefault();
      if (e.repeat) return;
      if (e.code==='ArrowLeft' && ui.morningIndex===0) closePanel();
      else handleAction('morningPage', String(ui.morningIndex+(e.code==='ArrowLeft'?-1:1)));
      return;
    }
    if (ui.screen==='exam' && ui.exam && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (/^[1-4]$/.test(e.key)) { e.preventDefault(); handleAction('examPick',String(Number(e.key)-1)); return; }
      if ((e.code==='Enter' || e.code==='Space') && e.target.tagName!=='BUTTON') {
        e.preventDefault(); handleAction(ui.exam.checked?'examNext':'examConfirm',''); return;
      }
    }
    if (ui.screen === 'handbook' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      e.preventDefault(); if (!e.repeat) handleAction(e.code === 'ArrowRight' ? 'nextGuide' : 'prevGuide','');
      return;
    }
    if (readingMusic() && /^[1-7]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var l = song.lamps[Number(e.key) - 1];
      if (!e.repeat && song.found(S,l)) { e.preventDefault(); handleAction('songNote',l.anchor); }
      return;
    }
    if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && !ui.keys.left) { ui.keys.left = true; ui.walkAction = ui.walkTargetX = null; registerDirTap(-1); }
    if ((e.code === 'ArrowRight' || e.code === 'KeyD') && !ui.keys.right) { ui.keys.right = true; ui.walkAction = ui.walkTargetX = null; registerDirTap(1); }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') ui.keys.up = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') ui.keys.down = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') ui.keys.shift = true;
    if (e.code === 'KeyE' && ui.screen === 'explore' && !ui.modal && ui.nearEntity) interactEntity(ui.nearEntity);
    if ((e.code === 'Space' || e.code === 'Enter') && !ui.modal && e.target.tagName!=='BUTTON') {
      if (ui.screen === 'cutscene' && ui.cutscene) { e.preventDefault(); handleAction('nextCutscene', ''); return; }
      if (ui.screen === 'dialogue' && ui.dialogue) {
        var atEnd = ui.dialogue.idx >= ui.dialogue.lines.length - 1;
        if (!(atEnd && ui.dialogue.choices && ui.dialogue.choices.length)) { e.preventDefault(); handleAction('nextDialogue', ''); return; }
      }
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      if (e.repeat) return;
      if (ui.modal) closePanel();
      else if (ui.screen === 'combat' && dragCard && !ui.turnSheet) { dragCard.active = true; releasePointers(); }
      else if (ui.screen === 'combat' && ui.turnSheet) handleAction('closeTurnNotes', '');
      else if (ui.screen === 'combat' && ui.statusTooltip) handleAction('closeStatusTooltip', '');
      else if (ui.screen === 'combat' && ui.deckPeekOpen) handleAction('toggleDeckPeek', '');
      else if (ui.screen === 'combat' && ui.battleContext && (ui.battleContext.voyage || ui.battleContext.spireNodeId) && ui.battle && !ui.battle.result) handleAction('battleRetreat', '');
      else if (ui.screen === 'handbook') endHandbook();
      else if (ui.screen === 'exam' && ui.exam) handleAction(ui.exam.mode==='main'?'pauseLetter':'examExit','');
      else if (ui.screen === 'puzzle') { ui.puzzle = null; ui.screen = 'explore'; renderAll(); }
      else if (ui.screen === 'dialogue') { ui.dialogue = null; ui.screen = 'explore'; renderAll(); }
      else if (ui.screen === 'explore') { ui.modal = 'system'; renderModal(); }
    }
  });
  document.addEventListener('keyup', function (e) {
    if (ui.modal==='theatre' && (e.code==='Space' || e.key===' ' || e.key==='Spacebar')) { theatre.key(e); return; }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { ui.keys.left = false; if (!ui.keys.right) { ui.doubleTapSprint = false; ui.moveHoldSec = 0; } }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { ui.keys.right = false; if (!ui.keys.left) { ui.doubleTapSprint = false; ui.moveHoldSec = 0; } }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') ui.keys.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') ui.keys.down = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') ui.keys.shift = false;
  });

  function fitStage() {
    var w = window.innerWidth, h = window.innerHeight, portrait = w < h;
    wrap.classList.toggle('portrait', portrait);
    if (portrait) { stopMotion(); if (ui.modal==='theatre') theatre.pause(); if (ui.screen==='river') voyage.pause(); audio.suspend(true); return; }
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
    if (document.hidden || wrap.classList.contains('portrait')) { requestAnimationFrame(frame); return; }
    if (ui.modal==='theatre') { theatre.tick(dt); requestAnimationFrame(frame); return; }
    ui.t += dt;
    if (ui.screen === 'river') { voyage.tick(dt); requestAnimationFrame(frame); return; }
    if (readingMusic()) tickSong(now);
    else if (ui.songTrack) ui.songTrack.next += dt;

    if (ui.screen === 'cover' || ui.screen === 'char_select' || ui.screen === 'handbook') {
      world.renderCover(S.hero, isWearingCloak(), S.reduceMotion ? 1 : ui.t, dt, window.PierPage.valid(S.flags.lastPage), S.equippedGear);
    } else if (ui.screen === 'cutscene' && ui.cutscene) {
      if (ui.modal==='transcript') { requestAnimationFrame(frame); return; }
      var sh = ui.cutscene.shots[ui.cutscene.shotIdx], ln = sh.lines[ui.cutscene.lineIdx];
      var oldAge = ui.cutscene.shotAge || 0;
      ui.cutscene.shotAge = oldAge + dt;
      if (sh.scene === 'knock' || sh.scene === 'receipt_holes') {
        var taps = sh.scene === 'knock' ? [.15,.61,1.1] : [.38,.69,1];
        for (var tap = 0; tap < taps.length; tap++) {
          if (oldAge < taps[tap] && ui.cutscene.shotAge >= taps[tap]) audio.sfx(tap === 2 ? 'knock_long' : 'knock_short');
        }
      }
      var prevLen = Math.floor(ui.cutscene.typed);
      ui.cutscene.typed = Math.min(ln.text.length, S.textRate === 2 || S.reduceMotion ? ln.text.length : ui.cutscene.typed + dt * (S.textRate === 0 ? 17 : 35));
      if (Math.floor(ui.cutscene.typed) !== prevLen) {
        var ct = document.getElementById('cine-text');
        if (ct) ct.textContent = ln.text.slice(0, Math.floor(ui.cutscene.typed));
      }
      if (room.autoStep(ui.cutscene,dt,S.textRate)) {
        handleAction('nextCutscene',''); requestAnimationFrame(frame); return;
      }
      world.renderCutscene(sh.bg, { zoom: S.reduceMotion ? 1 : sh.zoom || 1.05, dx: S.reduceMotion ? 0 : Math.sin(ui.t * 0.4) * 14, dy: 0 }, S.reduceMotion ? 1 : ui.t, dt, {
        scene: sh.scene || '', speakerFace: ln.face || '', hero: S.hero, shotAge: S.reduceMotion ? 4 : ui.cutscene.shotAge
      });
    } else if (ui.screen === 'combat' && ui.battle) {
      var worn = ui.battle.wornAtStart || S.equippedGear;
      world.renderBattle(ui.battle, worn.cloak && worn.cloak !== 'cloak_short', ui.t, dt, ui.targetIdx);
    } else {
      if (ui.edgeCooldown > 0) ui.edgeCooldown = Math.max(0, ui.edgeCooldown - dt);
      if (ui.roamCooldown > 0) ui.roamCooldown = Math.max(0, ui.roamCooldown - dt);

      var axis = ui.joyAxis, vAxis = ui.joyAxisY || 0, fromKeys = false;
      if (ui.screen === 'explore' && !ui.modal) {
        if (axis === 0) {
          if (ui.keys.left && !ui.keys.right) { axis = -0.62; fromKeys = true; }
          else if (ui.keys.right && !ui.keys.left) { axis = 0.62; fromKeys = true; }
        }
        if (vAxis === 0) {
          if (ui.keys.up && !ui.keys.down) vAxis = -0.8;
          else if (ui.keys.down && !ui.keys.up) vAxis = 0.8;
        }
      } else {
        axis = 0; vAxis = 0;
      }

      var prevX = S.x, prevSprint = ui.sprinting, prevSpeed = ui.speed;
      var moveAxis = 0;
      if (ui.screen === 'explore' && !ui.modal && (Math.abs(axis) >= 0.14 || Math.abs(vAxis) >= .2)) {
        ui.walkAction = ui.walkTargetX = null;
      }
      if (ui.screen === 'explore' && !ui.modal && Math.abs(axis) >= 0.14) {
        ui.moveHoldSec += dt;
        ui.sprinting = !!(ui.doubleTapSprint || ui.moveHoldSec >= 0.55 || Math.abs(axis) >= 0.72 || (fromKeys && ui.keys.shift));
        moveAxis = (axis < 0 ? -1 : 1) * (ui.sprinting ? 1.0 : 0.62);
      } else if (ui.screen === 'explore' && !ui.modal && typeof ui.walkTargetX === 'number') {
        var diffTap = ui.walkTargetX - S.x;
        if (Math.abs(diffTap) <= 12) { if (!ui.walkAction) ui.walkTargetX = null; ui.sprinting = false; moveAxis = 0; }
        else {
          var runTap = Math.abs(diffTap) > 240;
          ui.sprinting = runTap;
          moveAxis = (diffTap < 0 ? -1 : 1) * (runTap ? 1.0 : 0.65);
        }
      } else {
        ui.sprinting = false; ui.moveHoldSec = 0; ui.stepTimer = 0.08; moveAxis = 0;
      }

      navV3.setInputAxis(moveAxis);
      navV3.setVerticalAxis(vAxis);
      var navEvs = (ui.screen === 'explore' && !ui.modal) ? navV3.update(dt) : [];
      if (navEvs.length) handleNavEvents(navEvs);

      var nst = navV3.state();
      var nrt = navV3.getCurrentRoute();
      S.x = nst.x;
      S.dir = nst.dir;
      S.routeId = nst.routeId;
      S.lane = nst.routeId === 'main' ? 'main' : 'back';
      ui.speed = nst.speed > 1 ? (nst.gait === 'run' ? 1.0 : 0.48) : 0;
      if (ui.speed === 0) ui.sprinting = false;
      if (ui.speed > 0.05 && Math.abs(S.x - prevX) > 0.2) {
        ui.stepTimer -= dt;
        if (ui.stepTimer <= 0) {
          audio.sfx(ui.sprinting ? 'step_run' : 'step_walk');
          ui.stepTimer = ui.sprinting ? 0.24 : 0.42;
        }
      }
      if (prevSprint !== ui.sprinting || (prevSpeed > 0) !== (ui.speed > 0)) updateJoystickVisual();

      var ptSnap = partyTrain.update(dt, {
        x: nst.x, y: nst.y, routeId: nst.routeId, lane: S.lane, dir: nst.dir,
        speed: ui.speed, sprinting: ui.sprinting, scale: (nrt && nrt.scale) || 0.6
      });
      if (ui.screen === 'explore' && !ui.modal && ecology) {
        var ecoEvs = ui.roamCooldown > 0 ? [] : ecology.update(dt);
        ui.roamingActors = ecology.list();
        if (ecoEvs && ecoEvs.length && ui.roamCooldown <= 0) {
          var firstEco = ecoEvs[0];
          for (var erI = 1; erI < ecoEvs.length; erI++) ecology.resume(ecoEvs[erI].id);
          startRoamingBattle({ encounterId: firstEco.id, name: firstEco.name, isFear: firstEco.isFear, rewardTier: firstEco.rewardTier });
        }
      } else if (ecology) {
        ui.roamingActors = ecology.list();
      }

      if (ui.walkAction && typeof ui.walkTargetX === 'number') arriveAtAction();
      var allEnts = getExploreEntitiesWithRoam();
      var dx = S.x - prevX, best = null, bestD = 128;
      for (var i = 0; i < allEnts.length; i++) {
        var eItem = allEnts[i];
        var eRid = eItem.route || eItem.lane || 'main';
        if (eRid !== nst.routeId) continue;
        var d = Math.abs(eItem.x - S.x);
        if (d < bestD) { bestD = d; best = eItem; }
      }
      var changedNear = (best && best.id) !== (ui.nearEntity && ui.nearEntity.id);
      ui.nearEntity = best;

      var curMapObj = navV3.currentMap();
      var info = world.renderExplore({
        mapV3: curMapObj, routeId: nst.routeId, y: nst.y, camY: nst.camY, reduceMotion: S.reduceMotion, trialWave: S.trialBestWave,
        occluderAlpha: nst.occluderAlpha, hiddenActive: nst.hiddenActive, flags: S.flags,
        zone: S.zone, lane: S.lane, partyMembers: ptSnap.members || [],
        x: nst.x, dx: dx, dir: nst.dir, speed: ui.speed, sprinting: ui.sprinting, walkTargetX: ui.walkTargetX,
        hero: S.hero, timeOfDay: S.timeOfDay, wearingCloak: isWearingCloak(),
        equippedGear: S.equippedGear, pet: S.river.loans.pet
      }, allEnts, ui.t, dt);

      var camMoved = Math.abs(info.camX - ui.camX) > 0.35 || !ui.worldToScreen;
      ui.camX = info.camX;
      ui.worldToScreen = info.worldToScreen;
      ui.screenToWorldX = function (sx) { return info.camX + sx / (info.scale || 1); };
      if (ui.screen === 'explore' && !ui.modal && (changedNear || camMoved || ui.roamingActors.length > 0 || ui.speed || nst.routeId !== 'main')) {
        updateDynamicHud(allEnts);
      }
      if (ui.screen === 'explore' && !ui.modal) { renderMinimapNow(false); refreshDirection(false); }
    }
    requestAnimationFrame(frame);
  }

  audio.setMute(S.mute);
  ui.entities = buildZoneEntities();
  fitStage();
  renderAll();
  requestAnimationFrame(frame);
})();
