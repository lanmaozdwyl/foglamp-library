// 潮汐图鉴。所有轮廓以脚底为原点，翅、关节、钟摆与水须分别运动。
(function (root) {
  'use strict';
  var ink = '#102033', deep = '#0d283c', brass = '#bc7944', gold = '#f6c77a', ice = '#88d8d4', light = '#fff0bd', wine = '#963f39';
  var paths = Object.create(null);
  var C;
  function path(d, fill, stroke, width) {
    var p = paths[d] || (paths[d] = new Path2D(d));
    if (fill) { C.fillStyle = fill; C.fill(p); }
    if (stroke) { C.lineWidth = width || 2; C.strokeStyle = stroke; C.stroke(p); }
  }
  function line(d, col, width) { path(d, null, col || ink, width); }
  function oval(x, y, w, h, fill, stroke, width) {
    C.beginPath(); C.ellipse(x,y,w,h,0,0,Math.PI*2);
    if (fill) { C.fillStyle = fill; C.fill(); }
    if (stroke) { C.lineWidth = width || 2; C.strokeStyle = stroke; C.stroke(); }
  }
  function tint(top, bottom, a, b, c) {
    var g = C.createLinearGradient(0,top,0,bottom); g.addColorStop(0,a); g.addColorStop(.56,b); g.addColorStop(1,c); return g;
  }
  function glow(x,y,r,color) {
    var g = C.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,'rgba(31,135,169,0)');
    C.fillStyle = g; C.fillRect(x-r,y-r,r*2,r*2);
  }
  function star(x,y,r,col) {
    C.save(); C.translate(x,y); C.scale(r,r);
    path('M0-1L.22-.21 1 0 .22 .21 0 1-.22 .21-1 0-.22-.21Z',col || light);
    C.restore();
  }
  function rivet(x,y,r) {
    oval(x,y,r,r,brass,ink,2); oval(x,y,r*.56,r*.56,deep,gold,1.5); oval(x-r*.2,y-r*.18,r*.21,r*.21,light);
  }
  function gear(x,y,r,t) {
    C.save(); C.translate(x,y); C.rotate(t);
    for(var i=0;i<12;i++){ C.rotate(Math.PI/6); C.fillStyle='#a3653f'; C.fillRect(-r*.1,-r*1.08,r*.2,r*.28); }
    oval(0,0,r*.87,r*.87,'#663a31',gold,1.5);
    oval(0,0,r*.64,r*.64,ink,'#ce8c4e',3);
    for(var k=0;k<6;k++){ C.rotate(Math.PI/3); C.fillStyle='#c68746'; C.fillRect(-2,0,4,r*.72); }
    rivet(0,0,r*.24); C.restore();
  }
  function moth(t) {
    C.translate(0,-125 + Math.sin(t*2.8)*6);
    glow(0,-5,98,'#64e6ef6e');
    for(var side=-1;side<=1;side+=2) {
      C.save(); C.scale(side,1);
      C.rotate(Math.sin(t*5.4)*.09-.12);
      C.scale(.89+Math.sin(t*7.7)*.11,1);
      path('M7 1Q54 0 77 41L72 55 54 51 58 68 36 65 32 87 17 65 6 24Z',tint(-10,81,'#a8e9cb','#336874','#192644'),gold,2);
      path('M10 0Q41-73 117-83L111-45 92-36 97-29 76-8 55-7 57 4 29 21Z',tint(-80,31,'#f3e5b1','#79bdbc','#28506a'),ink,3);
      path('M16 0Q43-54 109-74L95-49 56-30 61-43 30 3Z',deep,gold,1.5);
      path('M12 4L85-25 65-4 28 11ZM19 18L63 40 39 37 31 58Z','#1c3447',ice,1.4);
      line('M14 0L59-36M21 3L96-28M22 26L51 48M24 14L41 64', '#e7da986e',1.6);
      oval(71,-39,13,12,ink,gold); oval(71,-39,8,7,'#49b6bb'); star(71,-39,6);
      star(85,-58,5); star(42,33,6);
      C.restore();
    }
    line('M-5-20Q-13-63-41-58M5-20Q13-63 41-58',gold,2);
    oval(0,5,13,39,deep,gold,2);
    path('M0-21Q-19 12 0 37Q19 12 0-21',tint(-21,37,'#fff2be','#ffc34f',wine),brass);
    oval(0,-24,16,14,ink,gold); oval(-7,-25,3,5,light); oval(7,-25,3,5,light);
    glow(0,1,38,'#ffe08b76'); star(0,3,9);
  }
  function crab(t) {
    C.translate(0,-53 + Math.sin(t*3.5)*2);
    for(var side=-1;side<=1;side+=2) {
      C.save(); C.scale(side,1);
      for(var j=0;j<3;j++){
        C.save(); C.translate(19+j*12,8-j*5); C.rotate(Math.sin(t*4.1+j)*.08 - j*.14);
        path('M0 0L31 6 47 40 25 17 1 14Z',j===2?'#c98148':'#885143',ink,3);
        line('M4 3L29 8 37 21',gold); rivet(29,10,6); C.restore();
      }
      C.save(); C.translate(47,-7); C.rotate(Math.sin(t*3.2+side*.5)*.12);
      path('M0 10L35-6 45-48 28-54 20-20-3-10Z',brass,ink,3); rivet(28,-13,10);
      C.translate(35,-51);
      path('M-13 16Q-38 4-26-37L-10-17 2-7Q7-29 22-44Q43-2 14 14Z',tint(-45,17,'#ffcd88','#b75d3f','#723744'),ink,3);
      line('M-23-27Q-24-5-8 3M11-6L23-33 26-14',light); rivet(2,8,7); C.restore(); C.restore();
    }
    path('M-65-58Q-28-75 0-52Q25-75 65-58L60 12Q16 5 0 27Q-18 6-60 12Z',tint(-70,25,'#fce9be','#cba565','#ad6837'),ink,4);
    path('M-65-58Q-40-87 0-59Q40-87 65-58L45-20Q15-29 0-11Q-13-29-45-20Z','#fce5af','#805638',2);
    line('M0-58V-14M-51-54L-17-48M-45-45L-20-40M50-54L17-48M43-45L21-40',brass);
    path('M-54-34L-26-40 0-28 28-40 54-34 46-2 23 4 0 19-25 4-46-2Z',tint(-45,18,'#286677',deep,ink),gold,2.3);
    oval(-26,-18,9,6,light); oval(26,-18,9,6,light);
    star(0,-6,9,ice); glow(0,-12,30,'#66e7d59a');
  }
  function heron(t) {
    C.translate(0,Math.sin(t*2.6)*1.4);
    line('M-9-83L-15-42-26-6-44-5M10-81L23-49 17-9 2-5',ink,6);
    line('M-9-83L-15-42-26-6-44-5M10-81L23-49 17-9 2-5',gold,2);
    rivet(-15,-42,5); rivet(23,-49,5);
    path('M-45-119L-22-180-58-187-56-201-7-192 4-174-17-138 17-110 95-123 34-66-18-84Z',tint(-194,-65,'#ffefc6','#d4c29e','#7d9f9b'),ink,3);
    path('M-47-118L-22-177-16-162-30-127 5-86-22-91Z','#4f7979',brass,1.5);
    path('M-108-178L-58-192-44-182Z',gold,ink,2);
    path('M-63-188L-58-201-22-218-34-201-7-193-27-174Z','#e8d5aa',ink,2);
    path('M-61-196L-30-209-36-201-15-194Z',wine);
    oval(-48,-191,5,5,ink); oval(-49,-192,1.7,1.7,light);
    C.save(); C.translate(-29,-106); C.rotate(Math.sin(t*2.6)*.1-.12);
    path('M0 0L62-42 137-74 111-36 127-40 73 13 45 24Z',tint(-65,30,'#fff7d4','#8ac9c2','#214761'),ink,3.4);
    path('M0 0L125-65 75-16 117-35 47 16Z','#28576b',gold,1.7);
    line('M8-1L109-54M28 5L92-25M55-22L59-36',ice,1.5);
    star(54,-14,9,gold); rivet(14,1,7); C.restore();
    C.save(); C.translate(-32,-112); C.rotate(Math.sin(t*2)*.24); line('M0 0V35',wine,3);
    path('M-9 39Q-6 18 0 22Q6 18 9 39Z',gold,ink,2); oval(0,39,3,4,brass); C.restore();
  }
  function lantern(t) {
    C.translate(0,-125+Math.sin(t*2.5)*10);
    glow(0,0,120,'#66cce39e');
    for(var i=0;i<5;i++){
      C.save(); C.translate((i-2)*14,27); C.rotate(Math.sin(t*2+i*.5)*.23+(2-i)*.13);
      path('M-5 0Q-15 16-6 40Q6 60-8 84Q18 66 5 33L4 0Z', tint(2,85,'#2f8593','#5cabb2','#bce9db40'), '#9cf4efb0',1); C.restore();
    }
    path('M-38-48Q-78 4-35 43Q0 63 35 43Q78 4 38-48Z',tint(-50,55,'#223b56','#4fa8af','#152e49'),gold,3);
    path('M-25-45Q-47-3-20 43H20Q47-3 25-45Z',tint(-49,46,'#9bdfd8','#f4eaaf','#cb9854'),ink,3);
    path('M-20 8Q-27-10 2-30Q-3-9 15-15Q34 18 6 30L-14 25Z','#276678');
    oval(-9,9,3,5,light); oval(8,9,3,5,light);
    line('M-44-17Q-54 5-33 31M44-17Q54 5 33 31',ice,2);
    path('M-53-45Q-14-58-12-73H12Q14-58 53-45L36-36H-36Z',deep,gold,3);
    oval(0,-79,8,12,null,gold); rivet(0,-55,7);
    path('M-40 40H40L23 54H-23Z',deep,gold); star(0,42,9);
    for(var j=0;j<6;j++) star(Math.sin(t+j*2.3)*70,Math.cos(t*.8+j*2.3)*64,3.4+1.3*Math.cos(t*2+j),ice);
  }
  function puppet(t) {
    for(var i=-1;i<=1;i+=2){
      C.save(); C.scale(i,1);
      path('M17-73L48-80 45-48 61-16 70-7 65-3 19-3 24-39Z',tint(-78,0,'#8f5d38','#374853','#152639'),ink,4);
      line('M40-54L54-12 27-12',brass,3); rivet(37,-47,10);
      C.save(); C.translate(42,-140); C.rotate(Math.sin(t*2+i)*.16);
      path('M-5 7L16-12 43 20 46 71 21 82 16 33Z','#84503f',ink,4);
      line('M10 10L32 27 32 66',gold,3); gear(31,33,16,t*i);
      path('M18 56L51 53 59 84 46 102 43 84 29 91 18 81Z',deep,brass,3); rivet(9,3,16);
      C.restore(); C.restore();
    }
    C.save(); C.translate(0,Math.sin(t*2)*3);
    path('M-62-149Q0-179 62-149L45-63 9-47-42-58Z',tint(-161,-48,'#a55b38','#425062','#2a2735'),ink,4);
    line('M-55-134Q0-158 55-134M-42-71L8-59 41-75',gold,3);
    gear(0,-104,41,t*.45); oval(0,-104,20,20,wine,gold,3);
    glow(0,-104,30,'#ffb448ca'); star(0,-104,14);
    path('M-41-158L-49-191-22-216 28-210 47-182 38-154 4-145Z',tint(-218,-147,brass,'#663f35',ink),ink,4);
    path('M-47-184Q-6-200 35-185L27-165-10-162-39-168Z',ink,brass,2);
    line('M-39-177L19-178',gold,4);
    oval(-16,-178,9,9,'#fa7339',light,2);
    path('M-15-215V-235H8V-213M14-210L20-226 36-220 31-203',brass,ink,3);
    for(var j=0;j<3;j++){
      var u = (t*.6+j/3)%1;
      oval(-4+Math.sin(j+t)*7,-233-u*22,4+u*5,3+u*5,'rgba(161,196,194,'+(.35*(1-u))+')');
    }
    C.restore();
  }
  function jelly(t) {
    C.translate(0,-139+Math.sin(t*2.1)*8);
    glow(0,2,101,'#b690fe66');
    for(var j=-4;j<=4;j++) {
      C.save(); C.translate(j*14,19);
      C.beginPath(); C.moveTo(0,0);
      var edge=90+Math.cos(j*2.3)*14;
      for(var k=1;k<=12;k++) {
        var d=k/12, dx = Math.sin(t*2.3+j*.8-5*d)*d*20+j*3*d;
        C.lineTo(dx,edge*d);
      }
      C.lineWidth=j%2?4:2; C.strokeStyle=j%2?'#82b4e2a1':'#c8a7dd'; C.stroke();
      star(dx,edge,3.8,j%2?ice:gold); C.restore();
    }
    C.save(); C.scale(1+.055*Math.sin(3*t),1-.04*Math.sin(3*t));
    path('M-83 20Q-78-70 0-72Q78-70 83 20L61 37 39 22 17 37 0 23-19 37-40 22-61 37Z',
      tint(-73,37,'#b9e8e8','#6568a1','#28254b'),ink,3);
    path('M-83 20Q-49-4 0 10Q56-2 83 20L61 37 39 22 17 37 0 23-19 37-40 22-61 37Z','#25274a',ice,2);
    line('M-73 6Q-36-20 0-7Q36-20 73 6M0-69Q-39-55-40 6M0-69Q39-55 40 6M0-69V6','#d9ebfcab',2);
    line('M-49-42Q-29-62 9-62',light,3);
    star(-45,-27,7); star(45,-27,7); star(0,-32,12,ice);
    oval(-14,16,3.5,6,light); oval(14,16,3.5,6,light);
    C.restore();
  }
  function sentinel(t, enraged) {
    var fire=enraged?'#ff8761':gold;
    C.translate(0,Math.sin(t*1.6)*3);
    glow(0,-126,138,enraged?'#ee603f86':'#46c9c17c');
    C.save(); C.translate(0,-141); C.rotate(t*.1);
    oval(0,0,91,91,null,'#ffcc8188',1.8); oval(0,0,82,82,null,'#ffcc81ad',1.3);
    for(var k=0;k<36;k++){C.rotate(Math.PI/18);line(k%3===0?'M0-80V-95':'M0-86V-90',fire,k%3===0?2.4:1);}
    C.restore();
    path('M-22-174L-64-131-56-76-93-14-32-29 0-6 38-26 90-12 53-93 64-144 19-174Z',
      tint(-190,-4,'#477887','#203a52','#0d233a'),ink,4);
    path('M-16-144L0-34 21-149 43-107 12-61 43-31 0-11-46-38-19-80-41-101Z','#0c2135',brass,2);
    line('M-43-123L-28-96-55-40M50-117L37-86 64-38M-54-130L-57-81-72-42M54-147L46-103 48-68',ice,2);
    for(var i=-1;i<=1;i++){
      C.save(); C.translate(i*44,-167-(i?0:25)+Math.sin(t*2+i)*3); C.rotate(i*.36);
      path('M-30-15L-21-39 4-48 26-35 33-9 15 24-1 36-21 15Z',i?deep:'#345362',brass,3);
      path('M-23-16L0-28 22-13 15 10 0 25-16 8Z',i?'#8abab1':'#f5d394',ink,2);
      path('M-21-9L-3-2-10 4-21 0M21-9L3-2 10 4 21 0',ink);
      line('M-16-2L-9 0M16-2L9 0',fire,2.2);
      star(0,-16,6,i?gold:wine); C.restore();
    }
    for(var side=-1;side<=1;side+=2){
      C.save(); C.scale(side,1); C.translate(54,-132); C.rotate(.15*Math.sin(t*2+side));
      path('M-14-5L14-13 37 37 16 74-6 55 7 25Z','#2c515c',gold,2); rivet(14,34,10);
      path('M0 49L32 53 21 75 13 79 2 69Z',ink,brass); C.restore();
    }
    line('M-79-10V-187',ink,8); line('M-79-10V-187',gold,3.3);
    path('M-79-206L-98-176-93-142-64-142-60-176Z',deep,brass,3);
    oval(-79,-167,10,18,fire,light); glow(-79,-166,58,'#ffad5e88');
    star(-79,-168,11);
    C.save(); C.translate(0,-142); C.rotate(.12*Math.sin(t*2.2));
    line('M0 0V58',gold,2); gear(0,48,19,-t*.4); star(0,48,9,fire); C.restore();
    for(var j=0;j<3;j++){
      C.save(); C.translate(-9+Math.sin(t+j)*10,-7-j*11); C.scale(1-.13*j,1);
      line('M-111-4Q-87-36-55-12T6-8T68-14T113-23',j? '#6bb4ba9f':'#cffcf5',j?2:3); C.restore();
    }
  }
  function shadow(t) {
    C.translate(0,-98+Math.sin(2*t)*5);
    glow(0,-18,116,'#68daca66');
    for(var side=-1;side<=1;side+=2){
      C.save(); C.scale(side,1);
      for (var j=0;j<3;j++){
        C.save(); C.rotate(.18*Math.sin(t*2.2+j+side)+j*.52-.6);
        path('M8 34C81 85 124 0 84-51C107 18 48 8 27-15Z',
          tint(-62,60,'#abdfcb','#326b86',ink),ink,3);
        line('M34 28Q88 44 94-14',gold,1.6);
        for(var i=0;i<4;i++)oval(41+i*13,28-i*i*2.2,4.5,4.5,deep,ice,1);
        C.restore();
      }
      C.restore();
    }
    path('M-61-64L-27-102 0-88 36-111 69-54 47 15 0 57-56 16Z',
      tint(-110,70,'#6994a0','#25435a','#101c32'),ink,4);
    path('M-57-69L0-55 58-75 40-12 0 23-44-17Z','#f0d79e',brass,3);
    path('M-54-64L0-55 57-69 40-31 0-14-40-36Z','#173347',ink);
    path('M-40-57L-8-41-22-32ZM40-57L8-41 22-32Z','#fe955b',light,2);
    line('M0-56V19M-27-17L-15-9M27-17L15-9',brass,2); star(0,-60,9);
    C.save(); C.translate(0,-89); C.rotate(Math.sin(1.8*t)*.18);
    path('M-26 6L-30-21-6-11 0-34 12-10 24-20 23 3Z',wine,gold); C.restore();
  }
  function borrowedMoon(t,phase) {
    var s=Math.sin(t*2.25),col=phase?'#ff967e':ice;
    C.translate(0,-103+7*s);
    glow(-3,1,128,phase?'#ff7d386b':'#69d5fc7a');
    C.save(); C.translate(27,-5); C.rotate(-.14+.18*s);
    path('M-4 6Q83 8 73-45Q63-91 29-74Q20-67 34-55Q12-56 18-74Q35-104 64-82Q114-52 84-3Q61 25 1 23Z',tint(-94,22,'#18384c','#479aa5','#1c4159'),gold);
    line('M43-82Q71-78 77-57M89-40Q92-19 76-5M29 11L64 1',col,3); C.restore();
    for(var j=-1;j<=1;j+=2) {
      C.save(); C.scale(1,j); C.rotate(s*.1);
      path('M-62 0Q-24-21-19-50L-3-51Q27-88 72-93L61-73 80-71 59-55 66-49 36-26 43-11 28 0Z',tint(-95,10,'#142a4a','#297b8c','#abc49a'),gold,2.4);
      path('M-37-10L-9-44 1-42Q28-76 55-82L33-53 46-54 26-35 10-39 -3-22Z','#244662',col,1.4);
      line('M-13-18L14-31 37-67M9-26L32-28M36-34L51-47M-8-44L-2-24',gold,1.8);
      for (var k=0;k<4;k++) star(4+12*k,-58+Math.sin(k)*8,3+k*.7,milkColor(phase));
      C.restore();
    }
    path('M-89-21Q-74-7-46-30Q-3-47 43-1Q0 21-22 27Q-54 38-74 20L-95 29Q-91 13-81 4Q-94-9-89-21Z',tint(-36,31,'#497888','#215269','#132d49'),gold,2.6);
    for(var side=-1;side<=1;side+=2) {
      C.save();C.scale(1,side);
      path('M-74 12L-45 11 -57 19Z',col,light,1.7);
      line('M-71 25Q-91 51-112 27M-63 28Q-86 66-107 51',ice,2);
      C.restore();
    }
    oval(-12,0,24,24,deep,gold,2);
    path('M-10-18Q-30 9 6 9Q-11 30-28 9Q-35-8-10-18Z',light,gold);
    star(-5,-6,8,col);
    for(var z=0;z<6;z++) {var xx=-61+z*27;oval(xx,72+Math.sin(t*2+z)*6,3+z%4,2,ice);}
  }
  function milkColor(phase){return phase?'#ff9165':'#ffefad';}
  function snowFox(t,phase) {
    var w=Math.sin(t*1.7), trim=phase?'#e87857':'#8cbdc4', coat=tint(-177,-7,'#fcf6da','#cddcdb','#537590');
    glow(0,-88,139,'#b4fff957');
    for(var i=0;i<3;i++) {
      C.save(); C.translate(35,-37); C.rotate(-.53+i*.48+Math.sin(t*2.3+i)*.1);
      path('M-11-15Q-1-64 54-85Q96-107 64-159Q114-133 99-79L91-84Q108-38 42-2L13-1Z',tint(-158,-7,'#f6f1df','#93afbd','#28495d'),ink,3);
      path('M64-159Q111-133 98-81L85-107 71-85 75-105 42-81Q96-112 64-159Z',light,ice,2);
      line('M15-47Q53-40 76-71M33-13L65-35',trim,3);
      C.restore();
    }
    path('M-71-76L-65-116Q-22-127 20-85Q97-38 45-7L1-7Q-4-16 18-25L-19-49 -28-9 -51-8 -45-19 -37-62Z',tint(-98,0,'#e1ebdc','#9eaaba','#4a6682'),ink,3);
    path('M-38-92L11-99 39-71 25-75Q45-53 32-39Q22-60 3-48L-28-64 -33-18 -46-6H-74Q-79-19-62-23L-63-70Z',coat,ink,3);
    line('M-65-9L-62-15M-58-8L-54-14M6-9L10-15M-28-63Q2-60-4-26',deep,2);
    C.save(); C.translate(-45,-115+w*2); C.rotate(w*.048);
    path('M-40-1L-46-55 -22-47 -9-36Q3-38 14-28L42-67Q46-37 30-12L46 4 29 8 39 20 11 22 0 48 -18 39 -26 55 -35 24 -66 11Z',tint(-56,54,'#fff5d6','#e2ede6','#6ba0b4'),ink,3);
    path('M-40-16L-42-47 -22-32M19-20L38-54 24-9',trim,ink,1.5);
    path('M-60 10L-23-11 20-10 -17 14 -28 21Z','#6a8192');
    path('M-28-2L4-9 -20 5Z',milkColor(phase),ink,2);
    oval(-57,10,7,5,ink); line('M-50 17Q-37 20-25 11M-9 7L13 1M-4 12L18 6',deep,2);
    path('M-18-22L-10-34 -6-19 -13-11Z','#b95742',gold,1.6);
    C.restore();
    path('M-76-85Q-42-61-11-94L5-87Q-33-53-75-74Z',phase?'#ca4b35':'#703548',gold);
    line('M-12-85Q15-92 35-66L21-65 29-48Q6-75-21-74',gold,3);
    rivet(-43,-68,9);star(-43,-68,6,light);
    for (var j=0;j<7;j++) star(29*j-96,-184+((j*43+t*17)%160),2+j%4,'#e2fbff');
  }
  function echoApe(t,phase) {
    var beat=Math.sin(t*3), accent=phase?'#f87655':'#ffd18b';
    C.save(); C.translate(0,-69);
    C.rotate(.07*beat);
    line('M28 26Q99 45 87-36Q85-74 56-54Q49-37 69-41',ink,17);
    line('M28 26Q99 45 87-36Q85-74 56-54Q49-37 69-41','#b77845',11);
    C.restore();
    path('M-29-74Q-71-64-70-30L-54-17 -79-15 -91-3 -32-3 -25-19 -34-30 11-43 26-17 7-6 14 0H70L57-22 74-48 54-75Z',tint(-78,0,'#8f583b','#5c3841','#232138'),ink,3);
    path('M-41-136Q-66-80-24-39L-7-45 8-33 32-52 43-44Q83-131 12-150Z',tint(-135,-42,'#ffb958','#ad6337','#683a33'),ink,3);
    path('M-29-117Q-32-59-3-51L24-93 28-112Z','#edd092','#8a4b38',2);
    C.save();C.translate(-40,-114);C.rotate(-.25+beat*.17);
    path('M0-19Q-41-14-46 28L-65 45 -59 70 -30 63 -31 49 -5 49 13 22 19-4Z',tint(-18,68,'#e8a74c','#904939','#543043'),ink,3);
    line('M-53 42L-33 56M-64 55L-45 65M-50 24L-29 27',gold,3);C.restore();
    C.save(); C.translate(34,-111); C.rotate(.15*beat);
    path('M-20 12Q-5 31 26 17Q49 15 56-28L66-38 58-62 30-65 18-43 26-31 9-23 -6-22Z',tint(-65,21,'#62354a','#a35f35','#ffc265'),ink,3);
    line('M25-42L56-28M24-48L59-34M47-65L44-51',gold,3);
    path('M13-66L73-79 78-53 21-44Z','#efdcab',brass,2);line('M38-68L43-48M48-58L67-63',wine,3);
    C.restore();
    C.save(); C.translate(-17,-143+3*beat);
    path('M-40 11L-64-12 -47-10 -56-35 -30-28 -22-49 -14-42Q18-62 42-36L29-33 55-24 40-9 56 8 29 24 11 42 -25 26Z',tint(-51,43,'#f9b859','#bb6933','#683846'),ink,3);
    oval(28,3,17,20,'#f59250',ink,3);oval(28,4,9,12,'#964432');
    path('M-40-14Q-33-26-19-13Q1-32 17-15L9 8Q25 23-9 30L-39 25 -50 14Z','#efc78f',ink,2.6);
    path('M-40-7L-21 2 -36 3ZM-12 1L11-11 1 4Z','#3c2133',ink,2);
    line('M-34 11L-26 13M-36 18Q-14 27 0 12',wine,2.3);
    line('M-43-24Q-6-40 27-29',accent,4);star(-17,-30,8,accent);
    C.restore();
    path('M-53-123L-14-87 37-115 34-101 -18-76 -56-109Z',wine,gold);
    rivet(-15,-87,9);
    C.save();C.translate(-78,-130);
    for(var i=0;i<3;i++) {C.globalAlpha=.65-.14*i;C.beginPath();C.arc(0,0,14+i*11+beat*4,2.47,3.85);C.strokeStyle=accent;C.lineWidth=3;C.stroke();}
    C.restore();
  }
  function sleeplessBell(t,phase) {
    var swing=Math.sin(2.5*t),src=phase?'#ff9677':ice;
    C.translate(0,-99+Math.sin(1.6*t)*6);glow(0,-6,141,phase?'#ff543f86':'#8bc8f671');
    for(var a=0;a<2;a++) {
      C.save();C.scale(a?1:-1,1);
      C.rotate(.045*swing);
      path('M28-48Q74-102 124-82L98-71 111-64 78-47 99-48 57-14Z',tint(-87,-13,'#846048','#394366','#193750'),gold,2);
      line('M47-43Q77-72 101-75M52-31L73-48',src,2.4);
      line('M87-57Q119-20 90 23T100 70',brass,3);rivet(94,11,6);
      path('M91 26L105 30 95 62 86 55Z',wine,gold);
      C.restore();
    }
    C.rotate(swing*.055);
    oval(0,-84,17,19,deep,gold,5);oval(0,-84,8,11,ink,brass,2);
    path('M-74 32Q-50 9-50-31Q-51-77 0-77Q51-77 50-31Q50 9 74 32L76 42H-76Z',tint(-75,43,'#4f7d7d','#214557','#132643'),gold,3);
    path('M-58-41L-41-66 0-75 38-66 55-41 14-48 0-40 -27-50Z',tint(-76,-36,'#efca76','#a4663f','#62353d'),gold);
    path('M-52 6Q0-2 52 6L68 26Q0 14-68 26Z','#714438',gold,2);
    line('M-37-37V1M36-37V1M-47 13L-34 18 -21 10 -6 15 7 8 23 16 38 10 52 18',gold,2.6);
    for(var i=-2;i<=2;i++) rivet(i*18,-57-Math.cos(i)*5,5);
    oval(0,-22,25,23,ink,brass,4);oval(0,-22,17,17,deep,src,2);
    path('M-9-26L0-35 9-26 9-14 0-10 -9-14Z',src,light,1.2);
    star(0,-22,8,light);
    oval(0,39,77,14,deep,gold,3);oval(0,40,63,8,ink,brass,1.6);
    C.save(); C.translate(0,38); C.rotate(swing*.44);line('M0 0V37',gold,4);rivet(0,28,13);star(0,28,8,src);
    path('M-6 41L6 41 11 71 -2 67 -12 75Z',wine,gold,1.8);C.restore();
    for(var j=0;j<3;j++) oval(0,75+7*j,62+swing*10+15*j,10+2*j,null,phase?'#ffbb8999':'#ffe4b057',1.8);
  }
  var inkForms = { river_ray:borrowedMoon, river_fox:snowFox, river_ape:echoApe, river_bell:sleeplessBell,
    mist_wick_moth:moth, tide_page_crab:crab, reed_paper_heron:heron, fog_lantern_wisp:lantern,
    rust_lamp_puppet:puppet, ink_tide_jelly:jelly, mist_tide_warden:sentinel, paper_tide_shadow:shadow };
  function draw(context, id, x, y, scale, time, flash, phase) {
    var paint = inkForms[id];
    if (!paint) return false;
    C=context; C.save(); C.translate(x,y); C.scale(scale,scale); C.lineCap='round'; C.lineJoin='round';
    paint(time, phase);
    if (flash>0) {
      C.globalCompositeOperation='screen'; C.globalAlpha*=Math.min(.85,flash);
      glow(0,-101,135,'#ffe7b9f2'); star(0,-100,30*flash,light);
    }
    C.restore(); C=null; return true;
  }
  root.FogTideArt = { draw:draw };
})(window);
