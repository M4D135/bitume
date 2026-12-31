// Remplace la synthèse hors ligne de son.js par bitume::son compilé en
// WebAssembly dans une copie du client web BITUME. Le témoin reste intact.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import assert from 'node:assert/strict'

const [, , wasm, html, sortie] = process.argv
if (!wasm || !html || !sortie) {
  throw new Error('usage: node son-wasm.mjs <wasm> <bitume.html> <sortie.html>')
}
const binaire = readFileSync(wasm)
const module = new WebAssembly.Module(binaire)
assert.deepEqual(WebAssembly.Module.imports(module), [])
for (const nom of ['p65_son_echantillons', 'p65_son_entetes', 'p65_son_echappement', 'p65_son_klaxons']) {
  assert(WebAssembly.Module.exports(module).some(e => e.name === nom), nom)
}
const geometrie = readFileSync(new URL('../bitume-p65/geometrie.js', import.meta.url), 'utf8')
const pont = readFileSync(new URL('../bitume-p65/liaison.js', import.meta.url), 'utf8')
  .replace('__MODULE_P65__', () => binaire.toString('base64'))
  .replace('/* GEOMETRIE_FERRO */', () => geometrie + '\n  installerGeometrie(B,rust,actualiser);')
assert(pont.includes('B.sonRust='))
function raccorder(texte, avant, apres) {
  assert.equal(texte.split(avant).length, 2, 'Raccord son introuvable ou ambigu : ' + avant)
  return texte.replace(avant, () => apres)
}
let page = readFileSync(html, 'utf8')
page = raccorder(page, 'const sr = ctx.sampleRate, synth = synthEchappement(sr);',
  'const sr = ctx.sampleRate, synth = B.sonRust ? B.sonRust.synthEchappement(sr) : synthEchappement(sr);')
page = raccorder(page, 'const sr = ctx.sampleRate, synth = synthKlaxons(sr);',
  'const sr = ctx.sampleRate, synth = B.sonRust ? B.sonRust.synthKlaxons(sr) : synthKlaxons(sr);')
const balise = '<script>\n' + pont + '\n</script>\n'
assert.equal(page.split('</body>').length, 2, 'Fermeture du corps absente ou ambiguë')
page = page.replace('</body>', () => balise + '</body>')
mkdirSync(dirname(sortie), { recursive: true })
writeFileSync(sortie, page)
console.log('BITUME son WASM', binaire.length, 'octets, aucun import, deux raccords, page', page.length, 'octets')
