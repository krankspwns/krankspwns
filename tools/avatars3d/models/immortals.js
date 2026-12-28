// Original sculpts in half-metre art units. All artwork is baked by joint and finish.
'use strict';
module.exports = ({ T, forge, group, mesh, ball, shape, sweep, line, mirror, tor, star,
  bind, limb, material, ink, gold, honey, spark, sides, pi, locks, cape, polish }) => {
  function jewel(p, m, x, y, z, w, h = w) {
    const gem = mesh(p, new T.OctahedronGeometry(1), m, x, y, z);
    gem.scale.set(w, h, w * .72);
    return gem;
  }
  const eye = (head, s, x, y, z) => bind(group(mirror(head,s),x,y,z), s > 0 ? 'eyeL' : 'eyeR');

  function chronarch() {
    const p = new T.Group(), head = bind(group(p),'head');
    const midnight = material(0x14103c,.35,.24), lapis = material(0x2f42d2,.2,.42), night = material(0x1b2794,.2,.46);
    const blue = ink(0x3ecbff), ice = ink(0xceffff);
    // A moving astronomical dial with twelve hour markers and four compass points.
    const dial = bind(group(p,0,1.65,-.45),'tail');
    tor(dial,gold,0,0,0,.927,.043);
    for(let i=0;i<48;i++) {
      if (i%4===0) continue;
      const mark=group(dial);
      mark.rotation.z=i*pi/24;
      jewel(mark,honey,0,.883,.033,.013,.035);
    }
    tor(dial,blue,0,0,0,.845,.013);
    for (let i=0; i<12; i++) {
      const tick = group(dial);
      tick.rotation.z = i*pi/6;
      jewel(tick,honey,0,.925,.04,i%3 ? .045 : .118,i%3 ? .086 : .204);
      if (!(i%3)) jewel(tick,blue,0,.925,.115,.052,.105);
    }
    ball(head,lapis,0,1.65,0,.72,.65,.6);
    ball(head,midnight,0,1.62,.21,.651,.55,.51);
    // Star-map meridians, a pole star and folded cloth finish the back of the hood.
    for (const a of [-.95,-.48,0,.48,.95]) {
      const q=group(head,0,1.65,0); q.rotation.y=a;
      line(q,honey,.0125,...[.12,.5,.9,1.3,1.7,2.1,2.5].map(t=>[0,.655*Math.cos(t),-.61*Math.sin(t)-.108*Math.abs(Math.sin(a))]));
    }
    const pole=group(head,0,1.72,-.625); pole.rotation.y=pi; star(pole,honey,0,0,0,.2); star(pole,ice,0,0,.045,.1);
    locks(head,[lapis,night],[0,1.65,0],[.72,.65,.6],{rows:[[2.0,7,1.35]],len:.72,w:.27,flick:.10});
    tor(head,gold,0,1.62,.405,.532,.037).scale.x=1.16;
    for (const s of sides) {
      const h=mirror(head,s), e=eye(head,s,.258,1.57,.684);
      e.rotation.y=.31;
      ball(e,blue,0,0,-.014,.128,.153,.046);
      ball(e,0x161038,0,0,.013,.105,.129,.037);
      star(e,ice,0,0,.055,.084);
      ball(e,ice,-.052,.077,.048,.022);
      shape(h,gold,[[0,1.82],[.24,2.11,.72,2.18],[.57,1.96,.32,1.94],[0,1.76]],.07,.016,.7,.61);
      jewel(h,honey,.65,1.52,.36,.112,.37);
      jewel(h,blue,.65,1.54,.443,.049,.174);
      for(let i=0;i<3;i++) ball(h,ice,.12+i*.076,1.365+i*.022,.65-i*.009,.014);
      const a=limb(p,s,'arm'), l=limb(p,s,'leg');
      line(mirror(p,s),honey,.014,[.018,.502,.244],[.181,.45,.18],[.282,.382,.012]);
      // Clock escapements with offset hands and twelve teeth.
      const dial=group(a,.445,.869,.135);
      forge(dial,gold,night,'disc',0,0,.075,.205,.205,.149);
      for(let k=0;k<12;k++){
        const t=k*pi/6;
        ball(dial,honey,.194*Math.sin(t),.194*Math.cos(t),.002,.021,.044,.025,-t);
      }
      tor(dial,honey,0,0,.067,.128,.011);
      line(dial,ice,.013,[-.087,.028,.083],[0,0,.085],[.044,.107,.083]);
      ball(dial,gold,0,0,.095,.028);
      ball(a,lapis,.45,.689,0,.115,.208,.135,.32);
      tor(a,honey,.48,.582,0,.132,.028,true);
      ball(a,midnight,.49,.49,.04,.115,.135,.131);
      jewel(a,blue,.49,.49,.17,.047,.083);
      sweep(l,midnight,[[.18,.51,0,.145],[.2,.21,0,.136],[.22,.08,.11,.079],[.24,.05,.24,.006]]);
      tor(l,gold,.2,.244,0,.136,.019,true);
      
    }
    cape(p,lapis,honey,{y1:.98,y0:.17,r1:.30,r0:.66,spread:.98,k:2,z:.02});
    star(head,gold,0,1.981,.72,.246);
    jewel(head,blue,0,1.98,.752,.081,.147);
    ball(p,midnight,0,.706,0,.335,.407,.262);
    for(const s of sides){
      const frame=mirror(p,s);
      line(frame,gold,.021,[.16,.917,.292],[.226,.733,.307],[.16,.533,.292]);
      jewel(frame,ice,.221,.733,.328,.031,.049);
      forge(frame,gold,lapis,'kite',.161,.386,.217,.118,.179,.1,.24);
    }
    // Double ended hourglass cuirass.
    for (const s of sides) {
      const cone = mesh(p,new T.CylinderGeometry(.15,.015,.176,12),blue,0,.727+s*.09,.269);
      if(s<0) cone.rotation.z=pi;
      ball(p,gold,0,.727+s*.19,.273,.213,.034,.17);
    }
    return p;
  }

  function oni() {
    const p = new T.Group(), head = bind(group(p), 'head');
    const skin = 0x227dce, marking = 0x1951aa, ice = 0x9deaff;
    const armor = material(0x12254f, .36, .29), trim = material(0x354368, .5, .27);
    const coal = 0x0d1127, ivory = 0xfff4da, fire = ink(0x42f6ff);
    const mane = 0xeffaff;

    // Broad jaw and a swept crest over the temples.
    polish.tag('hair', mane, ice);
    ball(head, ice, 0, 1.74, -.13, .76, .66, .64);
    polish.face(head, skin, [0,1.635,.065], [.727,.608,.61], {nose:1.505, tip:.055, w:.046, up:.044, down:.030, blush:0x7d6cf0, cheek:[.45,-.20,.11,.07], rosy:.55, warm:0x4a63d8});
    locks(head, [mane, ice], [0,1.74,-.13], [.76,.66,.64], {rows:[[.35,3,.8],[.75,5,1.1],[1.2,6,1.15],[1.65,6,1.1],[2.05,5,.95]],len:.68,w:.29,flick:.24});
    polish.face(head, skin, [0,1.466,.202], [.652,.434,.48], {nose:1.505, tip:.052, w:.046, up:.044, down:.028, blush:0x7d6cf0, cheek:[.42,-.02,.11,.07], rosy:.55, warm:0x4a63d8});
    for (const s of sides) {
      const h = mirror(head, s);
      sweep(h, skin, [[.56,1.54,.032,.113],[.764,1.538,.04,.156,.081],[.987,1.699,-.052,.003]]);
      sweep(h, marking, [[.715,1.526,.127,.036],[.801,1.551,.111,.061,.018],[.938,1.652,.004,.002]]);
      for (let i=0;i<3;i++) {
        const y = 1.86-i*.236;
        sweep(h, i===1 ? mane : ice, [[.48,y,-.163,.168],[.705,y,-.21,.159],[.845,y+.064,-.412,.071],[.93,y+.186,-.493,.002]]);
      }
      sweep(h, mane, [[.167,2.097,.18,.194],[.427,2.096,.283,.144],[.628,1.858,.31,.104],[.643,1.654,.336,.002]]);
      sweep(h, mane, [[.064,2.088,.264,.141],[.262,2.286,.115,.186],[.457,2.408,-.128,.096],[.493,2.531,-.306,.002]]);
      // Frost-fire horns grow up from fluted gold sockets.
      const horn = group(h,.503,2.012,.183);
      horn.rotation.z = -.57;
      sweep(horn, armor, [[0,-.116,0,.162],[0,.10,0,.146],[.004,.205,-.012,.128],[.010,.262,-.022,.09]]);
      sweep(horn, fire, [[.01,.203,-.017,.127],[.012,.356,-.039,.094],[-.039,.501,-.064,.051],[-.127,.608,-.09,.002]]);
      for (const y of [.034,.156]) tor(horn, gold,0,y,-.01,.15-.17*y,.025,true);
      line(horn, spark,.012, [.039,.221,.093],[.042,.334,.056],[-.02,.47,-.007]);

      // The eyes and their catchlights blink together. Keep the brows separate.
      const e = eye(head,s,.275,1.633,.611);
      e.rotation.y = .352;
      ball(e, coal,0,.004,-.004,.134,.140,.062);
      polish.eye(e, s, [0xb04a08, 0xffa51f, 0xfff08c, 0x240a12], .122, .130, {z:.0, depth:.084, fill:.985});
      sweep(e, coal, [[-.132,.050,.034,.010],[-.03,.124,.050,.020],[.080,.122,.044,.020],[.156,.100,.006,.002]], 18, 8);
      sweep(h, armor, [[.116,1.81,.619,.012],[.268,1.857,.577,.044],[.439,1.855,.481,.013]]);
      for (let i=0;i<2;i++) {
        sweep(h, marking, [[.34+i*.037,1.387+i*.075,.61-i*.016,.004],
          [.46+i*.022,1.433+i*.069,.545-i*.005,.029],[.578,1.495+i*.079,.431,.002]]);
      }

      // Lamellar shoulders, oversized bracers and a gold-trimmed split coat.
      const a = limb(p,s,'arm'), boot = limb(p,s,'leg'), coat = mirror(p,s);
      ball(a, skin,.443,.762,0,.158,.247,.164,.24);
      for (let j=0;j<2;j++) {
        const plate = group(a,.457-j*.024,.839+j*.114,0);
        plate.rotation.z = -.21;
        ball(plate, j ? armor : trim,0,0,0,.253,.141,.258);
        tor(plate, gold,0,-.039,0,.241,.018,true);
      }
      sweep(a, fire, [[.534,.971,.046,.078],[.681,1.065,.032,.058],[.793,1.216,-.002,.001]]);
      ball(a, armor,.518,.524,.056,.206,.228,.218);
      tor(a, gold,.51,.669,.034,.18,.033,true);
      tor(a, ice,.514,.581,.053,.204,.015,true);
      for(let j=-1;j<=1;j++) jewel(a, honey,.518+j*.088,.494,.272-.024*Math.abs(j),.038,.054);
      ball(boot, coal,.177,.282,0,.166,.213,.178);
      ball(boot, armor,.194,.145,.057,.193,.145,.23);
      tor(boot,gold,.185,.209,.023,.178,.026,true);
      shape(coat,armor,[[.06,.622],[.34,.689],[.535,.202],[.181,.295]],.09,.017,.038);
      line(coat,honey,.014,[.352,.618,.126],[.501,.232,.124],[.214,.303,.126]);
      line(coat,gold,.034,[0,.699,.316],[.19,.858,.261],[.312,.99,.083]);
    }
    sweep(head,mane,[[0,2.026,.484,.084],[0,2.219,.374,.201],[-.025,2.43,.197,.154],[.012,2.57,-.06,.064],[.113,2.65,-.163,.002]]);
    // A crooked grin with a single fang.
    line(head,coal,.019,[-.167,1.392,.665],[-.052,1.36,.678],[.071,1.372,.68],[.191,1.436,.664]);
    sweep(head,ivory,[[.119,1.396,.681,.036],[.124,1.432,.689,.023],[.122,1.478,.68,.002]]);
    ball(p,armor,0,.742,0,.37,.392,.299);
    tor(p,marking,0,.989,0,.345,.099,true);
    tor(p,ice,0,.945,0,.376,.023,true);
    tor(p,coal,0,.563,0,.348,.073,true);
    tor(p,gold,0,.569,.329,.104,.027);
    jewel(p,fire,0,.572,.355,.068,.085);
    // A second, horned spirit mask protects the chest.
    forge(p,gold,trim,'shield',0,.791,.393,.247,.189,.137);
    for(const s of sides){
      const face=mirror(p,s);
      sweep(face,ivory,[[.142,.861,.34,.061],[.25,.925,.341,.039],[.267,1.036,.318,.002]]);
      ball(face,coal,.099,.801,.386,.089,.048,.016,.31);
      ball(face,fire,.099,.799,.401,.066,.023,.009,.31);
      sweep(face,ivory,[[.068,.726,.384,.027],[.082,.68,.386,.021],[.067,.63,.395,.001]]);
      const arm=limb(p,s,'arm');
      forge(arm,gold,armor,'talon',.481,.883,.29,.192,.162,.139,.08);
      for(let j=0;j<2;j++) sweep(arm,ice,[[.554+j*.076,.854+j*.086,.22,.049],[.681+j*.061,.899+j*.086,.212,.029],[.759+j*.065,1+j*.081,.172,.002]]);
    }
    return p;
  }

  function lotus() {
    const p=new T.Group(), head=bind(group(p),'head');
    const jade=material(0x008a7c,.12,.36), hair=material(0x0b8274,.05,.5), hair2=material(0x149a86,.05,.5), pearl=0xfff1de, plum=0x361137;
    const rose=material(0xe02f83,.18,.29), blush=0xff96b9, mint=ink(0x77ffdb);
    // Fold each petal around a raised midrib, tapering to a recurved tip.
    function petal(parent,m,x,y,z,angle,len,w) {
      const g=group(parent,x,y,z);
      g.rotation.z=angle;
      sweep(g,m,[[0,0,0,.018],[0,len*.36,.027,w,.09],[0,len*.71,.011,w*.83,.074],[0,len,-.076,.002]],12,10);
      line(g,honey,.0075,[0,0,.03],[0,len*.4,.119],[0,len*.7,.093],[0,len*.975,-.045]);
    }
    polish.tag('hair',hair,hair2);
    ball(head,hair,0,1.69,-.081,.706,.631,.659);
    locks(head,[hair,hair2],[0,1.69,-.081],[.706,.631,.659],{rows:[[.5,4,.9],[.95,6,1.2],[1.4,7,1.3],[1.85,6,1.2],[2.2,5,.95]],len:.72,w:.27,flick:.10});
    polish.face(head,pearl,[0,1.62,.131],[.617,.516,.526],{nose:1.478,cheek:[.40,-.205,.105,.062],blush:0xff7f9e,rosy:.72,warm:0xf08f8c});
    sweep(head,0xc23a63,[[-.070,1.392,.604,.002],[-.036,1.374,.612,.0075,.005],[0,1.368,.614,.0095,.006],[.036,1.374,.612,.0075,.005],[.070,1.392,.604,.002]],20,8);
    for(const s of sides) {
      const h=mirror(head,s), e=eye(head,s,.262,1.593,.611);
      e.rotation.y=.371;
      ball(e,plum,0,.006,-.006,.128,.158,.050);
      polish.eye(e,s,[0x00695f,0x18c7a4,0xc8ffe0,0x2a0f30],.118,.148,{z:-.004,depth:.072,fill:.985});
      sweep(e,plum,[[-.122,.052,.026,.006],[-.045,.146,.034,.017],[.055,.150,.030,.024],[.130,.122,.012,.018],[.205,.150,-.022,.001]],22,8);
      sweep(e,plum,[[.112,.085,.022,.010],[.165,.090,.004,.007],[.198,.108,-.012,.001]],10,7);
      sweep(h,hair,[[.150,1.812,.585,.004],[.235,1.842,.562,.014,.010],[.335,1.822,.514,.011,.008],[.395,1.785,.470,.001]],16,8);
      sweep(h,hair,[[.028,2.09,.4,.144],[.379,1.974,.438,.168],[.575,1.71,.284,.118],[.593,1.353,.326,.006]]);
      petal(h,rose,.362,1.828,.194,-1.1,.716,.192);
      petal(h,blush,.248,1.951,.354,-.73,.798,.203);
      petal(h,rose,.185,1.95,.451,-1.26,.622,.14);
      // A pair of pearl blossoms pinned at the temples.
      const flower=group(h,.524,1.837,.505);
      flower.rotation.y=.56;
      for(let i=0;i<5;i++) {
        const petalRoot=group(flower);
        petalRoot.rotation.z=i*2*pi/5;
        ball(petalRoot,blush,0,.064,0,.044,.067,.027);
      }
      ball(flower,honey,0,0,.025,.046);
      tor(h,gold,.614,1.403,.36,.067,.02);
      jewel(h,mint,.614,1.251,.36,.057,.104);
      const wing=limb(p,s,'wing');
      petal(wing,jade,.202,.886,-.261,-.969,1.001,.225);
      petal(wing,mint,.25,.891,-.155,-.969,.759,.093);
      petal(wing,jade,.272,.882,-.257,-1.99,.741,.201);
      petal(wing,mint,.287,.879,-.15,-1.99,.536,.083);
      for(let i=0;i<4;i++) {
        const x=.16+i*.093;
        ball(h,honey,x,1.943-i*.037,.607-i*.016,.024);
      }
      line(mirror(p,s),gold,.017,[.01,.854,.272],[.141,.894,.225],[.237,1.035,.092]);
      line(mirror(p,s),honey,.012,[.014,.726,.31],[.154,.633,.283],[.348,.468,.23]);
      const a=limb(p,s,'arm'), l=limb(p,s,'leg');
      sweep(a,jade,[[.346,.935,0,.103],[.399,.731,0,.126],[.478,.562,.02,.193]]);
      tor(a,gold,.477,.562,.02,.178,.022,true);
      ball(a,pearl,.484,.482,.025,.109,.136,.12);
      ball(l,pearl,.177,.32,0,.102,.203,.098);
      ball(l,rose,.192,.123,.079,.129,.119,.209);
      jewel(l,honey,.192,.155,.284,.046);
    }
    petal(head,rose,0,1.971,.392,0,.714,.238);
    petal(head,blush,0,1.927,.515,0,.507,.151);
    star(head,gold,0,1.968,.669,.161);
    jewel(head,mint,0,1.965,.691,.065,.11);
    ball(p,jade,0,.764,0,.313,.388,.261);
    for(let i=0;i<10;i++){
      const skirt=group(p);
      skirt.rotation.y=i*pi/5;
      const layer=group(skirt,0,.739,.19);
      layer.rotation.x=2.51;
      petal(layer,i%2 ? rose : blush,0,0,0,0,.517,.149);
    }
    tor(p,honey,0,.729,0,.306,.025,true);
    // A second lotus opens across the bodice, above a pearl girdle.
    for(const s of sides){
      const arm=limb(p,s,'arm');
      for(let j=0;j<2;j++) petal(arm,j?rose:blush,.335,.806,.102,-1.23+j*.54,.34,.089);
      const front=mirror(p,s);
      for(let j=0;j<2;j++) petal(front,j?rose:blush,0,.713,.277,-1.34+j*.58,.306,.075);
      for(let j=1;j<6;j++) ball(front,pearl,j*.056,.689-.108*Math.sin(j*pi/6),.328-.003*j*j,.021);
    }
    petal(p,blush,0,.718,.284,0,.31,.079);
    jewel(p,gold,0,.785,.401,.089,.102);
    jewel(p,mint,0,.785,.442,.053,.066);
    return p;
  }
  function spadeking() {
    const p = new T.Group(), head = bind(group(p),'head');
    const onyx = material(0x15132a,.46,.26), steel = material(0x3d3860,.3,.4);
    const velvet = material(0xb01a3c,.05,.6), ruby = material(0xf52046,.28,.18);
    const fire = ink(0xff7829), light = ink(0xffed97), ivory = 0xfff0cf;
    function spade(parent,m,x,y,z,size) {
      const g=group(parent,x,y,z);
      g.scale.setScalar(size);
      shape(g,m,[[0,1],[-.57,.45,-1,.17,-.87,-.26],[-.76,-.66,-.27,-.62,-.12,-.34],[-.12,-.63,-.34,-.85],[.34,-.85],[.12,-.63,.12,-.34],[.27,-.62,.76,-.66,.87,-.26],[1,.17,.57,.45,0,1]],.12,.035);
    }
    // A gilded visor beneath the ermine and the arched crown.
    ball(head,steel,0,1.63,-.05,.734,.631,.646);
    ball(head,onyx,0,1.564,.199,.67,.538,.494);
    ball(head,velvet,0,2.093,0,.663,.444,.553);
    tor(head,ivory,0,1.986,0,.607,.102,true).scale.y=.897;
    for(let i=0;i<10;i++) {
      const a=i*pi/5;
      const arch=group(head);
      arch.rotation.y=a;
      sweep(arch,gold,[[0,2.078,.617,.046],[0,2.329,.531,.043],[0,2.494,.258,.031],[0,2.54,0,.019]],12,8);
      jewel(arch,honey,0,2.129,.641,.09,i%2 ? .122 : .19);
      jewel(arch,ruby,0,2.129,.703,.055,i%2 ? .078 : .118);
      ball(arch,onyx,0,1.985,.709,.024,.034,.023);
    }
    // Quilted coif with gilded seams and the house spade on its back.
    for (const a of [-.9,-.45,.45,.9]) {
      const q=group(head,0,1.63,-.05); q.rotation.y=a;
      line(q,gold,.0135,...[1.05,1.4,1.75,2.1,2.45].map(t=>[0,.638*Math.cos(t),-.655*Math.sin(t)-.088*Math.abs(Math.sin(a))]));
    }
    const crest=group(head,0,1.60,-.69); crest.rotation.y=pi; spade(crest,honey,0,0,0,.19); spade(crest,ruby,0,.004,.028,.13);
    tor(head,gold,0,2.076,0,.65,.044,true);
    tor(head,honey,0,2.169,0,.612,.026,true);
    spade(head,gold,0,2.635,.105,.17);
    spade(head,ruby,0,2.635,.139,.114);
    // A wheel of gilded spade points frames the crown from behind.
    const halo=group(head,0,1.72,-.55);
    tor(halo,gold,0,0,0,.886,.024);
    tor(halo,honey,0,0,0,.837,.009);
    for(let i=-5;i<=5;i++) {
      const ray=group(halo);
      ray.rotation.z=i*pi/10;
      jewel(ray,gold,0,.886,0,.073,i%2 ? .13 : .196);
      jewel(ray,i%2 ? light : ruby,0,.887,.047,.039,i%2 ? .079 : .136);
    }
    for(const s of sides) {
      const h=mirror(head,s), e=eye(head,s,.267,1.603,.66);
      e.rotation.y=.31;
      ball(e,fire,0,0,0,.189,.076,.031,.244);
      ball(e,light,0,.003,.026,.151,.047,.019,.244);
      star(e,spark,-.015,0,.045,.06);
      sweep(h,gold,[[.012,1.688,.701,.016],[.353,1.814,.628,.046],[.662,1.931,.377,.009]]);
      shape(h,steel,[[.06,1.264],[.487,1.464],[.682,1.786],[.566,1.286],[.15,1.08]],.069,.018,.64,.65);
      line(h,honey,.019,[.036,1.244,.688],[.455,1.447,.56],[.679,1.776,.359]);
      jewel(h,gold,.671,1.557,.23,.116,.311);
      jewel(h,ruby,.675,1.567,.321,.065,.157);
      // Garnet-set cheek guards and a layered ermine mantle.
      line(h,gold,.013,[.144,1.293,.657],[.439,1.421,.543],[.624,1.648,.406]);
      jewel(h,ruby,.493,1.391,.515,.045,.074);
      const cloak=mirror(p,s);
      sweep(cloak,velvet,[[.19,.96,.079,.09],[.61,1.082,.034,.078],[.776,1.22,-.024,.002]]);
      for(let j=0;j<5;j++){
        const x=.133+j*.107, y=.913+.008*j*j, z=.285-.009*j*j;
        ball(cloak,ivory,x,y,z,.089,.097,.085);
        if(j%2) ball(cloak,onyx,x,y,z+.084,.018,.032,.009);
      }
      line(cloak,honey,.016,[.05,.767,.305],[.252,.697,.28],[.466,.885,.21]);
      
      const arm=limb(p,s,'arm'), boot=limb(p,s,'leg');
      ball(arm,onyx,.421,.689,0,.137,.23,.154,.25);
      ball(arm,gold,.399,.919,0,.212,.164,.232);
      tor(arm,honey,.399,.898,0,.211,.022,true);
      // Court dress epaulettes, with a gold fringe on the moving arm.
      for(let j=-2;j<=2;j++){
        const x=.5+j*.073, z=.196-.016*j*j;
        sweep(arm,honey,[[x,.82,z,.026],[x+.018,.74,z+.016,.023],[x+.041,.628+.012*j*j,z,.033]],8,8);
      }
      forge(arm,gold,velvet,'lame',.494,.861,.259,.245,.114,.145,.11);
      forge(arm,gold,onyx,'kite',.488,.843,.318,.165,.167,.14);
      spade(arm,ivory,.488,.838,.322,.091);
      tor(arm,gold,.477,.591,.008,.149,.036,true);
      ball(arm,steel,.491,.48,.061,.137,.154,.154);
      spade(arm,honey,.495,.479,.215,.072);
      ball(boot,onyx,.194,.314,0,.148,.25,.163);
      ball(boot,steel,.202,.137,.084,.169,.137,.224);
      tor(boot,gold,.194,.267,.02,.157,.028,true);
      forge(boot,gold,onyx,'kite',.202,.174,.324,.148,.144,.126);
      jewel(boot,ruby,.202,.174,.339,.058,.078);
      // Two aces at each shoulder ride the wing joints.
      const fan=limb(p,s,'wing');
      for(let i=0;i<2;i++) {
        const card=group(fan,.886+i*.065,1.361-i*.322,-.239+i*.096);
        card.rotation.z=-.36-i*.52;
        const corners=[[-.152,.242],[.152,.242],[.152,-.242],[-.152,-.242]];
        shape(card,gold,corners,.045,.015);
        shape(card,ivory,corners,.015,.003,.034);
        const back=group(card); back.rotation.y=pi; shape(back,velvet,corners.map(a=>a.map(v=>v*.86)),.014,.003,.036); spade(back,honey,0,0,.055,.1);
        spade(card,i ? ruby : onyx,0,0,.053,.115);
        spade(card,i ? ruby : onyx,-.099,.177,.052,.036);
      }
    }
    cape(p,velvet,honey,{y1:1.02,y0:.06,r1:.34,r0:.86,spread:1.08,k:2,z:.03});
    spade(head,gold,0,1.814,.717,.127);
    spade(head,onyx,0,1.818,.735,.084);
    ball(p,onyx,0,.737,0,.362,.407,.287);
    tor(p,velvet,0,.564,0,.344,.051,true).scale.y=.83;
    forge(p,gold,steel,'kite',0,.777,.337,.287,.241,.129);
    spade(p,honey,0,.783,.352,.175);
    spade(p,ruby,0,.787,.381,.114);
    jewel(p,gold,0,.558,.324,.094,.076);
    return p;
  }
  return { chronarch, oni, lotus, spadeking };
};
