'use strict';
// 合成输入检查实际的保存与焦点分支。无 DOM、战斗、应用启动或真实用户存储。
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const source=read('src/app.js');
function part(start,end) {
  const a=source.indexOf(start), b=source.indexOf(end,a);
  assert.ok(a>=0 && b>a,start);
  return source.slice(a,b);
}
const { DATA, buildData }=require('./offline_rules.cjs');
const retest=buildData('--isolated');
const space=retest.retestStorage;
assert.equal(space,'FogLamp/retest36/v1');
assert.ok(!Object.hasOwn(DATA,'retestStorage'),'默认网页不得覆盖正式存档根键');
assert.equal(DATA.buildLabel,'1.4.0（36）');
assert.equal(retest.buildLabel,'复验 36');
assert.throws(()=>buildData('--isolated','--isolated'));
assert.throws(()=>buildData('--isolate'));
const original='FogLamp/mature-template/v2';
const revision34='FogLamp/retest34/v2';
const revision35='FogLamp/retest35/v1';
const priorRoots=[[original,2],[revision34,1],[revision35,2]];
const roots=[original,revision34,revision35,space];
assert.equal(new Set(roots).size,4);
const key=(root,i)=>root+(i?'/bookmark-'+i:'');
// 正式版及三个独立版共用一份内存储存，检查每一次读、写和删除的键。
const saved=new Map();
for(const [root,active] of priorRoots){
  saved.set(root+'/active',String(active));
  for(let i=0;i<3;i++)saved.set(key(root,i),JSON.stringify({v:4,owner:root,slot:i}));
}
const oldState=new Map(saved);
const unexpected=[];
function guarded(root) {
  const allowed=[root+'/active',key(root,0),key(root,1),key(root,2)];
  // 宿主会捕获储存异常。独立记录违规访问，避免异常被捕获后漏报。
  function verify(k){
    if(!allowed.includes(k)){unexpected.push({root,k});assert.fail('跨版本存档访问 '+k);}
  }
  return {
    getItem(k){verify(k);return saved.has(k)?saved.get(k):null;},
    setItem(k,v){verify(k);saved.set(k,String(v));},
    removeItem(k){verify(k);saved.delete(k);}
  };
}
const memory=guarded(space);
const storageSetup=part('  var SAVE_ROOT =','  var desk =')+
  part('  var activeSlot =','  var wrap =')+
  part('  var lastSaved =','  function listBookmarks()');
function storage(data,store=memory) {
  const scope=vm.createContext({window:{localStorage:store},DATA:data,ui:null,S:{v:4}});
  vm.runInContext(storageSetup,scope);
  return scope;
}
function checkOldSaves(){
  for(const [root,i] of priorRoots){
    const old=storage(root===original?DATA:{retestStorage:root},guarded(root));
    assert.equal(old.SAVE_ROOT,root);
    assert.equal(old.activeSlot,i);
    assert.equal(old.STORAGE_KEY,key(root,i));
    assert.equal(old.lastSaved,oldState.get(key(root,i)));
  }
  for(const [k,v] of oldState)assert.equal(saved.get(k),v,k+' 不应更改');
}
checkOldSaves();
const first=storage({retestStorage:space});
const other=storage({retestStorage:space});
assert.equal(first.activeSlot,0);
assert.equal(first.lastSaved,null);
assert.equal(first.persist(),true);
const firstCommit=saved.get(space);
assert.equal(other.persist(),false);
assert.match(other.saveWarning,/另一窗口/);
assert.equal(saved.get(space),firstCommit);
const reloaded=storage({retestStorage:space});
assert.equal(reloaded.lastSaved,firstCommit);
reloaded.previewMode=true;assert.equal(reloaded.persist(),false);
reloaded.previewMode=false;reloaded.readBlocked=true;assert.equal(reloaded.persist(),false);
assert.equal(saved.get(space),firstCommit);
for(let i=1;i<3;i++){
  saved.set(space+'/active',String(i));
  const slot=storage({retestStorage:space});
  assert.equal(slot.activeSlot,i);
  slot.S.slot=i;
  assert.equal(slot.persist(),true);
  assert.equal(JSON.parse(saved.get(space+'/bookmark-'+i)).slot,i);
}
checkOldSaves();
// 截取真实的切换、誊写与擦除逻辑。用合成书签替代场景重置和完整游戏加载。
const manage=storage({retestStorage:space});
Object.assign(manage,{
  ui:{screen:'cover',modal:'files'},audio:{sfx(){}},resetSession(){},renderModal(){},toast(){},
  loadSave(){return JSON.parse(memory.getItem(manage.STORAGE_KEY))||{v:4};}
});
vm.runInContext(part('  function selectBookmark(', '  function closePanel(')+
  'function actOnFile(act,k){'+part("    if (act === 'switchFile')","    if (act === 'textRate'")+'}',manage);
