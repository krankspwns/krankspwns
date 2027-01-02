const assert=require('node:assert/strict');
global.window={};
require('../../../public/last-train-climb.js');
const {ghostClimbCourse,ghostClimbSim}=window;
delete global.window;
module.exports=t=>{
    const c=ghostClimbCourse(t.seed);
    assert.equal(c.theme.name,t.theme);
    assert.equal(c.blocks.length,t.blocks.length,'block count at '+t.seed);
    const sim=ghostClimbSim(c.blocks);
    c.blocks.forEach((b,i)=>{
        for(const [key,value] of Object.entries(t.blocks[i]))
            assert(value===(b[key]??(key==='wide'?false:0)),t.seed+' '+i+' '+key);
    });
    c.blocks.filter(b=>!b.wide&&b.kind!=='roof').forEach((b,j)=>{
        sim.place({x:b.x,y:b.y+.5,z:b.z});
        for(let i=0;i<32;i++)sim.step(1/60,i*1000/60,.5,-.25,i===12);
        ['x','y','z','vx','vy','vz'].forEach((k,i)=>{
            assert(Math.abs(sim.me[k]-t.samples[j][i])<1e-7,t.seed+' '+b.kind+' '+k);
        });
    });
};
