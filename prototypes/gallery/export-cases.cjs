const cases=require('../../lib/grand-con-cases');
const fs=require('node:fs');
const literal=s=>JSON.stringify(s??'');
const lines=['// Generated from the existing case library by export-cases.cjs.','public sealed partial class GalleryMatch {','    static readonly Lot[] Catalog={'];
for(const c of cases){
 lines.push('        new Lot('+[c.id,c.name,c.claim,c.truth,c.fake].map(literal).join(',')+',new Record[]{');
 for(const r of c.records)lines.push('            new Record('+[r.source,r.genuine,r.forged,r.oppositeGenuine,r.oppositeForged,r.question].map(literal).join(',')+'),');
 lines.push('        }),');
}
lines.push('    };','}','');
const path=__dirname+'/Native/GalleryCases.cs';
if(process.argv.includes('--check'))require('node:assert/strict').equal(fs.readFileSync(path,'utf8'),lines.join('\n'));
else fs.writeFileSync(path,lines.join('\n'));
