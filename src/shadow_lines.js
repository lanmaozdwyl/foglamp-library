// 每场三种说法，选词指向既有词本。括号里的内容是手写语境提示，不含答案字母。
(function(root){
  'use strict';
  var questions=Object.create(null);
  root.FOG_DATA.english.questions.forEach(function(q){questions[q.word]=q;});
  function line(word,body,meaning,clue,lesson,a,b){
    return {word:word,question:questions[word],text:body.split('~'),meaning:meaning,clue:clue,lesson:lesson,wrong:[a,b]};
  }
  var lib=[
    {voice:'撑伞的孩子',cue:'蛾子撞了三回灯罩。把伞往灯下挪一挪。',lines:[
      line('shelter','The moth needs ~ from the rain.','那只蛾子需要一个避雨的地方。','雨越下越大。伞下能给小蛾子什么？','shelter from the rain 指可以躲雨的地方。','a ticket','a ladder'),
      line('preserve','A coat of wax will ~ the colors on its paper wings.','涂一层蜡，纸翅上的颜色就能保留下来。','蜡挡住了雨，蓝色没有褪。','preserve 在这里指让原有的颜色保持下去。','erase','measure'),
      line('brittle','These old wings are so ~ that they crack at a touch.','这双旧翅膀脆得轻轻一碰就开裂。','纸干透了，弯一弯就会断。','brittle 常和 crack 或 snap 一起描述硬而易裂的材料。','resilient','flexible')]},
    {voice:'蘸了蓝墨的猫',cue:'左边一只大脚印，右边一只小脚印。猫把爪子藏了起来。',lines:[
      line('follow','If you ~ my blue paw prints, you will find my hiding place.','跟着我的蓝爪印走，你就能找到我藏身的地方。','沿着这些印子走，一直走到摊布后面。','follow a trail 是顺着踪迹走。','wash','lose'),
      line('distinguish','Can you ~ a wet paw print from a dry one?','你能分清湿爪印和干爪印吗？','两枚印子几乎一模一样，只有一枚还反光。','distinguish A from B 表示看出两者的差别。','borrow','protect'),
      line('retrace','I had to ~ my steps to find the patch of blue paint.','我只好原路折回，去找那摊蓝颜料。','它踩着刚才的爪印往回走。','retrace your steps 是沿自己来时的路折回。','postpone','overlook')]},
    {voice:'赶路的蜗牛',cue:'云托着一层水，钟针正要落下。屋檐还差两小步。',lines:[
      line('wait','Please ~ until I get under the roof.','请等我走到屋檐下面。','蜗牛怕淋湿，求云晚一点下雨。','wait until 后面说要等到什么时候。','rain','leave'),
      line('postpone','Could we ~ the shower until I get home?','能等我到家以后再下这场雨吗？','雨原定现在落下，蜗牛想把它往后推。','postpone 指把原定的事推到更晚。','describe','measure'),
      line('abate','Once the rain begins to ~, I can come out of my shell.','等雨势开始减弱，我就能从壳里探头了。','刚才是大雨，现在只剩零星几滴。','abate 表示风雨、响声或疼痛逐渐减弱。','intensify','freeze')]},
    {voice:'桥头的学徒',cue:'茶杯里的月亮已经睡着。学徒用一小片毡布包住钟锤。',lines:[
      line('quiet','Keep the bell ~. Someone is asleep below us.','别让钟响。下面有人睡着了。','别把人叫醒。','keep 后面放事物和形容词，可以说让它保持某种状态。','loud','awake'),
      line('reduce','A strip of felt can ~ the noise of the bell.','一条毛毡能减小钟声。','和原来相比，钟声轻多了。','reduce the noise 就是降低噪声。','amplify','count'),
      line('meticulous','The apprentice was so ~ that he wrapped each tiny screw in felt.','学徒细致极了，连小螺钉都一颗颗用毡布裹好。','他一颗也没漏掉。','meticulous 形容一个人十分留心微小的细节。','careless','impatient')]},
    {voice:'长喙鹭和灰尾鹭',cue:'两只鹭各往里让了半步。一把伞就够了。',lines:[
      line('share','We can ~ one umbrella if we stand close together.','靠近一点，我们就能共用一把伞。','两只鹭一起用同一把伞。','share something with someone 表示和别人共用它。','lose','mend'),
      line('adjacent','Our seats are ~, so we can sit under the same umbrella.','我们的座位挨着，能坐在同一把伞下。','它们之间连一张票也塞不进去。','adjacent 描述两个位置紧挨着。','distant','unavailable'),
      line('avert','One small step was enough to ~ a collision between our beaks.','只挪了一小步，我们的喙就没撞在一起。','它们躲过了一场小意外。','avert a collision 表示采取行动避免碰撞。','cause','illustrate')]},
    {voice:'戴帽子的北风',cue:'北风踮起脚尖掏口袋。检票员把一张纸夹到帽檐上。',lines:[
      line('ticket','The conductor punched a hole in my ~.','检票员在我的车票上打了个孔。','乘车时出示的小纸片。','punch a ticket 指在票上打孔验票。','soup','shadow'),
      line('complimentary','My ride was ~. The conductor refused to take any money.','这一趟是免费的，检票员不肯收钱。','检票员把所有的硬币都退给了北风。','complimentary 在车票、饮品等服务里表示免费赠送。','expensive','overdue'),
      line('elusive','Even with a bright red hat, the north wind proved ~. Nobody could catch it.','即使戴着鲜红的帽子，北风还是难以捉摸，谁也抓不住它。','风吹过手指就溜走了。','elusive 常用来形容很难找到、抓住或说清的事物。','predictable','stationary')]},
    {voice:'雪地里的靴子',cue:'一大一小两行脚印，在门前变成了一行。',lines:[
      line('pair','A left boot and a right boot make a ~.','一只左靴和一只右靴正好是一双。','两只配在一起，缺一不可。','a pair of boots 指一双靴子。','queue','shelf'),
      line('durable','These boots are so ~ that three children have worn them through ten winters.','这双靴子很耐穿，三个孩子穿着它过了十个冬天。','穿了十年还没有坏。','durable 用于能经得住长期使用的东西。','fragile','temporary'),
      line('provisional','The footprints are only a ~ map. We will draw a proper one tomorrow.','这些脚印只是一张临时的地图。明天我们再好好画一张。','这版只在今晚用，往后还会改。','provisional 表示暂时采用、还可以变更。','permanent','final')]},
    {voice:'守着第二扇窗的人',cue:'屋里灭了灯。窗台上，那盏小小的灯还对着雪地。',lines:[
      line('lantern','I lit a ~ and set it on the windowsill.','我点亮一盏提灯，把它放在窗台上。','提在手里能照路的东西。','light 的过去式是 lit。light a lantern 就是点亮灯笼。','ribbon','footprint'),
      line('illuminate','One small lamp can ~ the path to our door.','小小一盏灯就能照亮通往家门的路。','天已经黑了，现在能看清路面。','illuminate a path 表示用光把路照亮。','conceal','repair'),
      line('sparse','The lights were so ~ that we walked for miles between them.','灯光零零落落，我们要走上好几英里才见到下一盏。','这里一盏，远处才又有一盏。','sparse 形容数量少、分布稀疏。','dense','blinding')]},
    {voice:'装订铺的小姑娘',cue:'她把白纸合上三次。剪一刀，三座小山肩并着肩。',lines:[
      line('fold','First, ~ the paper in half. Keep the edges together.','先把纸对折，让两边对齐。','把一边合到另一边上。','fold in half 是把东西对折。','tear','paint'),
      line('intact','Cut around the roofs, but leave the lower edge ~ so the houses stay connected.','沿着屋顶剪，底边留完整，房屋就还连在一起。','别让剪刀碰到底边。','leave something intact 指让某处保持完好。','detached','uneven'),
      line('intricate','The pattern was so ~ that even the windows had tiny paper curtains.','图案精巧繁复，连窗户上都有小小的纸窗帘。','仔细看，每个小格里还有更小的花纹。','intricate 描述许多细小部分构成的复杂图案。','plain','unfinished')]},
    {voice:'船尾的摆渡人',cue:'大家都坐下了。摆渡人还站在跳板上，手里捏着一张多出来的票。',lines:[
      line('empty','Everyone sat down, but one seat was still ~.','大家都坐下了，可还有一个空位。','那张凳子上没有人。','an empty seat 是没人坐的座位。','crowded','asleep'),
      line('reserve','Could you ~ the last seat for the boatman?','能把最后一个座位留给摆渡人吗？','先留着，等他收好缆绳再坐。','reserve a seat for someone 是替某人留座。','remove','exchange'),
      line('inadvertently','I counted every passenger but ~ left myself off the list.','我数过了所有乘客，却不小心把自己漏掉了。','他并没有打算把自己漏下。','inadvertently 说明这件事是无意中做的。','deliberately','reluctantly')]},
    {voice:'海上的送灯人',cue:'没有谁点火。几百扇窗一齐打开，江面上就有了烟花。',lines:[
      line('bright','The water was so ~ that I could read my ticket in the dark.','水面亮得很，四周都黑了，我还能读清船票。','水面反着光，票上的小字都看得见。','so bright that 表示亮到了什么程度。','deep','narrow'),
      line('conserve','To ~ oil, we lit just one lamp in each house.','为了省油，每家只点一盏灯。','余下的油还要留给明天。','conserve 指有意节约有限的资源。','waste','deliver'),
      line('evoke','The lights on the water still ~ memories of my first night here.','水上的灯光至今仍能唤起我来这里第一晚的记忆。','一看见灯光，往事就浮现在眼前。','evoke memories 是唤起回忆。','erase','contradict')]},
    {voice:'驮着夜色的鲸',cue:'鲸背上搭起一块跳板。所有人都上了船，最后一个人才把夜色卷起来。',lines:[
      line('ferry','Take the last ~ across the river. I will swim beside you.','坐最后一班渡船过河吧。我会在旁边陪你游。','在河流两岸来回载客的船。','take a ferry 指搭乘渡船。','train','staircase'),
      line('verify','Before we sail, please ~ the names on this list against the tickets.','开船前，请对照船票核实名单上的名字。','把名单和船票逐一比对，看看是否一致。','verify A against B 指用 B 核实 A。','conceal','omit'),
      line('forgo','I would gladly ~ a little sleep to see everyone safely home.','为了看着大家平安到家，我情愿少睡一会儿。','鲸愿意放弃一点自己的休息时间。','forgo something 表示自愿放弃本可享有的东西。','extend','measure')]}
  ];
  function sanitize(raw) {
    var rows=[0,1,2].map(function(i) {
      var n=raw && raw[i];
      if(!n || typeof n!=='object')return {done:false,miss:0,hint:false,scored:0};
      return {done:n.done===true,miss:Number.isInteger(n.miss)?n.miss&7:0,hint:!!n.hint,scored:n.scored===1?1:n.scored===-1?-1:0};
    });
    return rows;
  }
  function count(d,act) {
    var begin=act==null?0:3*act;
    return d.entries.slice(begin,act==null?12:begin+3).filter(function(e){return e.done && e.lines.some(function(v){return v.done;});}).length;
  }
  function level(e,preferred) {
    var chosen=e.track;
    if(e.lines[chosen] && e.lines[chosen].done)return chosen;
    var j=e.lines.findIndex(function(r){return r.done;});
    return j<0?preferred:j;
  }
  function options(i,v){
    var l=lib[i].lines[v],o=l.wrong.slice();
    o.splice((i*2+v+Math.floor(i/3)+1)%3,0,l.word);
    return o;
  }
  function practice(s,l,r){
    var q=l.question,rec=q && s.vocab[q.id];
    return !q || r.hint || r.miss || r.done || r.scored || !!(rec && rec.nextReviewAt>Date.now());
  }
  function guess(host,i,v,n) {
    var s=host.state(),e=s.theatre.entries[i],l=lib[i].lines[v],r=e.lines[v],o=options(i,v);
    if(!e.done || r.done || !o[n] || (r.miss & (1<<n)))return null;
    var right=o[n]===l.word,score=!practice(s,l,r);
    if(right){r.done=true;e.track=v;}
    else r.miss|=(1<<n);
    // 本句仅首次、独立且到期的选择可进入词本。标记和答题一同保存，重看、换档次、退出都不重复入账。
    if(score){r.scored=right?1:-1;host.record(l.question.id,right);}
    else host.persist();
    return right;
  }
  root.FogShadowLines={lib:lib,sanitize:sanitize,count:count,level:level,options:options,practice:practice,guess:guess};
})(window);
