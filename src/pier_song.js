// 留给小鲸的摇篮曲。收集顺序随玩家，演奏顺序随乐谱。没有限时或听音判定。
(function (root) {
  'use strict';
  var lamps = [
    ['hallannex_lamp', '借还台', '小台灯', '到大厅隔壁的馆藏回廊，轻轻拨动台灯的拉绳。', '台灯开关有两格。拉到第二格，灯罩里滚出一粒蓝玻璃珠。它响的那一声，恰好是孩子起头的调子。', 62, '宫'],
    ['plaza_bell', '钟楼前庭', '门廊铜铃', '钟楼前庭最右边，伸手就够得到一串铃。', '第一声藏在铜壳里，第二声落到了鞋上。你抬起鞋跟，铃舌替你把它敲了出来。', 64, '商'],
    ['corridormid_whalebone', '长廊中庭', '鲸骨', '站在钟楼旧书长廊中段的穹顶下，抬头听一听。', '多年以前，造屋的人往鲸骨里塞了一卷薄纸。风从纸心穿过去，一头鲸翻了个身。', 66, '角'],
    ['vaultpier_lamps', '纸码头', '引水灯', '在长廊前段拼好矮柜的帆，穿过书桥，到水面上找七盏小灯。', '你伸手碰了碰第四盏。水面往上昂了昂，一点金黄从水下升起来，挂在你指尖上。', 69, '徵'],
    ['bridgeunder_bollard', '余烬桥下', '石桩', '从余烬桥走下去，过了工坊的门，继续沿着水线向右。', '旧缆绳一松一紧。戴着顶破帽子的石桩清了清嗓子，唱了一句只有船听得懂的话。', 71, '羽'],
    ['attic_ruler', '装订阁楼', '木尺', '去装订铺二楼，找织带机旁翘起一端的量带尺。', '木尺的一头探出了桌沿。你按下去再松开，祖母的顶针沿着桌面跳了三下。', 74, '高宫'],
    ['stair_window', '灯塔盘梯', '雾窗', '沿山道上到灯塔，在盘梯的雾窗旁停一停。', '窗缝里挤进来一小股风。海面上七道白浪立起来，齐齐翻过山脊。最后一个音回家了。', 76, '高商']
  ].map(function (row,i) {
    return { index:i, anchor:'lm_'+row[0], place:row[1], name:row[2], hint:row[3], text:row[4], key:row[5], pitch:row[6] };
  });
  var byAnchor = Object.create(null);
  lamps.forEach(function (l) { byAnchor[l.anchor]=l; });
  // 数字是灯的序号，空拍保持尾音。相邻两小节互相应答。
  var score = [1,2,3,0,4,0,3,2, 1,0,4,3,2,0,0,0,
               3,4,5,0,6,0,5,4, 3,0,2,3,4,0,0,0,
               6,7,6,0,5,0,4,3, 4,0,3,4,5,0,0,0,
               6,0,5,4,3,0,2,3, 1,0,0,0,0,0,0,0];
  function found(s,l) { return !!s.flags['sound_'+l.index]; }
  function count(s) { return lamps.filter(function (l) { return found(s,l); }).length; }
  function target(s,key) {
    var l=byAnchor[key];
    if (!l||found(s,l)) return null;
    return { anchor:l.anchor, type:'music', title:'七盏灯的摇篮曲', label:'听听'+l.place+'的'+l.name, hint:l.hint };
  }
  function drawKey(l,lit) {
    var len=73-l.index*5;
    return '<svg class="ps-lantern" aria-hidden="true" viewBox="0 0 112 168">' +
      '<path d="M46 0h20M56 0v'+len+'" stroke="#b68550" stroke-width="2"/><g transform="translate(56 '+len+')">' +
      '<circle r="42" cy="42" class="ps-halo"/><g stroke="#c59b61" stroke-width="1.8" stroke-linejoin="round">' +
      '<circle r="5" cy="3" fill="none"/><path d="M-28 24L-11 12 0 6 11 12 28 24 21 28H-21Z" fill="#133345"/>' +
      '<path d="M-20 28H20L16 61 0 70-16 61Z" class="ps-glass"/><path d="M-12 28L-8 61M12 28L8 61M-17 61H17M0 70V79" fill="none"/>' +
      '<circle r="3.5" cy="79" fill="#e8b96c"/></g>' +
      (lit?'<path d="M0 32Q1 43 9 45Q1 46 0 56Q-2 46-9 45Q-2 43 0 32" fill="#fffce6"/>':
        '<path d="M-5 42q0-7 5-7t5 7m-12-1H7v11H-7Z" fill="none" stroke="#8ba0a7" stroke-width="2"/>') +
      '</g></svg>';
  }
  function render(s) {
    var n=count(s);
    return '<div class="ps-wrap"><div class="ps-head"><div><small>纸码头的八音盒　 /　拾到 '+n+' 处回声</small>' +
      '<h3>七盏灯的摇篮曲</h3></div><div class="ps-actions">'+
      (s.mute ? '<button class="nd-line" data-act="songUnmute">开启声音</button>' : '') +
      (n===7 ? '<button class="nd-line" data-act="songCover">'+(s.flags.songCover?'换回原来的扉页曲':'设为扉页曲')+'</button>' : '') +
      '<button class="btn primary" data-act="songPlay" '+(n?'':'disabled')+'>'+(n===7?'听完整首':'听已收集的片段')+'</button></div></div>' +
      '<div class="ps-rail">'+lamps.map(function(l){
        var lit=found(s,l), label=lit?l.pitch+' · '+l.name:l.place+' · '+l.name;
        return '<button type="button" class="ps-key '+(lit?'lit':'missing')+'" data-act="'+(lit?'songNote':'songTrack')+
          '" data-k="'+l.anchor+'" aria-label="'+(lit?'敲响':'去找')+label+'">'+drawKey(l,lit)+
          '<small>'+(l.index+1)+'　'+(lit?l.pitch:l.place)+'</small><b>'+l.name+'</b><span>'+(lit?'敲响':(s.tracking===l.anchor?'正在寻找':'去找回声 →'))+'</span></button>';
      }).join('')+'</div><div class="ps-paper"><b id="ps-line">'+(s.mute?'静音中，灯光仍会跟着乐谱亮起。':(n===7?'小鲸睡了，水里的灯还醒着。':'碰一碰暗灯，夜班簿会为你带路。'))+'</b>'+
      '<span>轻点亮灯，或按数字 1–7 自由演奏。<em>1 2 3 —　4 — 3 2　1 — 4 3　2 — — —</em></span></div></div>';
  }
  // 一条基于场景时间的演奏轨。离开本页、暂停应用时不会留下一串异步回调。
  function sequence(s) {
    var n=count(s);
    if(!n) return [];
    if(n===7) return score.slice();
    var out=[];
    lamps.forEach(function(l){ if(found(s,l)) out.push(l.index+1,0); });
    return out.concat([0,0]);
  }
  function play(s,anchor,audio,modal) {
    var l=byAnchor[anchor];
    if(!l||!found(s,l)) return;
    audio.sfx('music_box',{key:l.key,index:l.index});
    if(!modal) return;
    var key=modal.querySelector('[data-k="'+anchor+'"]');
    if(key) {
      key.classList.add('sounding');
      key.setAttribute('data-fade',String(performance.now()+430));
    }
    var p=modal.querySelector('#ps-line');
    if(p) p.textContent=(s.mute?'静音中　':'')+'第'+(l.index+1)+'盏　·　'+l.pitch+'　/　'+l.place+'的'+l.name;
  }
  root.PierSong={ lamps:lamps, cover:score.map(function (n) { return n ? lamps[n-1].key : 0; }), byAnchor:byAnchor, found:found, count:count, target:target, render:render, sequence:sequence, play:play };
})(window);
