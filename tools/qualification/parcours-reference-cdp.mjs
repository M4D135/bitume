// DevTools par les deux tubes hérités de Chrome : aucun port ni service d'écoute.
import { spawn } from 'node:child_process';

/** Client du protocole JSON délimité par NUL utilisé par --remote-debugging-pipe. */
export function clientPipe(lecture, ecriture, { attendre = 60000, evenement = () => {}, maximum = 64 * 1024 * 1024 } = {}) {
  if (!Number.isFinite(attendre) || attendre <= 0) throw new Error('Délai DevTools invalide');
  const demandes = new Map();
  let prochain = 0, tampon = Buffer.alloc(0), fermeture = null;
  function fermer(erreur = new Error('Tube DevTools fermé')) {
    if (fermeture) return;
    fermeture = erreur;
    for (const d of demandes.values()) { clearTimeout(d.minuteur); d.rejeter(erreur); }
    demandes.clear(); tampon = Buffer.alloc(0);
  }
  function recevoir(morceau) {
    if (fermeture) return;
    tampon = Buffer.concat([tampon, Buffer.from(morceau)]);
    if (tampon.length > maximum) { fermer(new Error('Message DevTools trop grand')); return; }
    let fin;
    while ((fin = tampon.indexOf(0)) >= 0) {
      const octets = tampon.subarray(0, fin); tampon = tampon.subarray(fin + 1);
      if (!octets.length) continue;
      let m;
      try { m = JSON.parse(octets.toString('utf8')); }
      catch { fermer(new Error('Message DevTools invalide')); return; }
      const d = demandes.get(m.id);
      if (d) {
        demandes.delete(m.id); clearTimeout(d.minuteur);
        if (m.error) d.rejeter(new Error(m.error.message || 'Erreur DevTools'));
        else d.resoudre(m.result);
      } else if (m.method) evenement(m);
    }
  }
  lecture.on('data', recevoir);
  lecture.on('end', () => fermer());
  lecture.on('error', fermer);
  ecriture.on('error', fermer);
  function envoyer(method, params = {}, sessionId, delai = attendre) {
    if (fermeture) return Promise.reject(fermeture);
    if (!Number.isFinite(delai) || delai <= 0) return Promise.reject(new Error('Délai DevTools invalide'));
    return new Promise((resoudre, rejeter) => {
      const id = ++prochain;
      const minuteur = setTimeout(() => { demandes.delete(id); rejeter(new Error('DevTools expiré : ' + method)); }, delai);
      demandes.set(id, { resoudre, rejeter, minuteur });
      try {
        ecriture.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0', erreur => {
          if (!erreur) return;
          const d = demandes.get(id);
          if (d) { demandes.delete(id); clearTimeout(d.minuteur); d.rejeter(erreur); }
        });
      } catch (e) { demandes.delete(id); clearTimeout(minuteur); rejeter(e); }
    });
  }
  return { envoyer, fermer, get enAttente() { return demandes.size; } };
}

export async function ouvrirChromePipe({ chrome, argumentsChrome = [], attendre = 60000, evenement = () => {} }) {
  if (argumentsChrome.some(a => /^--remote-debugging-(port|pipe)(=|$)/.test(a)))
    throw new Error('Le transport DevTools est exclusivement un tube, sans port');
  const navigateur = spawn(chrome, [...argumentsChrome, '--remote-debugging-pipe', 'about:blank'], {
    // Chrome lit fd3 et écrit fd4. stdin/stdout ne transportent aucune commande.
    stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], detached: process.platform !== 'win32'
  });
  let stderr = '', sorti = false, ferme = false, sessionId;
  const client = clientPipe(navigateur.stdio[4], navigateur.stdio[3], {
    attendre, evenement: m => { if (!sessionId || !m.sessionId || m.sessionId === sessionId) evenement(m); }
  });
  navigateur.stderr.on('data', d => { stderr = (stderr + d.toString()).slice(-8000); });
  navigateur.on('error', e => client.fermer(new Error('Chrome non lancé : ' + e.message)));
  navigateur.on('exit', (code, signal) => {
    sorti = true;
    client.fermer(new Error('Chrome arrêté (' + (signal || code) + ')' + (stderr ? ' : ' + stderr : '')));
  });
  async function fermer() {
    if (ferme) return;
    ferme = true;
    // Arrêter aussi les enfants renderer/GPU de ce navigateur, jamais les autres Chrome du poste.
    try { if (!sorti) await client.envoyer('Browser.close', {}, undefined, 1500); } catch { /* peut fermer avant sa réponse */ }
    // EOF réveille aussi un navigateur bloqué en lecture du tube après Browser.close.
    navigateur.stdio[3]?.end();
    if (!sorti) await new Promise(r => { const t = setTimeout(r, 300); navigateur.once('exit', () => { clearTimeout(t); r(); }); });
    try { if (process.platform !== 'win32' && navigateur.pid) process.kill(-navigateur.pid, 'SIGKILL'); else if (!sorti) navigateur.kill('SIGKILL'); }
    catch { /* groupe déjà arrêté */ }
    if (!sorti) await new Promise(r => { const t = setTimeout(r, 1000); navigateur.once('exit', () => { clearTimeout(t); r(); }); });
    client.fermer();
  }
  try {
    const cibles = await client.envoyer('Target.getTargets');
    const cible = cibles.targetInfos.find(t => t.type === 'page');
    const targetId = cible?.targetId || (await client.envoyer('Target.createTarget', { url: 'about:blank' })).targetId;
    sessionId = (await client.envoyer('Target.attachToTarget', { targetId, flatten: true })).sessionId;
    const envoyer = (method, params = {}, delai = attendre) => client.envoyer(method, params, sessionId, delai);
    const evaluer = async (expression, delai = attendre) => {
      const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, delai);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result?.value;
    };
    return { navigateur, envoyer, evaluer, fermer, get stderr() { return stderr; }, transport: 'pipe' };
  } catch (e) {
    await fermer();
    const erreur = new Error(e.message + (stderr && !e.message.includes(stderr) ? '\nChrome : ' + stderr : ''), { cause: e });
    erreur.stderrChrome = stderr;
    throw erreur;
  }
}
