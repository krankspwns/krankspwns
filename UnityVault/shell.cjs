const fs=require('fs');
const shell=fs.readFileSync('public/vault.html','utf8')
 .replace('Vault Rush ·','Vault Rush (Prototype) ·')
 .replace('src="/vault/play.js"', 'src="/vault-prototype/client.js"')
 .replace('<canvas id="sky"></canvas>', '<canvas id="sky"></canvas><canvas id="arms" aria-hidden="true" hidden style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>')
 .replace('>Vault Rush</h2>', '>Vault Rush (Prototype)</h2>');
fs.writeFileSync('public/vault-prototype.html',shell);