for(const slot of [0,1,2]){
  manage.actOnFile('switchFile',String(slot));
  assert.equal(manage.STORAGE_KEY,key(space,slot));
  assert.equal(saved.get(space+'/active'),String(slot));
  manage.S.owner=space;
  manage.S.slot=slot;
  assert.equal(manage.persist(),true);
  const reopened=storage({retestStorage:space});
  assert.equal(reopened.activeSlot,slot);
  assert.equal(JSON.parse(reopened.lastSaved).slot,slot);
  assert.equal(JSON.parse(reopened.lastSaved).owner,space);
  checkOldSaves();
}
manage.ui.modal='erase';
manage.actOnFile('eraseFile','2');
assert.equal(saved.has(key(space,2)),false);
checkOldSaves();
manage.actOnFile('switchFile','0');
manage.ui.modal='files';
manage.actOnFile('copyAsk','2');
assert.equal(manage.ui.modal,'copyFile');
manage.actOnFile('copyHere','2');
assert.equal(saved.get(key(space,2)),saved.get(space));
assert.equal(saved.get(space+'/active'),'0');
checkOldSaves();
assert.equal(saved.size,16);
// 正式版也必须能在原键上写入、重开，且不能触碰任何复验标记或书签。
const beforeRelease=new Map(saved);
const formal=storage(DATA,guarded(original));
assert.equal(formal.activeSlot,2);
formal.S.owner='release-36';
assert.equal(formal.persist(),true);
assert.equal(JSON.parse(storage(DATA,guarded(original)).lastSaved).owner,'release-36');
for(const [k,v] of beforeRelease)if(k!==key(original,2))assert.equal(saved.get(k),v,k);
assert.equal(saved.size,beforeRelease.size);
assert.deepEqual(unexpected,[]);
const full=storage({retestStorage:space},{getItem:()=>null,setItem:()=>{throw new Error('full');}});
assert.equal(full.persist(),false);
assert.match(full.saveWarning,/未能保存/);
const denied=storage({retestStorage:space},{getItem:()=>{throw new Error('blocked');}});
assert.match(denied.saveWarning,/只在本窗口/);
assert.equal(denied.persist(),true);
assert.match(denied.saveWarning,/只在本窗口/);

// 用假按钮给宿主入口函数传递带编号的回信。返回后同一封回信文字变为“读回信”，编号仍在。
const callbacks=part('  var theatre = window.createShadowStage(','  var voyage = ');
let focus;
function button(key,keyboard=true){
  return {getAttribute:k=>k==='data-act'?'shadowOpen':key,matches:()=>keyboard,focus:()=>{focus=key;}};
}
const document={activeElement:null,querySelectorAll:()=>[button(null),button('post:0'),button('post:3')]};
const ctx=vm.createContext({
  window:{createShadowStage:h=>Object.assign(h,{open(){}})}, document,
  stopMotion(){},hideAreaBanner(){},renderModal(){},renderAll(){},buildZoneEntities(){return [];},
  ui:{screen:'explore',modal:'quest'},audio:{sfx(){}},readBlocked:false,previewMode:false,
  persist(){},cardPrint(){},toast(){},recordVocabAnswer(){}
});
vm.runInContext(callbacks,ctx);
for(const [id,keyboard,expected] of [['post:3',true,'post:3'],['post:0',true,'post:0'],[null,true,null],['post:1',true,null],['post:3',false,undefined]]){
  focus=undefined;
  document.activeElement=button(id,keyboard);
  ctx.enterTheatre(id);
  assert.equal(ctx.ui.modal,'theatre');
  ctx.theatre.exit();
  assert.equal(ctx.ui.modal,'quest');
  assert.equal(focus,expected);
}
console.log(JSON.stringify({storage:space,defaultStorage:formal.SAVE_ROOT,releaseRoundTrip:true,
  independentSlots:3,originalPreserved:true,revision34Preserved:true,revision35Preserved:true,
  roots,protectedLegacyKeys:oldState.size,slotSwitchCopyErase:true,staleWindowBlocked:true,
  protectedPreviewAndBadSave:true,quotaWarning:true,blockedStorageWarning:true,syntheticReturnCases:5}));
