// Gzip stays the portable default. The private HTTPS fixture can negotiate
// smaller Brotli representations of exactly the same Unity bundles.
const fs = require('node:fs')
const path = require('node:path')
const z = require('node:zlib')
const dir = process.argv[2]
const tiles = fs.readdirSync(dir).filter(name => /^tile-[a-z0-9-]+\.gz$/.test(name))
if (!tiles.length) throw Error('No compressed lighting bundles')
let saved = 0
for (const name of tiles) {
  const file = path.join(dir, name)
  const gz = fs.readFileSync(file)
  const data = z.gunzipSync(gz)
  const br = z.brotliCompressSync(data, {params: {[z.constants.BROTLI_PARAM_QUALITY]: 10}})
  if (!z.brotliDecompressSync(br).equals(data)) throw Error('Brotli mismatch for '+name)
  if (br.length < gz.length) {
    fs.writeFileSync(file+'.br', br)
    saved += gz.length - br.length
  } else if (fs.existsSync(file+'.br')) fs.unlinkSync(file+'.br')
}
console.log('Verified',tiles.length,'lighting bundles. Additional bytes saved with Brotli',saved)
