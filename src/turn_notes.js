// 战斗里的随身小册。所有预估沿用出牌和回合结算规则，不改动场上状态。
(function (root) {
  'use strict';
  function h(s) {
    return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function hasPendulum(b) { return (b.blessings||[]).indexOf('blessing_pendulum_heart')>=0; }
  function canSave(b) { return !!b.hand.length && (b.roleId==='clockmaker'||hasPendulum(b)); }
  function forecast(b,engine) {
    var copy=JSON.parse(JSON.stringify(b));
    var outcome=engine.endTurn(copy,-1);
    return { loss:Math.max(0,b.heroHp-copy.heroHp), hp:copy.heroHp, result:copy.result,
      doom:outcome.doomExecutions||[], lamp:outcome.keptLamp };
  }
  // 墨印在敌人行动后才结算，同一张群攻牌可能同时触发两种击倒。
  function instant(p) {
    return p.targets.some(function(t){ return t.projectedHpAfter<=0; });
  }
  function delayed(p) {
    return p.targets.some(function(t){ return t.willDoomExecute; });
  }
  function badge(foe,projection) {
    if (!foe.alive) return '';
    if (projection && projection.projectedHpAfter<=0) return '可先击倒';
    if (projection && projection.willDoomExecute || foe.statuses.doom>=foe.hp) return '行动后触发墨印';
    return '';
  }
  function preview(p) {
    var parts=['【'+p.card.name+'】'];
    if(!p.canAfford) return parts[0]+' 还差 '+(p.effectiveCost-p.energyAfter)+' 点能量';
    if(p.hpDmg>0) parts.push('预计 '+p.hpDmg+' 伤');
    if(p.gainBlock>0) parts.push('护盾 +'+p.gainBlock);
    if(p.selfDamage) parts.push('自损 '+p.selfDamage);
    if(p.drawCount) parts.push('抽 '+p.drawCount+' 牌');
    if(p.scryCount) parts.push('观星 '+p.scryCount);
    if(p.willShatterArmor) parts.push('破甲');
    if(p.willBreak) parts.push('破势');
    if(instant(p)) parts.push('可先击倒');
    if(delayed(p)) parts.push('敌人行动后触发墨印');
    return parts.join(' · ');
  }
  function summary(p) {
    var items=[];
    if(p.projectedHpLoss) items.push('伤害 '+p.projectedHpLoss);
    if(p.armorAbsorb) items.push('削甲 '+p.armorAbsorb);
    if(p.gainBlock) items.push('盾 +'+p.gainBlock);
    if(p.energyGain) items.push('能量 +'+p.energyGain);
    if(p.drawCount) items.push('抽 '+p.drawCount);
    if(p.scryCount) items.push('观星 '+p.scryCount);
    if(p.selfDamage) items.push('自损 '+p.selfDamage);
    if(instant(p)) items.push(p.allLethal&&!delayed(p)?'可收尾':'可先击倒');
    if(delayed(p)) items.push('敌人行动后触发墨印');
    if(p.willBreak) items.push('可破势');
    if(p.isLitSlot) items.push('留下可得 10 盾');
    if(p.affliction==='fog_burn') items.push('留下灼烧 3');
    return items.join('　') || p.card.description;
  }
  function hint(b,plans,pred) {
    var affordable=plans.filter(function(p){return p.canAfford && p.selfDamage<b.heroHp;});
    function best(fn){return affordable.filter(fn)[0];}
    var finish=best(function(p){return p.allLethal&&!delayed(p)&&!p.selfDamage;});
    var guard=affordable.filter(function(p){return p.gainBlock>0;}).sort(function(a,c){return c.gainBlock-a.gainBlock;})[0];
    var lethal=best(function(p){return instant(p);});
    var burn=best(function(p){return p.affliction==='fog_burn';});
    var breaker=best(function(p){return p.willBreak;});
    if(finish) return '「'+finish.card.name+'」有机会结束战斗。确认目标和费用后，回到手牌打出它。';
    if(b.resonance>=100) return '共鸣已经蓄满。可以先用左下角的共鸣技，再决定剩下的牌。';
    if(pred.result==='lose' && b.vcCooldown===0 && b.roleId!=='lantern') return '这样结束会熄灯。先看看左上角凌霜的换阵战吼，她能在敌人动手前补盾。';
    if(lethal) return '「'+lethal.card.name+'」有机会先击倒一个对手。它倒下后，再看剩下的攻击够不够挡。';
    if(pred.loss>0 && (pred.doom.length || best(delayed))) return '墨印要等对方出手后才生效。先挡住这一拍，再等墨迹合拢。';
    if(burn) return '手里的「'+burn.card.name+'」带有雾灼。把它打出去，回合末就能少挨一次灼烧。';
    if(pred.loss>0 && guard) return '「'+guard.card.name+'」能加 '+guard.gainBlock+' 点盾。若先打出它，记得给后面想出的牌留够能量。';
    if(breaker) return '「'+breaker.card.name+'」能破势，下一拍的招式会变弱。这一拍还要留心防守。';
    if(!affordable.length && plans.some(function(p){return p.canAfford;})) return '能量够用的牌都会耗尽生命。先看看灵油和换阵，或保留手牌。';
    if(!affordable.length) return b.vcCooldown===0?'能出的牌用完了。换阵不耗能量，看看同伴能否帮忙。':'可以结束回合了。手中带有留灯标记的牌会给下一回合增加护盾。';
    if(pred.loss>0) return '留意对手头顶的连击和削盾。灵油不消耗出牌能量，用掉一瓶就少一瓶。';
    return '眼下可以安全过招。先点敌人换目标，点牌打出。想先看效果，可以按住牌往上拖，再拖回手边松开。';
  }
  function overview(b,engine,target,coach,marked) {
    var p=forecast(b,engine);
    var plans=b.hand.map(function(card,i) { return engine.previewPlay(b,i,target); }).filter(Boolean);
    var recommendation=hint(b,plans,p);
    var faces=b.enemies.filter(function(e){return e.alive;}).map(function(e){
      var intent=e.intent||{}, hits=(intent.hits||[]).join(' + ');
      var desc=[intent.name||'等待'];
      if(hits) desc.push(hits);
      if(intent.shred) desc.push('削盾 '+intent.shred);
      if(e.breakTarget) desc.push(e.broken?'已破势':'破势 '+e.breakDealt+'/'+e.breakTarget);
      if(intent.apply_vulnerable) desc.push('易伤');
      if(intent.afflict) desc.push('污染手牌');
      return '<button type="button" class="tn-foe'+(e.index===target?' on':'')+'" data-act="notesTarget" data-k="'+e.index+'">'+
        '<b>'+h(e.name)+'<small>　生命 '+e.hp+'　护甲 '+e.armor+'</small></b><span>'+h(desc.join('　'))+'</span></button>';
    }).join('');
    var overviewLabel=p.result==='lose'?'灯会熄灭':(p.loss?'生命 −'+p.loss:'不会受伤');
    var chosen=b.enemies[target];
    return '<div class="backdrop nd-shade tn-back"><section role="dialog" aria-label="战况" class="nd-window tn-book">'+
      '<header><div><small>第 '+b.turn+' 回合　/　'+h(b.encounterName)+'</small><h2>这一回合</h2></div>'+
      '<div class="row rp-notes-actions">'+(marked?'<button class="nd-choice" data-act="discardDraft">收起便笺</button>':'')+
      '<button type="button" class="nd-choice" data-act="setCoach" aria-pressed="'+!!coach+'">临场提词　'+(coach?'开':'关')+'</button>'+
      '<button type="button" class="nd-choice rp-idea" data-act="startDraft">纸上试排</button>'+
      '<button class="nd-close" data-act="closeTurnNotes">回到手牌　×</button></div></header>'+
      '<div class="tn-columns"><div class="tn-left"><div class="tn-forecast '+(p.loss?'hurt':'')+'"><span>现在结束回合</span>'+
      '<strong>'+overviewLabel+'</strong><span>'+b.heroHp+' → '+p.hp+'</span></div>'+
      '<div class="tn-targets">'+faces+'</div>'+
      '<div class="tn-hint">'+h(recommendation)+'</div></div>'+
      '<div class="tn-right"><div class="row between"><b>对准 '+h(chosen&&chosen.name)+'</b><span>能量 '+b.energy+'　护盾 '+b.block+'</span></div>'+
      '<div class="tn-hand scroll">'+(plans.map(function(card){
        return '<button type="button" class="tn-line'+(!card.canAfford?' spent':'')+'" data-act="inspectCard" data-k="'+card.slot+'"><i>'+card.effectiveCost+'</i><b>'+h(card.card.name)+'</b>'+
        '<span>'+h(card.canAfford?summary(card):'还差 '+(card.effectiveCost-b.energy)+' 点能量')+'</span><em>›</em></button>';
      }).join('')||'<p>手牌已用完。</p>')+'</div><small>点敌人切换目标，点牌放大查看。暴击可能增加伤害。</small></div></div></section></div>';
  }
  // 只向战斗引擎索取预估。切换查看对象不会移动手牌，也不消耗本回合的随机数。
  function inspect(b,engine,cardPrint,state) {
    var p=engine.previewPlay(b,state.slot,state.target);
    if (!p) return overview(b,engine,b.enemies.filter(function(e){return e.alive;})[0].index);
    var c=p.card, group=p.targetMode==='all_enemies', single=p.targetMode==='enemy';
    var target=b.enemies[p.targetIndex];
    var def=root.FOG_DATA.combat, extra=[], self=[], now=[];
    var seal=p.enchant && def.enchantment_defs[p.enchant], aff=p.affliction && def.affliction_defs[p.affliction];
    if (seal) extra.push(seal.name+'印 · '+seal.desc);
    if (aff) extra.push(aff.name+' · '+aff.desc);
    if (p.entry.fromKept) extra.push('上一回合留下的牌，可以触发留牌效果。');
    if (c.exhaust) extra.push('消耗 · 打出后，这场战斗不再抽到它。');
    if (p.isPower) extra.push('能力 · 打出后持续到这场战斗结束。');
    if (p.gainBlock) self.push('护盾 '+b.block+' → '+(b.block+p.gainBlock));
    if (p.selfDamage) self.push('生命 '+b.heroHp+' → '+Math.max(0,b.heroHp-p.selfDamage));
    if (p.energyGain) self.push('回能 '+p.energyGain);
    if (p.scryCount) self.push('观星 '+p.scryCount);
    if (p.drawCount) self.push('抽牌 '+p.drawCount);
    if (p.borrowTriggered) now.push('借光生效');
    if (p.inkConsumed) now.push('消耗墨痕 '+b.ink);
    if (p.addInk) now.push('墨痕 +'+p.addInk);
    if (c.add_block_to_damage) now.push('护盾附伤 +'+b.block);
    if (c.empty_energy_bonus && p.canAfford && p.energyAfter===0) now.push('用尽能量 +'+c.empty_energy_bonus);
    var targets=(single||group)?b.enemies.filter(function(e){return e.alive;}).map(function(e){
      var t=group?p.targets.filter(function(x){return x.enemyIndex===e.index;})[0]:
        engine.previewPlay(b,state.slot,e.index).targets[0];
      var selected=group||e.index===p.targetIndex;
      var effects=[];
      if (t.armorAbsorb) effects.push('削甲 '+t.armorAbsorb);
      if (t.willBreak) effects.push('可破势');
      if (t.appliedStatuses.weak) effects.push('虚弱 +'+t.appliedStatuses.weak);
      if (t.appliedStatuses.vulnerable) effects.push('易伤 +'+t.appliedStatuses.vulnerable);
      if (t.doomAdd) effects.push('墨印 +'+t.doomAdd);
      var label=badge(e,t);
      if (label) effects.push(label);
      if (!effects.length) effects.push('护甲 '+e.armor);
      var body='<span><b>'+h(e.name)+'</b><strong>生命 '+e.hp+' → '+t.projectedHpAfter+'</strong></span>'+
        '<small>'+h(effects.join('　'))+'</small>';
      if (group) return '<div class="tn-impact on">'+body+'</div>';
      return '<button type="button" class="tn-impact'+(selected?' on':'')+'" aria-pressed="'+selected+'" data-act="aimCard" data-k="'+e.index+'">'+body+'</button>';
    }).join(''):'';
    var warning=!p.canAfford?'还少 '+(p.effectiveCost-b.energy)+' 点能量，先看看别的牌。':
      p.selfDamage>=b.heroHp?'注意，打出这张牌会耗尽生命。':
      delayed(p)?'墨印在对方出招后才结算，别忘了留盾。':
      single?'点敌人切换目标。这里按未暴击的伤害预估。':
      group?'一次命中所有敌人，伤害按未暴击预估。':'这张牌作用于自己，无需选择敌人。';
    var playLabel=!p.canAfford?'能量不足':(single?'打向'+target.name:(group?'打向全体':'打出这张牌'));
    return '<div class="backdrop nd-shade tn-back"><section class="nd-window tn-book tn-inspect" role="dialog" aria-label="手牌细读">'+
      '<header><div><small>手牌　'+(state.slot+1)+' / '+b.hand.length+'　·　第 '+b.turn+' 回合</small><h2>'+h(c.name)+'</h2></div>'+
        '<div class="row"><button type="button" class="nd-choice rp-idea" data-act="startDraft">用这张试排</button>'+
        '<button type="button" class="nd-choice" data-act="pageCard" data-k="-1"'+(b.hand.length<2?' disabled':'')+'>‹　上一张</button>'+
        '<button type="button" class="nd-choice" data-act="pageCard" data-k="1"'+(b.hand.length<2?' disabled':'')+'>下一张　›</button>'+
        '<button type="button" class="nd-close" data-act="closeTurnNotes">'+(state.origin?'回到战况':'收起手牌')+'　×</button></div></header>'+
      '<div class="tn-inside"><div class="tn-leaf scroll"><div>'+cardPrint(c)+'<i>'+p.effectiveCost+'</i></div><p>'+h(c.description)+'</p>'+
      extra.map(function(t){return '<small>'+h(t)+'</small>';}).join('')+'</div>'+
      '<div class="tn-estimates scroll"><div class="row between"><b>'+(p.canAfford?'出牌预估':'能量充足时的效果')+'</b><span>能量 '+(p.canAfford?b.energy+' → '+p.energyAfter:b.energy+' / 需要 '+p.effectiveCost)+'</span></div>'+
      (self.length?'<p>'+h(self.join('　'))+'</p>':'')+(now.length?'<p>'+h(now.join('　'))+'</p>':'')+
      (targets||'<div class="tn-self">'+root.NightDesk.icon('lamp')+'<b>对自己使用</b><small>当前生命 '+b.heroHp+'　·　当前护盾 '+b.block+'</small></div>')+
      '</div></div><footer><small'+(p.selfDamage>=b.heroHp?' class="tn-risk"':'')+'>'+h(warning)+'</small>'+
      '<button type="button" class="btn primary" data-act="playInspected"'+(p.canAfford?'':' disabled')+'>'+h(playLabel)+'</button></footer></section></div>';
  }
  function keep(b,engine,keepMark) {
    var less=hasPendulum(b)&&b.roleId==='clockmaker';
    var cards=b.hand.map(function(entry,i){
      var c=engine.getCard(entry.id,entry.upgraded,entry.enchant);
      if(!c) return '';
      var mark=entry.affliction==='lamp_lit'?'留灯 · 自动保留并加盾':(c.retain?'自动保留':(entry.affliction==='fog_burn'?'雾灼 · 仍会结算灼烧':'带入下回合'));
      return '<button type="button" class="tn-keep-card'+(keepMark===i?' rp-marked':'')+'" data-act="keepAndEnd" data-k="'+i+'"><small>'+h(mark)+'</small>'+
        '<b>'+h(c.name)+'</b><span>'+h(c.description)+'</span><em>'+c.cost+' 费　·　留这张</em></button>';
    }).join('');
    return '<div class="backdrop nd-shade tn-back"><section class="nd-window tn-book tn-keep" role="dialog" aria-label="选择留牌">'+
      '<header><div><small>'+(less?'摆锤之心　/　选中的牌下回合费用减一':'有保留或留灯标记的牌会自动留下')+'</small><h2>想把哪张牌留到下回合？</h2></div>'+
      '<button type="button" class="nd-close" data-act="closeTurnNotes">继续出牌　×</button></header>'+
      '<div class="tn-select scroll">'+cards+'</div><footer><small>点一张牌就会结束回合，其他未保留的牌进入弃牌堆。</small>'+
      '<button type="button" class="btn'+(keepMark===-1?' rp-marked':'')+'" data-act="keepAndEnd" data-k="-1">不额外留牌，结束回合</button></footer></section></div>';
  }
  root.FogTurnNotes={ inspect:inspect, overview:overview, keep:keep, canSave:canSave, instant:instant, preview:preview, badge:badge };
})(window);
