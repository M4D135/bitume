import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough, Writable } from 'node:stream';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { clientPipe, ouvrirChromePipe } from '../tools/qualification/parcours-reference-cdp.mjs';

function client(options) {
  const lecture = new PassThrough(), ecriture = new PassThrough(), requetes = [];
  ecriture.on('data', d => requetes.push(JSON.parse(d.toString().replace(/\0$/, ''))));
  return { lecture, ecriture, requetes, c: clientPipe(lecture, ecriture, { attendre: 250, ...options }) };
}
test('pipe : réponses fragmentées jusque dans un caractère UTF-8, événements et ordre indépendant', async () => {
  const evenements = [], { lecture, requetes, c } = client({ evenement: e => evenements.push(e) });
  const a = c.envoyer('Runtime.evaluate', { expression: '1' }, 'session'), b = c.envoyer('Page.enable');
  assert.equal(requetes[0].sessionId, 'session');
  const messages = Buffer.from(JSON.stringify({ id: 2, result: { texte: 'Été 🌳' } }) + '\0' + JSON.stringify({ method: 'Runtime.consoleAPICalled', params: {} }) + '\0' + JSON.stringify({ id: 1, result: 3 }) + '\0');
  for (const octet of messages) lecture.write(Buffer.from([octet]));
  assert.deepEqual(await Promise.all([a, b]), [3, { texte: 'Été 🌳' }]);
  assert.equal(evenements.length, 1); assert.equal(c.enAttente, 0); c.fermer();
});
test('pipe : une erreur CDP rejette sa commande sans perdre les suivantes', async () => {
  const { lecture, c } = client();
  const a = c.envoyer('Erreur'), rejet = assert.rejects(a, /méthode absente/);
  lecture.write(JSON.stringify({ id: 1, error: { code: -1, message: 'méthode absente' } }) + '\0');
  await rejet;
  const b = c.envoyer('Page.enable');
  lecture.write(JSON.stringify({ id: 2, result: {} }) + '\0');
  assert.deepEqual(await b, {}); c.fermer();
});
test('pipe : délai borné, réponse tardive ignorée et fermeture de toutes les attentes', async () => {
  const { lecture, c } = client({ attendre: 10 });
  await assert.rejects(c.envoyer('NeRepondPas'), /expiré/);
  assert.equal(c.enAttente, 0);
  lecture.write('{"id":1,"result":{}}\0');
  const a = c.envoyer('A', {}, undefined, 250), b = c.envoyer('B', {}, undefined, 250);
  const attentes = Promise.all([assert.rejects(a, /fermé/), assert.rejects(b, /fermé/)]);
  lecture.end(); await attentes;
  await assert.rejects(c.envoyer('Apres'), /fermé/); assert.equal(c.enAttente, 0);
});
test('pipe : flux corrompu ou message excessif échouent sans attendre un timeout', async () => {
  for (const [charge, message, maximum] of [['{bad}\0', /invalide/, 4096], ['x'.repeat(65), /trop grand/, 64]]) {
    const { lecture, c } = client({ maximum });
    const p = assert.rejects(c.envoyer('A'), message); lecture.write(charge); await p;
    assert.equal(c.enAttente, 0);
  }
});
test('pipe : erreur d’écriture et paramètres invalides rendent une erreur bornée', async () => {
  const lecture = new PassThrough();
  const ecriture = new Writable({ write(_b, _e, cb) { cb(new Error('écriture fermée')); } });
  const c = clientPipe(lecture, ecriture);
  await assert.rejects(c.envoyer('A'), /écriture fermée/);
  assert.equal(c.enAttente, 0); c.fermer();
});
test('pipe : un délai négatif est refusé avant toute écriture', async () => {
  assert.throws(() => client({ attendre: -1 }), /Délai/);
  const { c, requetes } = client();
  await assert.rejects(c.envoyer('A', {}, undefined, 0), /Délai/);
  assert.equal(requetes.length, 0); c.fermer();
});
test('lanceur : aucun argument port DevTools ne peut être ajouté', async () => {
  await assert.rejects(ouvrirChromePipe({ chrome: 'absent', argumentsChrome: ['--remote-debugging-port=0'] }), /sans port/);
  await assert.rejects(ouvrirChromePipe({ chrome: 'absent', argumentsChrome: ['--remote-debugging-pipe'] }), /sans port/);
});
test('lanceur : attache à la page, session, exceptions et fermeture par tubes (faux processus, aucun socket)', async () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'bitume-pipe-test-')), binaire = path.join(dossier, 'faux-chrome.mjs');
  writeFileSync(binaire, `#!${process.execPath}
import { createReadStream, createWriteStream } from 'node:fs';
if (!process.argv.includes('--remote-debugging-pipe') || process.argv.some(a=>a.startsWith('--remote-debugging-port'))) process.exit(8);
const entree=createReadStream('',{fd:3}), sortie=createWriteStream('',{fd:4}); let tampon='';
entree.on('data', b=>{ tampon+=b.toString(); let i; while((i=tampon.indexOf('\\0'))>=0){ const m=JSON.parse(tampon.slice(0,i)); tampon=tampon.slice(i+1);
 let result=m.method==='Target.getTargets'?{targetInfos:[{type:'page',targetId:'page'}]}:m.method==='Target.attachToTarget'?{sessionId:'session'}:{};
 if(m.method==='Runtime.evaluate') result=m.params.expression==='boom'?{exceptionDetails:{text:'erreur page'}}:{result:{value:{valeur:4,session:m.sessionId}}};
 sortie.write(JSON.stringify({id:m.id,result})+'\\0',()=>{if(m.method==='Browser.close') process.exit(0);});
}});
`);
  chmodSync(binaire, 0o700);
  let c;
  try {
    c = await ouvrirChromePipe({ chrome: binaire, attendre: 1500 });
    assert.equal(c.transport, 'pipe');
    assert.deepEqual(await c.evaluer('2+2'), { valeur: 4, session: 'session' });
    await assert.rejects(c.evaluer('boom'), /erreur page/);
    await c.fermer(); await c.fermer();
    assert.equal(c.navigateur.exitCode, 0);
  } finally { await c?.fermer(); rmSync(dossier, { recursive: true, force: true }); }
});
