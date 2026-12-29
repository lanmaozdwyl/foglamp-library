// 江上四卷。远景、纸船、器物用同一套版画笔触，所有渐变和裁切只在当前 SVG 内引用。
(function (root) {
  'use strict';
  var serial = 0;
  var skies = [
    ['#172442','#536987','#f4b47d','#ffd996','#386175','#102b40','#102336','#497080','#a3c3af'],
    ['#4d687e','#9ab4bc','#ffe7cc','#fff7dc','#517387','#182e44','#243a4d','#627d87','#dce7d9'],
    ['#693960','#e48563','#ffd88d','#ffedaa','#466575','#132f40','#24354b','#744e54','#c99a74'],
    ['#141833','#434776','#a77d8a','#fff2c9','#3d496e','#161c35','#171e36','#514766','#867184']
  ];
  var gold = '#f6cf85', ink = '#112536', milk = '#fff3d6';
  function id() { return 'rvInk' + (++serial) + '_'; }
  function f(u) { return 'url(#' + u + ')'; }
  function p(d, fill, edge, w) {
    return '<path d="' + d + '" fill="' + (fill || 'none') + '"' + (edge ? ' stroke="' + edge + '" stroke-width="' + (w || 1.7) + '"' : '') + '/>';
  }
  function e(x, y, a, b, fill, edge, w) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '" fill="' + fill + '"' + (edge ? ' stroke="' + edge + '" stroke-width="' + (w || 1) + '"' : '') + '/>';
  }
  function box(x,y,w,h,fill,r) { return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(r||0)+'" fill="'+fill+'"/>'; }
  function g(x,y,z,html,extra) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + z + ')" ' + (extra || '') + '>' + html + '</g>';
  }
  function grad(n,a,b,c) {
    return '<linearGradient id="'+n+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+a+'"/>' +
      (c ? '<stop offset=".56" stop-color="'+b+'"/>' : '')+'<stop offset="1" stop-color="'+(c || b)+'"/></linearGradient>';
  }
  function glow(n,c,opacity) {
    return '<radialGradient id="'+n+'"><stop stop-color="'+c+'" stop-opacity="'+(opacity || .9)+'"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></radialGradient>';
  }
  function svg(w,h,inner,fit) {
    return '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="xMidYMid '+(fit || 'meet')+'" stroke-linejoin="round" stroke-linecap="round">'+inner+'</svg>';
  }
  function sprig(x,y,z,c) {
    return g(x,y,z,p('M-3 0L-1-18 -20-13 -10-22 -23-21 -9-32 -17-28 -6-43 -12-41 0-64 5-44 9-46 7-40 18-29 10-31 24-17 6-20 23-10 2-16 3 0Z',c));
  }
  function reeds(x,y,z,c) {
    return g(x,y,z,p('M0 0Q-2-32-23-62Q-13-54-8-44L-13-85Q-3-56 1-26Q5-66 26-72Q16-60 7-32L28-46 9-16Q23-29 48-31Q25-22 16-5Z',c)+
      p('M2-7Q3-60 11-99M20-4Q27-38 47-56M-2-5Q-20-45-41-56',null,c,2)+
      p('M10-91Q3-102 16-119Q18-104 10-91M37-47Q46-63 63-67Q55-51 37-47M-34-51Q-48-53-56-71Q-39-63-34-51',c));
  }
  function pagoda(x,y,z,c,lit) {
    var s = box(-19,-59,38,59,c)+box(-27,-7,54,7,c);
    for(var j=0;j<3;j++) {
      var w=36-j*6;
      s+=g(0,-20-j*19,1,p('M-'+w+'-5Q-16 0 0-18Q16 0 '+w+'-5Q'+(w-6)+' 3 14 3L-14 3Q-'+(w-6)+' 3 -'+w+'-5',c)+
        p('M-12 7v7M-5 7v7M5 7v7M12 7v7',null,lit,3));
    }
    return g(x,y,z,s+p('M0-68V-96',null,c,3)+e(0,-86,3,4,c));
  }
  function skiff(x,y,z,u,lantern) {
    return g(x,y,z,p('M-54-12Q-11-5 50-12L36-2H-38Z',ink,gold,1)+p('M-37-11Q-32-40-14-36Q5-35 7-10Z',ink)+
      p('M-28-11Q-21-36-13-36M-19-10Q-15-30-8-33M12-9L12-31 28-32M-48-21L-7 2',null,'#bc9169',2)+
      (lantern ? e(24,-21,27,28,f(u+'lamp'))+e(24,-21,4,6,'#ffdb8e')+e(24,-21,2,4,milk) : '')+
      p('M-48 0L31 0M-25 4H46M-18 8H18',null,'#dcbf8f',1.4));
  }
  function horizon(i,u,c,small) {
    var x=[521,316,438,216][i], y=[104,103,105,149][i], radius=[36,27,42,33][i];
    var s = box(0,0,800,242,f(u+'sky'))+e(x,y,155,155,f(u+'sun'))+e(x,y,radius,radius,c[3]);
    if (i===3) s+=e(x+10,y-10,30,31,'#645572');
    if (i!==2) {
      for (var k=0;k<34;k++) s+=e((311*k+57)%800,(73*k+9)%126,k%6===0?1.4:.74,k%6===0?1.4:.74,'#ffebc9a6');
    }
    s+='<g opacity=".5">'+p('M0 75Q75 65 100 70T340 54Q263 73 154 77L195 81 0 85ZM800 119Q706 109 666 118T400 132Q514 133 597 128L552 136 800 130Z',c[2])+
      p('M300 109q63-9 168-6l-71 7Z M587 62q122-15 213-6v5Z',milk)+'</g>';
    s+=p('M0 149L63 134 149 166 211 148 263 180 324 171 359 187 406 173 439 181 497 159 539 169 594 124 608 137 644 128 676 156 726 149 800 106V240H0Z',c[8]);
    if (i===0) {
      s+=p('M0 169L48 149 86 156 103 181 130 170 153 189 199 192 218 205 304 215 388 223H0ZM800 157L740 185 671 187 639 205 567 214 500 226H800Z',c[7]);
      s+=p('M0 199Q44 181 144 210L238 212 353 229H0ZM800 205L631 215 553 223 464 231H800Z',c[6]);
      s+=g(141,216,1,p('M-6 1Q-6-17-2-38Q-8-58-32-71Q-6-63-1-51L15-104 8-62Q31-73 54-72Q35-68 10-50L4-36 6 0Z',c[6])+
        p('M-65-72Q-60-97-40-91Q-18-115 6-104Q44-124 46-91Q86-88 77-61Q46-52 35-65L13-68Q-26-48-65-72Z',c[6])+
        p('M-58-70Q-61-44-45-16M-41-65Q-47-30-34-16M39-71Q35-39 51-28M57-69Q52-52 72-36M75-62L86-46',null,c[6],3));
      s+=reeds(267,224,.32,c[6])+reeds(68,215,.44,c[6])+reeds(671,221,.34,c[6]);
    } else if(i===1) {
      s+=p('M0 66L31 76 82 121 109 108 145 166 193 172 260 218 330 228 0 231ZM800 33L760 61 750 84 729 85 670 161 639 143 581 182 539 181 440 223 800 232Z',c[7]);
      s+=p('M0 62L31 73 82 118 111 104 144 164 193 170 260 218 183 183 156 189 102 131 82 148 56 130 70 154 0 98ZM800 27L758 57 728 81 670 155 640 140 581 178 539 178 462 213 558 193 576 200 638 159 675 180 733 108 735 125 800 56Z','#d5e2de');
      s+=p('M0 136L55 185 116 190 200 221 342 230H0ZM800 134L741 172 657 192 604 215 501 230H800Z',c[6]);
      for(var a=0;a<11;a++) s+=sprig(18+15*a,195+2*a,.45+(a*7%11)/10,c[6])+sprig(783-a*16,183+a*4,.42+(a*3%9)/10,c[6]);
      s+=p('M0 175Q106 193 187 217L343 227 247 238 0 233ZM800 176Q722 215 507 227H800Z','#d3e1e2');
    } else if(i===2) {
      s+=p('M0 20L35 49 86 63 128 117 161 128 205 190 254 202 356 226H0ZM800 33L764 41 721 12 695 36 682 77 616 83 602 108 578 111 566 161 505 197 485 209 425 229H800Z',c[7]);
      s+=p('M0 90L90 155 165 163 180 181 235 199 301 230H0ZM800 81L727 105 693 171 655 196 578 207 486 231H800Z',c[6]);
      s+=p('M83 71L128 117 153 172 127 156 131 177 88 103ZM699 37L692 89 671 98 634 165 653 95 613 112 601 149 562 186 586 121 606 109 616 83 682 77Z','#dfa170');
      s+=pagoda(100,153,1.08,'#f4d7a7','#8c493a')+pagoda(155,162,.61,'#e9b779','#824436');
      s+=p('M0 147Q110 139 189 165L153 173 56 158 0 160ZM800 153L662 200 589 208 575 218 745 198Z','#e4a460');
      for(var j=0;j<5;j++) s+=sprig(190-33*j,174-j*4,.36,c[6])+sprig(797-30*j,175+9*j,.61,c[6]);
    } else {
      s+=p('M0 159L91 186 129 178 205 207 346 224H0ZM800 143L738 164 720 176 666 174 614 196 470 222H800Z',c[7]);
      s+=pagoda(654,204,1.35,c[6],gold)+pagoda(717,198,.75,c[6],gold);
      s+=p('M800 188L599 195 536 206 453 227H800ZM0 209Q33 203 75 211L257 224 0 230Z',c[6]);
      s+=p('M156 234Q369 69 572 224L490 231Q372 115 245 235Z',c[6],gold,1.2)+p('M168 215Q374 55 562 209',null,c[6],6);
      for (var l=0;l<13;l++) {
        var xx=183+l*30, yy=130+Math.pow((xx-369)/24,2)*1.29;
        s+=box(xx,yy-3,5,21,c[6])+e(xx+2,yy-3,3,3,gold);
        if (l%3===1) s+=e(xx+2,yy+9,22,22,f(u+'lamp'))+e(xx+2,yy+10,4,6,'#ffb163');
      }
      s+=p('M0 0H51Q75 54 153 66L88 64 112 109Q58 78 40 56L0 39Z',c[6]);
      for(var m=0;m<32;m++) s+=g((m*67)%180,18+m*31%62,.53+(m%5)/10,
        p('M-19 3L-9-1 -17-12 -3-8 2-21 6-6 20-9 10 1 18 8 3 7 -5 16 -6 6Z', ['#813942','#d85e43','#c54836','#ef9254'][m%4]));
    }
    if(i!==1) s+=g(i===3?309:327,89,.8,p('M0 0Q11-1 18 8Q25-2 37-4M37 18Q46 15 52 22Q58 13 65 14M-41 12Q-31 10-24 17Q-20 8-12 8',null,c[6],2.6));
    return s+p('M0 227L165 225 285 231 574 225 800 226V243H0Z',c[4]);
  }
  function skyDefs(u,c) {
    return '<defs>'+grad(u+'sky',c[0],c[1],c[2])+grad(u+'sea',c[4],c[5])+glow(u+'sun',c[3],.73)+glow(u+'lamp','#ff9d3e')+'</defs>';
  }
  function snow(i,board) {
    if(i!==1 && i!==3) return '';
    var s='';
    for(var j=0;j<(i===1?70:13);j++) {
      var x= (j*379+61)%793, y= (j*193+29)%(board?134:404);
      s+=i===1 ? e(x,y,j%3+.6,j%3+.6,'#edf1e8cc') : g(x,y,.63,p('M0 0Q17-12 22 0Q8 10 0 0','#dc6a49'));
    }
    return '<g class="rv-flurry">'+s+'</g>';
  }
  function ripples(i,u,top,n,w,h) {
    var c=skies[i], x=[521,316,438,216][i], s='', shine='';
    for(var j=0;j<n;j++) {
      var xx=(j*347+33)%(w-32), yy=top+9+Math.floor((j*83.7)%(h-20));
      s+=p('M'+xx+' '+yy+'q10 -2 '+(10+j%41)+' 0',null,(j%3?c[8]:c[6])+'4f',1.7);
      if(j<n/3) {
        var width = (3+j*17%72)*(.5+j/n);
        shine+=e(x+Math.sin(j*56)*j*1.4,top+5+j*2.6*h/n,width,1+j%2,c[3]+'6b');
      }
    }
    return '<g class="rv-wave">'+shine+s+'</g>';
  }
  function landscape(i) {
    var u=id(),c=skies[i],s=skyDefs(u,c)+horizon(i,u,c)+box(0,230,800,210,f(u+'sea'))+ripples(i,u,230,105,800,210);
    if(i===0) s+=reeds(44,382,1.36,c[6])+reeds(108,406,.79,c[6])+reeds(788,368,.85,c[6])+skiff(485,318,1.3,u,true);
    if(i===1) s+=p('M0 315L72 305 157 313 106 318 150 327 0 349M800 356L699 342 599 351 633 360 557 363 684 379 800 375Z','#b6d2d2')+
      skiff(407,295,1.2,u,false)+p('M388 278L397 262 411 261 418 279Z',ink)+p('M389 263L404 250 420 264Z','#e4c280',ink)+
      p('M404 271L359 248Q328 239 325 313',null,milk,1.5);
    if(i===2) s+=skiff(421,318,1.27,u,true)+p('M184 323L365 320 311 324 339 330 152 340 290 330ZM601 289L767 273 703 286 529 291Z','#f9dfb498');
    if(i===3) s+=skiff(250,313,1.39,u,true)+skiff(478,262,.68,u,true)+skiff(561,294,.91,u,true)+reeds(739,417,1.27,c[6]);
    return svg(800,440,s+snow(i,false),'slice');
  }
  function water(i) {
    var c=skies[i], u=id();
    return svg(812,558,skyDefs(u,c)+'<svg width="812" height="135" viewBox="0 20 800 210" preserveAspectRatio="none">'+horizon(i,u,c,true)+'</svg>'+
      box(0,134,812,424,f(u+'sea'))+ripples(i,u,134,134,812,424)+snow(i,true)+
      p('M0 555L0 389 7 366 12 462 23 496 36 515 72 537 111 548 197 558H0M812 252L799 392 804 462 784 515 692 558H812Z',c[6])+
      reeds(18,539,.64,c[6])+reeds(781,558,.49,c[6]));
  }
  var buoy = {
    '#': p('M8 56L17 39 29 35 40 13 55 22 61 38 74 45 78 58 47 63Z','#18354a',ink,2)+
      p('M11 54L20 41 32 37 41 15 55 23 58 34 48 32 42 25 35 46 25 49 21 55Z','#8fafa9')+p('M46 52L59 38 73 46 77 56 66 50Z','#54767b')+p('M10 60L48 64 78 59M26 66L55 68',null,'#b1d3be',1.6),
    '*': e(43,40,31,28,'#f9aa392a')+p('M43 5L50 31 72 38 51 45 43 69 36 46 13 38 36 31Z','#efae49','#ffed96',2)+
      p('M43 18L47 36 60 38 45 42 43 51 39 41 27 38 40 35Z',milk)+p('M30 20L25 14M62 49L69 56M25 51L20 58M59 23L65 16',null,gold,2),
    w: e(43,44,26,26,'#74f8e332')+g(45,40,1,'<g transform="rotate(22)">'+box(-6,-31,12,11,'#c37643',1)+
      p('M-8-24H8V-10Q16-6 16 3V23Q10 30-16 24V1Q-16-6-8-10Z','#2d8985','#bcf7df',2.5)+
      p('M-11 7H12V21L-11 20Z','#f6d996')+p('M-5 10L6 17M-10 5V-1L-6-6M-8-19H8',null,milk,2.6)+'</g>'),
    T: p('M6 57L22 48H71L80 56 29 63Z','#623b31',gold)+p('M21 60V67M67 56V63M39 54V10',null,'#67372c',5)+
      e(42,28,32,31,'#ffd57045')+box(29,14,23,31,'#d66538',9)+box(33,15,15,29,'#ffd267',5)+
      p('M30 14H51M29 44H53M41 16V41M36 6H45',null,'#fff0aa',3)+p('M7 56L37 59 74 53M27 24L10 30 25 37Z',gold,'#f6d99c',1.5),
    S: p('M13 46L40 55 70 45 49 63 26 62Z','#7fa4a1',milk)+p('M24 50L36 24 55 52Z','#f8eed1aa',milk)
  };
  function token(ch,open) {
    var t = buoy[ch] || '';
    if (ch==='1'||ch==='2') {
      t=e(43,40,31,31,'#f6dc8629')+p('M22 16L42 21 63 16V55L43 60 22 54Z','#953f2e','#ffce73',3)+p('M25 11Q36 12 43 17Q51 11 60 12V50L43 55 25 49Z','#ffe3a0','#fff4c6',2)+
        p('M43 18V54M29 42L38 44M48 43L56 40',null,'#cb944f',1.3)+box(30,21,26,19,'#fff1cb',3)+p(ch==='1'?'M34 31H52':'M37 27H49M33 35H53',null,'#7f412f',3);
    }
    if (ch==='H'||ch==='L') {
      var col=open?'#95efe0':'#d9b7a5';
      t=p('M10 57V23L17 12 24 23V57M62 57V23L69 12 76 23V57','#443e40',col,2.5)+
        p('M9 21H78M14 24V44M70 24V44',null,col,2)+
        p(open ? 'M31 42L43 52 55 42M31 30L43 40 55 30':'M28 27L58 52M58 27L28 52',null,col,3.5);
      t+='<text x="43" y="17" fill="'+col+'" font-size="16" text-anchor="middle" font-weight="700" stroke="#14273a" stroke-width="3" paint-order="stroke">'+(ch==='H'?'涨':'落')+'</text>';
    }
    if('><^v'.indexOf(ch)>=0 && ch) {
      t='<g transform="rotate('+({'>':0,'<':180,'^':270,v:90})[ch]+' 43 39)">'+p('M16 29Q22 26 31 30L48 39 31 48Q22 52 16 49L32 39ZM38 23L68 39 38 55 52 39Z','#7ac7c9','#c1fcf0',1.3)+'</g>';
    }
    return t ? svg(86,76,t) : '';
  }
  var hullNames=['素笺','苇月','雪青','霞帆','枫灯'];
  function boat(type,foil) {
    var hull=['#ffeaba','#71d6c6','#85bbe1','#ee8658','#b166a2'][type||0];
    var flag=['#b94637','#338878','#73bee3','#cd5035','#823468'][type||0];
    var sail=['#ffecbd','#c9fae4','#e7fcff','#fff2be','#f7d2bd'][type||0];
    var mark=['',p('M54 52Q48 59 63 59Q57 68 49 61Q46 55 54 52Z',milk),
      p('M55 50V62M49 53L61 60M49 60L61 53',null,milk,2),p('M46 58L55 51 63 59 70 56',null,milk,2),
      p('M55 48L57 54 63 52 60 57 64 58 57 60 55 64 53 59 46 58 51 55 49 51 54 54Z',gold)][type||0];
    return svg(110,84,e(54,67,48,9,'#071c32aa')+p('M9 73Q33 80 70 77M85 72L106 68M8 64L32 67',null,'#c0eded',2)+
      p('M19 45L39 13 88 47 53 59Z',sail,'#8b563f',2)+p('M39 14L54 50 82 38Z','#d8ac68')+
      p('M10 33L55 49 105 31 78 67 32 67Z','#f6ce86','#422d30',3)+p('M10 33L54 48 32 66Z','#fef4d1')+p('M107 29L55 48 31 66 78 65Z',hull)+
      p('M11 33L55 48 105 30M32 66L55 48',null,'#996736',1.8)+
      mark+(foil?p('M13 36L55 51 99 35M32 64H77M23 21L28 24 23 27 20 24ZM80 13L83 16 80 20 77 16Z',null,gold,2.4):'')+
      p('M54 43V6L77 12 56 21Z',flag,'#5a352c',1.5)+e(55,6,3,3,gold)+e(83,46,16,16,'#ffa13844')+e(83,46,6,8,'#ffaa32',milk,1.6));
  }
  function heirloom(i,u) {
    if(i===0) {
      var ruler=p('M-9-43L9-43 9 43 -9 43Z','#ad6230','#ffe8aa',2)+box(-6,-39,12,78,'#f3bd60',1)+e(0,-35,2.8,2.8,ink);
      for(var n=0;n<14;n++) ruler+=p('M-6 '+(-27+n*4)+'h'+(n%3===0?9:5),null,'#80412c',1.35);
      ruler+=p('M-2 27Q-7 35 5 36Q-5 40-5 32Z',ink)+p('M0-35Q-5-57-26-34T-22-17Q-18-28-24-28',null,'#f16543',2.5);
      return '<g transform="rotate(43)">'+ruler+'</g>'+p('M19-9Q6 16 38 17Q20 31 10 12Q5 0 19-9Z','#fff6c0',gold);
    }
    if(i===1) {
      var coat=p('M-18-25L-38-10 -42 10 -33 8 -37 30 -27 25 -22 32 -10 29 -6 37 4 33 15 36 20 28 33 30 29 19 42 24 32-12 16-25Z','#aa7341','#f5cf8c',2);
      for(var k=-5;k<=5;k++) coat+=p('M'+k*4+'-14L'+k*6+' 23',null,k%2?'#714731':'#ffcb77',1.3);
      return coat+p('M-36-5L-19-23H21L37-4 19-7 24 1 2-9 -4 1 -11-8 -20-4 -18-10Z','#e5eded',milk,2)+
        e(0,-21,14,8,'#342538',gold)+p('M-37-25L-5-42 6-42 36-25Q0-17-37-25Z','#d4923f',gold)+p('M-36-26L-6-43 6-43 25-31 8-32 -4-28Z',milk);
    }
    if(i===2) {
      return '<g transform="rotate(48)">'+p('M-3-44H3V10L14 21 10 46 0 51 -10 46 -14 21 -3 10Z','#c86d36','#ffe0a0',2)+p('M0-41V10L8 22 5 43 0 46Z','#ffbc69')+
        p('M-9-46H9M-6-19H5M-6-12H5M-4-5H5M-10 26L0 36 10 26M-9 20L0 29 9 20',null,'#ffe0a4',3)+
        p('M0-19C-19-33-24-6-37-2Q-20-3-17-10L-20-1 -9-18Z','#d84438','#f9a154',1)+'</g>';
    }
    return p('M0-47V-30M0 19V33',null,gold,3)+e(0,-28,7,8,ink,gold,3)+
      p('M-27 15C-12 5-28-23 0-24C28-23 12 5 27 15Z','#c4773e','#ffe2a5',2)+
      p('M1-21Q16-20 15 3L17 13H3Z','#ffd279')+p('M-16 1H16M-14-9H14M-21 8H21',null,'#ffdf8a',2)+
      e(0,16,27,5,'#5c3535','#ffe9a7',2)+e(0,19,5,6,gold)+p('M-5 30L17 34 13 46 -9 42Z','#e0443f',gold,1.5)+p('M-13-35Q-42-18-34 10M14-35Q45-20 33 7',null,'#ffeb93',1.4);
  }
  var leafIds = ['river_moon','river_snow','river_gorge','river_bell_call'];
  function card(key) {
    var i=leafIds.indexOf(key);
    if(i<0) return '';
    var u=id(),c=skies[i];
    var s='<defs>'+grad(u+'back',c[0],c[6])+glow(u+'a',c[2],.75)+'</defs>'+box(0,0,180,112,f(u+'back'))+
      e(90,57,81,60,f(u+'a'))+e(90,60,51,51,'none',gold,1)+e(90,60,46,46,'#14283e78',gold,1.2);
    for(var k=0;k<24;k++) s+='<g transform="rotate('+k*15+' 90 60)">'+p('M90 8L90 2M87 12L90 8 93 12',null,'#ffdc9080',1.3)+'</g>';
    s+=p('M15 110V59L29 46 45 24Q90-14 135 24L151 46 165 59V110M7 103V11H45M173 103V11H135',null,gold,1.8);
    s+=p('M0 95L28 65 45 87 54 81 69 109H0ZM180 95L152 65 135 87 126 81 111 109H180Z',c[6],c[8],2);
    for(var m=0;m<4;m++) s+=p('M0 '+(93+6*m)+'Q15 '+(78+m*8)+' 33 '+(95+6*m)+'T75 '+(95+6*m)+'M104 '+(95+6*m)+'q21-9 39 0t44 0',null,c[8],1.3);
    return svg(180,112,s+g(90,56,.98,heirloom(i,u))+'<g fill="#ffefab">'+p('M32 24L35 35 45 38 35 40 32 52 29 40 20 38 29 35ZM151 40L153 47 160 49 153 51 151 59 149 51 142 49 149 47Z','#ffefab')+'</g>','slice');
  }
  function bookcase(left,seed) {
    var s = box(0,0,208,345,'#382a32') + box(13,10,183,321,'#161822');
    var covers=['#a65c39','#5a7371','#5f3945','#595166','#b6814a','#604439','#2c4b58','#91603d','#325958'];
    for(var j=0;j<4;j++) {
      var base=74+j*80, x=22;
      for(var k=0;k<13;k++) {
        var n=seed+j*7+k*19, w=8+n%8, h=33+(n*7)%29;
        if(x+w>184) break;
        if((j+seed)%2===1 && k===7) {
          for(var m=0;m<3;m++) s+=box(x+4+m,base-11*(m+1),54-m*4,10,covers[n*m%9],2)+box(x+9+m,base-11*(m+1)+2,48-m*4,6,'#d29d66',1);
          x+=63; continue;
        }
        s+=box(x,base-h,w,h,covers[(n+j*3)%9],2)+box(x+2,base-h+3,1,h-5,'#ffdd914f')+
          box(x+1,base-7,w-2,2,'#e7bb7896')+box(x+2,base-h+7,w-4,n%3===1?12:3,'#f4cc859e',1);
        x+=w+1;
      }
      s+=box(5,base,199,10,'#664133',1)+box(5,base,199,2,'#c88d51',1);
    }
    return g(left,0,1,s+box(4,0,7,346,'#674438')+box(196,0,8,346,'#835235'));
  }
  function kitten(style) {
    return '<g class="rv-cat">'+e(0,2,69,11,'#18172497')+e(7,-18,56,27,'#b76134','#382636',3)+
      p('M17-43Q26-34 19-17L35-38M37-40L35-28 46-35M49-32L46-22 58-26','#753c30')+
      p('M-54-16L-60-58 -42-45Q-31-49-21-44L-4-58 -7-32Q-2-3-31-4Q-53-4-54-16Z','#d88449','#3a2730',2.6)+
      p('M-56-51L-52-37 -46-43M-9-51L-18-41 -10-34','#9f4e3a')+
      p('M-42-45L-36-36 -35-45 -29-35 -26-45 -22-36 -18-44','#7c3e30')+
      e(-33,-16,17,9,'#fbe3a2')+p('M-47-28Q-42-23-37-28M-27-28Q-23-23-18-29M-35-19L-32-17 -29-19M-50-21L-70-24M-52-17L-69-13M-19-19L-5-22',null,'#3a2230',2.3)+
      p('M56-19Q77 9-9 6Q-29 6-15-6Q41-3 46-21','#ce7342','#532d2b',2)+p('M-1-5Q-28-10-18 5H1Z','#fbe3a2')+
      p('M12-4L15 5M29-7L35 2M46-13L51-5',null,'#80402f',4)+
      (style>=2?p('M-10-37Q2-28-9-11L17-21 7-25 20-33 -5-30Z',style===3?'#347979':'#ad342f',gold,1.4):'')+
      (style?e(-9,-15,6,6,style===3?'#74d0bb':gold,ink,1.5):'')+
      (style===4?p('M-52-48Q-52-72-22-64L-15-51 -5-42Q-26-38-58-43Z','#24455a',gold,1.5)+e(-31,-54,3,3,gold):'')+'</g>';
  }
  // 一笺一盏灯。每人第二张笺会多一枚朱印，收齐时天光进窗。
  function postroom(r,dedication) {
    var loans=root.RiverLending, saved=r.loans, u=id(), day=loans.pages(saved)===24;
    var hue=[gold,'#84d9c5','#f9b67a','#b199de'][dedication||0], shadow='#332837';
    var sky=day?grad(u+'dawn','#4c668e','#ffcf8a','#fa976a'):grad(u+'dawn','#0c1733','#345477','#c39176');
    var s='<defs>'+sky+grad(u+'wood','#975d3f','#583338')+glow(u+'light',gold,.79)+glow(u+'glint',hue,.7)+'</defs>'+
      box(0,0,800,318,f(u+'dawn'))+e(571,117,163,163,f(u+'light'))+e(571,117,day?38:29,day?'#ffe3a9':milk)+
      p('M-12 138L82 95 146 127 222 86 370 166 422 148 505 181 657 107 728 139 809 90V198H0Z','#2b4760')+
      p('M0 157Q166 80 350 182L452 164Q528 202 645 151L731 172 804 128V200H0Z','#18384f')+
      box(0,186,800,78,'#35566c')+p('M512 193H640M556 200H605M484 209H573M592 208H654M538 216H625M127 201H296M258 209H332',null,'#f5dba18c',2)+
      p('M0 194L74 155 125 162 191 195ZM627 194L692 170 733 157 800 177V202Z',ink)+
      p('M649 173L667 155 686 173ZM660 169V186H678V168',shadow)+box(665,172,8,8,gold)+
      reeds(732,221,1,ink)+reeds(641,223,.56,ink)+sprig(112,179,1.3,ink)+
      p('M0 0V229H800V0M259 0V222M526 0V222',null,'#3f2d36',19)+p('M17 0V223M253 0V225M520 0V224M779 0V223',null,'#c49268',3)+
      box(0,215,800,26,'#442f35')+box(0,219,800,6,'#c08352');
    var cord='';
    root.FOG_DATA.river.readers.forEach(function(q,j){
      var x=51+j*63, y=Math.round(19+53*Math.sin(Math.PI*j/11)), flags=loans.note(saved,q).read;
      cord+=(j?' L':'M')+x+' '+y;
      var paper=flags?(flags===3?'#ffeac3':'#f1d494'):'#455268';
      var emblem=flags===3?'#a74434':flags?'#9a693d':'#798690';
      if(flags) s+=e(x,y+25,48,48,f(u+'light'));
      var card=p('M-15 1L15 1 19 44-14 46Z',paper,flags?'#f6dba2':'#73828c',1.3)+
        p('M-10 11H10M-9 17H6M-9 22H0',null,emblem,1.5)+
        (flags===3?box(0,26,12,12,emblem,2)+p('M3 32H9M6 29V35',null,'#ffd095',1.7):
          flags?e(5,32,5,5,'none',emblem,2):'')+box(-2,-5,6,12,'#bc804b',2);
      s+=g(x,y,1,'<g transform="rotate('+(j%2?-7:7)+')">'+card+'</g>');
    });
    s+=p('M1 8L'+cord.slice(1)+' L799 6',null,'#e1af74',2)+box(0,237,800,81,f(u+'wood'))+
      p('M0 263H800M0 308H800M65 239L0 282M714 239L797 296',null,'#472c2d',2.6)+e(301,267,175,34,'#301d3180')+
      e(181,194,115,115,f(u+'light'))+box(151,162,59,83,'#401f2d',9)+box(157,168,47,69,'#ffc062',6)+
      p('M143 166L180 140 219 166ZM148 241H214V251H148Z','#45313b',gold,2)+
      p('M170 170V236M191 170V236M156 192H205M156 218H205M176 146V132Q185 119 188 147',null,'#825338',3)+
      e(181,208,9,17,'#fff1bc')+g(326,265,1.42,kitten(saved.pet))+
      e(569,278,163,22,'#3a252dcc')+e(553,243,127,87,f(u+'glint'))+
      p('M452 224L535 218 570 233 636 221 697 260 577 300 416 268Z','#9c5031','#291f2c',3)+
      p('M447 217Q505 200 565 230Q607 208 637 213L692 254 579 292 421 261Z','#ffeac1','#583631',2.5)+
      p('M464 230L537 235M454 239L529 245M462 249L519 255M565 230L579 292M597 236L637 229M602 244L647 236',null,'#ba895c',2.5)+
      p('M571 228L590 222 604 292 593 284 585 297Z',hue,shadow,1.5)+
      p('M623 263L694 146Q704 130 718 127Q717 176 695 193L683 193 681 207 655 218 647 220 640 243Z','#bcd8d1',ink,2)+
      p('M622 265L703 151M679 186L678 178M661 212L678 201',null,'#596579',2)+
      g(85,262,.64,reeds(0,0,1,'#b59953'))+box(46,237,53,47,'#294659',8)+box(40,232,65,10,'#6d9e99',3);
    return svg(800,318,s);
  }
  function fitting(i,type,u) {
    var alt=type===2;
    if(i===0) {
      var trim=p('M-127-98Q-168-39-149 53M127-98Q168-39 149 53M-120 104Q-107 122-91 131M120 104Q107 122 91 131',null,gold,3);
      if(alt) return trim+reeds(-106,102,.98,'#172536')+reeds(115,87,.87,'#182230')+reeds(-90,124,.56,'#182230');
      for(var j=0;j<12;j++) trim+='<g transform="rotate('+j*30+')">'+p('M-34-154L0-138 34-154 0-123Z','#723c2b',gold,1.8)+'</g>';
      return trim;
    }
    if(i===1) {
      var body=alt?'#af6743':'#38605f';
      return e(0,-43,113,105,f(u+'lamp'))+box(-47,-38,94,39,'#392832',9)+
        p('M-52-39H51L44-31H-44ZM-50 0H50L43 8H-43Z','#b47343',gold)+
        box(-29,-28,58,24,'#842c23',4)+p('M-26-6Q-20-25-10-13L-8-24 2-14 12-27 17-12 23-20 27-6','#ff9c42')+
        box(-19,-13,38,7,'#ffe168',3)+
        (alt ? p('M-52-81Q-44-33-12-39H14Q42-44 52-81Z',body,gold,2)+e(0,-80,52,9,'#793e29',gold,2)+
          e(-22,-82,11,7,'#b7532c',gold)+e(-3,-84,11,8,'#d07839',gold)+e(18,-81,11,6,'#814326',gold) :
          p('M-33-53Q-53-103 0-97Q54-98 42-53L29-43H-23L-41-74 -65-80 -71-89 -39-90Z',body,gold,2)+
          p('M30-85C74-111 65-44 37-64M-29-97H28M-4-102H5',null,gold,5)+p('M-12-90Q-30-73-19-55',null,'#9ad0b6',4))+
        '<g class="rv-steam">'+p('M6-108Q22-121 7-137T14-168M-14-112Q-6-125-19-129T-16-148',null,'#fff0bf9e',2.6)+'</g>';
    }
    if(i===2) return p('M-77-29Q-21-16 75-30L46-4H-47Z','#6e3e30',gold,2)+p('M-15-25V-116M25-24V-96M-56-15H48M-28-29L-64-82',null,'#e2b376',3)+
      p('M-19-110Q-49-91-58-38L-19-33Q-31-68-19-110ZM22-97Q-2-81-10-34H22Q14-62 22-97ZM29-86Q51-55 62-39L29-33Z',alt?'#f2ddb0':'#b94734',gold,1.8)+
      p('M-47-76L-24-70M-53-57L-24-53M-2-59H18M30-58L48-65M-14-115L10-110 -14-101',null,'#ffda90',2)+
      p('M-35-7L-41 4H38L34-7',null,'#a5724a',5);
    return '<g class="rv-chime">'+p('M0-96V2',null,gold,2)+e(0,-41,6,7,'#a74831',gold,1.8)+
      p('M-27 6Q-18-36 0-34Q22-34 27 6Z',alt?'#8bbbad':'#c48040',milk,1.8)+e(0,6,28,6,'#422c32',gold,2)+
      e(0,9,4,5,milk)+p('M0 10L-1 29',null,milk,1.5)+p('M-8 28L9 29 13 70 -4 67Z',alt?'#f7df9e':'#bb4634',gold)+
      p('M-1 36L1 54M-21-5H21',null,milk,1.5)+'</g>';
  }
  // 家具和交互点共用画布坐标，避免不同横屏宽度下灯标错位。
  var pins=[[397,57],[117,344],[659,344],[597,103],[368,382]];
  function room(r,preview) {
    var u=id(), i=r.weather, types=r.records.map(function (v) {return v.repaired;});
    if (preview) types[preview.index]=preview.style;
    var s='<defs>'+grad(u+'wall','#1b1c29','#493234','#191522')+grad(u+'desk','#865237','#583330','#211d2c')+
      glow(u+'lamp','#ff9638',.86)+glow(u+'blue','#8ab3bd',.36)+'<clipPath id="'+u+'window"><circle cx="400" cy="181" r="158"/></clipPath></defs>';
    s+=box(0,0,800,474,f(u+'wall'))+bookcase(-10,2)+bookcase(602,4)+
      box(199,0,14,357,'#794731')+box(589,0,12,357,'#794731')+e(400,192,288,255,f(u+'blue'))+
      e(400,181,172,172,'#452e2a','#c38450',4)+e(400,181,164,164,'#151925','#885036',4)+
      '<g clip-path="url(#'+u+'window)"><g transform="translate(93 15) scale(.77)">'+
      landscape(i).replace('<svg ', '<svg width="800" height="440" ' )+'</g></g>';
    if(types[0]) s+=g(400,181,1,fitting(0,types[0],u));
    else s+=g(400,181,1,p('M-131-84L119-114 120-92 -145-63ZM-106 102L130 59 129 78 -78 118Z','#543938','#99704b',1.8));
    s+=box(215,327,369,12,'#4c3231',5)+box(199,338,403,8,'#b9824f',3)+
      p('M0 325L800 325V474H0Z',f(u+'desk'))+p('M0 342H800M0 390H800M0 455H800M165 326L21 474M568 326L698 474M323 326L301 474',null,'#392329',2.6)+
      p('M0 327H800M0 393H800M16 460H780M238 410H534',null,'#d79d5b77',2);
    s+=e(374,393,236,79,f(u+'blue'))+p('M226 369L349 343 406 364 466 349 580 385 415 431 353 412 290 419Z','#d2995b','#371f26',3)+
      p('M225 364L355 343 407 360 463 344 578 380 415 422 369 407 297 410Z','#edd3a0','#9c603f',2)+
      p('M248 367L354 348 394 360M464 350L560 380 416 414 389 406M456 365L526 382M442 372L508 388M434 379L491 393M416 386L460 397',null,'#996342',1.8);
    if (types[1]) s+=g(119,383,1.04,fitting(1,types[1],u));
    else s+=g(119,377,1,box(-59,-22,117,22,'#492e2a',4)+e(0,-21,55,8,'#261e27','#835238',3)+p('M-25-25L19-19M13-23L-4-18',null,'#8d7f75',5));
    if(types[2]) s+=g(667,387,1.08,fitting(2,types[2],u));
    else s+=g(668,383,1,p('M-69-23Q-24-12 62-23L29 0H-43Z','#532e30','#bf8953',2)+p('M-18-19L-26-51M-41-5L10-18 37-9',null,'#aa7047',3));
    if(types[3]) s+=g(596,106,1.04,fitting(3,types[3],u));
    else s+=p('M596 0V87Q613 102 615 80',null,'#be874d',3);
    s+=g(352,388,1,kitten(r.loans.pet))+e(230,299,98,127,f(u+'lamp'))+box(211,263,39,64,'#6b4030',5)+box(214,268,31,51,'#ffcc74',6)+
      p('M204 265L230 247 256 265ZM205 318H254V329H205Z','#472e29',gold)+p('M220 269V317M241 269V317M215 283H244M215 305H244',null,'#ab6234',2)+
      e(229,295,6,14,'#fff3c3');
    for(var a=0;a<19;a++) s+=e(20+(a*227)%770,49+(a*397)%280,1+a%2,1+a%2,'#ffde8b9c');
    return svg(800,474,s);
  }
  // 与航图相同的岸线。每卷首次遭遇时栅格化一次，战斗帧只画岸景和动水。
  var horizons = {};
  function battle(C,enemy,width,height,time) {
    var i=['river_ray','river_fox','river_ape','river_bell'].indexOf(enemy);
    if(i<0) return false;
    var bg=horizons[i],c=skies[i];
    if(!bg) {
      bg=horizons[i]=new Image();
      var source=landscape(i).replace('<svg ', '<svg width="1600" height="880" ');
      bg.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);
    }
    C.save();
    var w=width+34, h=height+34;
    C.fillStyle=c[5];C.fillRect(-17,-17,w,h);
    if(bg.complete && bg.naturalWidth) C.drawImage(bg,-17,-48,w,h+13);
    else {
      var mist=C.createLinearGradient(0,0,0,height*.6);
      mist.addColorStop(0,c[0]);mist.addColorStop(.68,c[1]);mist.addColorStop(1,c[5]);
      C.fillStyle=mist;C.fillRect(-17,-17,w,h);
    }
    var veil=C.createLinearGradient(0,0,0,height);
    veil.addColorStop(0,'#050f25ca');veil.addColorStop(.35,'#05122848');
    veil.addColorStop(.7,'#0612258f');veil.addColorStop(1,'#050e1cef');
    C.fillStyle=veil;C.fillRect(-17,-17,w,h);
    C.fillStyle=c[3];
    for(var n=0;n<32;n++) {
      C.globalAlpha=.13+Math.sin(time*1.2+n)*.08;
      C.fillRect(width*(n*47%97)/97+Math.sin(time*.87+n)*13,height*.52+n*47%92,14+n%30,1.8);
    }
    if(i===1 || i===3) {
      C.fillStyle=i===1?'#f7eae2':'#ff9661';
      for(var k=0;k<44;k++) {
        C.globalAlpha=.18+.34*(k%5)/5;
        C.beginPath(); C.ellipse((k*53)%width+Math.sin(time+k)*17,(k*71+time*(13+k%9))%height,
          i===1?1.9:4,1.7,time+k,0,Math.PI*2); C.fill();
      }
    }
    C.restore();return true;
  }
  root.RiverArt = { postroom:postroom, hullNames:hullNames, battle: battle, card: card, landscape: landscape, water: water, boat: boat, token: token, room: room, pins: pins };
})(window);
