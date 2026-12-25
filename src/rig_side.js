/* 雾灯街 · 左右步。脚印以地面距离定位，脸、上衣和靴尖只允许两个朝向。
   x 为场景中的横移量，根节点放在 x 上一次。所有图片坐标以脚下为原点。 */
(function(root){
'use strict'
const {PI,sin,cos,abs,min,max,sqrt,hypot,atan2,floor,sign}=Math, tau=2*PI
const clamp=(n,a=0,b=1)=>min(max(n,a),b)
const smooth=n=>(n=clamp(n),n*n*(3-2*n))
const mix=(a,b,k)=>a+(b-a)*k
const add=([x,y],[u,v])=>[x+u,y+v]
const rotate=([x,y],a)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)]
const approach=(a,b,h)=>a+clamp(b-a,-h,h)
const point=([a,b,c,d,x,y],[u,v])=>[a*u+c*v+x,b*u+d*v+y]
// 原图矩形和关节轴心。前视、斜视与背视没有接入本套动作。
const parts={
 cape:[3,3,364,317,171,35.2],
 scarf:[220,576,204,131,13.3,52.5],
 farLeg:[315,713,86,125,43.6,27.6],
 nearLeg:[3,717,84,126,44.8,27.1],
 cuffL:[563,801,66,66,29.5,54.55],
 cuffR:[93,799,67,67,37.3,53.9],
 bootL:[407,792,93,66,45.45,64.18],
 bootR:[407,720,94,66,49.12,63.58],
 free:[595,434,94,198,60,28.8],
 coatL:[187,326,173,236,86.8,148.1],
 coatR:[3,326,178,237,88.5,148.1],
 upper:[567,638,101,157,50,40.2],
 fore:[507,720,50,113,23.9,20.9],
 lamp:[220,713,89,169,44.95,8.73],
 gripL:[315,844,67,48,25.42,35.34],
 gripR:[3,849,66,48,42.65,34.45],
 hat:[373,3,303,227,149,182],
 headL:[3,569,211,142,106.8,115.6],
 headR:[366,434,223,136,119.4,112.9],
 brim:[373,236,303,192,149,182.65],
 feather:[430,576,131,138,5.05,130.9],
 pin:[93,717,84,76,41.55,39.29],
 star:[635,801,52,69,24.72,14.48]
}
const STEP=54, SPEED=180, HALF_TURN=1/15, SETTLE=.112
function initial(face=1){
 const d=face<0?-1:1
 return {x:0,t:0,v:0,desired:d,face:d,carry:d,flow:d,pace:0,sway:0,lift:0,sprint:0,center:0,rest:null,angle:0,omega:0}
}
// 一条脚印格的两端都有双脚接地段。反走时原路退回，不对调两脚。
function marks(x,sp=0){
 const cell=floor(x/STEP),u=x/STEP-cell,k=(cell%2+2)%2
 const b=cell*STEP,base=b+STEP*.5,q=smooth((u-.045)/.91)
 const h=clamp((u-.045)/.91),air=sin(PI*h)**2
 const liftH=18+9*sp
 return {cell,u,k,base,air,foot:[b+STEP*(2*q-.5),-liftH*air],pitch:-(.255+.12*sp)*sin(tau*h)*sin(PI*h)}
}
function soles(s){
 const m=marks(s.x,s.sprint||0),r=s.rest,leg=m.foot.slice()
 let pitch=m.pitch
 if(r&&r.cell===m.cell){
  const a=smooth(r.amount)
  leg[0]=mix(leg[0],r.x,a)
  leg[1]*=1-a;pitch*=1-a
 }
 const data=[{},{}]
 data[1-m.k]={sole:[m.base-s.x,0],planted:true,pitch:0}
 data[m.k]={sole:[leg[0]-s.x,leg[1]],planted:leg[1]>-1e-8,pitch}
 return data
}
// 接收实际位移。原点不跟着换脸移，纯纵深、零位移与停步都记住朝向。sprintTarget: 0=漫步 1=奔跑
function advance(s,dt,dx,command=0,raise=false,sprintTarget=0){
 if(dt<=0)return s
 if(command)s.desired=sign(command)
 const prev=s.x;s.x+=dx;s.t+=dt
 const m=marks(s.x)
 if(abs(dx)<1e-8){
  if(!s.rest||s.rest.departing){
   const side=m.u<.5?-1:1
   const spacing=clamp(45-abs(m.base-s.x),22,33)
   // 离双脚接地段一步之内，收脚直接对准将落下的脚印。急撤时不再二次挪鞋。
   const clearance=STEP*min(m.u,1-m.u)
   const stopX=mix(m.base+side*STEP,s.x+side*spacing,smooth((clearance-8.6)/10.5))
   // 短按打断收步再松手，不能回到上一拍的旧落脚点。先保留瞬时
   // 抬脚高度及进度，再用剩余收脚时间把着地点移向当前脚印。
   const r=s.rest
   s.rest={cell:m.cell,x:r?r.x:stopX,goal:stopX,amount:r?r.amount:0,departing:false}
  }
  const r=s.rest,remain=1-r.amount
  r.amount=min(1,r.amount+dt/SETTLE)
  r.x=r.amount===1?r.goal:mix(r.x,r.goal,(dt/SETTLE)/remain)
 }else if(s.rest){
  const r=s.rest,dist=(dx>0?(r.cell+.955)*STEP-prev:prev-(r.cell+.045)*STEP)
  r.departing=true
  if(r.cell!==m.cell||dist<=abs(dx)+1e-8||r.amount<=dt/SETTLE)s.rest=null
  else r.amount=min(r.amount-dt/SETTLE,r.amount*(1-abs(dx)/dist))
 }
 // 主脚停在哪里由步相决定。双脚落稳时把重心带回两脚之间，不拖动鞋底。
 const balance=s.rest ? .44*(s.rest.x+m.base-2*s.x)*smooth(s.rest.amount):0
 s.center+=(balance-s.center)*(1-Math.exp(-23*dt))
 const velocity=clamp(dx/(dt*SPEED),-1,1)
 const last=s.sway
 s.pace=approach(s.pace,abs(velocity),dt*9.6)
 s.sway=approach(s.sway,velocity,dt*10)
 s.carry=approach(s.carry,s.desired,dt/HALF_TURN)
 if(abs(s.carry)<1e-8)s.carry=0
 s.face=sign(s.carry)||s.desired
 s.flow=approach(s.flow,s.desired,dt*6.8)
 s.lift=approach(s.lift,raise?1:0,dt*3.4)
 s.sprint=approach(s.sprint||0,(sprintTarget&&abs(dx)>1e-5)?1:0,dt*7.5)
 // 移动加速度驱动阻尼摆。换边不会把灯角直接取负。
 const force=clamp((s.sway-last)/dt,-11,11)
 const n=max(1,Math.ceil(dt*120)),h=dt/n
 for(let i=0;i<n;i++){
  const drive=force*1.24+s.pace*4.7*sin(PI*s.x/STEP)
  s.omega+=(drive-66*sin(s.angle)-6.6*s.omega)*h
  s.angle+=s.omega*h
 }
 return s
}
// 看稿才使用的走动速度曲线。游戏中使用 advance 传入移动层已经确认的位移。
function step(s,dt,axis,raise=false,edge=308){
 const a=axis?sign(axis):0
 const n=max(1,Math.ceil(dt*120-1e-8)),h=dt/n
 for(let i=0;i<n;i++){
  const v=approach(s.v,SPEED*a,2700*h)
  const dest=clamp(s.x+(s.v+v)*.5*h,-edge,edge)
  s.v=abs(dest)>=edge?0:v
  advance(s,h,dest-s.x,a,raise)
 }
 return s
}
// 二节骨骼的弯曲平面稍偏离纸面，保留膝、肘弧线，投影后裁片只绕关节运动。
function hinge(a,b,L,R,bend){
 const x=b[0]-a[0],y=b[1]-a[1],d=max(.001,hypot(x,y)),u=(d*d+L*L-R*R)/(2*d)
 const h=sqrt(max(0,L*L-u*u))*bend
 return [a[0]+(x*u+y*h)/d,a[1]+(y*u-x*h)/d]
}
function pose(s){
 const f=s.face,side=f<0?'L':'R',t=s.t,wind=sin(tau*.6*t+.34),breath=sin(tau*.4*t-.55),sp=s.sprint||0
 const cx=s.center,feet=soles(s),air=-min(feet[0].sole[1],feet[1].sole[1])/18
 const counter=(feet[1].sole[0]-feet[0].sole[0])/STEP*s.pace
 const reach=s.carry*(1.20-.20*s.carry*s.carry),fold=1-reach*reach,raise=smooth(s.lift)
 let y=-102.1-(3.15+5.8*sp)*air+(1.65+6.2*sp)*s.pace+3.0*fold+1.0*breath
 // 按最不利的靴尖投影预留长度。切向那一帧不会因为换了靴尖被迫抬髋。
 for(const [i,foot] of feet.entries()){
  const reachX=abs(foot.sole[0]-cx-(i?8:-8))+4.5
  const limit=-27.1-sqrt(max(1,87.7**2-reachX**2))
  y=.5*(y+limit+hypot(y-limit,1.3))
 }
 const lean=(.058+.175*sp)*s.sway+.011*wind+(.014+.032*sp)*counter
 const neck=[cx+lean*76,y-91.4+.45*breath]
 const headA=lean*.42+.014*sin(tau*.6*t-.68)+.021*counter-.04*f*raise
 const head=[neck[0]+f*5.9,neck[1]-1.8+.36*breath]
 // 帽檐、别针、羽毛和星坠不随贴图换边闪烁。
 const tilt=lean*.44+.014*sin(tau*.6*t-.95)+.012*counter
 const hat=[neck[0]+s.flow*3.7+44*sin(tilt),head[1]-44.4]
 const pin=add(hat,rotate([-21,-28],tilt)),pivot=add(hat,rotate([71.43,-37.29],tilt))
 const shoulder=[neck[0]*.68+cx*.32+17.6,y-59.8],far=[neck[0]*.68+cx*.32-18.2,y-59.8]
 const grip=[neck[0]*.52+cx*.48+(72.4+6.1*s.carry+3.4*raise)*reach-2.25*counter,-35.1+y+11.0*fold-28.5*raise+1.6*wind+1.7*counter]
 const elbow=hinge(shoulder,grip,48,50,(-.77*reach))
 if(f>0)elbow[0]+=26*(1-smooth((reach-.17)/.62))
 const angle=s.angle+.018*sin(tau*.8*t-.5)+.074*counter
 const light=add(grip,rotate([0,49.47],angle)),tip=add(grip,rotate([0,85.49],angle))
 const layers=[]
 const put=(part,p,a=0,sx=.54,sy=sx,dark=0)=>{
  const [,,,,u,v]=parts[part],c=cos(a),sn=sin(a)
  layers.push({part,m:[sx*c,sx*sn,-sy*sn,sy*c,p[0]-sx*c*u+sy*sn*v,p[1]-sx*sn*u-sy*c*v],dark})
 }
 function bone(part,a,b,w,len,dark=0){
  const dx=b[0]-a[0],dy=b[1]-a[1]
  put(part,a,atan2(-dx,dy),w,hypot(dx,dy)/len,dark)
 }
 put('cape',[neck[0]-s.flow*4,neck[1]+16],.14*s.flow+(.14+.34*sp)*s.sway-.047+.033*wind+.028*counter,.512+.07*sp,.528)
 // 围巾从后颈垂下，奔跑时向后迎风飘扬，不扫到脸或持灯的手。
 const tail=clamp(s.flow*1.7,-1,1)
 put('scarf',[neck[0]-tail*9,neck[1]+18],-tail*(.055+.26*sp+.06*wind-.12*s.pace+.056*counter),-(.525+.13*sp)*tail,.5)
 for(let i=0;i<2;i++){
  const ft=feet[i],h=[cx+(i?8:-8),y],p=ft.sole
  const a=add(p,rotate([-f*4.5,-27.1],ft.pitch))
  const knee=hinge(h,a,45,43,f*(.398+.38*(-p[1]/18)))
  const leg=i?'nearLeg':'farLeg',shade=i?0:.19
  const start=[knee[0]-(a[0]-knee[0])*.27,knee[1]-(a[1]-knee[1])*.27]
  bone(leg,start,a,.394,89,shade)
  bone(leg,h,knee,.445,79,shade)
  put('cuff'+side,a,atan2(knee[0]-a[0],a[1]-knee[1])*.65+ft.pitch*.35,.54,.54,shade)
  put('boot'+side,p,ft.pitch,.54,.535,shade)
  Object.assign(ft,{ankle:a,knee,hip:h})
 }
 const free=()=>put('free',far,-.212+.10*reach+(.265+.38*sp)*counter*reach+(.05+.14*sp)*s.sway+.018*breath,.54,.54,f<0?.12:0)
 const upper=()=>bone('upper',shoulder,elbow,.408,82,f>0?.08:0)
 const sleeve=()=>{
  const [a,b]=elbow,x=grip[0]-a,h=grip[1]-b,d=max(.001,hypot(x,h))
  if(d>5)bone('fore',elbow,[grip[0]-x*min(.36,10/d),grip[1]-h*min(.36,10/d)],.55,75,f>0?.06:0)
 }
 // 收灯至腰前时保留袖口和前臂，过了衣沿再藏到身体背面。
 const tucked=reach<.60
 if(f<0)free();else upper()
 if(!tucked)sleeve()
 put('coat'+side,[cx,y-14],lean,.54,.54)
 if(f>0)free();else upper()
 if(tucked)sleeve()
 put('lamp',grip,angle,.535,.539)
 put('grip'+side,grip,-.09*reach+.025*counter,.536,.534)
 put('hat',hat,tilt,.54,.513)
 put('head'+side,head,headA+(f>0?.10:.01),.539,.538)
 put('brim',hat,tilt,.54,.511)
 put('feather',pin,tilt+.032*sin(tau*.8*t+.54)+.052*s.sway,.51,.54)
 put('pin',pin,tilt,.484,.54)
 put('star',pivot,.52*s.angle+.067*counter+.033*sin(tau*t-.35),.534,.534)
 return {x:s.x,t:s.t,face:f,grip,light,tip,feet,neck,shoulder,elbow,head,layers}
}
function renderer(sheet,make){
 // 禁用跨帧离屏 canvas 持久缓存，防止冷启动未解码缓存空白或安卓 WebView 87 显存回收导致部件突然消失！
 const scratch=make(380,340),sg=scratch.getContext('2d')
 return (g,p,cape=false)=>{
  if(!sheet||!sheet.complete||!sheet.naturalWidth)return
  for(const {part,m,dark} of p.layers){
   if(!cape&&part==='cape'||Math.abs(m[0]*m[3]-m[1]*m[2])<1e-6)continue
   const [x,y,w,h]=parts[part]
   g.save();g.transform(...m)
   if(!dark){
    g.drawImage(sheet,x,y,w,h,0,0,w,h)
   }else{
    sg.globalCompositeOperation='source-over'
    sg.clearRect(0,0,w,h)
    sg.drawImage(sheet,x,y,w,h,0,0,w,h)
    sg.globalCompositeOperation='source-atop'
    sg.fillStyle='rgba(22,20,52,'+dark+')'
    sg.fillRect(0,0,w,h)
    g.drawImage(scratch,0,0,w,h,0,0,w,h)
   }
   g.restore()
  }
 }
}
const api={initial,advance,step,pose,soles,renderer,parts,STEP,SPEED,HALF_TURN,SETTLE,point}
if(typeof module==='object')module.exports=api
else root.Side=api
})(globalThis)
