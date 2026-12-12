// Outil de diagnostic, injecté par CDP avant les scripts du jeu. Jamais importé par le runtime.
// GPUDevice.lost est une promesse persistante ; sa résolution peut précéder celle de requestDevice.
// https://www.w3.org/TR/webgpu/#dom-gpuadapter-requestdevice
// https://www.w3.org/TR/webgpu/#dom-gpudevice-destroy
// https://www.w3.org/TR/webgpu/#dom-gpudevice-lost
import { decoderPng, mesurerImage, difference } from '../visuel-images.mjs';
import { createHash } from 'node:crypto';
export const LIAISON_DIAGNOSTIC_WEBGPU = '__BITUME_DIAGNOSTIC_WEBGPU_SIGNAL';

export function installerSondeWebGPU() {
  if (globalThis.__BITUME_DIAGNOSTIC_WEBGPU) return;
  const maximum = { peripheriques: 64, evenements: 256, signaux: 512, pile: 4096, texte: 2048 };
  const now = performance.now.bind(performance), then = Promise.prototype.then;
  const identites = new WeakMap(), peripheriques = [], evenements = [];
  const etat = { formatVersion: 1, horloge: 'performance.now', installeeMs: now(),
    origineEpochMs: Date.now(), timeOrigin: performance.timeOrigin ?? null,
    portee: 'Contexte JavaScript instrumenté ; aucun accès aux périphériques créés dans un Worker.',
    interceptions: { requestDevice: false, destroy: false }, maximum,
    compteurs: { demandes: 0, peripheriques: 0, destructions: 0, pertes: 0,
      rejets: 0, erreursWebGPU: 0, erreursSonde: 0, evenementsOmis: 0, peripheriquesOmis: 0,
      attentesGPU: 0, attentesGPURejetees: 0, evenements: 0, signauxEmis: 0, signauxOmis: 0 } };
  const texte = (v, n = maximum.texte) => String(v ?? '').slice(0, n);
  const erreur = e => ({ nom: texte(e?.name, 128), message: texte(e?.message ?? e) });
  function emettre(type, donnees = {}) {
    const e = { type, ordre: ++etat.compteurs.evenements, tempsMs: now(), ...donnees };
    if (evenements.length >= maximum.evenements) { evenements.shift(); etat.compteurs.evenementsOmis++; }
    evenements.push(e);
    // Le flux CDP conserve les événements déjà reçus si le processus renderer disparaît ensuite.
    if (etat.compteurs.signauxEmis < maximum.signaux) {
      try {
        if (typeof globalThis.__BITUME_DIAGNOSTIC_WEBGPU_SIGNAL === 'function') {
          etat.compteurs.signauxEmis++; globalThis.__BITUME_DIAGNOSTIC_WEBGPU_SIGNAL(JSON.stringify(e));
        }
      } catch { /* diagnostic seulement */ }
    } else etat.compteurs.signauxOmis++;
    return e;
  }
  function prudent(fn) {
    try { return fn(); }
    catch (e) { etat.compteurs.erreursSonde++; try { emettre('erreur-sonde', { erreur: erreur(e) }); } catch { /* ne jamais altérer l'appel observé */ } }
  }
  function suivre(device, demande, origine) {
    let r = identites.get(device);
    if (r) return r;
    r = { id: ++etat.compteurs.peripheriques, demande, origine, creeMs: now(),
      suivi: peripheriques.length < maximum.peripheriques, label: '',
      destructions: { appels: 0, exceptions: 0, premier: null, dernier: null }, perte: null };
    identites.set(device, r);
    if (!r.suivi) { etat.compteurs.peripheriquesOmis++; return r; }
    r.label = texte(device.label, 256); peripheriques.push(r);
    emettre('device-obtenu', { id: r.id, demande, origine, label: r.label });
    // Ne conserve aucune référence forte au GPUDevice dans les tableaux du diagnostic.
    Reflect.apply(then, device.lost, [info => prudent(() => {
      r.perte = { tempsMs: now(), raison: texte(info.reason, 128), message: texte(info.message) };
      etat.compteurs.pertes++; emettre('device-lost', { id: r.id, ...r.perte });
    }), e => prudent(() => emettre('lost-rejetee', { id: r.id, erreur: erreur(e) }))]);
    device.addEventListener('uncapturederror', e => prudent(() => {
      etat.compteurs.erreursWebGPU++; emettre('erreur-webgpu', { id: r.id, erreur: erreur(e.error) });
    })); // Aucun preventDefault : les observateurs et le diagnostic du navigateur restent actifs.
    return r;
  }
  function remplacer(prototype, nom, fabriquer) {
    const d = prototype && Object.getOwnPropertyDescriptor(prototype, nom);
    if (!d || typeof d.value !== 'function') return false;
    Object.defineProperty(prototype, nom, { ...d, value: fabriquer(d.value) });
    return true;
  }
  prudent(() => { etat.interceptions.requestDevice = remplacer(globalThis.GPUAdapter?.prototype, 'requestDevice', original => function requestDevice(...args) {
    let demande;
    prudent(() => { demande = ++etat.compteurs.demandes; emettre('requestDevice-appel', { demande, argumentsNombre: args.length }); });
    let promesse;
    try { promesse = Reflect.apply(original, this, args); }
    catch (e) { prudent(() => emettre('requestDevice-exception', { demande, erreur: erreur(e) })); throw e; }
    // Une promesse dérivée conserve valeur et motif de rejet, sans les avaler dans une branche
    // d'observation détachée. Le microtour ajouté exclut cette sonde des mesures de cadence.
    return Reflect.apply(then, promesse, [device => {
      prudent(() => suivre(device, demande, 'requestDevice')); return device;
    }, e => {
      prudent(() => { etat.compteurs.rejets++; emettre('requestDevice-rejet', { demande, erreur: erreur(e) }); });
      throw e;
    }]);
  }); });
  prudent(() => { etat.interceptions.destroy = remplacer(globalThis.GPUDevice?.prototype, 'destroy', original => function destroy(...args) {
    let appel;
    prudent(() => {
      etat.compteurs.destructions++;
      appel = emettre('destroy-appel', { id: identites.get(this)?.id ?? null,
        argumentsNombre: args.length, pile: texte(new Error('GPUDevice.destroy').stack, maximum.pile) });
      const r = identites.get(this);
      if (r?.suivi) {
        r.destructions.appels++; r.destructions.premier ??= { ...appel }; r.destructions.dernier = { ...appel };
      }
    });
    try {
      const resultat = Reflect.apply(original, this, args);
      prudent(() => {
        const r = identites.get(this) || suivre(this, null, 'destroy');
        emettre('destroy-retour', { id: r.id, appelMs: appel?.tempsMs ?? null });
      });
      return resultat;
    } catch (e) {
      prudent(() => {
        const r = identites.get(this); if (r?.suivi) r.destructions.exceptions++;
        emettre('destroy-exception', { id: r?.id ?? null, appelMs: appel?.tempsMs ?? null, erreur: erreur(e) });
      });
      throw e;
    }
  }); });
  Object.defineProperty(globalThis, '__BITUME_DIAGNOSTIC_WEBGPU', { value: Object.freeze({
    instantane(device) {
      return JSON.parse(JSON.stringify({ ...etat, peripheriqueActuel: identites.get(device)?.id ?? null,
        peripheriqueActuelSuivi: identites.get(device)?.suivi ?? false, peripheriques, evenements }));
    },
    attenteGPU(id, resultat) {
      prudent(() => {
        if (resultat === 'debut') etat.compteurs.attentesGPU++;
        if (resultat === 'rejet') etat.compteurs.attentesGPURejetees++;
        emettre('attente-gpu-' + resultat, { id });
      });
    },
    marquer(etape) { prudent(() => emettre('etape-diagnostic', { etape: texte(etape, 128) })); },
    identifier(device) { return identites.get(device)?.id ?? null; }
  }), configurable: false, writable: false });
  emettre('sonde-installee', { interceptions: { ...etat.interceptions }, maximum });
}

