// 原画向右的绘卷师、原画向左的时计师。朝向只改变画稿坐标系，
// 两只脚各自的地面接触点由左右步按真实位移推进。动作可在任意相位停下、折返。
;(function(root){
'use strict'
const {sin,cos,PI,max,min,sqrt,hypot,atan2}=Math
const TAU=2*PI, ang=([x,y],[u,v])=>atan2(v-y,u-x)
const at=([x,y],a,u,v)=>[x+cos(a)*u-sin(a)*v,y+sin(a)*u+cos(a)*v]
function limb(a,b,L,R,bend){
 const dx=b[0]-a[0],dy=b[1]-a[1],d=max(.001,hypot(dx,dy))
 const l=(L*L-R*R+d*d)/(2*d),h=bend*sqrt(max(0,L*L-l*l))
 const j=[a[0]+(l*dx-h*dy)/d,a[1]+(l*dy+h*dx)/d]
 return {a,j,b,upper:ang(a,j),lower:ang(j,b)}
}
// 在表冠与腰袋之间按弧长排 17 枚链扣。长端抬起时允许链子拉直。
function chain(from,to,tilt){
 const [dx,dy]=at([0,0],-tilt,to[0]-from[0],to[1]-from[1])
 const width=max(.0001,Math.abs(dx)),dir=dx<0?-1:1,len=max(61.2,hypot(dx,dy)+.01)
 const ratio=sqrt(len*len-dy*dy)/width
 let lo=0,hi=24
 for(let j=0;j<28;j++){
  const k=(lo+hi)/2
  if(Math.sinh(k)/k<ratio)lo=k;else hi=k
 }
 const u=(lo+hi)/2,a=width/(2*u),start=-Math.atanh(dy/len)-u
 const h=Math.sinh(start),v=Math.cosh(start)
 return Array.from({length:17},(_,j)=>{
  const z=h+len*j/(16*a)
  const point=j===0?from:j===16?to:at(from,tilt,dir*a*(Math.asinh(z)-start),a*(v-hypot(1,z)))
  return {point,angle:atan2(-z,dir)+tilt-1.76}
 })
}
function pose(id,s,marks,quiet=false){
 const ink=id===1,front=ink?1:-1,mirror=front*s.face
 const t=quiet?0:s.t,breath=sin(t*2.51),up=s.lift*s.lift*(3-2*s.lift),sp=s.sprint||0
 const flow=quiet?0:s.angle*mirror,run=mirror*s.sway,pace=s.pace
 const feet=marks.map((mark,i)=>{
  const sole=[mirror*mark.sole[0],mark.sole[1]],pitch=mark.pitch*mirror
  // 鞋底锚点取鞋掌中部，把图集原稿的靴尖坐标移回去。
  const toe=at(sole,pitch,ink?6:-7,0)
  const ankle=at(toe,pitch,ink?-10.45:11.46,ink?-38.665:-26.416)
  // 骨盆随承重腿向前转动，限制步子交叉时的髋高变化。
  const hipX=mirror*(.74*s.center+(i?2:-2))+.26*sole[0]
  const L=ink?49:hypot(i?2.354:6.33,i?50.384:50.196),R=ink?39.5:hypot(.216,49.712)
  const limit=ankle[1]-sqrt(max(1,(L+R-.6)**2-(ankle[0]-hipX)**2))
  return {sole,toe,pitch,ankle,hipX,planted:mark.planted,L,R,limit}
 })
 const wave=pace*(feet[1].sole[0]-feet[0].sole[0])/54
 const lift=-min(feet[0].sole[1],feet[1].sole[1])/18
 let y=-124.4-(2.4+5.4*sp)*lift+(1.15+5.6*sp)*pace+.62*breath
 for(const f of feet)y=(y+f.limit+hypot(y-f.limit,1.1))*.5
 for(const f of feet)f.leg=limb([f.hipX,y],f.ankle,f.L,f.R,-front)
 const layers=[],put=(name,point,angle=0,slim=1)=>layers.push({name,point,angle,slim})
 const lean=(ink?0:-.017)+(.045+.155*sp)*run+(.011+.03*sp)*wave+.006*breath+front*.032*up
 const waist=[mirror*s.center,y+(ink?0:-13.2)+.55*breath]
 const body=(u,v)=>at(waist,lean,u,v)
 const neck=ink?body(-1.65,-85.25):body(-.906,-79.704)
 const headAngle=(ink?.052:.014)+.46*lean+.012*sin(2.51*t-.62)-front*.081*up
 const cape={point:at(neck,lean,-front*6,14),angle:lean+.14*front+.165*run+.063*wave+.15*flow+.025*sin(3*t)}
 let grip,tip,ring,links,ends
 if(ink)put('train',body(-18.7,-28.875),lean+.054+(.16+.34*sp)*run+.04*sin(3*t))
 else put('tails',body(6.04,-4.264),lean-.056+(.086+.28*sp)*run+.14*flow+.03*sin(2.5*t))
 for(const i of ink?[1,0]:[0,1]){
  const {toe,pitch,leg:l}=feet[i]
  if(ink){
   put('lip',l.j,l.lower);put('thigh',l.a,l.upper);put('shin',l.j,l.lower);put('shoe',toe,pitch)
  }else{
   put('shoe'+i,toe,pitch);put('boot'+i,l.j,l.lower);put('thigh'+i,l.a,l.upper)
   put('rim'+i,l.j,l.lower);put('lip'+i,toe,pitch)
  }
 }
 if(ink){
  const tie=at(neck,headAngle,-17.068,-81.324)
  put('pony',tie,headAngle*.48+(.145+.36*sp)*run+.046*sin(3.73*t+.74)-.051*wave+.16*flow)
  const tilt=.055+.37*up+.034*wave+.013*breath
  grip=body(68+5*up+2.5*wave,-61-30*up+1.6*wave)
  tip=at(grip,tilt,14.868,-86.376)
  const hand=body(-7-1.25*wave,-30+2.2*up-.92*wave)
  const left=limb(body(23.925,-63.525),at(grip,tilt,-2.596,4.956),32,34,1)
  const right=limb(body(-24.2,-63.8),hand,32,34,1)
  function sleeve(l){put('sleeve',l.a,l.upper);put('bracer',l.j,l.lower)}
  sleeve(left);put('tunic',waist,lean)
  const blink=!quiet&&((t+1.16)%4.1<.118||(t+.86)%9.7<.087)
  put(blink?'closed':'head',neck,headAngle);put('collar',waist,lean)
  put('brush',grip,tilt);sleeve(right);put('book',hand,-.03-.033*wave+.015*breath)
 }else{
  const shoulder=body(-22.952,-54.12),free=body(26.274,-53.136)
  grip=at(shoulder,0,-53-5*up+3*wave,14-46*up-2.35*lift+.94*breath)
  const far=limb(shoulder,grip,hypot(13.8,28.6),hypot(38.6,10),-1)
  const near=limb(free,at(free,0,1.8-10*wave+4.85*up,49.4-2*lift-1.66*breath+2*up),
    hypot(19.749,23),hypot(29.008,15.876),-1)
  ring=at(far.j,far.lower-atan2(-10,-38.6),-38.8,2.4)
  const spin=.68*flow+.029*wave-.018*breath
  tip=at(ring,spin,-1.11,43.668)
  const belt=body(-12.986,-4.592),bag=.107+.46*lean+.18*flow+.037*wave
  ends=[at(tip,spin,12.432,24.642),at(belt,bag,-23.54,14.213)]
  links=chain(ends[0],ends[1],spin*.52)
  put('sleeve0',far.a,far.upper);put('coat',waist,lean)
  links.forEach((l,i)=>put('link',l.point,l.angle,i%2?.64:1))
  put('pouch',belt,bag);put('sleeve1',near.a,near.upper);put('glove1',near.j,near.lower)
  put('head',neck,headAngle);put('watch',tip,spin)
  // 翻向时校正表针的手性，秒针仍然顺时针转。
  const beat=t*6,k=Math.floor(beat),u=min(1,max(0,(beat-k-.13)/.72))
  const hands=[-1.024+.02*up,.309-.24*up,TAU*(k+u*u*(3-2*u))/60]
  hands.forEach((a,i)=>put('hand'+i,tip,spin+mirror*a))
  put('pin',tip,spin);put('glove0',far.j,far.lower)
 }
 return {mirror,front,layers,feet,cape,tip,ring,links,ends,grip,up}
}
function draw(g,img,keeper,rig,p,cloak){
 g.save();g.scale(p.mirror,1)
 if(cloak){
  g.save();g.translate(...p.cape.point);g.rotate(p.cape.angle);g.scale(-p.front,1)
  // 与提灯人共用折星披风。原装的画师衣摆和时计师燕尾永不隐藏。
  g.drawImage(keeper,3,3,364,317,-91,-18,192,171)
  g.restore()
 }
 for(const {name,point,angle,slim} of p.layers){
  const [u,v,w,h,x,y,W,H,offset]=rig[name]
  g.save();g.translate(...point);g.rotate(angle+offset)
  g.drawImage(img,u,v,w,h,x*slim,y,W*slim,H);g.restore()
 }
 g.restore()
}
const api={pose,draw}
if(typeof module==='object')module.exports=api
else root.Companions=api
})(globalThis)
