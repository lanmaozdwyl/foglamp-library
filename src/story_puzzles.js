// 柜板、铜门铃与夜班公簿。只有做完的步骤会经由 app 写入书签。
(function (root) {
  'use strict';
  var targets = ['旧书摊', '装订铺', '余烬工坊'];
  var descriptions = {
    cabinet: ['漏光的矮柜', '让帆、月亮和海面重新接在一起。', '柜侧刻了一道水线。把三块木板上的浪花都移到这道线上，再推船尾。'],
    bell: ['汤凉以前', '把铜管接到工坊，再敲出修灯匠的暗号。', '右边的管子通往工坊。先敲两下短音，再敲一下长音。灯会替你记住拍子。'],
    blotting: ['三个名字', '让三张纸的针孔对准金线，铺纸，再压印。', '点纸页上方或下方的箭头。三枚针孔发亮后，让当初签字的人来按下吸墨纸。']
  };
  function create(kind, save) {
    var done = kind === 'blotting' && save.ledgersBlotted;
    return {
      kind: kind, offsets: done ? [0,0,0] : (kind === 'cabinet' ? [1,-1,2] : [-2,1,2]),
      joint: save.bellUnlocked ? 2 : Math.max(0, Math.min(2, Number(save.pipeJoint) || 0)),
      hint: false, seq: [], phase: done ? 2 : 0, feedback: '', demo: false
    };
  }
  function button(act, label, key, cl, disabled, aria) {
    return '<button type="button" class="' + (cl || 'fp-button') + '" data-act="' + act + '"' +
      (key == null ? '' : ' data-k="' + key + '"') + (disabled ? ' disabled' : '') +
      (aria ? ' aria-label="' + aria + '"' : '') + '>' + label + '</button>';
  }
  function aligned(p) { return p.offsets.every(function (n) { return n === 0; }); }
  function banner(p) {
    return '<div class="fp-align">' + p.offsets.map(function (n, i) {
      return '<span class="' + (n === 0 ? 'ok' : '') + '">' + ['左', '中', '右'][i] + ' · ' +
        (n === 0 ? '已对齐' : p.hint ? (n > 0 ? '上移 ' + n : '下移 ' + (-n)) : '待对齐') + '</span>';
    }).join('') + '</div>';
  }
  function shift(p, idx, delta) {
    var lift = delta < 0;
    return button('puzzleMove', '<svg viewBox="0 0 40 16" width="36" height="16" fill="none" stroke="currentColor" stroke-width="2.4"><path d="' +
      (lift ? 'M6 14 20 3l14 11' : 'M6 2l14 11L34 2') + '"/></svg>', idx + ',' + delta, 'fp-adjust',
      p.phase > 0 || Math.abs(p.offsets[idx] + delta) > 2, (lift ? '上移' : '下移') + ['左','中','右'][idx] + '页');
  }
  function plank(n, offset) {
    // 三块柜板共用一张连续的木刻底图，拼合时接缝处的弧线完全吻合。
    var waves = '';
    for (var i = 0; i < 8; i++) {
      waves += '<path d="M-5 ' + (209 + i * 13) + 'q30 -13 60 0t60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0" opacity="' + (1 - i * .09) + '"/>';
    }
    return '<svg viewBox="' + (n * 184) + ' 0 184 282" aria-hidden="true" class="fp-board-art" preserveAspectRatio="none">' +
      '<g transform="translate(0 ' + (offset * 22) + ')" fill="none" stroke="#f2ce88" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M0 210H552V340H0Z" fill="#116574" opacity=".36" stroke="none"/>' + waves +
      '<path d="M0 209H552" stroke="#fff2bd" stroke-width="3"/>' +
      '<path d="M91 88Q144 22 189 37M361 102Q412 63 477 77M7 118Q47 88 120 112M16 128Q52 115 83 130" opacity=".63"/>' +
      '<circle cx="181" cy="62" r="39" fill="#e8ab57"/><path d="M167 25Q133 85 207 91Q192 111 159 94Q119 66 159 31Z" fill="#ffe5a2" stroke="none"/>' +
      '<path d="M271 23V190M268 27l54 11-54 11Z" fill="#b4533d"/>' +
      '<path d="M259 45Q232 118 117 166L257 158Z" fill="#f8dfaa"/><path d="M285 57Q380 74 421 164Q352 151 285 159Z" fill="#88c6c7"/>' +
      '<path d="M293 69Q317 114 308 150M307 73Q355 110 350 150M324 84Q367 115 380 151M249 76Q211 135 157 150M245 112Q223 135 192 148" stroke="#826445" stroke-width="1.5"/>' +
      '<path d="M84 176Q249 195 462 169L401 209H126Z" fill="#91532d" stroke-width="3"/><path d="M119 190Q247 205 430 184"/>' +
      '<path d="M480 54v44m-18-22h36M56 43v28M43 57h26M354 14v28m-14-14h28" stroke="#f7d98d"/>' +
      '<path d="M0 197Q55 147 101 187M463 170Q503 126 552 157" stroke="#85bfc2"/>' +
      '</g></svg>';
  }
  function ledger(p, i, ctx) {
    return '<div class="fp-ledger">' +
      '<div class="fp-leaf" style="transform:translateY(' + p.offsets[i] * 23 + 'px)"><small>夜　班　簿</small><b>' +
      ['旧书摊','装订铺','修灯匠家'][i] + '</b><div class="fp-written"><i></i><i></i><i></i><i></i></div>' +
      '<div class="fp-signed">' + ctx.signerName + '</div><div class="fp-hole"></div><div class="fp-note">' +
      ['借　阅','装　订','留　灯'][i] + '</div></div>' +
      (p.phase ? '<div class="fp-tissue' + (p.phase === 2 ? ' marked' : '') + '">' + (p.phase === 2 ? ctx.signerName : '') + '</div>' : '') +
      '</div>';
  }
  function pieces(p, ctx) {
    var isShip = p.kind === 'cabinet';
    return '<div class="fp-pieces ' + (isShip ? 'ship' : 'sheets') + '">' + p.offsets.map(function (n, i) {
      return '<div class="fp-piece' + (!n ? ' aligned' : '') + '">' + shift(p, i, -1) +
        (isShip ? '<div class="fp-plank">' + plank(i, n) + '</div>' : ledger(p, i, ctx)) + shift(p, i, 1) + '</div>';
    }).join('') + '<div class="fp-guide"></div></div>';
  }
  function bell(p, s) {
    var lines = ['M295 244V211Q295 187 269 187H124Q94 187 94 157V101', 'M295 244V101',
      'M295 244V211Q295 187 321 187H466Q496 187 496 157V101'];
    return '<div class="fp-pipes"><svg viewBox="0 0 590 374" aria-hidden="true"><g stroke-linecap="round" fill="none">' +
      lines.map(function (path, i) {
        return '<path d="' + path + '" stroke="#0a1422" stroke-width="25"/><path d="' + path + '" stroke="' +
          (p.joint === i ? '#c79145' : '#614937') + '" stroke-width="17"/><path d="' + path + '" stroke="' +
          (p.joint === i ? '#ffe6a0' : '#a87e50') + '" stroke-width="4"/>';
      }).join('') +
      '<path d="M295 240V350" stroke="#b78447" stroke-width="18"/><path d="M295 240V350" stroke="#ffcf82" stroke-width="5"/>' +
      '<circle cx="295" cy="244" r="46" stroke="#704e2d" stroke-width="9" fill="#1b3342"/>' +
      '<circle cx="295" cy="244" r="42" stroke="#edbf76" stroke-width="2"/>' +
      '<g transform="rotate(' + ((p.joint - 1) * 69) + ' 295 244)"><path d="M295 207l-8 30 8 13 8-13Z" fill="#ffdc7d"/>' +
      '<circle cx="295" cy="244" r="9" fill="#cb7b39" stroke="#fae1a3" stroke-width="3"/></g>' +
      '<path d="M246 369V345Q246 332 263 332H327Q344 332 344 345V369" stroke="#f0bc75" stroke-width="4" fill="#5d4631"/>' +
      '</g></svg><div class="fp-destinations">' + targets.map(function (label, i) {
        return button('puzzlePipe', '<span class="fp-window"></span>' + label, i, 'fp-destination' + (p.joint === i ? ' chosen' : ''), s.bellUnlocked);
      }).join('') + '</div>' + button('puzzleRotate', '↶', -1, 'fp-turn fp-prev', s.bellUnlocked, '向左转动接头') +
      button('puzzleRotate', '↷', 1, 'fp-turn fp-next', s.bellUnlocked, '向右转动接头') + '</div>';
  }
  function render(p, s, ctx) {
    var copy = descriptions[p.kind], ready = aligned(p), controls, guide, main;
    if (p.kind === 'bell') {
      main = bell(p, s);
      guide = s.bellUnlocked ? '从门内回了两声。学徒已经把门推开了。' : (p.joint === 2 ? '工坊的窗亮了。现在，敲给他听。' :
        ['摊主轻轻嘘了一声。有人刚睡着。','祖母正在数针脚。再往右试一扇窗。'][p.joint]);
      controls = s.bellUnlocked ? button('puzzleEnter', '走进工坊', null, 'fp-gold') :
        '<div class="fp-rhythm' + (p.demo ? ' demo' : '') + '">' + [0,1,2].map(function (i) {
          var beat = p.demo ? (i === 2 ? 'long' : 'short') : p.seq[i];
          return '<i class="' + (beat || 'empty') + '">' + (beat === 'long' ? '长' : beat ? '短' : '·') + '</i>';
        }).join('') + '</div><div class="fp-pair">' + button('puzzleTap','●　短音','short','fp-gold') +
        button('puzzleTap','━　长音','long','fp-gold') + '</div><div class="fp-pair">' +
        button('puzzleListen','看拍子') + button('puzzleReset','重新敲') + '</div>';
    } else {
      main = pieces(p, ctx);
      if (p.kind === 'cabinet') {
        guide = ready ? '帆迎着风鼓了起来。船尾正顶着一颗小小的铜钉。' : '点木板上方或下方的箭头，挪动整块木板。先找出笔直的水面。';
        controls = banner(p) + button('puzzlePush', '从船尾推开矮柜', null, 'fp-gold', !ready);
      } else {
        guide = p.phase === 2 ? '三联纸一起变白了。透过纸背，只有三户各自的灯还亮着。' : p.phase === 1 ?
          '压下去，三本簿子上的“' + ctx.signerName + '”就会一起淡去。街坊也许会忘了这个名字。' :
          (ready ? '金线穿过三枚针孔。' + ctx.heroName + '扶稳了桌边的纸。' : '每一页都有一个针孔。顺着金线看，三张纸还差一点。');
        controls = banner(p) + (p.phase === 2 ? button('closePuzzle','收好三联纸',null,'fp-gold') :
          p.phase === 1 ? button('puzzleStamp','由' + ctx.signerName + '按下吸墨纸', null, 'fp-gold') + button('puzzleLift','先揭起来') :
          button('puzzleFlatten', '铺平吸墨纸', null, 'fp-gold', !ready));
      }
    }
    return '<div class="backdrop fp-shade"><section class="fp-case" role="dialog" aria-label="' + copy[0] + '"><header><div><small>雾 灯 记 事　 /　' +
      (p.kind === 'cabinet' ? '长廊前段' : p.kind === 'bell' ? '余烬桥头' : '余烬工坊') + '</small><h2>' + copy[0] + '</h2></div>' +
      button('closePuzzle', '收起　×') + '</header><div class="fp-layout"><div class="fp-machine">' + main +
      '</div><aside><h3>' + copy[1] + '</h3><p aria-live="polite">' + (p.feedback || guide) + '</p><div class="fp-controls">' + controls +
      '</div></aside></div><footer><span>' + (p.hint ? copy[2] : (p.kind === 'bell' ? '静音时也可以看灯光和拍子的长短。' : '不需要拖动。可以先收起，稍后再来。')) + '</span>' +
      button('puzzleHint', p.hint ? '藏起提示' : '借一点提示') + '</footer></section></div>';
  }
  function handle(p, act, k, s) {
    var result = { handled: true, sound: 'click' };
    p.feedback = '';
    if (act === 'puzzleHint') { p.hint = !p.hint; return result; }
    if (act === 'puzzleMove' && !p.phase && p.kind !== 'bell') {
      var a = k.split(','), i = Number(a[0]), d = Number(a[1]);
      if ((d === -1 || d === 1) && Math.abs(p.offsets[i] + d) <= 2) {
        p.offsets[i] += d; result.sound = p.offsets[i] ? 'turn' : 'chime';
      }
    } else if (act === 'puzzlePush' && p.kind === 'cabinet' && aligned(p)) {
      result.solved = 'cabinet'; result.sound = 'win';
    } else if (act === 'puzzleFlatten' && p.kind === 'blotting' && !p.phase && aligned(p)) {
      p.phase = 1; result.sound = 'turn';
    } else if (act === 'puzzleLift' && p.phase === 1) {
      p.phase = 0; result.sound = 'turn';
    } else if (act === 'puzzleStamp' && p.phase === 1 && !s.ledgersBlotted && p.kind === 'blotting') {
      p.phase = 2; result.sound = 'stamp'; result.solved = 'blotting';
    } else if (p.kind === 'bell') {
      if (act === 'puzzleEnter' && s.bellUnlocked) { result.solved = 'bell'; result.sound = 'open'; }
      else if (act === 'puzzleRotate' || act === 'puzzlePipe') {
        p.joint = act === 'puzzlePipe' ? Number(k) : (p.joint + Number(k) + 3) % 3;
        result.joint = p.joint; p.seq = []; p.demo = false; result.sound = p.joint === 2 ? 'chime' : 'turn';
      } else if (act === 'puzzleReset') { p.seq = []; p.demo = false; }
      else if (act === 'puzzleListen') {
        p.demo = true; p.seq = []; result.sound = 'pattern_demo';
        p.feedback = '示范　短 · 短 · 长。点下第一拍，就轮到你了。';
      } else if (act === 'puzzleTap') {
        p.demo = false;
        result.sound = k === 'long' ? 'knock_long' : 'knock_short';
        if (p.joint !== 2) p.feedback = targets[p.joint] + '的门响了。试着把接头转向工坊。';
        else if (k !== ['short','short','long'][p.seq.length]) {
          p.feedback = '屋里有人应了一声。等一等，从第一个短音重新开始。'; p.seq = [];
        } else {
          p.seq.push(k);
          if (p.seq.length === 3) result.solved = 'bell';
          else p.feedback = p.seq.length === 1 ? '炉门边的一盏灯亮了。' : '第二盏也亮了。只差一声了。';
        }
      } else return null;
    } else return null;
    return result;
  }
  root.FogStoryPuzzles = { create: create, render: render, handle: handle };
})(window);