// Exécuté dans la page : export du canvas dans la même tâche que sa soumission, puis attente
// optionnelle. Sans attente, le chemin reste synchrone. La promesse native de queue peut rejeter.
export function avancerCaptureWebGPU(ms, attendreGPU = false, captureToile = false) {
  const horloge = globalThis.__BITUME_CAPTURE.avancer(ms);
  const toile = captureToile ? document.getElementById('scene').toDataURL('image/png') : null;
  const resultat = { horloge, toile };
  if (!attendreGPU) return resultat;
  const device = globalThis.BITUME_JEU?.rendu?.gpu?.device;
  if (!device) return resultat; // aucun périphérique pendant les premiers pas du démarrage
  const sonde = globalThis.__BITUME_DIAGNOSTIC_WEBGPU, id = sonde?.identifier(device) ?? null;
  sonde?.attenteGPU(id, 'debut');
  let promesse;
  try { promesse = device.queue.onSubmittedWorkDone(); }
  catch (e) { sonde?.attenteGPU(id, 'rejet'); throw e; }
  return promesse.then(() => { sonde?.attenteGPU(id, 'fin'); return resultat; }, e => { sonde?.attenteGPU(id, 'rejet'); throw e; });
}

// Photographie sans attente de device.lost : l'abonnement précoce ci-dessus enregistre sa résolution.
// Aucun appel à destroy(), aucun changement de réglage, aucun rAF ni soumission GPU.
export function releverEtatCapture() {
  const J = globalThis.BITUME_JEU, S = J?.session, rendu = J?.rendu, stats = rendu?.stats;
  const element = globalThis.document?.getElementById('erreur');
  const texte = v => String(v ?? '').slice(0, 2048);
  const sonde = globalThis.__BITUME_DIAGNOSTIC_WEBGPU;
  return { ecran: J?.ecran ?? globalThis.document?.getElementById('jeu')?.dataset.ecran ?? null,
    visibilite: globalThis.document?.visibilityState ?? null,
    panneau: element ? { visible: !element.hidden, titre: texte(element.querySelector('h2')?.textContent),
      texte: texte(element.querySelector('p')?.textContent) } : null,
    rendu: { present: !!rendu, backend: stats?.backend ?? null, contextLost: stats?.contextLost ?? null,
      deviceLost: stats?.deviceLost ?? null, errorEvents: Array.from(stats?.errorEvents || []).slice(-32).map(texte),
      peripherique: sonde?.identifier(rendu?.gpu?.device) ?? null },
    session: S ? { type: S.type ?? null, circuit: S.i ?? null, phase: S.course?.phase ?? null, essai: !!S.essai,
      referenceConservee: S === globalThis.__BITUME_REFERENCE, reference: S.reference ?? null } : null,
    sonde: sonde ? sonde.instantane(rendu?.gpu?.device) : null };
}

