// 守灯人的夜班 · 扉页、值夜档案与随身手记。页面不直接改动存档。
(function (root) {
  'use strict';
  var names = { lantern: '凌霜', painter: '墨青', clockmaker: '溯针' };
  var seals = { lantern: '灯', painter: '墨', clockmaker: '时' };
  var nights = ['序', '一', '二', '三', '四'];
  var fileNames = ['蓝布', '苇青', '胭脂'];
  function html(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function art(id) {
    var node = document.getElementById('img_' + id);
    return node ? node.src : '';
  }
  function action(id, label, key, cls) {
    return '<button type="button" class="' + (cls || 'nd-line') + '" data-act="' + id + '"' +
      (key != null ? ' data-k="' + html(key) + '"' : '') + '>' + label + '</button>';
  }
  function icon(id) {
    var parts = {
      boat: '<path d="M2 11l10 4 10-4-5 8H7zM5 12l4-8 9 8M9 4l3 11M3 21h15"/>',
      lamp: '<path d="M10 6V4a2 2 0 0 1 4 0v2M8 6h8l3 4H5zM7 10l1 9h8l1-9M6 21h12M12 12c-3 3-1 5 0 5s3-2 0-5z"/>',
      gear: '<path d="M3 7h5m4 0h9m-18 10h9m4 0h5"/><circle cx="10" cy="7" r="2.4"/><circle cx="14" cy="17" r="2.4"/>',
      pages: '<path d="M12 6v15M3 4q6-1 9 2 3-3 9-2v15q-6-1-9 2-3-3-9-2zM6 8l3 .6M6 11l3 .6M18 8l-3 .6M18 11l-3 .6"/>',
      tower: '<path d="M3 21h18M7 21l2-11h6l2 11M7 10h10M9 10V6h6v4M7 6l5-4 5 4M12 14v2M2 7h3m14 0h3"/>',
      right: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
      back: '<path d="M21 12H4m7-7-7 7 7 7"/>',
      star: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/>',
      close: '<path d="m5 5 14 14M5 19 19 5"/>'
    };
    return '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.55">' + (parts[id] || parts.lamp) + '</svg>';
  }
  function whale() {
    return '<svg viewBox="0 0 300 138" class="nd-whale" aria-hidden="true">' +
      '<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M13 112q15-7 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0M51 121q12-5 24 0t24 0m86 0q11-5 22 0t22 0"/>' +
      '<path d="M65 88C94 16 171 82 201 71l29-21-4-22 18 16 23-4-14 16-15 2-16 21-74 25-39-1Z" fill="currentColor" fill-opacity=".09"/>' +
      '<path d="M65 88l34 1 23-28 26 43 11-27 42-6-53 33m-49-15 49 15m53-33 21 8m8-29 8 8 6-14m-135 59-10-14m42-2 30 4-11 10-12-3M79 84q4 4 9 0M117 48q-6-21-26-22m28 21q4-17 15-17m-17 12-2-23"/>' +
      '<path d="M46 56l3-9 3 9 8 3-8 3-3 8-3-8-8-3zm132-28 3-11 3 11 10 3-10 3-3 10-3-10-10-3zM69 28v8m-4-4h8m200 49v10m-5-5h10"/>' +
      '<circle cx="96" cy="79" r="2.3" fill="currentColor"/><circle cx="149" cy="41" r="2"/><circle cx="207" cy="48" r="2"/>' +
      '</g></svg>';
  }
  function labelNight(s) { return '第' + (nights[s.night] || s.night) + '夜'; }
  function cover(s, c) {
    var resume = s.onboardingDone;
    var unfinished = s.unfinishedLetter;
    var next = unfinished ? '续读《' + root.FOG_DATA.readings[unfinished.n-1].title + '》 · 第 ' +
      (Math.max(0,Math.min(2,Math.floor(unfinished.idx)||0))+1) + ' 行' : c.target.label;
    var completed = root.PierPage.valid(s.flags.lastPage);
    var r = s.river || {records:[]}, voyage = r.trip, volumes = r.records.filter(function(v){return v.runs;}).length;
    var message = voyage ? root.FOG_DATA.river.books[voyage.book].place + ' · ' + root.RiverViews.landing(voyage) :
      (volumes ? '归架 ' + volumes + ' / 4　·　金线 ' + r.thread : '折一艘纸船，驶进唐诗里');
    var tickets=root.FogTheatreRules.tally(s.theatre);
    var ticketLine=tickets.active?'接着演　·　戏票 '+tickets.done+'/12':
      tickets.done?(tickets.done===12?(s.theatre.ending?'重温演出　·　金印 '+tickets.gold+'/12':'十二张票　·　去看终场'):'戏票 '+tickets.done+'/12　·　再演一场'):'先试三位领队的牌';
    var p = s.spireRun;
    var tower = !p ? '钟楼尖塔' : (p.status !== 'active' ? '攀塔手记' : (p.pendingDraft && !p.pendingDraft.resolved ? '塔中选牌' : p.battleBookmark ? '接续塔战' : '继续攀塔'));
    return '<div class="cover nd-cover"><div class="nd-border"></div>' +
      '<div class="nd-cover-body"><div class="nd-edition"><i></i>' + icon('lamp') + '<span>' + (completed ? '第八码头的晨光' : '守灯人的夜班') + '</span><i></i></div>' +
      '<img class="cover-title" src="' + art('title') + '" alt="雾灯图书馆">' +
      '<div class="nd-hook">' + (resume ? '<span>' + html(labelNight(s)) + '　·　' + html(names[s.hero]) + '　/　' + html(c.mapName) + '</span><strong>' + html(next) + '</strong>' :
        '<span>午夜，已经封上的还书口响了两声。</span><strong>“这本书，能再借一晚吗？”</strong>') + '</div>' +
      action('startGame', '<i>' + icon('lamp') + '</i><b>' + (unfinished ? '接着读信' : (resume ? '继续夜班' : '接住蓝皮书')) + '</b>' + icon('right'), null, 'nd-start') +
      '<div class="nd-cover-subs">' + action('openCoverSpire', icon('tower') + tower) +
      action('openModal', icon('pages') + '值夜档案', 'files') + action('openModal', icon('gear') + '设置', 'system') + '</div></div>' +
      action('riverOpen','<i>'+root.RiverArt.boat(r.hull,r.hull && r.records[r.hull-1].foil)+'</i><span><b>'+ (voyage?'继续夜航':'夜航书局') +'</b><small>'+html(message)+'</small></span>'+icon('right'),voyage?'resume':null,'rv-invite') +
      action('shadowOpen','<i>'+root.FogShadowArt.seal(Math.floor(s.theatre.index/3),tickets.done>0)+'</i><span><b>灯影戏台</b><small>'+ticketLine+'</small></span>'+icon('right'),null,'sh-invite') +
      (completed ? action('lastPage','翻开第八码头绘卷 '+icon('pages'),null,'nd-last-cover') : '') +
      '<div class="nd-bookmark">' + icon('star') + '<span>' + fileNames[c.slot] + '书签' +
        (root.FOG_DATA && root.FOG_DATA.buildLabel ? '　·　' + html(root.FOG_DATA.buildLabel) : '') + '</span><i></i></div>' +
      (c.saveWarning ? '<div class="nd-save-alert" role="alert">' + html(c.saveWarning) + '</div>' : '') + '</div>';
  }
  function panel(title, sub, content, closeKey, cls) {
    return '<div class="backdrop nd-shade"><section role="dialog" aria-label="' + html(title) + '" class="nd-window ' + (cls || '') +
      '"><header><div><small>' + html(sub) + '</small><h2>' + html(title) + '</h2></div>' +
      (cls==='nd-journal' ? action('shadowOpen',icon('star')+'灯影戏台',null,'nd-close sh-journal-link') +
        action('riverOpen',icon('boat')+'夜航书局',null,'nd-close rv-journal-link') : '') +
      action(closeKey || 'closeModal', icon('close') + '关闭', null, 'nd-close') + '</header>' + content + '</section></div>';
  }
  function choice(key, label, value, on) {
    return action(key, label, value, 'nd-choice' + (on ? ' on' : ''));
  }
  function settingRow(title, desc, btns) {
    return '<div class="nd-setting"><div><b>' + title + '</b><small>' + desc + '</small></div><div>' + btns + '</div></div>';
  }
  function settings(s, c) {
    return panel('灯下设置', c.demo ? '自由体验 · 退出后不保留进度' : (fileNames[c.slot] + '书签　/　' + (c.saveWarning || '本机自动保存')),
      '<div class="nd-settings">' +
      settingRow('声音', '环境声、乐曲和交互反馈', choice('toggleMute', s.mute ? '已静音' : '已开启', null, !s.mute)) +
      settingRow('英语书卷', '常规书卷和练习，特殊题目按剧情指定', ['日常', '进阶', '挑战'].map(function (t, i) {
        return choice('setTier', t, 'L' + (i + 1), s.tier === 'L' + (i + 1));
      }).join('')) +
      settingRow('过场文字', '点一下可立刻显示本句', ['慢读', '常速', '整句'].map(function (t, i) {
        return choice('textRate', t, i, s.textRate === i);
      }).join('')) +
      settingRow('减少动态效果', '减少镜头移动、翻页和界面动效', choice('toggleMotion', s.reduceMotion ? '已开启' : '已关闭', null, s.reduceMotion)) +
      settingRow('探索指引', '随身显示下一步方向，仍须自己选择战斗和机关', choice('toggleGuidance', s.showGuidance ? '显示' : '收起', null, s.showGuidance)) +
      '</div><footer>' +
      (c.demo ? action('backToCover', '退出自由体验', null, 'btn primary') :
        (c.inCover ? action('howToPlay', '翻阅手册', null, 'btn') + action('openModal', '自由体验', 'sandbox', 'btn subtle') + action('openModal', '值夜档案', 'files', 'btn') :
          action('howToPlay', '翻阅手册', null, 'btn') + action('backToCover', '保存并回到扉页', null, 'btn primary'))) +
      '</footer>', null, 'nd-settings-window');
  }
  function sandbox() {
    return panel('借一盏灯，四处走走', '自由体验',
      '<div class="nd-note">' + whale() + '<p>临时打开航图、装备、牌匣和尖塔进阶。<br>也可以去夜航书局折纸船，体验中的收获不会写入档案。<br>从设置回到扉页，就能继续原来的故事。</p></div>' +
      '<footer>' + action('openModal', '返回设置', 'system', 'btn') + action('riverPreview', '试读夜航', null, 'btn') + action('fullPreviewStart', '进入自由体验', null, 'btn primary') + '</footer>', 'closeModal', 'nd-small');
  }
  function filePage(c) {
    return panel('值夜档案', '每枚书签记住一段独立的旅程',
      '<div class="nd-files">' + c.files.map(function (f, i) {
        return '<article class="nd-file nd-file-' + i + (c.slot === i ? ' on' : '') + '"><small>' + (c.slot === i ? '正在使用' : '书签　0' + (i + 1)) +
          '</small><h3>' + fileNames[i] + '书签</h3>' + whale() + '<div><b>' + html(f.heading) + '</b><p>' + html(f.detail) + '</p></div>' +
          (f.invalid ? '<span class="nd-warn">原数据保留，暂不可用</span>' :
            action('switchFile', f.played ? '选用这份档案' : '从这里开新局', i, 'btn' + (c.slot === i ? ' primary' : ''))) +
          (f.blank && i!==c.slot && c.files[c.slot].played && c.inCover && !c.demo ?
            action('copyAsk','把'+fileNames[c.slot]+'书签誊到这里',i,'nd-line nd-copy-here') : '')+'</article>';
      }).join('') + '</div><footer><small>' + html(c.saveWarning || '进度保存在当前应用或浏览器中。换书签不会清空其他档案。') +
      '</small>' + (c.files[c.slot].played ? action('openModal', '管理当前书签', 'erase', 'nd-line') : '') + '</footer>', null, 'nd-files-window');
  }
  function copyFile(c) {
    if (!c.files[c.copyTo] || !c.files[c.copyTo].blank) return filePage(c);
    return panel('另留一份进度？',fileNames[c.slot]+'书签　→　'+fileNames[c.copyTo]+'书签',
      '<div class="nd-note">'+whale()+'<p>把上次保存的故事、词本、牌谱、尖塔和夜航一起誊到空白书签。<br>你仍在原档里，之后两份进度各自保留。</p></div>'+
      '<footer>'+action('closeModal','取消',null,'btn')+action('copyHere','誊到'+fileNames[c.copyTo]+'书签',c.copyTo,'btn primary')+'</footer>',
      'closeModal','nd-small');
  }
  function confirmTower(run) {
    var pending = run.pendingDraft && !run.pendingDraft.resolved ? '，还有一组牌没选' :
      (run.battleBookmark && run.battleBookmark.battle ? '，战局停在第 ' + run.battleBookmark.battle.turn + ' 回合' : '');
    return panel('放下这一轮的灯？', '钟楼尖塔　/　第 ' + run.currentFloor + ' 层　/　' + names[run.roleId],
      '<div class="nd-note">' + whale() + '<p>你已带着 ' + run.deck.length + ' 张牌走到第 ' + run.currentFloor + ' 层' + pending +
      '。<br>重新开塔会清空这一轮的路线、卡组和塔中收获。<br>夜班档案、词本和已解锁的进阶会保留。</p></div>' +
      '<footer>' + action('closeModal', '留住这轮进度', null, 'btn primary') +
      action('confirmTowerReset', '放弃本轮，重新开塔', null, 'btn danger') + '</footer>', 'closeModal', 'nd-small');
  }
  function confirmErase(c) {
    return panel('重新使用' + fileNames[c.slot] + '书签？', '当前档案　/　' + c.files[c.slot].heading,
      '<div class="nd-note">' + whale() + '<p>这枚书签里的故事、词本、装备、尖塔和夜航书局进度都会清空。<br>想保留这些记录，可以改用另一枚书签。</p></div>' +
      '<footer>' + action('openModal', '保留原档', 'files', 'btn primary') + action('eraseFile', '确认清空这枚书签', c.slot, 'btn danger') + '</footer>', 'closeModal', 'nd-small');
  }
  function receipt(s) {
    var r = s.signed ? s.signer : s.hero;
    var line = { lantern: '我替你留灯，念到哪一页都行。', painter: '空着的半页，够你再画一片海。', clockmaker: '钟声慢一拍，刚好够你翻过去。' }[r];
    return '<div class="backdrop nd-shade"><section class="nd-slip" role="dialog" aria-label="旧书摊续借条">' +
      (s.signed && !s.cartChoice ? root.FogShadowBooth.fold(s,action) :
        '<div class="nd-cloth"><small>雾灯图书馆　·　童书架</small>' + whale() + '<h2>小鲸与第七码头</h2><div>绘本　第七册</div><i></i></div>') +
      '<div class="nd-paper"><div class="nd-ticket-no">借还台　/　夜班存根<span>NO. 007</span></div>' +
      '<h2>续 借 条</h2><div class="nd-rule"><span>书名</span>小鲸与第七码头</div><div class="nd-rule"><span>续期</span>一晚　·　天亮前还</div>' +
      '<div class="nd-rule"><span>经手</span>' + html(names[r]) + '<i class="nd-seal' + (s.signed ? ' ink' : '') + '">' + seals[r] + '</i></div>' +
      '<blockquote>“' + line + '”</blockquote><footer>' +
      (s.signed ? action('closeModal', '收好存根', null, 'nd-ink') :
        action('closeModal', '再想想', null, 'nd-quiet') + action('stampReceipt', '盖下' + names[r] + '的印章', null, 'nd-ink')) +
      '</footer></div></section></div>';
  }

  // 以剧情条件而非面板的解锁状态推导下一件事。旧档可以直接从下一步接续。
  function mainGoal(s, borrowers) {
    function mark(anchor, label, hint, title) {
      return { anchor: anchor, label: label, hint: hint, title: title || '小鲸与第七码头', type: 'main' };
    }
    var f = s.flags;
    var end = s.finalDeliveries;
    if (!s.signed) return mark('lm_street_child', '找旧书摊的孩子，签下续借条', '孩子把拇指压在了日期上。点他头顶的金色记号，走到身边就能说话。');
    if (!s.night1Clears) {
      if (!s.cartChoice) return mark('lm_corridor_cart', '找到蓝白条纹的还书车', '穿过灯架巷和钟楼前庭。书车有两条轨道，先听听孩子的愿望，再决定送什么回去。');
      if (!s.mothCleared) return mark('battle_moth', '从墨蚀蛾翅下取回页角', '越过长廊中庭。要是想探访纸码头，先看看前段漏光的矮柜。');
      return mark('lm_corridordeep_stair', '登上盘梯，向守书者要回末页', '营地的阅览桌可以恢复生命、锻造卡牌。守书者会问起你推走的那辆车。');
    }
    if (!s.night2Cleared) {
      if (!s.bellUnlocked) return mark('lm_bridge_bell', '接好桥头铜管，敲响约定的拍子', '从灯架巷走下层抵达余烬桥。修灯匠敲两下短音，学徒会等最后那下长音。', '汤凉以前');
      if (!s.ledgersBlotted) return mark('lm_workshop_blotting', '在工坊里对齐三本夜班公簿', '向桥头铜管再敲门，就能直接进工坊。试着让三页上的针孔落在同一处。', '汤凉以前');
      return mark('battle_page_beast', '回到桥面，拦下噬页钟兽', '留意钟声里的翻页声。看过公簿的人都说，今晚要防的还有它身边那张残页。', '第一次来的客人');
    }
    if (!s.formerCleared) {
      if (!s.ribbonEvidenceFound) return mark('lm_binder_grandma', '询问祖母，第三根带子系在哪儿', '从灯架巷上层到装订铺。换一位领队，也许会看见另一处细节。', '没有落款的人');
      if (!s.corridorPinholeSeen && !s.secretRouteUnlocked) return mark('clue_pinhole_receipt', '在还书车底找那张旧回执', '装订铺里剩下一根带子。长廊前段，车架下有一张没被墨染到的底联。', '没有落款的人');
      if (!s.clockClothPulled) return mark('lm_clockback_cloth', '用第三根带子拉开旧护布', '回到装订铺，穿过阁楼，走到钟的背面。把回执对着光看。', '没有落款的人');
      return mark('lm_clockback_former', '和门槛旁的守灯人说话', '他留着最后一联。准备好以后，接过那盏借来的灯。', '没有落款的人');
    }
    if (!s.hiddenEndingDone) {
      if (!end.bookbinder) return mark('deliver_bookbinder_slip', '把第三联留在装订铺', '三户可以按任意次序送还。祖母正等着把最后一针缝好。', '让码头来接你');
      if (!end.workshop) return mark('lm_workshop_apprentice', '给修灯匠的学徒送回第二联', '学徒还记得那句没有说完的敲门声。', '让码头来接你');
      return mark('lm_street_child', '将第一联夹回孩子的蓝皮书', '旧书摊那盏灯一直亮着。等他自己画完那一页。', '让码头来接你');
    }
    if (!s.night4Clear) {
      if (!f.towerLetter) return mark('lm_street_renewal', '把续借条最后一行对着灯看', '摊边的纸条上多了一行灰字。那笔迹比整条街的雾还要旧。', '留灯的人');
      if (!f.gateRubbing) return mark('lm_gate_puppet', '向石门前的纸偶借一张拓片', '走上旧书摊旁的露台，往右上山。石碑的背面也有那行字。', '留灯的人');
      if (!f.shrineVow) return mark('lm_shrine_ema', '在旧灯龛读完红绳上的祈签', '山脊雾林有一条隐蔽的兽径。沿着红绳，找到第四盏仍温热的灯。', '留灯的人');
      if (!f.tideJournal) return mark('lm_lamptop_journal', '翻开灯室里的守望者手记', '盘梯壁上有三十年的潮痕。上楼，在灯罩旁找一本薄薄的手记。', '留灯的人');
      return mark('lm_lamptop_keeper', '把最后一行念给守望者听', '灯室的三重影子正在重合。临战前，问问他为什么一直留着这盏灯。', '留灯的人');
    }
    var missing = borrowers.filter(function (b) { return !s.borrowersFound[b.anchor]; });
    if (missing.length) return mark(missing[0].anchor, '寻访' + missing[0].name.split(' · ')[0], '名录还空着 ' + missing.length + ' 页。可以在借书人名录中挑选下一位要见的人。', '灯下的十二封信');
    if (!f.pierLetterRead) return mark('lm_hall_slot', '取出还书口那封没有署名的信', '十二枚书签都齐了。有一封信从借还台的木板缝里钻了出来。', '第七码头');
    if (s.trialCamp) return mark('lm_trial_stele', '回到壁龛，收起第' + s.trialCamp + '潮的营地', '可以带走一张牌，或在火炉旁歇一歇。', '未熄的炉火');
    if (s.trialBestWave < 8) return mark('lm_trial_stele', '去灯塔回廊，听一听八次潮声', '最高纪录 ' + s.trialBestWave + ' / 8。到灯室右侧的回廊找石碑。第四和第八潮后有营火可用。', '八盏长明灯');
    if (!root.PierPage.valid(f.lastPage)) return mark('lm_street_child','回到旧书摊，和孩子画完最后一页','第八码头的纸上留了一块空白。孩子备好了三支笔，等最早签名的人来添一笔。','一起画的第八码头');
    return mark('lm_street_child','晨光里的长街 · 自由探索','孩子已经把绘本放回最低的书架。还有想去的地方，就去吧。夜班簿里可以再翻开你们一起画的那一页。','第八码头 · ' + root.PierPage.choices[f.lastPage].title);
  }

  function journal(s, c) {
    var g = c.target, tab = c.tab || 'trail';
    var content;
    if (tab === 'music') {
      content = root.PierSong.render(s);
    } else if (tab === 'memories') {
      content = root.FogReadings.archive(s) + '<div class="nd-shelf">' + c.memories.map(function (m, i) {
        return '<button type="button" class="nd-memory' + (m.ready ? '' : ' unread') + '"' +
          (m.ready ? ' data-act="replayScene" data-k="' + html(m.id) + '"' : ' disabled') +
          '><div>' + (m.ready ? '<img alt="" src="' + art(m.art) + '">' : icon('lamp')) + '</div><small>卷 ' +
          ('0' + (i + 1)).slice(-2) + '</small><b>' + (m.ready ? html(m.title) : '尚未读到') + '</b>' +
          (m.ready ? icon('right') : '') + '</button>';
      }).join('') + '</div>';
    } else if (tab === 'errands') {
      content = '<div class="nd-errands">' + c.errands.map(function (q) {
        var following = s.tracking === q.id && !q.done;
        var letter=q.done && root.FogShadowBooth.sideFor(s,q);
        var keepsake=letter && letter.ready? action('shadowOpen',icon('pages')+html(q.keepsake)+(letter.unread?'　新回信':'　读回信')+icon('right'),'post:'+letter.act,'nd-mini sh-mail-btn'):
          '<div class="nd-keepsake">' + icon('star') + html(q.keepsake) + '</div>';
        return '<article class="' + (q.done ? 'finished' : following ? 'following' : '') + '"><div><small>' + html(q.place) +
          '</small><span>' + (q.done ? '已收好' : (q.stage + ' / ' + q.total)) + '</span></div><h3>' +
          html(q.title) + '</h3><p>' + html(q.summary) + '</p>' + (q.done ? keepsake :
            action('traceErrand', html(following ? '正在追踪 · 查看路线' : q.label) + icon('right'), q.id, 'nd-mini')) + '</article>';
      }).join('') + '</div>';
    } else {
      var arrow = {left:'←',right:'→',here:'◇'};
      var steps = (c.route && c.route.steps) || [];
      var signs = steps.slice(0, 3).map(function (st, i) {
        var last = !st.toMap && !st.toRoute;
        return '<li><i>' + (i ? ('0' + (i + 1)) : arrow[st.direction]) + '</i><span>' +
          html(last ? g.label : st.text) + '</span></li>';
      }).join('');
      var registered = s.signed ? action('viewReceipt', '看续借条', null, 'nd-line') : '';
      if (c.hasVoices) registered = action('transcript', '回看对白',null,'nd-line') + registered;
      if (root.PierPage.valid(s.flags.lastPage)) registered = action('lastPage','看末页',null,'nd-line') + registered;
      content = '<div class="nd-spread"><article class="nd-trail"><small>' + html(g.type === 'main' ? '今晚的事' : (g.type === 'borrower' ? '寻访借书人' : (g.type === 'music' ? '寻找回声' : '街坊的托付'))) +
        '</small><h3>' + html(g.title) + '</h3><p>' + html(g.hint) + '</p><div class="nd-places"><b>' + icon('lamp') + html(c.destination) + '</b>' +
        '<ol>' + signs + '</ol></div><div class="nd-trail-buttons">' +
        (c.canTravel ? action('journalTravel', '乘灯车到附近', null, 'btn') : '') +
        action('followLamp', (steps.length === 1 ? '走近查看' : '走到下一处') + icon('right'), null, 'btn primary') +
        '</div></article><aside><div class="nd-record-head"><b>书签夹页</b>' + registered + '</div>' +
        '<div class="nd-chronicle">' + c.entries.map(function (e) {
          return '<div><small>' + html(e[0]) + '</small><span>' + html(e[1]) + '</span></div>';
        }).join('') + '</div><div class="nd-census">' + c.counts.map(function (e) {
          return '<span><strong>' + html(e[1]) + '</strong> / ' + html(e[2]) + '<small>' + html(e[0]) + '</small></span>';
        }).join('') + '</div></aside></div>';
    }
    return panel('夜班簿', labelNight(s) + '　/　' + names[s.signer] + '　·　' + c.mapName,
      '<nav class="nd-tabs">' + choice('journalTab', '此刻', 'trail', tab === 'trail') +
      choice('journalTab', '街坊委托', 'errands', tab === 'errands') + choice('journalTab', '回忆', 'memories', tab === 'memories') +
      choice('journalTab', '八音盒　' + root.PierSong.count(s) + ' / 7', 'music', tab === 'music') +
      action('letters', '同伴夜话' + (root.KeeperLetters.readyCount(s) ? ' · 新' : ''), null, 'nd-choice') +
      action('openBorrowerBook', icon('pages') + '借书人名录　' + c.found + ' / 12', null, 'nd-mini') +
      (s.tracking ? action('clearTracking', '回到主线', null, 'nd-mini') : '') +
      '</nav>' + content, null, 'nd-journal');
  }
  function cart(s, selected) {
    var chosen = selected === 'whale' ? 'whale' : 'book';
    return panel('只能推一回的车', '钟楼旧书长廊　/　分岔的铜轨',
      '<div class="nd-cart"><div class="nd-rail"><img alt="蓝白条纹还书车" src="' + art('cart') + '">' +
      '<svg viewBox="0 0 480 118" aria-hidden="true" fill="none" stroke-linecap="round"><path d="M240 0C240 70 320 25 420 104M240 0C240 70 160 25 60 104" stroke="#9c8763" stroke-width="7"/>' +
      '<path d="M240 0C240 70 ' + (chosen === 'book' ? '160 25 60' : '320 25 420') +
      ' 104" stroke="#ffe7a8" stroke-width="5"/><circle cx="240" cy="10" r="9" fill="#ffda89"/></svg>' +
      '<div><span>旧书摊</span><span>近闸</span></div></div><div class="nd-lever">' +
      '<p>蓝皮书压着半只纸鲸。铜闸只肯抬起一次，车上的东西就要跟着它走。</p>' +
      action('cartPick', '<b>把蓝皮书送回摊上</b><small>还书车替你带路，下一战开始时获得 12 点护盾。</small>', 'book', 'nd-track' + (chosen === 'book' ? ' on' : '')) +
      action('cartPick', '<b>让纸鲸压住近闸</b><small>收好蓝皮书，随近闸直达长廊深处的阅览桌。</small>', 'whale', 'nd-track' + (chosen === 'whale' ? ' on' : '')) +
      '<div>' + action('closeModal', '再看一眼', null, 'nd-line') +
      action('cartSend', (chosen === 'book' ? '送书回家' : '推车开闸') + icon('right'), chosen, 'btn primary') + '</div></div></div>',
      'closeModal', 'nd-cart-window');
  }
  root.NightDesk = {
    names: names, labelNight: labelNight, cover: cover, settings: settings, receipt: receipt,
    files: filePage, copyFile:copyFile, erase: confirmErase, confirmTower: confirmTower, sandbox: sandbox, mainGoal: mainGoal, journal: journal, cart: cart, icon: icon
  };
})(window);
