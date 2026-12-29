// 借阅台上立起的纸偶戏。灯幕、布景、关节、提线与皮纸花纹都由本地矢量路径绘出。
(function(root){
  'use strict';
  var ink='#241e2a', dark='#322431', gold='#e7ae5b', pearl='#ffe4a3', jade='#669c92', wine='#933938', red='#c75839';
  var library={}, serial=0;
  function path(d,fill,line,w) {return '<path d="'+d+'" fill="'+(fill||'none')+'"'+(line?' stroke="'+line+'" stroke-width="'+(w||2)+'"':'')+'/>';}
  function circle(x,y,r,fill,line,w) {return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"'+(line?' stroke="'+line+'" stroke-width="'+(w||2)+'"':'')+'/>';}
  function oval(x,y,rx,ry,c){return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'"/>';}
  function rect(x,y,w,h,c,r){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(r||0)+'" fill="'+c+'"/>';}
  function g(x,y,scale,s,r){return '<g transform="translate('+x+' '+y+') rotate('+(r||0)+') scale('+scale+')">'+s+'</g>';}
  function puppet(name,s){return '<g class="sh-'+name+'">'+s+'</g>';}
  function svg(w,h,s,fit){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" aria-hidden="true" preserveAspectRatio="xMidYMid '+(fit||'meet')+'" stroke-linecap="round" stroke-linejoin="round">'+s+'</svg>';}
  function pin(x,y,r){return circle(x,y,r||4,gold,ink,1.6)+circle(x-.5,y-.8,1.6,pearl);}
  function spark(x,y,a,c){return g(x,y,a,path('M0-11Q1-1 8 0Q1 1 0 11Q-1 1-8 0Q-1-1 0-11',c||pearl));}
  function curl(x,y,d,c){return g(x,y,d,path('M-48 0H13C33 0 27-22 13-18Q6-16 7-9H-4C-8-30-27-20-25-11Q-43-13-38-5M-12-5H43M-30 5H-5',null,c,2.3));}
  function lamp(x,y,a,c){
    return g(x,y,a,path('M0-100V-20M-10-18Q0-30 10-18',null,ink,2)+
      puppet('lantern',circle(0,0,32,'#ffb05529')+path('M-16-17L-22-5-17 14-10 19H11L17 14 22-6 15-17Z',c||red,ink,2)+
      path('M-8-16Q-17 1-8 18H8Q17 1 8-16Z',gold,wine,1.6)+path('M0-16V19M-20-4H20M-20 6H20',null,wine,1.3)+
      rect(-14,-20,28,5,ink,2)+rect(-11,16,22,5,ink,2)+circle(0,25,3,gold)+path('M0 27L-4 43M0 28V46M0 27L4 44',null,red,2.4)+spark(0,0,.88,pearl)));
  }
  function house(x,y,z,c,warm,book){
    var s=rect(-40,-54,80,54,c)+path('M-65-50Q-41-54 0-81Q39-54 65-50L51-46H-53Z',c,ink,1.8)+
      path('M-55-57Q-31-59-2-82Q31-59 55-57M-45-46H44',null,warm,1.7)+
      path('M0-82V-98M-7-90H7',null,c,3);
    for(var k=0;k<5;k++)s+=rect(-35+15*k,-36,9,k%2?20:18,warm,1);
    if(book)s+=rect(22,-49,13,43,ink,2)+path('M26-44H31M26-36H31M26-24H31',null,gold,2);
    return g(x,y,z,s);
  }
  function boat(x,y,z,c,d){
    return g(x,y,z,path('M-89-18Q-55 1 91-20L66 0Q0 8-65 0Z',c)+path('M-27-12V-45H26V-12M-35-46L-17-64H12L39-46Z',c)+
      path('M-77-12L67-16M-23-42V-18M-45-7L-99 11',null,d,2)+rect(-12,-42,7,14,d)+rect(-1,-42,7,14,d)+rect(10,-42,7,14,d)+
      path('M38-16V-95L86-26Z',c)+path('M46-76L71-30H46ZM-84 9H67M-37 16H114',null,d,2));
  }
  function curvedScreen(act) {
    var u='shadowSet'+(++serial), pal=[
      ['#a86344','#ffd98f','#efaa63','#d18850','#8c5141','#58313a'],
      ['#b2613d','#ffca68','#f19352','#be6546','#83413e','#492636'],
      ['#62878b','#ffe9bc','#bed8c7','#739fa2','#496b73','#284055'],
      ['#805867','#ffd793','#eea568','#bd735a','#715167','#413047']
    ][act];
    var c0=pal[0],c1=pal[1],c2=pal[2],c3=pal[3],c4=pal[4],c5=pal[5];
    var sky='<defs><linearGradient id="'+u+'sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+c0+'"/><stop offset=".48" stop-color="'+c1+'"/><stop offset="1" stop-color="'+c2+'"/></linearGradient>'+
      '<radialGradient id="'+u+'lamp"><stop stop-color="#fff9d2"/><stop offset="1" stop-color="#ffd879" stop-opacity="0"/></radialGradient>'+
      '<pattern id="'+u+'mat" width="5" height="6" patternUnits="userSpaceOnUse"><path d="M0 1H5M1 0V6" stroke="#53291f" stroke-width=".6" opacity=".15"/></pattern></defs>';
    var s=sky+rect(0,0,880,350,'url(#'+u+'sky)')+oval(451,184,380,243,'url(#'+u+'lamp)')+
      circle(412,126,76,'#fff1c38a')+circle(412,126,64,'#fff4ca')+circle(412,126,85,'none','#ffeda98c',1.8)+
      curl(242,110,1.3,'#fff0bf98')+curl(610,150,1.45,'#fff1c391')+curl(519,85,.86,'#fff0c3ac')+
      path('M0 136Q154 32 276 169L340 136 409 182 538 105 622 170 733 113 880 144V274H0Z',c3);
    if(act===0){
      s+=path('M0 201L140 138 244 211 309 174 417 230 589 148 860 229V294H0Z',c4);
      for(var j=0;j<10;j++)s+=house(41+j*96,292,.72+(j*7%5)*.21,c5,c2,j%3===0);
      s+=path('M0 168L155 132 266 175 250 186H24ZM630 176L789 133 878 157V194H640Z','#404050')+
        path('M24 184H245M660 185H873M138 145L44 174M156 143L226 173',null,'#be9371',3);
      var rain='';
      for(var a=0;a<55;a++){var rx=30+(a*197)%844,ry=15+(a*77)%279;rain+=path('M'+rx+' '+ry+'l-7 17',null,'#ffedd069',1.4);}
      s+=puppet('rain',rain);
    } else if(act===1){
      for(var h=0;h<8;h++)s+=house(54+h*112,244,.81+(h*3%4)*.25,c4,c1);
      s+=path('M0 205Q431 104 880 206V312H764C761 190 590 188 585 312H554C547 121 323 121 316 312H281C277 187 105 186 98 312H0Z',c5)+
        path('M0 199Q432 100 880 199M0 172Q432 72 880 172',null,c5,6);
      for(var a1=0;a1<16;a1++){var px=a1*55+27,py=120+Math.pow((px-440)/440,2)*52;s+=rect(px,py,4,32,c5)+circle(px+2,py-3,5,c5);if(a1%3===1)s+=lamp(px,py+48,.46);}
      s+=boat(445,277,.56,c4,pearl);
    } else if(act===2){
      s+=path('M0 218L153 124 279 217 334 189 420 247 649 110 880 216V305H0Z',c4)+path('M0 216L154 119 216 169 146 145 89 188 99 166ZM585 148L649 105 743 152 673 136 687 153 629 127Z','#ead6ac');
      for(var t=0;t<16;t++){
        var tz=.58+((t*7)%9)*.106;
        s+=g(t*56+29,300,tz,path('M-2 0V-29H-42L-19-66H-34L-12-96H-22L0-148 27-95H15L34-66H21L43-29H4V0Z',c5)+path('M-23-95L0-148 25-95 2-113 9-95-4-104ZM-34-66L-13-98-14-78-3-82Z','#cce3d9'));
      }
      var flurry='';for(var k=0;k<74;k++)flurry+=circle(28+(k*331)%841,15+(k*199)%278,k%3+1,'#fff5d9c4');
      s+=puppet('snow',flurry);
    } else {
      s+=path('M0 125L154 176 218 205H565L725 156 880 106V305H0Z',c4)+rect(0,214,880,89,c3)+
        path('M622 212L636 109H661L674 212ZM622 114L649 95 674 114Z',c5)+rect(640,116,16,22,c1)+
        path('M626 136H674M651 97V80M87 237H274M425 229H539M335 254H570M286 243H438M501 263H830',null,c1,2.5)+
        boat(251,276,1.1,c5,c2)+boat(542,254,.79,c4,c1)+boat(728,283,.68,c5,pearl);
    }
    var front=path('M0 266Q168 304 367 279T880 270V350H0Z',c5)+path('M0 309H880V350H0Z',ink)+
      path('M0 312H880M0 321H880M0 345H880',null,'#a1673f',2);
    for(var f=0;f<28;f++)front+=g(13+f*32,317,1,path('M-11 0L0-4 11 0 0 4Z',f%2?gold:c4));
    var curtain=path('M0 0H183Q129 66 45 151Q73 219 53 304L0 309Z','#5b2633',ink,3)+
      path('M2 4H139Q91 94 22 150Q41 208 33 303H5Z',wine,'#bd7047',3)+
      path('M23 0Q42 58 14 139M89 0L28 129M12 181Q20 233 8 293M165 0Q130 46 48 92',null,'#c85b3b',5)+
      path('M178 0Q139 72 48 152Q76 231 53 304M0 145Q25 159 49 145',null,gold,4)+path('M-2 139L49 148 49 159 0 167Z','#bb843f',ink,1.8)+
      path('M44 150Q70 146 64 175L74 197 56 196 60 173',gold,ink,1.7)+pin(60,172,5);
    var top='';
    for(var b=0;b<8;b++)top+=g(b*110,0,1,path('M0 0Q55 62 110 0Z',wine,ink,3)+path('M5 1Q55 49 105 1',null,gold,1.8)+pin(55,24,3.5));
    s+=rect(0,0,880,308,'url(#'+u+'mat)')+front+curtain+'<g transform="translate(880 0) scale(-1 1)">'+curtain+'</g>'+top+
      lamp(93,81,.79)+lamp(787,81,.79)+path('M0 0H880V349H0Z',null,'#643b2d',8);
    return svg(880,350,s,'slice');
  }
  function keeper(role) {
    var torch=role==='lantern', painter=role==='painter';
    var coat=torch?'#a03b30':painter?'#19696e':'#514063', edge=torch?'#e48041':painter?'#59beb4':'#a88cb6';
    var hair=torch?'#efe2c2':painter?'#2e3547':'#864635';
    var back=path('M93 83Q74 62 52 94L10 149 43 141 37 162 96 142 112 107Z',ink,ink,3)+
      path('M77 73Q56 75 42 112L11 128 36 108Q43 76 70 69',coat,ink,3)+
      path('M26 142L61 119 54 134 73 124M34 148L79 134',null,edge,2.2);
    var legs=path('M64 134L47 171 39 180 45 190H77L73 179 94 155ZM90 144L112 167 118 188H153L152 181 133 175 130 148Z',ink,ink,3)+
      path('M63 157L76 163M119 168L133 165M43 185H72M121 184H148',null,edge,3);
    var body=path('M84 71L112 79 122 104 111 116 145 148 104 161 77 139 59 159 40 147 67 102Z',coat,ink,4)+
      path('M87 73L96 100 114 81 100 111 103 143 86 132 89 106 75 83Z',edge,ink,2.6)+
      path('M64 111L114 106 117 116 62 121Z',ink)+pin(95,114,5)+
      path('M53 143L69 131M110 143L127 139M64 154L77 133 97 149',null,gold,2.5)+spark(112,132,.66);
    var face=path('M76 72Q57 38 76 23Q84 7 111 17L124 38 122 49 130 58 121 60 119 74 101 78 96 89 76 78Z','#e1a466',ink,3.7)+
      path('M102 47L115 44 120 47M113 49V53M116 65H121',null,ink,2.6)+
      path('M84 62Q72 53 78 45L88 47',hair,ink,2.2)+pin(81,61,3)+
      path('M77 59Q59 49 60 32Q61 8 89 11Q100-1 118 14L134 28 120 27 123 38 104 29 97 44 91 37 87 55 80 45Z',hair,ink,3.7)+
      path('M74 39L76 28 97 18M103 20L118 26',null,coat,2.3)+
      (torch?path('M73 21Q47-5 35 23L52 17Q59 18 63 33L72 38Z',hair,ink,3)+path('M61 17L68 30',null,gold,5):
        painter?path('M69 28C47 22 50 2 76 6L89 17 55 42 67 59 34 44 58 38Z',hair,ink,3)+
          path('M44 18L86 27',null,gold,3):rect(59,17,69,13,coat,5)+path('M55 26L135 29 123 37 62 31Z',ink)+pin(80,25,7)+
          circle(76,47,11,ink,gold,2)+path('M76 40V47L82 49',null,pearl,1.4));
    var tool=torch?path('M151 95L174 43 191 23',null,ink,5)+
      path('M165 45Q146 31 156 21L173 41 195 30',null,gold,2.5)+
      path('M157 50L147 62 149 87 164 96 182 85 181 61 172 50Z','#ff942b',ink,3)+
      path('M144 65H185M144 82H184M155 57V86M176 56V86',null,wine,2.4)+circle(165,75,22,'#ffe29455')+spark(166,73,1.13,pearl):
      painter?path('M113 141L181 35',null,ink,9)+path('M117 139L176 48',null,gold,3)+
        path('M168 44Q164 23 197 6Q195 18 199 22Q192 49 179 50Z',ink,ink,2.5)+path('M172 42Q190 29 196 8L192 35 181 49Z',jade)+
        path('M167 43L184 53',null,gold,5):path('M140 79Q186 96 186 51T152 69',null,ink,2)+
          circle(170,63,26,coat,ink,4)+circle(170,63,21,pearl,gold,3)+circle(170,63,14,'none',coat,1.4)+
          puppet('needle',path('M170 47V63L181 70',null,ink,3))+pin(170,63)+rect(165,30,10,7,ink,2);
    var arm=path('M81 82L117 94 147 77 156 92 128 120 104 125 75 106Z',coat,ink,3.8)+
      path('M133 86L145 103 134 114 118 94Z',edge,ink,2)+path('M87 96L113 109 120 107M130 94L138 106',null,gold,2)+tool+
      path('M141 80Q146 69 159 73L169 80 162 90 147 92Z','#e7b374',ink,2.7)+pin(85,94,5.5)+pin(121,106,5);
    var scarf=path('M72 64Q81 76 109 72L118 82 89 89 65 77 36 85 57 71 40 56Z',edge,ink,3.6)+
      path('M82 77L106 81M53 73L71 70',null,pearl,2);
    return svg(220,202,oval(94,189,78,8,'#30212c66')+path('M82 95L29 204M155 85L182 210',null,'#4428378c',3)+
      legs+puppet('coat',back)+body+face+scarf+puppet('arm',arm));
  }
  function moth(){
    var wing=path('M105 102Q58 34 19 34Q8 66 35 98L19 120 52 149 67 164 101 121Z',wine,ink,5)+
      path('M98 104L26 47Q30 73 49 89L66 81 67 95Z',gold,ink,2.5)+
      path('M88 112L43 112 38 126 64 146Z','#416567',ink,2)+
      path('M37 57L72 82M41 130L64 140M64 101L92 107',null,pearl,2.7)+circle(54,118,8,pearl,ink,3)+circle(54,118,3,ink)+
      circle(34,81,5,pearl,ink,2);
    return puppet('fold-left',wing)+'<g transform="translate(212 0) scale(-1 1)">'+puppet('fold-left',wing)+'</g>'+
      path('M95 82L96 131 105 158 117 129 116 83Z',ink,ink,4)+
      path('M99 105H114M100 119H113M102 132H110M104 80Q94 45 80 54M109 83Q119 39 132 57',null,ink,3.5)+
      circle(105,83,16,ink)+circle(96,80,4,pearl)+circle(112,80,4,pearl)+
      path('M103 106L106 124 110 106Z',gold)+pin(105,95);
  }
  function fox() {
    return puppet('feather',path('M126 104C171 119 151 25 199 18Q174 57 194 69C219 109 177 153 123 136Z',red,ink,5)+
      path('M176 84L167 63Q174 33 199 18 184 42 194 69L192 104 180 74Z',pearl,ink,2.5))+
      path('M60 102L89 84 154 110 159 162 174 180H144L124 148 96 144 85 180H52L67 159 57 128Z',wine,ink,5)+
      path('M66 105Q100 117 156 118L120 108 125 128 101 115 83 134Z',gold,ink,2.2)+pin(141,127)+pin(78,140)+
      path('M55 108L10 93 34 78 31 32 60 50 98 22 93 63 110 82 80 124Z',red,ink,5)+
      path('M16 92L46 92 57 104 83 89 79 120 41 105ZM45 57L39 42 51 53M75 54L91 32 86 59Z',pearl)+
      path('M46 79L55 75M72 73L85 70M14 91L20 93',null,ink,5)+circle(58,110,5,gold,ink,2.5)+spark(60,60,.75);
  }
  function cloud() {
    return puppet('drops',path('M59 122L44 151M96 116L70 169M129 125L113 156M164 118L142 169',null,'#3c6170',8)+
      circle(68,175,4,pearl)+circle(139,173,4,pearl))+
      path('M42 123C7 120 1 69 45 66Q43 29 77 38C96 0 153 25 155 54C211 23 227 108 177 121Z','#436571',ink,5)+
      path('M36 100Q2 73 63 76Q54 49 86 53Q120 12 144 63Q102 47 93 72Q66 67 77 95Z','#699c97')+
      path('M64 111H158Q208 113 194 75Q181 57 167 78Q163 94 186 92M94 76Q138 49 153 83Q160 105 94 96M26 98H42',null,gold,3)+
      circle(59,87,7,pearl,ink,3)+circle(83,85,7,pearl,ink,3)+path('M58 83V89M82 81V87',null,ink,3);
  }
  function hammer(){
    return path('M81 12Q126 1 148 19L166 131 191 151 173 163H58L46 148 71 129Z','#6c4833',ink,5)+
      path('M74 95Q105 84 161 96L156 40 84 36Z','#b5773f',ink,3)+
      path('M74 107H160M68 122H167M52 148H179M86 54L110 73 151 51M104 47V90',null,pearl,2.8)+circle(118,163,12,ink,gold,4)+
      puppet('mallet',path('M39 130L125 25',null,ink,12)+path('M42 136L125 25',null,red,5)+
        path('M14 100L45 74 90 120 61 149Z',wine,ink,5)+path('M19 103L44 83 56 93 31 114ZM42 128L68 104 80 118 57 140Z',gold,ink,2)+pin(123,25,8));
  }
  function heron(){
    return path('M115 121L104 149 110 177H94M143 129L151 151 171 170H154',null,ink,5)+
      path('M74 62L5 78 60 81 71 92Q49 149 122 145L200 119 113 104Q136 59 96 53Z',pearl,ink,4)+
      path('M6 77L63 78 69 70L65 63ZM95 111Q127 150 187 121L209 104 141 115Z',red,ink,3.4)+
      path('M68 61Q90 44 110 61Q101 62 98 69Q89 65 69 70Z',wine,ink,2)+circle(79,71,4,ink)+
      path('M96 66Q115 63 117 87T106 114',null,ink,4)+
      puppet('wing',path('M104 117Q103 31 181 23L199 17 184 41 203 35 187 67 205 58Q191 116 144 127Z',jade,ink,4.5)+
        path('M129 108Q145 56 180 39M135 116Q176 84 190 61M142 122L190 82',null,ink,3)+
        path('M129 102L148 96 139 108 125 114Z',gold)+pin(119,114,5));
  }
  function kite(){
    return puppet('feather',path('M121 99Q207 90 177 145T99 170 103 139 124 155M174 149L170 135M154 160L140 178',null,ink,4)+
      path('M154 167L126 175 133 155ZM167 145L177 125 193 154Z',wine,ink,3))+
      path('M23 66L113 13 177 77 87 152Z',red,ink,5)+path('M23 66L99 75 113 13ZM99 75L177 77 87 152Z',gold,ink,3)+
      path('M46 66L95 38 86 68ZM111 83L153 85 105 126Z',jade,ink,2.6)+
      path('M37 50L70 12 135 23 149 48 70 41Z',ink,ink,2)+path('M40 42L138 37',null,gold,3)+
      path('M53 89L67 112 79 93 69 87Z',ink)+pin(99,75,7)+spark(135,59,.9);
  }
  function boots(){
    function shoe(x,y,z,col,r){return g(x,y,z,path('M-20-67L34-67 25-24Q20-9 39 5L27 21H-53Q-62 2-51-6L-24-13Z',col,ink,4)+
      path('M-23-75H37L33-50-24-56ZM-55 6Q-19 10 34 4L31 17-54 20Z',gold,ink,3)+
      path('M-8-51L-14-8-31 3M15-49L9-3',null,pearl,2.5)+path('M-21-35L24-24M-21-20L29-38',null,ink,3)+pin(4,-30,5),r);}
    return shoe(140,113,1,jade,13)+puppet('boot',shoe(85,147,1.2,wine,-6))+spark(51,63,.8)+spark(177,146,.62,gold);
  }
  function windowCut(){
    return rect(40,26,134,137,ink,4)+rect(46,32,122,125,wine,2)+circle(107,93,56,jade,ink,4)+circle(107,93,48,pearl,ink,3)+
      path('M66 116L114 64M105 121L140 83M88 107L120 107 119 76 95 76V136M62 82H152M76 62V125M137 54V126',null,wine,5)+
      path('M36 26L109 4 187 26 149 34H58ZM22 160H194L177 174H37Z',ink)+
      path('M43 153L35 57 15 45 12 123ZM173 45L201 28 196 126 172 153Z',wine,ink,3)+
      circle(107,93,21,red,ink,4)+spark(107,93,1.6)+pin(50,42)+pin(50,150)+pin(163,42)+pin(163,150);
  }
  function peak(){
    return path('M8 163L52 62 75 83 117 16 193 163Z','#305566',ink,4)+
      path('M14 152L67 103 86 127 120 68 131 119 144 101 190 162 64 176Z',jade,ink,3)+
      path('M72 91L117 14 165 110 120 72 113 100 99 72ZM23 128L54 61 83 94 60 92 53 106 46 87Z',pearl,ink,3.5)+
      path('M74 146L116 104 118 135M126 103L132 143 161 150M24 157H91',null,ink,3)+
      circle(97,127,4,ink)+circle(133,126,4,ink)+pin(106,145,6)+curl(59,42,.81,gold);
  }
  function hull(){
    return g(103,142,1.02,boat(0,0,1,ink,gold))+path('M32 140L105 150 189 128 162 159 62 162Z',red,ink,3.5)+
      path('M17 64Q106 108 140 87M48 135V71M41 71L68 45 96 64Z',wine,ink,3)+
      lamp(59,110,.65)+path('M88 24L139 52 85 81Z',pearl,ink,3.5)+
      path('M112 46V65M95 54H125',null,wine,3)+curl(100,178,1.3,'#46727a');
  }
  function whale(){
    var fin=puppet('feather',path('M145 127Q188 120 176 83Q146 65 152 31Q169 32 184 55Q189 30 210 25Q218 59 193 80Q213 146 145 152Z','#437884',ink,4)+
      path('M157 44L181 68M205 41L189 67M185 92Q191 137 160 135',null,pearl,2.7));
    return fin+path('M14 114Q33 46 105 69Q135 74 171 119L159 147Q46 191 14 114Z','#255064',ink,4)+
      path('M16 116Q54 144 142 124Q128 155 87 160Q27 159 16 116Z',pearl,ink,3.7)+
      path('M37 134Q51 144 104 142M72 154L120 141M47 103L57 101',null,ink,3.5)+circle(52,105,6,pearl)+circle(53,105,3,ink)+
      puppet('wing',path('M92 110Q125 96 158 165Q94 154 92 110Z',jade,ink,4)+
      path('M113 124L144 156',null,gold,2.4)+pin(103,118))+
      path('M29 89Q44 51 88 65L120 65 143 92 88 78Z',wine,ink,3)+path('M61 77L86 18 125 69Z',ink,ink,2)+
      circle(91,48,11,pearl)+circle(96,43,9,ink)+spark(46,49,.8)+spark(131,29,.7);
  }
  var forms={moth:moth,fox:fox,cloud:cloud,hammer:hammer,heron:heron,kite:kite,boots:boots,window:windowCut,peak:peak,skiff:hull,whale:whale};
  function figure(role) {
    if(!library[role]){
      var body=forms[role];
      library[role]=body?svg(220,202,oval(110,182,72,7,'#30212c66')+
        path('M56-14L110 111 133-8M107 115L187 216',null,'#3c293a66',2)+puppet('string',body())):keeper(role);
    }
    return library[role];
  }
  function seal(index,on){
    var color=on?gold:'#947968',inside=on?'#873932':'#423342',s='';
    for(var i=0;i<12;i++)s+=g(50,50,1,path('M-9-32L0-46 9-32Z',inside,color,1.6),30*i);
    s+=circle(50,50,34,inside,color,3)+circle(50,50,28,'none',color,1.2);
    s+=g(50,50,1,[
      path('M-23 0Q-3-33 23 0Q10-6 0 1Q-10-6-23 0M0-20V12Q0 23-9 14',null,color,3.3),
      path('M-21-6L14-15 19 4-16 14ZM-14-11L-10 12M6-13L10 6',null,color,3.2),
      path('M-20-13Q-6-23 4 1Q16 17 20 8Q20-6 4 1Q-18 14-17 2T11-18M-1 0L-7 19M2 0L14 14',null,color,3),
      path('M-22 1L-6 13H10L23 0Q4 10-22 1M1-21L15-6H1ZM0-19V5',null,color,3.2)
    ][index]);
    return svg(100,100,s);
  }
  root.FogShadowArt={figure:figure,scene:curvedScreen,seal:seal};
})(window);
