const {copyFileSync}=require('node:fs');
const path=require('node:path');
for(const ext of ['loader.js','framework.js','data','wasm']){
  const file='Build.'+ext;
  copyFileSync(path.join(__dirname,'Build','Build',file),path.join(__dirname,'../public/vault-prototype',file));
}
