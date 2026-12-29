'use strict';
// 只读规则核对。使用合成书签与字符串模板，不启动主游戏、战斗或任何浏览器。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const base = path.resolve(__dirname,'..');
const read = name => fs.readFileSync(path.join(base,name),'utf8');
const bank = name => JSON.parse(read('data/'+name+'.json'));
const english = bank('english_bank_v2');
const jobs = ['eq_stall_family','eq_lamp_apprentice','eq_binder_grandma','eq_wharf_faction'].map(id=>({id, done:false}));
const root = {
  FOG_DATA:{english, combat:{}, prog:{}},
  createCombatEngineV3:()=>new Proxy({}, {get(){throw Error('不演算战斗');}}),
  FogErrands:{list:()=>jobs}, NightDesk:{names:{}}
};
const now = 1800000000000;
const vmScope = vm.createContext({window:root, Date:class extends Date{static now(){return now;}}});
for(const name of ['merchant_haggle_and_sm2','shadow_plays','shadow_lines','shadow_rules','shadow_art','shadow_booth','shadow_reading','shadow_views']){
  vm.runInContext(read('src/'+name+'.js'), vmScope, {filename:name+'.js'});
}
const sm2 = root.createHaggleSm2Rules(english,bank('word_enchantments'),bank('haggle_and_sm2_data'));
const R=root.FogTheatreRules, L=root.FogShadowLines, B=root.FogShadowBooth, V=root.FogShadowViews;
const clone=x=>JSON.parse(JSON.stringify(x));
const save=s=>{const stored=clone(s);stored.theatre=R.normalize(stored.theatre);return stored;};
const fresh=()=>({theatre:R.normalize(),vocab:{}});
const row=(s,i)=>s.theatre.entries[i];
const host=s=>({
  state:()=>s, persist(){}, storage:()=>'', label:()=>'回扉页',
  record(id,yes){s.vocab[id]=sm2.updateSm2Record(s.vocab[id],yes,now);}
});
const answer=(i,t)=>L.options(i,t).indexOf(L.lib[i].lines[t].word);
assert.equal(L.lib.length,12);
const unplayed=fresh();
assert.equal(L.guess(host(unplayed),0,0,answer(0,0)),null);
assert.equal(L.count(unplayed.theatre),0);

// 已有票、最佳排法、待续步骤可以并存。回看时保护全部记录。
const prior=fresh(), entry=row(prior,0);
Object.assign(entry,{done:true,gold:true,best:[['card',2,0],['card',0,0]],trail:[['card',2,0]]});
const restored=save(prior);
assert.deepEqual(clone(restored),clone(prior));
assert.deepEqual(clone(R.tally(restored.theatre)),{done:1,gold:1,active:1});
const frozen=JSON.stringify(restored), review={review:true};
R.back(restored.theatre,0,review,0);
assert.equal(R.move(restored.theatre,0,review,['end']),null);
assert.equal(JSON.stringify(restored),frozen);
assert.equal(R.normalize({entries:[{trail:[['not-a-command']]}]}).entries[0].trail.length,0);

