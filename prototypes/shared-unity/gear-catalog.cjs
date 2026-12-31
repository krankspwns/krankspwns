const {accessories}=require('../../public/models/avatars/manifest.json');
const {ACC_PRICE,royalCost}=require('../../lib/catalog');
module.exports=function gearCatalog(){
  const rows=accessories.map(({id,name})=>{
    const royal=ACC_PRICE[id]===null;
    const price=royal?royalCost('acc',id):ACC_PRICE[id];
    if(!Number.isSafeInteger(price)||price<1)throw Error('Missing accessory price '+id);
    return '        ('+[JSON.stringify(id),JSON.stringify(name),price,royal].join(',')+'),';
  });
  return ['// Generated from the legacy accessory manifest and shop catalog by export.cjs --gear.',
    'static class GearCatalog {','    public static readonly (string id,string name,int price,bool royal)[] Items={',
    ...rows,'    };','    public static int Wrap(int index)=>(index%Items.Length+Items.Length)%Items.Length;','}',''].join('\n');
};
