/* Référence de portage BITUME. Aucun moteur de substitution ou accès graphique.
   Le même fichier sert de sonde dans le processus du banc PhysX officiel. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const Hz = 120, marque = '@@BITUME_DETERMINISME_PHYSX@@';
const sha256 = '857aa0d26bd72a42887b061ca7b03f90b2f70109de362eec5ed557dbfe526fa9';
function json(v) {
  return JSON.stringify(v, (_, x) => {
    if (typeof x === 'number') assert.ok(Number.isFinite(x));
    return Object.is(x, -0) ? JSON.rawJSON('-0') : x;
  });
}

function observer() {
  // Même ordre de chargement que determinisme-simulation.test.mjs, via le cache CommonJS.
  const charger = createRequire(process.argv[1]);
  for (const n of ['circuit', 'conduite', 'degats', 'contacts', 'obstacles', 'course']) charger('../src/' + n + '.js');
  const { course, conduite } = globalThis.BITUME, jouer = course.pas, conduire = conduite.pas;
  const complet = process.argv.includes('--complet');
  let serie = -1, commandes;
  conduite.pas = function (etat, commande, ...suite) {
    commandes[etat._physx.v.id] = { ...commande };
    return conduire.call(this, etat, commande, ...suite);
  };
  course.pas = function (co, cmd, dt, ev) {
    const p = co.physique, e = co.joueur.etat, ph = e._physx;
    assert.equal(dt, 1 / Hz);
    function noter(details) {
      const ligne = { serie, pas: p.pas, phase: co.phase, ...details,
        position_m: ph.pose.slice(0, 3), quaternion_xyzw: ph.pose.slice(3),
        vitesse_m_s: ph.velocity, rotation_rad_s: ph.angular,
        s_m: e.s, d_m: e.d, v_m_s: e.v, braquage_rad: e.braquage,
        rapport: e.rapport, regime_tr_min: e.regime, feu: e.feu ?? null, integrite: e.integriteMoteur ?? null,
        charges_N: ph.contacts.map(w => w.load), contacts: p.world.contacts.count };
      writeFileSync(1, '@pas@' + json(ligne) + '\n');
    }
    if (!p.pas) {
      serie++;
      noter({ joueur: co.joueur.id, masse_kg: ph.mass, grille: p.voitures.map(v => [v.v.id, ...v.pose]) });
    }
    commandes = {};
    const avant = p.pas, entree = { ...cmd }, phase = co.phase;
    const resultat = jouer.call(this, co, cmd, dt, ev);
    assert.equal(p.pas, avant + 1);
    assert.equal(Object.keys(commandes).length, 12);
    const evenements = ev.filter(q => q.type === 'vert' || q.type === 'contact' || q.type === 'choc' ||
      (q.type === 'rapport' && q.id === co.joueur.id)).map(q => q.type);
    if (complet || p.pas === 1 || p.pas % Hz === 0 || p.pas === 8 * Hz + 1 || phase !== co.phase || evenements.length)
      noter({ entree, conduite: commandes[co.joueur.id], retenue: ph.retenue, evenements, ...(complet ? { commandes } : {}) });
    return resultat;
  };
}

async function extraire() {
  const [, , racine, option] = process.argv;
  assert.ok(racine && (!option || option === '--complet') && process.argv.length <= 4, 'node p65.mjs DEPOT [--complet]');
  const dossier = resolve(racine, 'verifications');
  const { comparerDeterminismePhysX } = await import(pathToFileURL(resolve(dossier, 'helpers/reference-physx.mjs')));
  const fichier = readFileSync(resolve(dossier, 'fixtures/determinisme-p65.json'));
  assert.equal(createHash('sha256').update(fichier).digest('hex'), sha256);
  const reference = JSON.parse(fichier);
  assert.deepEqual([process.platform, process.arch, process.version], ['darwin', 'arm64', reference.node]);
  const processus = spawnSync(process.execPath, ['--import', import.meta.url + '?sonde',
    resolve(dossier, 'determinisme-simulation.test.mjs'), '--physx-worker', ...(option ? [option] : [])],
    { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (processus.error) throw processus.error;
  assert.equal(processus.status, 0, 'le banc p65 a échoué');
  const lignes = processus.stdout.split('\n'), bilan = lignes.find(x => x.startsWith(marque));
  assert.ok(bilan, 'bilan PhysX absent');
  const reel = JSON.parse(bilan.slice(marque.length));
  assert.equal(reel.physique, 'p65');
  assert.deepEqual(reel.moteur, reference.moteur);
  comparerDeterminismePhysX(reference, reel, 'p65 macOS');
  const cas = Object.values(reel.cas), pas = lignes.filter(x => x.startsWith('@pas@')).map(x => JSON.parse(x.slice(5)));
  assert.equal(cas.length, 3);
  for (const [i, r] of cas.entries()) {
    const liste = pas.filter(p => p.serie === i);
    assert.equal(r.empreintes.length, 18);
    assert.equal(liste.at(-1).pas, 18 * Hz);
    assert.equal(liste.filter(p => !(p.pas % Hz)).length, 19);
    assert.equal(liste.filter(p => p.evenements?.includes('vert')).length, 1);
    if (option) {
      assert.equal(liste.reduce((n, p) => n + p.contacts, 0), r.resume.contactsNatifs);
      liste.forEach((p, k) => assert.equal(p.pas, k));
    }
    console.error(r.configuration.nom + ' — 18/18 empreintes exactes, ' + liste.length + ' états dont la grille');
  }
  const entete = { format: 'bitume-p65-1', hz: Hz, moteur: reel.moteur, fixture_sha256: sha256,
    course: { rivaux: 11, tours: 3, difficulte: 1, placeJoueur: 8 },
    series: cas.map(r => r.configuration) };
  process.stdout.write(json(entete) + '\n');
  for (const ligne of pas) process.stdout.write(json(ligne) + '\n');
}

if (import.meta.url.endsWith('?sonde')) observer();
else await extraire();
