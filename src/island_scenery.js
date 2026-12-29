// 各地的记忆物件与过场近景。世界坐标按地面折线定位，远景随视差移动。
(function (root) {
  'use strict';
  var C, cache = Object.create(null);
  var ink = '#0b1e2a', steel = '#254055', sea = '#267373', patina = '#53958e';
  var gold = '#e7b96f', sand = '#f4ddad', brass = '#96603a', coal = '#392a2b', ruby = '#9e4136';
  var turn = Math.PI * 2;
  function path(d, f, s, w) {
    var p = cache[d] || (cache[d] = new Path2D(d));
    if (f) { C.fillStyle=f; C.fill(p); }
    if (s) { C.strokeStyle=s; C.lineWidth=w || 2; C.stroke(p); }
  }
  function line(d, s, w) { path(d,null,s,w); }
  function dot(x,y,a,b,f,s,w) {
    C.beginPath(); C.ellipse(x,y,a,b,0,0,turn);
    if (f) { C.fillStyle=f; C.fill(); }
    if (s) { C.strokeStyle=s; C.lineWidth=w || 2; C.stroke(); }
  }
  function position(x,y,z,angle) { C.save(); C.translate(x,y); if (z !== 1) C.scale(z,z); if (angle) C.rotate(angle); }
  function band(top,bottom,a,b,c) {
    var g=C.createLinearGradient(0,top,0,bottom);
    g.addColorStop(0,a); g.addColorStop(.55,b); g.addColorStop(1,c); return g;
  }
  function shine(x,y,r,light,cold) {
    var g=C.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,light || 'rgba(255,217,129,.85)');
    g.addColorStop(1,cold ? 'rgba(105,222,218,0)' : 'rgba(247,163,60,0)');
    C.fillStyle=g; C.fillRect(x-r,y-r,r*2,r*2);
  }
  function spark(x,y,r,col) {
    position(x,y,r); path('M0-1L.16-.18 1 0 .18 .16 0 1-.15 .16-1 0-.17-.16Z',col || '#ffefb4'); C.restore();
  }
  function lantern(x,y,z,time,lit,blue) {
    position(x,y,z,Math.sin(time*1.38+x*.017)*.075);
    line('M0 0V21',coal,3); dot(0,20,6,6,null,gold);
    if(lit) shine(0,55,81,blue ? '#82fff491' : '#ffc16488',blue);
    path('M-23 36L-8 26 0 20 8 26 23 36 18 40-18 40Z',steel,gold,2);
    path('M-17 39H17L14 73 0 82-14 73Z',lit ? band(38,82,blue ? '#58ada4' : '#dd833c',blue ? '#cbfff3':'#fff9c6',blue ? '#4aafa8':'#eea53f'):ink,brass,3);
    line('M-9 39L-6 75M9 39L6 75M-16 72H16M0 80V94',coal,2);
    dot(0,91,3,4,gold); if(lit) spark(0,53,12,'#ffffeb'); C.restore();
  }
  function signs(x,y,w,depth,n,t,style) {
    position(x,y,1); C.beginPath(); C.moveTo(0,0); C.quadraticCurveTo(w*.5,2*depth,w,0);
    C.lineWidth=4; C.strokeStyle=ink; C.stroke(); C.lineWidth=1; C.strokeStyle=gold; C.stroke();
    for(var i=0;i<n;i++) {
      var u=(i+.5)/n, ax=w*u, ay=depth*4*u*(1-u);
      if(style==='light') lantern(ax,ay,.61+(i%3)*.09,t,true,i%3===1);
      else {
        position(ax,ay,1,.2*Math.sin(i*2.3+t*1.3));
        if(style==='wishes') {
          line('M0 0v17',ruby,3);
          path('M0 11L20 26 17 69-16 71-20 27Z',i%3===0 ? ruby : sand,brass);
          dot(0,21,3,3,coal); line('M-6 34v23m6-20v12m6-15v25',i%3===0 ? gold : brass,1.8);
          if(i%2) path('M-5-6L6 2 17-5 10 10 6 5-8 9Z',ruby,gold,1);
        } else {
          path('M-24 0H24L20 67 1 49-23 71Z',i%2 ? ruby : '#245171',gold);
          line('M-19 8H18M-13 31L0 18 12 30-1 42Z',sand,2);
        }
        C.restore();
      }
    }
    C.restore();
  }
  function whale(x,y,z,t,patched) {
    position(x,y+Math.sin(t*1.39)*7*z,z,Math.sin(t*.76)*.046);
    shine(-8,-5,160,'#7cf2f643',true);
    position(91,-4,1,Math.sin(t*1.86)*.17);
    path('M-20-4L21-34 11-79 46-54 88-64 64-29 32-23 5 8Z',patched ? '#e6caa0' : '#7fb8b5',sand,2);
    line('M12-78L32-23 47-54 65-29M46-54L88-64M21-34L32-23',ink,1.7);
    if(patched) line('M42-43L65-50M40-38L60-43M44-32L59-36',ruby,1.5);
    C.restore();
    path('M-153 16Q-139-38-77-42L-16-37 39-20 83-13 97 4 9 37-78 48-127 36Z',band(-51,48,'#7eb6b8','#3c7888','#25536d'),sand,3);
    path('M-152 16L-73 6-34-39 7 35-78 47-127 36Z','#eddcba',gold);
    path('M-73 6L-34-39-5 1 7 35Z','#b5d9cb'); path('M-73 6L-78 47 7 35Z','#91b3b1');
    line('M-147 15L-74 6-5 1 56-18M-72 6L7 35 39-20M-128 24L-87 29M-111 34L-94 36',steel,1.6);
    position(13,2,1,.1*Math.sin(t*1.7)); path('M0 1L-13 32 44 51 22 8Z','#4f939e',sand);
    line('M-12 31L22 8 44 51',ink,1.5); C.restore();
    dot(-110,-7,6,6,ink,sand); dot(-112,-9,1.8,1.8,'#fff');
    line('M-149 15Q-137 22-126 15',ink,2);
    line('M-53-52Q-56-73-79-80M-51-54Q-44-75-32-73',sand,2);
    for(var i=0;i<4;i++) spark(-91+i*23,-81-Math.sin(t*1.75+i)*10,(i%2)*3+4);
    C.restore();
  }
  function bookshop(x,y,t) {
    position(x,y,1);
    path('M-209-385H207L189-363H-202Z',coal,gold);
    path('M-191-362V-15H-174V-362M191-362V-15H174V-362',coal,brass,3);
    path('M-232-291L-178-396H177L232-291Z',band(-396,-292,'#143249','#205165','#2f6974'),ink,5);
    for(var i=0;i<10;i++) {
      position(-207+i*46,-292,1);
      path('M-23 0H23V24Q2 42-23 24Z',i%2 ? '#265362':'#326470',gold,1.8);
      line('M-21 18Q1 33 21 18',gold,1); C.restore();
    }
    line('M-166-382H167M-219-303H220',gold,3);
    path('M-85-383H84L102-349 84-311H-85L-102-347Z',ink,gold,3);
    position(0,-346,.48); whale(0,0,1,0); C.restore();
    lantern(-168,-263,.94,t,true); lantern(166,-263,.94,t,true);
    for(var j=0;j<5;j++) {
      position(122-(j%2)*14,-26-j*17,1,-.04*(j%3));
      path('M-48-12H52V5H-48Q-57-4-48-12Z',j%2 ? ruby:sea,ink,3);
      path('M-41-9H50V2H-40Q-47-4-41-9Z','#caa57e');
      line('M-32-5H44',brass,1.2); C.restore();
    }
    C.restore();
  }
  function clockTower(x,y,t) {
    position(x,y,1); C.globalAlpha*=.94;
    path('M-101 0V-258H97V0',band(-290,0,'#483734','#273643','#0f2431'),ink,6);
    path('M-60-12V-177Q0-248 60-177V-12Z',ink,brass,5);
    position(0,-212,1,.19*Math.sin(t*2.03)); line('M0 10V147',gold,6); dot(0,148,23,26,brass,gold,3); C.restore();
    path('M-168-357L-151-422-121-442-27-503 0-557 32-502 121-442 152-423 168-356Z',steel,brass,5);
    line('M0-547V-565M-120-441L-152-356M119-441L152-356M-16-500L-71-440M14-500L71-440',gold,3);
    dot(0,-558,8,8,gold); position(0,-345,1);
    dot(0,0,145,145,coal,ink,6); dot(0,0,137,137,brass,gold,3);
    dot(0,0,123,123,band(-133,130,'#db9960','#f9dd9c','#d18f4f'),coal,6);
    for(var i=0;i<60;i++){
      C.rotate(turn/60);
      if(i%5===0) path('M0-118L5-108 0-91-5-108Z',coal);
      else line('M0-116V-109',brass,1.7);
    }
    dot(0,0,86,86,null,brass,2); dot(0,0,45,45,null,brass,1);
    for(var j=0;j<8;j++){ C.rotate(turn/8); line('M-12-54L0-81 12-54',brass,1.4); }
    position(0,0,1,-.85+t*.001); path('M0-76L9-45 4 13-4 13-9-45Z',coal); C.restore();
    position(0,0,1,1.14+t*.012); path('M0-101L6-72 3 24-3 24-6-72Z',ink); C.restore();
    position(0,0,1,Math.floor(t)*turn/60); line('M0 19V-94',ruby,2); dot(0,-78,5,5,ruby); C.restore();
    dot(0,0,11,11,coal,gold); dot(0,0,4,4,gold); C.restore(); C.restore();
  }
  function highlands(left,width,ground,t,id) {
    var dawn=id==='highland_ridge'||id==='highland_shrine', i, x;
    C.fillStyle=band(152,789, dawn ? '#27436637':'#0f284d95',dawn ? '#ffda8a38':'#385271c2','#4e717700');
    C.fillRect(left-4,120,width+8,681);
    for(var layer=0;layer<2;layer++) {
      var stride=layer ? 151 : 107, scroll=left*(layer ? .89 : .61);
      var start=Math.floor(scroll/stride)-2;
      for(i=start;i<=start+Math.ceil(width/stride)+4;i++){
        x=left+i*stride-scroll;
        var s=(layer ? 1.32 : 1.07)+.43*Math.cos(i*3.55)+.22*Math.sin(i*6.98);
        position(x,667+32*Math.sin(i*5),s);
        C.globalAlpha*=layer ? .83:.61;
        path('M0-262L-13-208-31-182-10-190-46-148-19-156-54-108-26-118-66-72-35-78-87-25-48-32-97 13H98L48-32 82-27 37-85 63-74 23-128 49-116 15-170 43-154 9-202 26-193Z',
          layer ? (dawn ? '#1c3841':'#0b2938') : (dawn ? '#475e61':'#233e56'));
        line('M-6 22L0-216 5 22',ink,3);
        line('M0-233L-12-203-24-194M-9-169L-37-157M8-138L38-120M4-106L-38-88',dawn ? '#ac9d7854':'#749ea445',2);
        C.restore();
      }
    }
    C.fillStyle=band(510,768,'#56859400',dawn ? '#e3c28e73':'#46617a8b','#202f3d00'); C.fillRect(left-4,510,width+8,270);
    if(id==='highland_gate'||id==='highland_shrine') {
      position(id==='highland_gate'?1100:1030,ground(1100,'main')-8,1);
      path('M-252 0L-232-312-147-315-154 0M152 0L147-315 233-312 256 0',band(-380,0,'#75766b','#404e53','#22353c'),ink,7);
      for(i=0;i<2;i++) {
        C.save(); if(i) C.scale(-1,1);
        path('M-274 0V-51H-137V0M-265-314V-341H-130V-314Z',steel,ink,5);
        line('M-224-278L-236-66M-157-310L-163-124M-253-41H-147M-252-329H-141',gold,2);
        line('M-212-223L-193-242-170-219-191-197Z',patina,4);
        C.restore();
      }
      path('M-332-393Q0-370 332-393L254-336H-254Z','#253841',ink,6);
      path('M-335-397Q0-382 335-397L291-378Q0-360-291-378Z',brass,gold,2);
      dot(0,-371,56,56,coal,gold,4); dot(0,-371,43,43,ink,brass,3); spark(0,-371,29);
      signs(-202,-307,404,72,6,t,'wishes'); C.restore();
    } else if(id==='highland_ridge') signs(108,341,2180,77,17,t,'wishes');
    else {
      for(i=0;i<4;i++) {
        position(171+i*599,ground(171+i*599,'main')-15,1);
        path('M-23 0L-15-99H15L23 0Z',steel,ink); path('M-38-87H38L31-108H-31Z',sea,ink);
        lantern(0,-198,.97,t,true); C.restore();
      }
    }
    for(i=0;i<5;i++){
      x=left+width+61-((t*38+i*82)%(width+430));
      position(x,288+Math.sin(t*.72+i*.7)*20+i*16,.63+.1*i);
      C.scale(1,.54+.37*Math.sin(t*3.2+i));
      path('M-25-10Q-12-15 0-2Q12-15 25-10Q9-8 0 7Q-9-8-25-10Z',dawn?ink:'#b7cecd'); C.restore();
    }
  }
  function lampLens(x,y,z,t) {
    position(x,y,z);
    path('M-168 324L-113 125H113L168 324Z',band(125,324,'#37514f','#233748','#1a2e38'),ink,7);
    line('M-111 132L-139 310M111 132L139 310M-84 134L-102 307M84 134L102 307',brass,5);
    path('M-169 92H169L141 136H-141Z',coal,ink,5);
    line('M-159 101H159M-147 124H147',gold,4);
    path('M-129 90V-78H129V90Z',band(-80,93,'#655040','#fdb65c','#623736'),ink,7);
    dot(0,0,104,106,sea,coal,7);
    for(var k=0;k<7;k++){
      var r=94-k*12;
      dot(0,0,r,r,band(-r,r,k%2 ? '#ffeba4':'#724833','#fffdd0','#a06f3c'),gold,2);
    }
    C.save(); C.beginPath(); C.arc(0,0,95,0,turn); C.clip();
    var shift=105*Math.cos(t*.84);
    dot(shift,0,23,114,'#fff4bb88'); C.restore();
    shine(0,0,183,'#fff5a4c2'); spark(0,0,40+3*Math.cos(t*1.65));
    for(var j=0;j<2;j++){
      C.save(); if(j) C.scale(-1,1);
      path('M111 96V-89H132V96',coal,gold,3);
      line('M119 74V-68',brass,5); C.restore();
    }
    path('M-159-91L-106-129-37-164 0-210 37-164 106-129 159-91Z',steel,coal,6);
    line('M-158-93H158M-121-115H121M0-201V-111M-27-170L-80-114M27-170L80-114',gold,4);
    C.restore();
  }
  function railing(n,t) {
    position(0,563,1,-.087);
    for(var k=0;k<n;k++){
      position(145*k,0,1);
      path('M-8 173V0H8V173Z',coal,gold,2); dot(0,-8,14,14,brass,gold,3);
      if(k%4===1) lantern(0,-92,.88,t,true,true);
      line('M8 0H138M8 15H138M7 63L74 109 139 63M7 105L74 56 139 105',brass,5);
      C.restore();
    }
    C.restore();
  }
  function ribs(y,t) {
    position(1300,y-339,1,-.05);
    line('M-723-98Q-38-195 704-57',coal,14);
    line('M-723-101Q-38-198 704-60',gold,4);
    for(var i=-6;i<=6;i++){
      var sc=1-.013*i*i;
      position(i*96,-143+46*(i*i)/36,sc);
      path('M-21-13C-98 11-102 188 26 217C-52 168-94 27 18 8L22-13Z','#dac49f',brass,2);
      line('M-24 0Q-66 30-58 106',sand,2); C.restore();
      if(i%2===0) lantern(i*96,53-47*(1-sc),.56,t,true,true);
    }
    C.restore();
  }
  function cargo(x,y,flip,t) {
    position(x,y,1); if(flip) C.scale(-1,1);
    path('M-24 0V-427L-4-461 47 0Z',coal,ink,5);
    path('M-145-243L321-501 343-478-138-208Z','#673e31',ink,6);
    line('M-122-230L320-477M-14-430L329-500M-14-414L-140-247',gold,2);
    dot(-5,-300,31,31,coal,brass,5); dot(-5,-300,11,11,gold);
    position(324,-475,1,.04*Math.sin(t)); line('M0 0V160M10 0V163',coal,4);
    path('M-14 153H23L7 178Q-15 203 15 203Q24 201 26 191Q-15 218-2 173Z',brass,ink,3);
    C.restore();
    for(var i=0;i<3;i++){
      position(i===2 ? 112 : 48+131*i,i===2?-101:-8,1);
      path('M0 0H130V-90H0Z','#765038',ink,4);
      path('M9-9H121V-80H9Z','#513b32',coal,3);
      line('M8-12L119-77M8-77L119-12',brass,9); line('M0-90H130',gold,3);
      C.restore();
    }
    C.restore();
  }
  function shore(left,width,y,t,id) {
    C.fillStyle=band(y-123,y+62,'#18506200','#144453cc','#092e3ef2'); C.fillRect(left-5,y-140,width+10,210);
    for(var j=0;j<68;j++){
      var x=left+((j*113.4+Math.sin(t*1.42+j)*17-left*.8+4400)%(width+90))-50;
      C.fillStyle=j%7 ? '#9fdfda68':'#ffe1a984'; C.fillRect(x,y-94+(j*41)%137,12+j%9*5,1.6);
    }
    if(id==='algae_canal'||id==='river_flat'){
      for(var a=0;a<4;a++){
        position(197+a*524,y-60+Math.sin(t+a)*6,.8+a%2*.2,.035*Math.sin(t*1.2+a));
        path('M-154-46Q-8-19 145-52L98-7Q0 12-96-6Z','#453439',ink,6);
        line('M-143-41Q12-14 139-48M-109-21Q-6-2 109-24',gold,3);
        path('M-74-34Q-55-130 12-122Q72-120 81-36Z',a%2 ? sea:steel,ink,3);
        line('M-65-58Q5-49 77-70M-20-122Q24-104 23-33',patina,3);
        line('M94-43V-168H54',coal,6); lantern(72,-167,.77,t,true); C.restore();
      }
    }
    if(id==='algae_grotto'||id==='river_culvert'||id==='bridge_under') {
      C.fillStyle=band(106,524,'#071421','#0b2131e9','#10384000'); C.fillRect(left-2,100,width+4,430);
      for(var k=0;k<6;k++){
        position(k*522,538,1);
        path('M-50 143V-426H486V-380Q31-357 43 141Z',steel,ink,8);
        line('M-28 111V-346M21 136Q-4-373 462-397',patina,4); C.restore();
      }
      if(id==='algae_grotto') for(var l=0;l<32;l++){
        position(l*61,151,.4+.68*Math.abs(Math.sin(l*17)),.065*Math.sin(t+l));
        path('M-10 0Q41 119 4 222Q-17 294 5 368Q-39 310-9 215Q13 116-32 0Z',l%2 ? sea:'#195656',ink);
        dot(2,368,6,9,'#abf7dc'); shine(2,368,36,'#79ffe795',true); C.restore();
      }
    }
    for(var h=0;h<7;h++){
      position(h*354+60,y+42,1);
      for(var m=-3;m<=3;m++) {
        position(m*8,0,.82+.21*Math.sin(h+m),m*.168+.048*Math.sin(t+h));
        line('M0 0Q-10-42 0-139',sea,4); dot(0,-141,5,19,m%2 ? brass:patina);
        C.restore();
      }
      C.restore();
    }
  }
  function beaconRow(left,width,t,wave) {
    for (var i=0;i<8;i++) {
      var x=337+i*311;
      if (x<left-106||x>left+width+106) continue;
      var lit=i<wave;
      position(x,404+35*Math.sin(i*Math.PI/7),1);
      path('M-72 239V-21Q-71-95 0-118Q71-95 72-21V239',band(-91,244,'#0a1929ed','#123444cb','#0a203000'),coal,7);
      line('M-62 168V-21Q-60-87 0-106Q60-87 62-21V168',lit ? gold : steel,3);
      line('M-88 51H-57M57 51H88M-77 63H-57M57 63H77',brass,5);
      lantern(0,-80,1.42,t,lit,true);
      dot(0,100,23,23,ink,lit?gold:patina,2);
      C.font='bold 24px serif'; C.textAlign='center'; C.fillStyle=lit ? sand : '#a2b8bd';
      C.fillText('一二三四五六七八'.charAt(i),0,108); C.restore();
    }
  }
  function paint(context,m,left,top,width,height,t,floor,day,wave) {
    C=context; C.save(); C.lineCap='round'; C.lineJoin='round';
    var id=m.id;
    function near(x,r) { return x+r>=left && x-r<=left+width; }
    if(id==='street_west') {
      if(near(416,252)) bookshop(416,floor(416,'main'),t);
      if(near(1732,587)) signs(1164,264,1152,88,9,t,'light');
    } else if(id==='street_east') {
      signs(-62,252,1102,116,9,t,'light'); signs(1040,252,1180,124,8,t,'flag');
      if(near(1860,220)) cargo(2010,698,true,t);
    } else if(id==='clocktower_plaza') {
      if(near(1000,203)) clockTower(1000,floor(1000,'main'),t);
      signs(-82,320,941,91,6,t,'light'); signs(1141,320,975,91,6,t,'light');
    } else if(id==='hall_annex'||id==='binder_attic'||id==='wharf_loft') {
      signs(62,257,m.worldW-124,92,id==='binder_attic'?19:11,t,id==='wharf_loft'?'flag':'wishes');
      if(id==='wharf_loft') {
        if(near(900,132)) sealBanner(900,327,'#245477',false,t);
        if(near(1300,132)) sealBanner(1300,327,ruby,true,t);
      }
    } else if (id==='corridor_mid') {
      if(near(1300,799)) ribs(floor(1300,'main'),t);
    } else if(id==='vault_pier') {
      if(near(900,405)) whale(900+Math.sin(t*.4)*78,407,1.32,t,true);
      for(var k=0;k<7;k++){
        var px=304+k*216;
        if(!near(px,103)) continue;
        var py=594+Math.sin(t*1.3+k)*7;
        lantern(px,py-84,.86,t,true); dot(px,py,50,3,'#ffeba8a8');
        dot(px+12,py+13,33,1.6,'#fee2a285'); dot(px-8,py+23,19,1,'#ffeba869');
      }
    } else if(id.indexOf('highland_')===0) highlands(left,width,floor,t,id);
    else if(id==='lighthouse_top') {
      C.fillStyle=band(90,580,'#093048bf','#42627880','#11375100'); C.fillRect(left,80,width,533);
      if(near(900,204)) lampLens(900,382,1,t);
    } else if(id==='lighthouse_stair') railing(17,t);
    else if(id==='wharf_yard') {
      if(near(394,474)) cargo(255,766,false,t);
      if(near(1775,497)) cargo(1976,765,true,t+.4);
      signs(560,286,1100,110,13,t,'flag');
    } else if(id==='river_flat'||id==='river_culvert'||id==='bridge_under'||id==='algae_canal'||id==='algae_grotto') {
      shore(left,width,floor(m.worldW/2,'main')-112,t,id);
    } else if(id==='corridor_of_light') beaconRow(left,width,t,wave||0);
    C.restore(); C=null;
  }
  function sealBanner(x,y,color,red,t) {
    position(x,y,1,.02*Math.sin(t+x));
    path('M-69 0H69V239L0 198-69 239Z',color,ink,5);
    line('M-60 6V220L0 187 60 220V6M-64 18H64',gold,2);
    dot(0,102,41,41,null,gold,3);
    if(red) line('M0 65V126M-10 79H10M-28 97Q-15 138 0 128Q23 132 30 96M-35 107L-28 95-17 103M37 108L30 95 19 103',gold,4);
    else line('M-28 84Q-10 80 0 90Q10 80 28 84V120Q8 117 0 127Q-14 116-28 120ZM0 90V126M-22 95L-9 97M10 97L22 95',gold,3);
    C.restore();
  }
  function paperSlip(age) {
    var arrival=Math.pow(1-Math.min(1,age/.7),3);
    position(0,arrival*60,1,-.066-.16*arrival);
    path('M-237-110L243-107 240 119-231 129Z','#04091199');
    path('M-245-125L243-120 238 108-240 115Z',band(-119,115,'#f6e0aa','#fff3c7','#d4ad73'),'#917349',4);
    line('M-231-111L228-107 224 94-225 101ZM-182-109V100M-165-68H202M-165 64H202',brass,2);
    line('M-216-76H-195M-216-66H-195M-216 63H-195M-216 73H-195',ruby,1.5);
    C.fillStyle=coal; C.textAlign='center'; C.font='bold 23px serif'; C.fillText('雾 灯 图 书 馆    ·    续 借 回 执',13,-80);
    C.font='18px serif'; C.fillText('《 小 鲸 与 第 七 码 头 》',-24,88);
    for(var i=0;i<3;i++){
      var x=-117+i*123, y=i===1?-29:7;
      var f=Math.min(1,Math.max(0,(age-.33-.31*i)*3.4));
      dot(x,y,9,9,ink,brass,3);
      if(f>0) { C.save(); C.globalAlpha*=f; shine(x,y,53,'#ffbf4ddd'); dot(x,y,7,7,'#fffff2'); spark(x,y,27,'#ffffea'); C.restore(); }
    }
    position(174,65,.83,.11); dot(0,0,39,39,null,ruby,3); dot(0,0,31,31,null,ruby,2);
    C.font='bold 32px serif'; C.fillStyle=ruby; C.fillText('借',0,11); C.restore(); C.restore();
  }
  function knock(age,t) {
    position(0,4,1);
    path('M-211 172V-31C-210-237 210-237 211-31V172Z',band(-167,173,'#234150','#3b2729','#101f2a'),ink,8);
    path('M-192 172V-31C-182-214 183-214 192-31V172Z',band(-155,175,'#774b34','#9c5c3d','#3d2a30'),brass,5);
    line('M-92 171V-129M0 171V-154M92 171V-129',coal,6);
    path('M-169-36Q-2-190 169-36L164-21H-165Z',coal,gold,3);
    for(var i=0;i<3;i++) {
      var x=(i-1)*86, start=[.15,.61,1.1][i], span=i===2?1:.32;
      var p=(age-start)/span;
      var e=p<0||p>1?0:Math.sin(p*Math.PI);
      var hot=age>=start;
      dot(x,-55,17,17,ink,brass,3); dot(x,-55,11,11,hot?'#fff3b0':'#264152');
      if(hot) shine(x,-55,37+e*40,'#ffcb668c');
      C.fillStyle=hot?sand:brass; C.fillRect(x-(i===2?24:10),-29,i===2?48:20,4);
      if(e>0) dot(0,68,62+p*92,53+p*86,null,'rgba(255,235,147,'+(.76*e)+')',3);
    }
    dot(0,30,29,30,brass,coal,4); dot(0,30,17,18,steel,gold,3);
    var a=age<2.1?Math.abs(Math.sin((age-.12)*6.7))*.13:0;
    position(0,30,1,a); dot(0,42,48,44,null,coal,16); dot(0,42,48,44,null,gold,9); dot(0,0,11,11,brass,sand); C.restore();
    lantern(-262,-114,1.25,t,true); lantern(262,-114,1.25,t,true); C.restore();
  }
  function seaside(w,h,t) {
    C.fillStyle=band(-198,195,'#07182a','#31627a','#f9aa5e'); C.fillRect(-w/2,-h/2,w,h);
    dot(224,-8,53,53,'#ffdc97'); shine(224,-12,164,'#ffd3878f');
    C.fillStyle=band(86,228,'#336070','#193b53','#0c1c31'); C.fillRect(-w/2,86,w,h*.6);
    for(var i=0;i<31;i++){
      C.fillStyle=i%3?'#faca8aab':'#fff8c6bb'; C.fillRect(182+Math.sin(t+i*17)*44,87+4.5*i,48+30*Math.cos(i+t),1.8);
    }
    position(-167,0,.77);
    path('M-400 176L-174 151-108 78 16 71 79 147 165 197H-400Z',ink);
    path('M-88 116L-47-81H42L82 128Z','#dca979',coal,6);
    path('M-67 11L51-55 61-11-81 66Z',ruby); line('M6 109V68',steel,24);
    lampLens(0,-109,.356,t); C.restore();
    position(-167,-84,1,.11*Math.sin(t*.92)); var g=C.createLinearGradient(0,0,628,0);
    g.addColorStop(0,'#fff5cce0'); g.addColorStop(1,'#ffefbd00');
    path('M0-10L684-95V99L0 10Z',g); C.restore();
    for(var j=0;j<3;j++){
      position(70+j*55,-49+j*13,.74+j*.12);
      line('M-25-9Q-9-15 0 0Q9-15 25-9',ink,4); C.restore();
    }
  }
  function shot(context,sc,w,h,age,t) {
    C=context; position(w/2,258,1); C.lineCap='round'; C.lineJoin='round';
    if(sc==='tower_beam') seaside(w,h,t);
    else if(sc==='paper_pier') whale(16+Math.max(0,1-age*.46)*69,-41,1.14,t,true);
    else {
      C.fillStyle='#06131f76'; C.fillRect(-w/2,-h/2,w,h+145);
      if(sc==='receipt_holes') paperSlip(age);
      if(sc==='knock') knock(age,t);
    }
    C.restore(); C=null;
  }
  root.FogIsland={paint:paint,shot:shot};
})(window);
