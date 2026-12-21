// Original sculpts in half-metre art units. All artwork is baked by joint and finish.
'use strict';
module.exports = ({ T, group, mesh, ball, shape, sweep, line, mirror, tor, star,
  bind, limb, material, ink, gold, honey, spark, sides, pi }) => {
  function jewel(p, m, x, y, z, w, h = w) {
    const gem = mesh(p, new T.OctahedronGeometry(1), m, x, y, z);
    gem.scale.set(w, h, w * .72);
    return gem;
  }
  const eye = (head, s, x, y, z) => bind(group(mirror(head,s),x,y,z), s > 0 ? 'eyeL' : 'eyeR');

  function chronarch() {
    const p = new T.Group(), head = bind(group(p),'head');
    const midnight = material(0x14103c,.35,.24), lapis = material(0x2939c8,.46,.24);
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
    tor(head,gold,0,1.62,.405,.532,.037).scale.x=1.16;
    for (const s of sides) {
      const h=mirror(head,s), e=eye(head,s,.258,1.57,.684);
      e.rotation.y=.31;
      jewel(e,blue,0,0,0,.099,.157);
      star(e,ice,0,0,.055,.092);
      shape(h,gold,[[0,1.82],[.24,2.11,.72,2.18],[.57,1.96,.32,1.94],[0,1.76]],.07,.016,.7,.61);
      jewel(h,honey,.65,1.52,.36,.112,.37);
      jewel(h,blue,.65,1.54,.443,.049,.174);
      for(let i=0;i<3;i++) ball(h,ice,.12+i*.076,1.365+i*.022,.65-i*.009,.014);
      const a=limb(p,s,'arm'), l=limb(p,s,'leg');
      line(mirror(p,s),honey,.014,[.018,.502,.244],[.181,.45,.18],[.282,.382,.012]);
      jewel(a,gold,.4,.88,0,.182,.23);
      ball(a,lapis,.45,.689,0,.115,.208,.135,.32);
      tor(a,honey,.48,.582,0,.132,.028,true);
      ball(a,midnight,.49,.49,.04,.115,.135,.131);
      jewel(a,blue,.49,.49,.17,.047,.083);
      sweep(l,midnight,[[.18,.51,0,.145],[.2,.21,0,.136],[.22,.08,.11,.079],[.24,.05,.24,.006]]);
      tor(l,gold,.2,.244,0,.136,.019,true);
      shape(mirror(p,s),lapis,[[0,1],[.34,1],[.6,.18],[.21,.33],[0,.59]],.135,.025,-.14);
      line(mirror(p,s),gold,.021,[.34,.91,-.05],[.56,.22,-.05],[.25,.37,-.05]);
    }
    star(head,gold,0,1.981,.72,.246);
    jewel(head,blue,0,1.98,.752,.081,.147);
    ball(p,midnight,0,.706,0,.335,.407,.262);
    // Double ended hourglass cuirass.
    for (const s of sides) {
      const cone = mesh(p,new T.CylinderGeometry(.15,.015,.176,12),blue,0,.727+s*.09,.269);
      if(s<0) cone.rotation.z=pi;
      ball(p,gold,0,.727+s*.19,.273,.213,.034,.17);
    }
    return p;
  }

  function oni() {
    const p=new T.Group(), head=bind(group(p),'head');
    const basalt=material(0x27142b,.32,.35), ruby=material(0xd62228,.25,.29);
    const lava=ink(0xff530c), light=ink(0xffec79), bone=0xffeeb9;
    ball(head,basalt,0,1.68,-.094,.794,.681,.652);
    ball(head,ruby,0,1.61,.149,.706,.593,.548);
    ball(head,basalt,0,1.338,.542,.389,.167,.157);
    ball(head,ruby,0,1.474,.669,.145,.084,.087);
    for(const s of sides) {
      const h=mirror(head,s);
      sweep(h,basalt,[[.45,1.989,.02,.24],[.797,2.075,.04,.18],[.89,2.182,.052,.121]]);
      sweep(h,lava,[[.826,2.107,.049,.165],[.949,2.37,.088,.109],[.9,2.67,.159,.003]]);
      sweep(h,gold,[[.642,2.004,.044,.214],[.702,2.038,.044,.218]],4);
      sweep(h,honey,[[.803,2.079,.05,.19],[.864,2.14,.055,.167]],4);
      line(h,light,.016,[.923,2.216,.188],[.971,2.367,.196],[.963,2.517,.176]);
      for(let i=0;i<3;i++) {
        const y=1.73-i*.225;
        sweep(h,basalt,[[.55,y,.01,.185],[.795,y-.083,.03,.127],[1.01-i*.041,y+.012,.07,.002]]);
        line(h,lava,.017,[.677,y-.02,.16],[.795,y-.084,.158],[.952-i*.041,y-.017,.105]);
      }
      const e=eye(head,s,.305,1.654,.644);
      e.rotation.y=.39;
      ball(e,basalt,0,0,0,.266,.133,.055,.32);
      ball(e,lava,0,0,.046,.212,.085,.024,.32);
      ball(e,light,-.021,0,.066,.143,.053,.016,.33);
      sweep(h,basalt,[[.038,1.739,.69,.033],[.324,1.875,.611,.087],[.643,1.946,.437,.01]]);
      sweep(h,bone,[[.249,1.267,.647,.076],[.328,1.35,.738,.056],[.364,1.493,.75,.002]]);
      jewel(h,bone,.104,1.384,.7,.054,.055);
      tor(h,gold,.685,1.318,.294,.102,.024);
      const a=limb(p,s,'arm'), l=limb(p,s,'leg');
      ball(a,ruby,.428,.805,0,.18,.226,.174);
      ball(a,basalt,.524,.547,.072,.231,.248,.227);
      tor(a,gold,.497,.68,.055,.206,.036,true);
      tor(a,lava,.533,.49,.066,.227,.022,true);
      for(let i=0;i<3;i++) jewel(a,gold,.423+i*.101,.565,.294,.053,.085);
      ball(l,basalt,.201,.339,0,.167,.23,.17);
      ball(l,ruby,.22,.148,.061,.193,.148,.245);
      tor(l,gold,.212,.244,.01,.169,.03,true);
      for(let i=0;i<3;i++) {
        const y=.68+i*.084;
        line(mirror(p,s),lava,.014,[.024,y,.308],[.086,y+.042,.298],[.147,y+.094,.265]);
      }
      line(mirror(p,s),gold,.037,[0,.63,.317],[.224,.803,.263],[.322,.998,.09]);
    }
    for(let i=0;i<3;i++) {
      const y=1.87+i*.119;
      jewel(head,lava,0,y,.663-i*.075,.078-i*.011,.088);
    }
    ball(p,basalt,0,.728,0,.39,.362,.303);
    tor(p,ruby,0,.535,0,.344,.061,true).scale.y=.82;
    tor(p,gold,0,.56,.319,.116,.033);
    star(p,lava,0,.56,.352,.085);
    return p;
  }

  function lotus() {
    const p=new T.Group(), head=bind(group(p),'head');
    const jade=material(0x007d73,.31,.22), pearl=0xfff1de, plum=0x361137;
    const rose=material(0xe02f83,.18,.29), blush=0xff96b9, mint=ink(0x77ffdb);
    // Fold each petal around a raised midrib, tapering to a recurved tip.
    function petal(parent,m,x,y,z,angle,len,w) {
      const g=group(parent,x,y,z);
      g.rotation.z=angle;
      sweep(g,m,[[0,0,0,.018],[0,len*.36,.027,w,.09],[0,len*.71,.011,w*.83,.074],[0,len,-.076,.002]],12,10);
      line(g,honey,.01,[0,0,.03],[0,len*.4,.119],[0,len*.7,.093],[0,len*.975,-.045]);
    }
    ball(head,jade,0,1.69,-.081,.706,.631,.659);
    ball(head,pearl,0,1.62,.131,.617,.516,.526);
    line(head,plum,.017,[-.077,1.385,.607],[0,1.362,.608],[.077,1.385,.607]);
    for(const s of sides) {
      const h=mirror(head,s), e=eye(head,s,.262,1.593,.611);
      e.rotation.y=.371;
      ball(e,plum,0,0,0,.132,.164,.061);
      ball(e,jade,0,-.022,.026,.105,.129,.052);
      ball(e,plum,0,.017,.055,.075,.098,.031);
      ball(e,spark,-.041,.068,.088,.037);
      star(e,mint,.038,-.072,.077,.034);
      sweep(e,plum,[[-.109,.067,.028,.018],[.035,.146,.018,.036],[.18,.161,.008,.002]]);
      ball(h,blush,.417,1.433,.477,.076,.037,.026).rotation.y=.64;
      sweep(h,jade,[[.028,2.09,.4,.144],[.379,1.974,.438,.168],[.575,1.71,.284,.118],[.593,1.353,.326,.006]]);
      petal(h,rose,.362,1.828,.194,-1.1,.716,.192);
      petal(h,blush,.248,1.951,.354,-.73,.798,.203);
      petal(h,rose,.185,1.95,.451,-1.26,.622,.14);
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
    star(p,gold,0,.834,.291,.112);
    return p;
  }
  return { chronarch, oni, lotus };
};