export function erreursSanteCapture(etat, sonde = etat?.sonde) {
  const erreurs = [], r = etat?.rendu;
  if (r?.deviceLost || r?.contextLost) erreurs.push('Périphérique WebGPU courant perdu au diagnostic final');
  for (const e of r?.errorEvents || []) erreurs.push('Erreur WebGPU finale : ' + String(e));
  const courant = sonde?.peripheriques?.find(d => d.id === sonde.peripheriqueActuel);
  if (courant?.perte) erreurs.push('Perte observée du périphérique courant : ' + (courant.perte.raison || 'raison absente') + ' / ' + (courant.perte.message || ''));
  if (etat?.ecran === 'erreur' || etat?.panneau?.visible) erreurs.push('Panneau d’erreur du jeu présent au diagnostic final');
  return erreurs;
}

// Diagnostic d'une image (ou postérieur à la séquence) : seule la visibilité est modifiée, pas la géométrie,
// la simulation ni le runtime. Les ancêtres restent en place, le canvas est le seul descendant peint.
export function isolerToileCapture(activer) {
  const id = '__bitume_preuve_toile_style';
  if (!activer) { document.getElementById(id)?.remove(); return; }
  if (document.getElementById(id)) throw new Error('Une isolation de toile est déjà active');
  const canvas = document.getElementById('scene');
  if (!canvas) throw new Error('Toile de preuve absente');
  const r = canvas.getBoundingClientRect();
  if (r.width < 1 || r.height < 1 || r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight)
    throw new Error('Toile de preuve hors de la fenêtre');
  const style = document.createElement('style'); style.id = id;
  style.textContent = 'body * { visibility: hidden !important; } #scene { visibility: visible !important; }';
  document.head.append(style);
  return { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 };
}

export function mesurerPreuveToile(toilePng, presentationPng) {
  const a = decoderPng(toilePng), b = decoderPng(presentationPng);
  const toile = mesurerImage(a), presentation = mesurerImage(b), ecart = difference(toile.couleurs, presentation.couleurs);
  const erreurs = [];
  // Le canvas brut n'inclut ni HUD ni panneau fatal HTML. Ces seuils ne jugent pas l'esthétique.
  if (toile.noir > .97 && toile.luminance < .025) erreurs.push('Canvas WebGPU brut noir');
  if (presentation.noir > .97 && presentation.luminance < .025) erreurs.push('Présentation du canvas absente dans la page sans HUD');
  if (!ecart || ecart.moyenne > .015 || ecart.max > .12) erreurs.push('Présentation sans HUD différente du canvas brut');
  return { valide: erreurs.length === 0, erreurs, dimensionsToile: [a.width, a.height], dimensionsPresentation: [b.width, b.height],
    sha256Toile: createHash('sha256').update(toilePng).digest('hex'), sha256Presentation: createHash('sha256').update(presentationPng).digest('hex'),
    octetsToile: toilePng.length, octetsPresentation: presentationPng.length,
    toile, presentation, ecart, seuils: { noir: .97, luminance: .025, ecartMoyenRGB: .015, ecartMaxBlocRGB: .12 },
    methode: 'Moyennes RGB sur 12 × 8 blocs normalisés ; comparaison de présentation, pas jugement visuel ni mesure de cadence.' };
}

// Événements rares du binding CDP, bornés aussi côté Node si le renderer cesse de répondre.
export function collecteurDiagnosticWebGPU() {
  const evenements = []; let omis = 0, invalides = 0;
  return {
    recevoir(message) {
      if (message.method !== 'Runtime.bindingCalled' || message.params?.name !== LIAISON_DIAGNOSTIC_WEBGPU) return;
      try {
        const p = message.params.payload;
        if (typeof p !== 'string' || p.length > 16384) throw new Error('taille');
        const e = JSON.parse(p);
        if (!e || typeof e.type !== 'string' || e.type.length > 64 || !Number.isFinite(e.tempsMs)) throw new Error('forme');
        if (evenements.length >= 256) { evenements.shift(); omis++; }
        evenements.push({ ...e, contexteExecution: message.params.executionContextId ?? null });
      } catch { invalides++; }
    },
    instantane() { return { evenements: structuredClone(evenements), omis, invalides }; }
  };
}
