/* Contrôle du vrai exécutable et de ses ressources. Chaque appel charge Metal
   en mode hors écran. Aucun son, réseau, déplacement du pointeur ou changement
   du focus. Les PNG temporaires sont retirés même si une assertion échoue. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
assert.equal(process.argv.length,3,'node tests/rendu.cjs <dossier de compilation>');
const build=path.resolve(process.argv[2]);
const exe=path.join(build,'BITUME.app/Contents/MacOS/BITUME');
const rep=fs.mkdtempSync(path.join(build,'images-metal-'));
const png=path.join(rep,'controle.png');
function image(...args){
  const mesures=execFileSync(exe,['--capture',png,...args],{encoding:'utf8'}).trim().split('\n').map(l=>JSON.parse(l));
  const [sortie,preuve]=mesures;
  const octets=fs.readFileSync(png);
  fs.unlinkSync(png);
  assert.equal(octets.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(octets.readUInt32BE(16),3420);
  assert.equal(octets.readUInt32BE(20),2146);
  assert.equal(sortie.largeur,3420);
  assert.equal(sortie.hauteur,2146);
  assert.equal(sortie.msaa,4);
  assert.match(preuve.sha256_bgra,/^[0-9a-f]{64}$/);
  console.log(JSON.stringify({...sortie,...preuve}));
  return {empreinte:preuve.sha256_bgra,sortie,mesures};
}
try{
  for(const option of ['--chronologie','--ecran-natif']){
    assert.throws(()=>execFileSync(exe,['--capture',png,option],{stdio:'pipe'}),e=>
      e.status===1&&String(e.stderr).includes(option+' requiert --presentation'));
  }
  const pistes=new Set(),images=new Set();
  for(let n=1;n<=9;n++){
    const {sortie,empreinte}=image('--circuit',String(n),'--temps','6','--sec');
    assert.equal(sortie.vue,0);assert.equal(sortie.pluie,0);
    assert.ok(Math.abs(sortie.temps-6)<.01);
    pistes.add(sortie.circuit);images.add(empreinte);
  }
  assert.equal(images.size,9);assert.equal(pistes.size,9);
  const a=image('--temps','6','--banc','12');
  assert.equal(a.sortie.pluie,1);
  assert.equal(a.mesures.length,15);
  for(const mesure of a.mesures.slice(2,-1))assert.ok(mesure.gpu_ms>0&&mesure.mur_ms>0);
  assert.ok(a.mesures.at(-1).images_s>0);
  assert.equal(a.empreinte,image('--temps','6').empreinte,'Rejeu non déterministe sur ce GPU');
  images.add(a.empreinte);
  const poursuite=image('--temps','6','--poursuite');
  assert.equal(poursuite.sortie.vue,1);images.add(poursuite.empreinte);
  const choix=image('--menu');
  assert.equal(choix.sortie.vue,2);images.add(choix.empreinte);
  images.add(image('--menu','--sec').empreinte);
  assert.equal(a.sortie.participants,12);assert.equal(a.sortie.tours,3);
  const seul=image('--chrono','--temps','6');
  assert.equal(seul.sortie.participants,1);assert.equal(seul.sortie.tours,1);
  images.add(seul.empreinte);
  const long=image('--menu','--chrono','--tours','5');
  assert.equal(long.sortie.tours,5);images.add(long.empreinte);
  assert.equal(images.size,15,'Au moins deux vues de contrôle sont identiques');
  console.log('16 captures Metal validées, dont un rejeu identique avant chronométrage.');
}finally{
  fs.rmSync(png,{force:true});
  fs.rmdirSync(rep);
}