let evaluated=0, printed=0;
const ids=new Set();
for(let i=0;i<12;i++)for(let t=0;t<3;t++){
  const q=L.lib[i].lines[t], id=q.question.id, yes=answer(i,t), no=(yes+1)%3;
  ids.add(id);
  assert.equal(L.options(i,t).length,3);
  assert.equal(new Set(L.options(i,t)).size,3);
  assert.ok(yes>=0);
  for(const mode of ['new','due','wrong','early','hint']){
    let s=fresh();
    row(s,i).done=true;
    if(mode==='due'||mode==='early')s.vocab[id]={seen:2,right:2,wrong:0,nextReviewAt:now+(mode==='early'?60000:0)};
    if(mode==='hint')row(s,i).lines[t].hint=true;
    s=save(s);
    const before=JSON.stringify(s.vocab[id]);
    if(mode==='wrong'){
      assert.equal(L.guess(host(s),i,t,no),false);
      s=save(s);
      assert.equal(L.guess(host(s),i,t,no),null);
    }
    assert.equal(L.guess(host(s),i,t,yes),true);
    s=save(s);
    const after=JSON.stringify(s.vocab[id]);
    assert.equal(L.guess(host(s),i,t,yes),null);
    assert.equal(JSON.stringify(s.vocab[id]),after);
    assert.equal(L.level(row(s,i),0),t);
    assert.equal(L.count(s.theatre),1);
    if(mode==='early'||mode==='hint'){
      assert.equal(before,after);
      assert.equal(row(s,i).lines[t].scored,0);
    }else{
      assert.equal(s.vocab[id].seen,mode==='due'?3:1);
      assert.equal(s.vocab[id].wrong,mode==='wrong'?1:0);
      assert.equal(s.vocab[id].right,mode==='wrong'?0:mode==='due'?3:1);
      assert.equal(row(s,i).lines[t].scored,mode==='wrong'?-1:1);
    }
    evaluated++;
  }
}
assert.equal(ids.size,36);
let s=fresh();
for(let i=0;i<12;i++){
  const act=Math.floor(i/3), job=jobs[act];
  row(s,i).done=true;
  for(let t=0;t<3;t++){
    const page=V.render(s,{i,level:t,page:'lines',sets:[]},host(s));
    assert.equal((page.match(/data-k="guess:/g)||[]).length,3);
    assert.ok(page.includes('data-k="hint"'));
    assert.equal(L.guess(host(s),i,t,answer(i,t)),true);
    s=save(s);
    assert.equal(L.count(s.theatre),i+1);
    assert.equal(L.count(s.theatre,act),i%3+1);
    const done=V.render(s,{i,level:t,page:'lines',sets:[]},host(s));
    assert.equal(done.includes('data-k="perform"'),i%3===2);
    assert.equal(done.includes('data-k="longShow"'),i===11);
    printed+=2;
  }
  if(i%3===0 && act%2===0)job.done=true;
  if(i%3!==2){assert.equal(B.mail(s,act).ready,false);continue;}
  if(!job.done){assert.equal(B.mail(s,act).ready,false);job.done=true;}
  assert.equal(B.mail(s,act).unread,true);
  assert.equal(B.inbox(s).length,1);
  s.theatre.post|=1<<act;
  s=save(s);
  assert.equal(B.inbox(s).length,0);
  assert.equal(B.mail(s,act).ready,true);
}
assert.equal(s.theatre.post,15);
assert.equal(L.count(s.theatre),12);
let movies=0;
for(const size of [3,12])for(let i=0;i<12;i++)for(const hideText of [false,true])for(let t=0;t<3;t++){
  const baseIdx=size===3?3*Math.floor(i/3):0;
  row(s,i).track=t;
  const plan={i,page:'cinema',sets:[],autoplay:true,hideText,showFirst:baseIdx,showEnd:baseIdx+size-1};
  const sentence=L.lib[i].lines[t], snapshot=JSON.stringify(s);
  const html=V.render(s,plan,host(s));
  assert.equal(JSON.stringify(s),snapshot);
  const buttons=Array.from(html.matchAll(/<button [^>]*data-k="frame:(\d+)"[^>]*>(\d+)<\/button>/g));
  assert.equal(buttons.length,size);
  for(let n=0;n<size;n++){
    const [tag,idx,number]=buttons[n];
    assert.equal(+idx,baseIdx+n);
    assert.equal(+number,n+1);
    assert.equal(tag.includes('aria-current="step"'),+idx===i);
    assert.ok(tag.includes(root.FogPlays.plays[+idx].title));
  }
  assert.ok(html.includes('<strong>'+sentence.word+'</strong>'));
  assert.equal(html.includes(sentence.meaning),!hideText);
  assert.equal((html.match(/class="sh-post-actor /g)||[]).length,root.FogPlays.plays[i].cast.length);
  movies++;
}
const style=read('src/shadow.css');
const rule=selector=>style.slice(style.indexOf(selector+'{')).split('}')[0];
assert.match(rule('.sh-cinema-bar .sh-progress'),/min-height:46px/);
assert.doesNotMatch(rule('.sh-cinema-bar .sh-progress'),/overflow:hidden/);
assert.match(rule('.sh-cinema-bar .sh-dot'),/flex:1 0 46px/);
assert.match(rule('.sh-action-scene'),/grid-template-rows:auto minmax\(150px,1fr\) auto/);
assert.doesNotMatch(rule('.sh-action-scene .sh-line-stage'),/position:absolute/);
assert.doesNotMatch(rule('.sh-lines-panel'),/display:grid/);

// F-P2-1。接通原本的按钮委托、宿主进入/返回和戏台 render/key。
// 字符串模板只提取按钮次序。试演使用合成首帧或开场失败的回退页，不演算战斗。
function focusChecks() {
  const {part}=require('./offline_rules.cjs');
  let frame=[],popup=[],outside=[],focuses=0,quick=0,failed=0,fallback=false;
  const events={},ui={keys:{},charPick:'lantern'},state=fresh();
  state.signer='painter';
  const listen=(type,fn)=>{events[type]=fn;};
  const document={body:{tagName:'BODY',getAttribute:()=>null},activeElement:null,addEventListener:listen,querySelectorAll:select};
  function select(css){
    if(css.includes('shadowOpen'))return outside;
    const buttons=css.startsWith('.sh-popup')?popup:frame;
    return css.includes(':not(:disabled)')?buttons.filter(b=>!b.disabled):buttons;
  }
  function button(act,key,layer,disabled=false){
    return {tagName:'BUTTON',disabled,layer,
      getAttribute:n=>n==='data-act'?act:key,
      closest(css){return css==='[data-act]' || (css==='.sh-popup' && layer==='popup')?this:null;},
      matches(){throw Error('此模拟环境没有 :focus-visible');},
      focus(){assert.equal(this.disabled,false);document.activeElement=this;focuses++;}
    };
  }
  function buttons(html,layer){
    return Array.from(html.matchAll(/<button [^>]*data-act="shadow" data-k="([^"]+)"[^>]*>/g),
      ([tag,key])=>button('shadow',key,layer,tag.includes(' disabled')));
  }
  const node={
    contains(el){return frame.includes(el)||popup.includes(el);},
    querySelectorAll:select,
    querySelector(css){
      if(css==='.sh-popup')return popup[0]||null;
      if(css.startsWith('.sh-popup '))return popup[0]||frame.find(b=>b.getAttribute('data-k')==='start')||null;
      return null;
    },
    set innerHTML(html){
      if(this.contains(document.activeElement))document.activeElement=document.body;
      const [main,top='']=html.split('<section class="sh-panel sh-popup');
      frame=buttons(main,'frame');popup=buttons(top,'popup');
      if(ui.screen==='handbook')frame[0].disabled=true; // 合成第一个按钮不可用的边界
    }
  };
  const win={...root,FogTheatreRules:{...R,preview:()=>null,guide:()=>null,open(d,i){
    if(fallback){failed++;return null;}
    quick++;
    const p=root.FogPlays.plays[i];
    const b={roleId:p.role,turn:1,heroHp:p.life,heroMaxHp:p.life,heroStatuses:{},block:0,energy:3,
      enemies:p.cast.map(()=>({alive:true,hp:1,maxHp:1,statuses:{},intent:{hits:[],name:'待机'}})),
      hand:[],drawPile:[],discardPile:[]};
    return {pos:0,review:false,frames:[{b,title:p.title,stats:{}}]};
  }}};
  const ctx=vm.createContext({
    window:win,document,stage:{addEventListener:listen},S:state,ui,ROLES:['lantern','painter','clockmaker'],
    activeSlot:0,saveWarning:'',previewMode:false,readBlocked:false,performance:{now:()=>10},
    audio:{sfx(){},unlock(){}},room:{add(){}},esc:String,readingMusic:()=>false,
    persist(){},cardPrint(){},toast(){},recordVocabAnswer(){},stopMotion(){},hideAreaBanner(){},
    buildZoneEntities:()=>[],renderModal(){ctx.theatre.render(node);},
    renderAll(){frame=[];popup=[];document.activeElement=document.body;},
    openDialogue(lines,choices){ui.screen='dialogue';ui.dialogue={lines,choices,idx:0};}
  });
  vm.runInContext(read('src/shadow_views.js'),ctx);
  vm.runInContext(read('src/shadow_stage.js'),ctx);
  vm.runInContext(part('  var theatre = window.createShadowStage(', '  var voyage = ')+
    part("  stage.addEventListener('click'",'  function enableFullDemo(')+
    part('  function handleAction(',"    if (ui.modal==='outfit')")+
    part("    if (act === 'dlgChoice'",'    // === v1.1 深度战斗交互')+'}\n'+
    part("  document.addEventListener('keydown'",'  function fitStage()'),ctx);
  const street=vm.runInContext('(function(id){'+part("    if (id==='shadow_booth')", "    if (id==='river_stall'")+'})',ctx);
  const send=(type,code,extra={})=>{
    let stopped=false;
    events[type]({type,code,key:code==='Space'?' ':code,target:document.activeElement,
      preventDefault(){stopped=true;},...extra});
    return stopped;
  };
  const down=(code,extra)=>send('keydown',code,extra);
  const click=(target,detail=0,pointerType='')=>events.click({target,detail,pointerType});
  const active=()=>select((popup.length?'.sh-popup ':'.sh-frame ')+'.sh-btn:not(:disabled)');
  let keyboardCases=0;
  for(const code of ['Enter','Space'])for(const [screen,modal,key,fail=false] of [
    ['cover','',null],['handbook','',null],['explore','quest',null],['explore','quest','post:3'],
    ['char_select','','roster'],['explore','receipt','signed'],['explore','','street'],
    ['char_select','','roster',true],['explore','receipt','signed',true]
  ]) {
    fallback=fail;
    const inPlay=!fail && (key==='roster'||key==='signed');
    Object.assign(ui,{screen,modal});
    if(key==='street')street('shadow_booth');
    const opener=key==='street'?button('dlgChoice','0'):button('shadowOpen',key);
    outside=[button('shadowOpen','other'),opener];
    document.activeElement=opener;
    assert.equal(down(code),false);
    if(code==='Space')assert.equal(send('keyup',code),false);
    click(opener);
    assert.equal(ui.modal,'theatre');
    assert.ok(active().length>0);
    assert.equal(document.activeElement,active()[0],screen+' '+code+' 首帧');
    if(inPlay)assert.equal(document.activeElement.getAttribute('data-k'),'bill');
    if(fail)assert.ok(active().some(b=>b.getAttribute('data-k')==='start'));
    if(key==='post:3')assert.equal(document.activeElement.layer,'popup');
    assert.equal(down(code,{repeat:true}),true);
    assert.equal(down(code),false,'内部原生按钮接受一次激活');
    if(code==='Space')assert.equal(send('keyup',code),false);
    assert.ok(down('Tab',{shiftKey:true}));
    assert.equal(document.activeElement,active()[active().length-1]);
    assert.ok(down('Tab'));
    assert.equal(document.activeElement,active()[0]);
    document.activeElement=opener;
    assert.ok(down('Space'),'背景按钮不能收到空格');
    assert.equal(document.activeElement,active()[0]);
    assert.ok(send('keyup','Space'),'焦点刚移入时，松键不能顺带触发新按钮');
    assert.equal(down('Space'),false);
    document.activeElement=opener;
    assert.ok(send('keyup','Space'),'松开空格不得激活背景按钮');
    if(popup.length){
      document.activeElement=frame[0];
      assert.ok(down('Enter'),'弹窗阻止底层按钮');
      assert.equal(document.activeElement,popup[0]);
      down('Escape');
      assert.equal(popup.length,0);
    }
    if(key==='post:3'||inPlay)down('Escape'); // 藏票夹或演出页先回剧目单
    down('Escape');
    assert.equal(ui.modal,modal);
    if(key!=='street')assert.equal(document.activeElement,opener,'退回原入口');
    keyboardCases++;
  }
  for(const [detail,pointer] of [[1,'mouse'],[1,'touch'],[0,'touch']]){
    Object.assign(ui,{screen:'cover',modal:''});
    const opener=button('shadowOpen',null);
    document.activeElement=opener;
    const before=focuses;
    click(opener,detail,pointer);
    assert.equal(ui.modal,'theatre');
    assert.equal(focuses,before,'鼠标、触摸不抢焦点');
    click(frame.find(b=>b.getAttribute('data-k')==='exit'),detail,pointer);
    assert.equal(focuses,before);
    assert.equal(ui.modal,'');
  }
  assert.equal(quick,4);
  assert.equal(failed,4);
  return {keyboardCases,pointerCases:3,syntheticPlayFrames:quick,quickFallbacks:failed};
}
// F-P2-2。验证每一条 inset 前的四向长写，并逐值检查 1/2/3/4 项简写。
function insetChecks(){
  const counts={shadow:6,river:10,night_desk:5,first_night:1,story_readings:1};
  let total=0;
  for(const [name,count] of Object.entries(counts)){
    const css=read('src/'+name+'.css');
    const rules=[...css.matchAll(/(?:^|[;{])\s*inset\s*:\s*([^;}]+)/gm)];
    assert.equal(rules.length,count,name);
    for(const m of rules){
      const [t,r=t,b=t,l=r]=m[1].trim().split(/\s+/);
      assert.ok(css.slice(0,m.index+1).endsWith('top:'+t+';right:'+r+';bottom:'+b+';left:'+l+';'),name+' '+m[1]);
      total++;
    }
  }
  return total;
}
console.log(JSON.stringify({distinctWords:ids.size,scoreCases:evaluated,ticketTemplates:printed,cinemaTemplates:movies,
  mailChains:4,reviewWriteBlocked:true,engineStarted:false,focus:focusChecks(),insetFallbacks:insetChecks()},null,2));
