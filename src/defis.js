// BITUME — Défis (lot L8 des idées LibreCorsa du 28/11/2026, réécrites) : l'épreuve de la semaine,
// les échelles de carrière et la fiche du pilote.
//
// Aucune réseau : la date locale suffit. La graine de la semaine est dérivée du numéro ISO (jamais
// Math.random) : la même semaine ISO donne la même épreuve sur toutes les machines. Le classement
// des séances de la semaine vit dans le stockage local, borné : quatre semaines gardées, dix séances
// par semaine et par circuit. Les records (src/records.js) sont lus, jamais écrits ni changés par
// ce module : la fiche du pilote les parcourt en lecture seule.
(function (B) {
  'use strict';

  const CLE_TABLEAU = 'bitume.defis.v1';
  const SEMAINES_GARDEES = 4;
  const SEANCES_PAR_CIRCUIT = 10;

  /* ─── semaine ISO 8601 ─── */
  function semaineISO(date) {
    const source = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
    const d = new Date(Date.UTC(source.getFullYear(), source.getMonth(), source.getDate()));
    const jour = d.getUTCDay() || 7;   // dimanche = 7, le reste = son numéro ISO
    d.setUTCDate(d.getUTCDate() + 4 - jour);
    const annee = d.getUTCFullYear();
    const janvier = new Date(Date.UTC(annee, 0, 1));
    const semaine = Math.ceil((((d - janvier) / 86400000) + 1) / 7);
    return { annee, semaine };
  }

  function cle(date) {
    const { annee, semaine } = semaineISO(date);
    return annee + '-W' + String(semaine).padStart(2, '0');
  }

  // Graine de la semaine : un mélange entier du numéro ISO, déterministe partout.
  function graine(date) {
    const { annee, semaine } = semaineISO(date);
    return (Math.imul(annee, 0x9E3779B1) ^ Math.imul(semaine, 0x85EBCA6B) ^ 0x2F6E2B1) >>> 0;
  }

  // Le même mulberry32 que la simulation (src/course.js, src/grele.js) : même générateur, même règle.
  function mulberry32(a) {
    let s = a >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ─── l'épreuve de la semaine ─── */
  const SAISONS = Object.freeze(['printemps', 'ete', 'automne', 'hiver']);
  const MOMENTS = Object.freeze(['jour', 'crepuscule', 'nuit']);
  const METEOS = Object.freeze(['soleil', 'soleil', 'pluie', 'variable']);   // le soleil revient plus souvent
  const FORCES = Object.freeze(['fine', 'moderee', 'forte']);

  function tirer(catalogue, date) {
    const liste = Array.isArray(catalogue) ? catalogue.filter(c => c && typeof c.id === 'string') : [];
    if (!liste.length) return null;
    const g = graine(date), r = mulberry32(g);
    const index = Math.floor(r() * liste.length) % liste.length;
    const circuit = liste[index];
    const choisir = (table) => table[Math.floor(r() * table.length) % table.length];
    return {
      cle: cle(date), graine: g,
      index, circuitId: circuit.id, nom: typeof circuit.nom === 'string' ? circuit.nom : circuit.id,
      tours: 3 + Math.floor(r() * 5),          // 3 à 7 tours
      difficulte: Math.floor(r() * 3),          // 0 faciles, 1 normaux, 2 coriaces
      conditions: { saison: choisir(SAISONS), moment: choisir(MOMENTS), meteo: choisir(METEOS), forcePluie: choisir(FORCES) }
    };
  }

  /* ─── stockage borné : quatre semaines, dix séances par semaine et par circuit ─── */
  function tableauNeuf() {
    return { version: 1, semaines: {}, carriere: { courses: 0, victoires: 0, podiums: 0, maj: null } };
  }

  function lireTableau(storage) {
    try {
      if (storage && typeof storage.getItem === 'function') {
        const brut = storage.getItem(CLE_TABLEAU);
        if (brut) {
          const t = JSON.parse(brut);
          if (t && typeof t === 'object' && t.semaines && typeof t.semaines === 'object') return normaliser(t);
        }
      }
    } catch (_) { /* stockage illisible : table neuve, jamais de blocage */ }
    return tableauNeuf();
  }

  function normaliser(t) {
    const table = tableauNeuf();
    if (t.carriere && typeof t.carriere === 'object') {
      for (const k of ['courses', 'victoires', 'podiums']) {
        const v = +t.carriere[k];
        table.carriere[k] = Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
      }
      if (typeof t.carriere.maj === 'string') table.carriere.maj = t.carriere.maj.slice(0, 40);
    }
    for (const [cleSemaine, entree] of Object.entries(t.semaines || {})) {
      if (!/^\d{4}-W\d{2}$/.test(cleSemaine) || !entree || typeof entree !== 'object') continue;
      const circuits = {};
      for (const [id, seances] of Object.entries(entree.circuits || {})) {
        if (!Array.isArray(seances)) continue;
        const bonnes = [];
        for (const s of seances.slice(0, 40)) {
          if (!s || !Number.isFinite(s.ms) || s.ms <= 0) continue;
          bonnes.push({ ms: Math.round(s.ms), rang: Number.isInteger(s.rang) && s.rang > 0 ? s.rang : null,
            date: typeof s.date === 'string' ? s.date.slice(0, 10) : null, pilote: typeof s.pilote === 'string' ? s.pilote.slice(0, 16) : null });
        }
        bonnes.sort((a, b) => a.ms - b.ms);
        if (bonnes.length) circuits[id] = bonnes.slice(0, SEANCES_PAR_CIRCUIT);
      }
      if (Object.keys(circuits).length) table.semaines[cleSemaine] = { circuits };
    }
    tailler(table);
    return table;
  }

  // Les semaines les plus vieilles partent : le stockage reste borné quel que soit le nombre de semaines jouées.
  function tailler(table) {
    const cles = Object.keys(table.semaines).sort();
    while (cles.length > SEMAINES_GARDEES) delete table.semaines[cles.shift()];
  }

  function seances(tableau, cleSemaine, circuitId) {
    const entree = tableau && tableau.semaines ? tableau.semaines[cleSemaine] : null;
    const liste = entree && entree.circuits ? entree.circuits[circuitId] : null;
    return Array.isArray(liste) ? liste : [];
  }

  function noterSeance(tableau, date, circuitId, seance) {
    if (!tableau || !seance || !Number.isFinite(seance.ms) || seance.ms <= 0 || typeof circuitId !== 'string' || !circuitId) return tableau || null;
    const k = cle(date);
    const entree = tableau.semaines[k] || (tableau.semaines[k] = { circuits: {} });
    const liste = entree.circuits[circuitId] || (entree.circuits[circuitId] = []);
    liste.push({ ms: Math.round(seance.ms), rang: Number.isInteger(seance.rang) && seance.rang > 0 ? seance.rang : null,
      date: typeof seance.date === 'string' ? seance.date.slice(0, 10) : (new Date()).toISOString().slice(0, 10),
      pilote: typeof seance.pilote === 'string' ? seance.pilote.slice(0, 16) : null });
    liste.sort((a, b) => a.ms - b.ms);
    entree.circuits[circuitId] = liste.slice(0, SEANCES_PAR_CIRCUIT);
    tailler(tableau);
    return tableau;
  }

  function sauverTableau(storage, tableau) {
    try {
      if (storage && typeof storage.setItem === 'function') {
        storage.setItem(CLE_TABLEAU, JSON.stringify(tableau));
        return true;
      }
    } catch (_) { /* quota ou Node sans localStorage : silencieux */ }
    return false;
  }

  /* ─── échelles de carrière : des résultats existants, rien d'autre ─── */
  const NIVEAUX = Object.freeze([
    { nom: 'Novice', min: 0 },
    { nom: 'Amateur', min: 8 },
    { nom: 'Confirmé', min: 20 },
    { nom: 'Expert', min: 40 },
    { nom: 'Légende', min: 70 }
  ]);

  function score(carriere, records) {
    const c = carriere || {};
    return (Number(c.courses) || 0) + 2 * (Number(c.podiums) || 0) + 4 * (Number(c.victoires) || 0) + (Number(records) || 0);
  }

  function niveau(carriere, records) {
    const s = score(carriere, records);
    let trouve = NIVEAUX[0], index = 0;
    for (let i = 1; i < NIVEAUX.length; i++) if (s >= NIVEAUX[i].min) { trouve = NIVEAUX[i]; index = i; }
    return { score: s, nom: trouve.nom, index };
  }

  function noterCarriere(tableau, delta) {
    if (!tableau || !delta) return tableau || null;
    const c = tableau.carriere || (tableau.carriere = { courses: 0, victoires: 0, podiums: 0, maj: null });
    for (const k of ['courses', 'victoires', 'podiums']) {
      const v = Math.floor(+delta[k]) || 0;
      if (v > 0) c[k] = Math.min(99999, (Number(c[k]) || 0) + v);
    }
    c.maj = (new Date()).toISOString().slice(0, 10);
    return tableau;
  }

  /* ─── fiche du pilote : lecture seule des records, aucune écriture ─── */
  function meilleursParCircuit(tableRecords, catalogue) {
    const sortie = [];
    if (!tableRecords || typeof tableRecords !== 'object') return sortie;
    const cles = Object.keys(tableRecords);
    for (const c of Array.isArray(catalogue) ? catalogue : []) {
      if (!c || typeof c.id !== 'string') continue;
      const prefix = 'bitume:' + c.id + ':';
      let tourMs = null;
      for (const k of cles) {
        if (!k.startsWith(prefix)) continue;
        const e = tableRecords[k];
        if (e && Number.isFinite(e.meilleurTourMs) && e.meilleurTourMs > 0 && (tourMs === null || e.meilleurTourMs < tourMs)) tourMs = e.meilleurTourMs;
      }
      if (tourMs !== null) sortie.push({ circuitId: c.id, nom: typeof c.nom === 'string' ? c.nom : c.id, tourMs });
    }
    return sortie;
  }

  function fiche(catalogue, tableau, tableRecords, metresRouteSansFin) {
    const carriere = (tableau && tableau.carriere) || { courses: 0, victoires: 0, podiums: 0 };
    const meilleurs = meilleursParCircuit(tableRecords, catalogue);
    const metres = Number(metresRouteSansFin);
    return {
      niveau: niveau(carriere, meilleurs.length),
      courses: Number(carriere.courses) || 0,
      victoires: Number(carriere.victoires) || 0,
      podiums: Number(carriere.podiums) || 0,
      records: meilleurs.length,
      meilleurs,
      routeSansFinKm: Number.isFinite(metres) && metres > 0 ? Math.round(metres / 100) / 10 : 0
    };
  }

  B.defis = Object.freeze({
    CLE_TABLEAU, SEMAINES_GARDEES, SEANCES_PAR_CIRCUIT, NIVEAUX,
    semaineISO, cle, graine, mulberry32, tirer,
    lireTableau, sauverTableau, normaliser, seances, noterSeance, noterCarriere,
    score, niveau, meilleursParCircuit, fiche
  });
})(globalThis.BITUME = globalThis.BITUME || {});
if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.BITUME.defis;