// 长街上的夜航物件。佩物锚到原有人物的衣领与手腕，阿页有自己的步幅，脚下沿用当前地面曲线。
(function (root) {
  'use strict';
  var C, ink='#222336',gold='#ffcf74',white='#fff1c7',red='#b74330',brass='#ae672f';
  var outlines=Object.create(null);
  function path(d,fill,stroke,w) {
    var shape=outlines[d] || (outlines[d]=new Path2D(d));
    if(fill) {C.fillStyle=fill;C.fill(shape);}
    if(stroke) {C.strokeStyle=stroke;C.lineWidth=w||2;C.stroke(shape);}
  }
  function oval(x,y,rx,ry,fill,stroke,w) {
    C.beginPath();C.ellipse(x,y,rx,ry,0,0,Math.PI*2); C.fillStyle=fill;C.fill();
    if(stroke) {C.lineWidth=w||2;C.strokeStyle=stroke;C.stroke();}
  }
  function lit(x,y,r,color) {
    var g=C.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'#da812400');
    C.fillStyle=g;C.fillRect(x-r,y-r,r*2,r*2);
  }
  function charm(x,y,rot) {
    C.save(); C.translate(x,y); C.rotate(rot);
    path('M0-8V9',null,gold,3);oval(0,6,3.2,3,brass,gold);
    path('M-11 22Q-9 17-8 12Q0 3 8 12L11 22Z','#f6bd50',ink,2);
    oval(0,22,11,3,'#793a28',gold);oval(0,24,3,4,white);
    path('M-2 28L3 27 8 46 -1 42 -5 48Z',red,gold,1);
    path('M-4 12L-6 18M-8 18H8',null,white,1.7);
    C.restore();
  }
  function ornament(ctx,pose,rig,equip,behind) {
    if(!equip) return;
    var neck=pose.neck || (pose.cape && pose.cape.point);
    if(!neck) return;
    C=ctx;C.save();C.lineCap='round';C.lineJoin='round';
    var mirror=pose.mirror || 1, f=rig.face || 1, t=rig.t||0, pace=rig.pace||0, wind= Math.sin(t*3.2);
    C.translate(mirror*neck[0],neck[1]+(pose.neck?12:0));C.scale(f,1);
    if(behind) {
      if(equip.tool==='tool_cloud_oar') {
        C.save(); C.translate(-25,49); C.rotate(-.48-wind*.045-.2*pace);
        path('M-4 88L-5-64 -17-79 -14-130 0-143 13-130 17-79 5-64 4 88Z',brass,ink,3);
        path('M0-138L9-127 11-84 0-69Z','#f8b959');
        path('M-9-100L0-88 9-100M-8-114L0-102 8-114M-4-54H5M-4-47H5M0-31V83',null,white,2.6);
        path('M-5-53Q-22-60-29-38L-39-31Q-22-31-18-43L-18-33 -10-49Z',red,gold,1.6); C.restore();
      }
      if(equip.cloak==='cloak_reed_snow') {
        C.rotate(.09+.16*pace+.06*wind);
        var gra=C.createLinearGradient(-37,4,-46,134);
        gra.addColorStop(0,'#ead39b');gra.addColorStop(.53,'#a36a3e');gra.addColorStop(1,'#704837');
        path('M15-4Q-27-22-57 22L-71 62 -65 55 -103 104 -89 102 -120 136 -90 131 -85 138 -56 129 -49 135 -28 124 -16 131 12 114Z',gra,ink,3);
        path('M-28 7L-65 81M-20 13L-58 109M-9 17L-27 112M-49 21L-72 70M-68 91L-97 125M-58 85L-77 124',null,'#f6c36f',3);
        path('M13-5Q-35-23-62 26L-75 45 -51 36 -49 46 -29 35 -16 42 -6 26 7 30Z','#c7dee0','#f3ffe8',2.5);
        path('M-57 28L-39 8 -30 19 -15 3 11 9',null,white,4);
        path('M-107 130L-90 125 -83 132 -53 121 -49 129 -21 115',null,'#bcd7d8',4);
      }
    } else {
      if(equip.cloak==='cloak_reed_snow') {
        path('M-49 14L-31-4 9-2 24 10 8 13 -10 6 -22 20 -34 12Z','#bfd9d9',white,2);
        oval(-18,11,7,7,'#245066',gold);
      }
      if(equip.bookmark==='mark_moon_ruler') {
        C.save(); C.translate(-17,66); C.rotate(.25+wind*.07+pace*.2);
        path('M-8-9H8L9 53 0 60 -9 53Z','#e7a34e',ink,2.3);
        path('M-5-2H5M-6 5L4 5M-6 12H1M-6 19H4M-6 26H1M-6 33H4',null,'#83452e',1.8);
        path('M1 38Q-5 48 6 49Q-4 55-6 45Q-5 39 1 38Z',white);
        oval(0,-6,4,4,red,gold,1.5); C.restore();
      }
      if(equip.relic==='relic_guest_bell') {
        var x=(pose.grip[0]-neck[0])*mirror*f, y=pose.grip[1]-neck[1]+(pose.neck?-10:3);
        lit(x-17,y+26,28,'#ffcc7490'); charm(x-16,y+5,.25*wind+.28*pace);
      }
    }
    C.restore();C=null;
  }
  function paw(hip,near,phase,pace) {
    var f=Math.cos(phase), lift=Math.max(0,Math.sin(phase)), sep=hip>0?1:-1;
    var end=hip+pace*f*13+2*sep, y=-4-lift*pace*10;
    var kn=hip+6*sep+pace*f*5;
    C.beginPath(); C.moveTo(hip,-25);
    C.quadraticCurveTo(kn,-15-lift*3,end,y);
    C.lineWidth=10;C.strokeStyle=ink;C.stroke();C.lineWidth=6;C.strokeStyle=near?'#e6974e':'#934d33';C.stroke();
    oval(end+2,y,6,3.8,near?'#ffdd98':'#bc7956',ink,1.6);
  }
  function cat(ctx,x,y,z,dir,t,step,pace,style) {
    if(!style) return;
    C=ctx;C.save();C.translate(x,y);C.scale(z*dir,z); C.lineJoin='round'; C.lineCap='round';
    var beat=Math.sin(step*2), sway=Math.sin(t*2), bob=beat*2.2*pace+sway*(1-pace);
    oval(0,1,47,6,'#09152b88');
    C.save();C.translate(-20,-27+bob);C.rotate(-.29*sway-.65*pace);
    path('M0 8Q-34-1-26-30Q-19-52-42-44Q-48-50-36-55Q-7-61-14-29Q-19-11 5-4Z','#d8783b',ink,3);
    path('M-40-44Q-48-49-36-55Q-22-58-18-49L-24-43Q-29-48-40-44Z',white);
    path('M-25-31L-14-29M-26-23L-15-24M-23-15L-15-18',null,'#924431',3);C.restore();
    paw(-17,false,step+Math.PI,pace);paw(18,false,step+.22,pace);
    oval(0,-24+bob,31,15,'#cb713a',ink,3);oval(7,-21+bob,22,10,'#ffe2a1');
    paw(-18,true,step,pace);paw(18,true,step+Math.PI+.22,pace);
    C.save(); C.translate(0,bob);
    path('M-23-34L-8-38 -11-24 -17-33 -19-24ZM-6-37L4-37 -2-26Z','#873d2e');
    C.translate(23,-42+1.8*pace*beat); C.rotate(.045*sway);
    path('M-18-5L-23-26 -9-16Q2-19 9-15L19-23 18-5 26 5Q28 13 15 15L5 21 -15 15Q-25 8-18-5Z','#dc8042',ink,2.7);
    path('M-15-9L-18-21 -9-16M11-14L16-19 15-9','#a34c43');
    path('M-9-16L-3-7 -4-16 4-6 7-16','#94432e');
    oval(15,8,11,7,white);
    if(t%4.6<.16) path('M-4 0Q1 5 5 0M12-1Q16 3 19-1',null,ink,2.3);
    else {oval(1,0,2.8,4.2,ink);oval(16,-1,2,3.6,ink);oval(1.5,-1.2,1,1,white);}
    path('M13 6L18 6 16 9ZM-5 7L-19 4M-4 11L-18 13M21 8L32 5M22 11L32 14',ink,ink,1.6);
    if(style>=2) {
      path('M-16 14Q-27 5-46 16L-38 16 -46 23 -15 20Z',style===3?'#327779':red,gold,1.3);
      path('M-18 12Q-1 20 16 14L14 21Q-7 26-18 18Z',style===3?'#2d9390':red,ink,1.7);
    }
    oval(9,21,style>=3?6:4,style>=3?6:4,style===3?'#6ad5ca':'#f2bc55',ink,1.4);
    if(style===4) {
      path('M-15-19Q-12-35 10-31L18-18 30-14Q8-11-20-14Z','#234258',gold,1.8);
      path('M-8-20L10-21M8-24L12-30',null,white,2.5);
    }
    C.restore();C.restore();C=null;
  }
  var track=null;
  function follow(ctx,state,route,getY,scale,t,dt) {
    var style=state.pet;
    if(!style) {track=null;return;}
    var along=route.groundPoints||[], from=along[0], to=along[along.length-1];
    var min=from?from[0]+22:0, max=to?to[0]-22:state.mapV3.worldW;
    var key=state.mapV3.id+'|'+route.id;
    var dst=Math.max(min,Math.min(max,state.x-state.dir*scale*89));
    if(!track || track.key!==key || Math.abs(track.x-state.x)>365) track={key:key,x:dst,face:state.dir,stride:0};
    var delta=dst-track.x;
    var step=Math.sign(delta)*Math.min(800*dt,Math.abs(delta)*(1-Math.exp(-11*dt)));
    if(Math.abs(delta)>5) track.face=Math.sign(delta);
    if(Math.abs(delta)<.8) track.face=state.dir;
    track.x+=step;
    track.stride+=Math.abs(step)*.058;
    var speed=state.reduceMotion?0:Math.min(1,Math.abs(step)/(Math.max(.001,dt)*213));
    cat(ctx,track.x,getY(track.x,route.id)+9,scale*1.23,track.face,state.reduceMotion?1:t,track.stride,speed,style);
  }
  // 书局朝回廊开一扇小窗。每项修缮都会改动这一侧的轮廓。
  function stall(ctx,x,y,z,t,river,mail) {
    C=ctx;C.save();C.translate(x,y);C.scale(z,z);C.lineJoin='round';C.lineCap='round';
    var v=river.records, lamp=v[1].repaired, sail=v[2].repaired, windowKind=v[0].repaired, ring=v[3].repaired;
    var cloth=sail===1?'#9f4939':sail===2?'#e0c890':'#35616b';
    var name=root.RiverViews.names[river.name], sway=Math.sin(t*2.6);
    oval(0,1,144,12,'#09101f99');
    lit(0,-126,216,lamp?'#fcaa4b75':'#8abec066');
    path('M-109-226H109V-9H-109Z','#533635',ink,4);
    path('M-96-208H96V-15H-96Z','#17293a',brass,3);
    if(windowKind) {
      oval(0,-130,72,72,'#254659',gold,3);
      C.save();C.clip();
      var g=C.createLinearGradient(0,-191,0,-69);
      g.addColorStop(0,['#223253','#5887a7','#b85d50','#2c2d62'][river.weather]);
      g.addColorStop(1,['#e3a16e','#dbe1cd','#f7c371','#9a697b'][river.weather]);
      C.fillStyle=g;C.fillRect(-77,-210,154,160);
      oval(15,-150,24,24,white);
      path('M-80-157L-49-149 -20-120 1-104 44-136 80-144V-62H-79Z','#235069');
      path('M-83-110L-27-98 20-102 83-125V-66H-83Z','#193349');
      path('M5-99H23M-6-94H27M13-88H35',null,'#ebcb79',2.3);
      if(windowKind===2) path('M-50-87Q-40-124-52-159L-37-122 -20-148 -32-90M57-83L48-129 60-121 65-142 66-85Z',ink);
      else path('M-64-122L-35-162 -9-198M66-122L36-161 18-195',null,brass,4);
      C.restore();
    } else {
      for(var col=-2;col<3;col++) {
        C.fillStyle=col%2?'#462f2f':'#563535';C.fillRect(col*36-17,-206,34,137);
        pathDecor(col*36);
      }
      path('M-68-84L70-137 75-121 -64-68Z','#724436',brass);
    }
    for(var a=-1;a<=1;a+=2) {
      C.save();C.scale(a,1);
      path('M98-218H112V-8H98ZM91-14H118V0H91Z','#824430',ink,2);
      path('M100-205V-22M112-17H97',null,gold,2);
      C.restore();
    }
    path('M-146-222L-111-241 -59-246 0-274 62-246 116-241 146-222 126-207H-128Z',cloth,ink,4);
    path('M-146-222L-75-230 0-260 73-230 146-222M-126-208H126',null,gold,3);
    path('M-101-228H101V-182H-101Z',ink,gold,3);
    C.fillStyle=gold;C.font='bold 25px serif';C.textAlign='center';C.textBaseline='middle';
    C.fillText(name,0,-204,184);
    if(sail) {
      C.save();C.translate(-85,-205);C.rotate(.04*sway);
      path('M-37 0H-7V114L-22 97 -37 114Z',cloth,gold,2);
      C.fillStyle=sail===2?ink:white;C.font='bold 21px serif';C.fillText('借',-22,26);C.fillText('诗',-22,55);
      C.restore();
    }
    if(ring) charm(114,-201,.23*sway);
    path('M-134-70H134V-57H-134ZM-115-52H115V-4H-115Z','#704635',ink,3);
    path('M-127-67H126M-110-49H110M-107-9H107',null,'#efb361',3);
    for(var i=0;i<4;i++) {
      if(v[i].runs) {
        oval(-69+i*46,-29,16,16,'#1d3745',gold);
        C.fillStyle=white;C.font='18px serif';C.fillText(root.FOG_DATA.river.books[i].mark,-69+i*46,-28);
      } else oval(-69+i*46,-29,3,3,brass);
    }
    if(lamp) {
      lit(-72,-99,85,'#ffb13bcf');
      path('M-100-97H-43L-49-73H-95Z','#563d32',gold);
      path('M-92-81L-84-101 -79-92 -72-109 -68-92 -56-99 -52-81Z','#ffdb80');
      path('M-95-104Q-106-141-73-139Q-42-142-51-104ZM-82-143H-67',lamp===2?brass:'#285158',gold,3);
    }
    if(mail) {
      C.save();C.translate(69,-103+sway*4); lit(0,0,70,'#edbe6188');
      path('M-36-24H36V24H-36Z','#f1d399',ink,3);
      path('M-35-23L0 3 35-23M-34 22L-7-2M9-2L35 23',null,brass,2);
      oval(0,2,10,10,red,gold,2);C.restore();
    }
    C.restore();C=null;
  }
  function pathDecor(x) {
    C.save();C.translate(x,0);path('M-8-137L6-154M4-80V-111',null,'#875745',2);
    oval(0,-168,3,3,brass);C.restore();
  }
  root.RiverCompanion={ stall:stall, ornament:ornament, follow:follow, reset:function(){track=null;} };
})(window);
