#!/usr/bin/env node
// Preuves C1 lisibles par API : PNG/JSON intacts, images de films sans redimensionnement.
// Ne modifie aucune branche existante. Le token n'est lu que dans l'environnement.
// Usage : node tools/qualification/publier-preuves-ciel.mjs --source DOSSIER --lot LOT [--dry-run]
import { readFileSync, writeFileSync, readdirSync, lstatSync, mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const RESERVED = new Set(['INDEX-PREUVES.json', 'PUBLICATION-PREUVES.json', 'preuves-video']);
const MAX_FILE = 32 * 1024 * 1024, MAX_TOTAL = 512 * 1024 * 1024, MAX_FILES = 512;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const blobSha = bytes => createHash('sha1').update(Buffer.from('blob ' + bytes.length + '\0')).update(bytes).digest('hex');
function options(args) {
  const o = { dryRun: false };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dry-run' && !o.dryRun) { o.dryRun = true; continue; }
    const key = args[i] === '--source' ? 'source' : args[i] === '--lot' ? 'lot' : null;
    if (!key || o[key] !== undefined || !args[i + 1] || args[i + 1].startsWith('--')) throw Error('Option inconnue ou incomplete');
    o[key] = args[++i];
  }
  if (!o.source || !/^[a-z0-9][a-z0-9_-]{0,59}$/.test(o.lot || '')) throw Error('--source et --lot simple requis');
  o.source = path.resolve(o.source);
  return o;
}
function contexte(env) {
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_REPOSITORY !== 'M4D135/bitume' ||
      !/^\d+$/.test(env.GITHUB_RUN_ID || '') || !/^\d+$/.test(env.GITHUB_RUN_ATTEMPT || '') ||
      !/^[a-zA-Z0-9_-]{1,80}$/.test(env.GITHUB_JOB || '') || !/^[a-f0-9]{40}$/.test(env.GITHUB_SHA || ''))
    throw Error('Contexte GitHub Actions BITUME incomplet');
  return { repository: env.GITHUB_REPOSITORY, runId: env.GITHUB_RUN_ID, runAttempt: env.GITHUB_RUN_ATTEMPT,
    job: env.GITHUB_JOB, sourceCommit: env.GITHUB_SHA, workflow: env.GITHUB_WORKFLOW || null,
    runUrl: 'https://github.com/' + env.GITHUB_REPOSITORY + '/actions/runs/' + env.GITHUB_RUN_ID };
}
function parcourir(root, rel = '') {
  const result = [];
  for (const entry of readdirSync(path.join(root, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!rel && RESERVED.has(entry.name)) continue;
    if (entry.name.startsWith('.')) continue;
    const p = rel ? rel + '/' + entry.name : entry.name, st = lstatSync(path.join(root, p));
    if (st.isSymbolicLink()) throw Error('Lien symbolique refuse : ' + p);
    if (st.isDirectory()) result.push(...parcourir(root, p));
    else if (st.isFile() && /\.(json|png|webm)$/i.test(entry.name)) result.push(p);
  }
  return result;
}
function dimensions(bytes) {
  if (bytes.length < 24 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || bytes.toString('ascii', 12, 16) !== 'IHDR')
    throw Error('Signature PNG invalide');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}
function indicesFrames(n) {
  if (!Number.isSafeInteger(n) || n < 1) throw Error('Film sans image decodee');
  return [...new Set([0, Math.round((n - 1) / 3), Math.round(2 * (n - 1) / 3), n - 1])];
}
function commande(programme, args) {
  const env = { ...process.env }; delete env.GITHUB_TOKEN; delete env.GH_TOKEN;
  const r = spawnSync(programme, args, { encoding: 'utf8', env, maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'] });
  // Ne jamais imprimer l'environnement, les arguments ni le stderr du sous-processus.
  if (r.error || r.status !== 0) throw Error(programme + ' a echoue (statut ' + r.status + ')');
  return r;
}
function extraireFilms(root, files) {
  const videos = files.filter(p => /\.webm$/i.test(p)), frames = [], index = [];
  if (!videos.length) return { frames, index, versions: null };
  let versions = null, decodeurError = null;
  try { versions = Object.fromEntries(['ffmpeg', 'ffprobe'].map(p => [p, commande(p, ['-version']).stdout.split('\n')[0]])); }
  catch (e) { decodeurError = e.message; }
  const output = path.join(root, 'preuves-video');
  if (lstatSync(root).isSymbolicLink()) throw Error('Source symbolique refusee');
  try { if (lstatSync(output).isSymbolicLink()) throw Error('Sortie video symbolique refusee'); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  rmSync(output, { recursive: true, force: true }); mkdirSync(output);
  for (const rel of videos) {
    const video = path.join(root, rel), bytes = readFileSync(video);
    try {
    if (decodeurError) throw Error(decodeurError);
    const probe = JSON.parse(commande('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_frames',
      '-show_streams', '-show_entries',
      'stream=index,codec_name,width,height,pix_fmt,time_base:frame=pts,pts_time,best_effort_timestamp,best_effort_timestamp_time,pkt_duration_time,width,height',
      '-of', 'json', video]).stdout);
    const sourceFrames = probe.frames || [], wanted = indicesFrames(sourceFrames.length), stream = probe.streams?.[0];
    if (!stream?.time_base || !(stream.width > 0) || !(stream.height > 0)) throw Error('Metadonnees video incompletes : ' + rel);
    const key = sha256(Buffer.from(rel)).slice(0, 16), target = path.join(output, key);
    mkdirSync(target);
    const filter = 'select=' + wanted.map(n => 'eq(n\\,' + n + ')').join('+') + ',showinfo';
    const decoded = commande('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'info', '-copyts', '-i', video,
      '-map', '0:v:0', '-vf', filter, '-fps_mode', 'passthrough', '-frames:v', String(wanted.length),
      '-c:v', 'png', '-start_number', '0', path.join(target, 'frame-%02d.png')]);
    const pts = [...decoded.stderr.matchAll(/\bn:\s*(\d+)\s+pts:\s*(-?\d+)\s+pts_time:\s*([^\s]+)/g)];
    const pngs = readdirSync(target).filter(p => p.endsWith('.png')).sort();
    if (pngs.length !== wanted.length || pts.length !== wanted.length) throw Error('Nombre de frames extrait incoherent : ' + rel);
    const selected = wanted.map((n, i) => {
      const f = sourceFrames[n], expectedPts = f.pts ?? f.best_effort_timestamp, fRel = 'preuves-video/' + key + '/' + pngs[i];
      if (expectedPts === undefined || String(expectedPts) !== pts[i][2]) throw Error('PTS extrait different de la source : ' + rel);
      const png = readFileSync(path.join(root, fRel)), size = dimensions(png);
      if (size[0] !== f.width || size[1] !== f.height) throw Error('Frame redimensionnee : ' + rel);
      return { file: fRel, sourceFrameIndex: n, sourcePTS: String(expectedPts),
        ptsTime: f.pts_time ?? f.best_effort_timestamp_time, ffmpegPTS: pts[i][2], ffmpegPTSTime: pts[i][3],
        duration: f.pkt_duration_time ?? null, dimensions: size, sha256: sha256(png) };
    });
    frames.push(...selected.map(f => f.file));
    index.push({ file: rel, bytes: bytes.length, sha256: sha256(bytes), stream, decodedFrames: sourceFrames.length, selected });
    } catch (error) { index.push({ file: rel, bytes: bytes.length, sha256: sha256(bytes), errorExtraction: error.message }); }
  }
  return { frames, index, versions };
}
function fichier(root, rel) {
  const file = path.join(root, rel), st = lstatSync(file);
  if (!st.isFile() || st.isSymbolicLink() || st.size > MAX_FILE) throw Error('Fichier refuse ou trop grand : ' + rel);
  const bytes = readFileSync(file);
  if (/\.json$/i.test(rel)) JSON.parse(bytes.toString('utf8'));
  return { path: rel, bytes: bytes.length, sha256: sha256(bytes), gitBlobSha: blobSha(bytes),
    ...(rel.endsWith('.png') ? { mime: 'image/png', dimensions: dimensions(bytes) } : { mime: 'application/json' }) };
}
async function main() {
  const o = options(process.argv.slice(2)), ctx = contexte(process.env), token = process.env.GITHUB_TOKEN;
  const branch = 'preuves-ciel/run-' + ctx.runId + '-a' + ctx.runAttempt + '/' + ctx.job + '-' + o.lot;
  if (!o.dryRun && !token) throw Error('GITHUB_TOKEN absent');
  if (!lstatSync(o.source).isDirectory() || lstatSync(o.source).isSymbolicLink()) throw Error('Dossier source regulier requis');
  async function api(method, route, body, absent = false) {
    const response = await fetch('https://api.github.com/repos/M4D135/bitume' + route, {
      method, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token,
        'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(60000) });
    if (absent && response.status === 404) return null;
    if (!response.ok) throw Error('GitHub ' + method + ' ' + route + ' : HTTP ' + response.status);
    return await response.json();
  }
  // Branche unique et immuable : une collision exige un autre lot ou une nouvelle tentative.
  if (!o.dryRun && await api('GET', '/git/ref/heads/' + branch, undefined, true)) throw Error('Branche de preuves deja presente : ' + branch);
  const sourceFiles = parcourir(o.source), films = extraireFilms(o.source, sourceFiles);
  const paths = [...sourceFiles.filter(p => !/\.webm$/i.test(p)), ...films.frames].sort();
  if (paths.length > MAX_FILES) throw Error('Nombre de fichiers invalide');
  const files = paths.map(p => fichier(o.source, p));
  if (files.reduce((sum, f) => sum + f.bytes, 0) > MAX_TOTAL) throw Error('Volume de preuves trop grand');
  const manifest = { format: 'bitume-ciel-preuves-api-v1', date: new Date().toISOString(), ...ctx, lot: o.lot, branch,
    files, videos: films.index, decodeurs: films.versions,
    limites: ['Transport de preuves ; aucun verdict de qualification ajoute aux rapports bruts.',
      'PNG de capture intacts ; images des films decodees sans redimensionnement, indices et PTS conserves.',
      'Les WebM complets restent dans les artefacts du job ; aucun FPS deduit des captures fixes.',
      'Les images extraites ne remplacent pas la lecture continue du film pour juger un scintillement.'] };
  writeFileSync(path.join(o.source, 'INDEX-PREUVES.json'), JSON.stringify(manifest, null, 2) + '\n');
  const index = fichier(o.source, 'INDEX-PREUVES.json');
  if (o.dryRun) { console.log(JSON.stringify({ dryRun: true, branch, files: files.length, videos: films.index.length, indexSHA256: index.sha256 })); return; }
  const pending = new Map(), all = [...files, index], entries = new Array(all.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const i = next++; if (i >= all.length) return;
      const f = all[i];
      if (!pending.has(f.gitBlobSha)) pending.set(f.gitBlobSha, (async () => {
        const bytes = readFileSync(path.join(o.source, f.path));
        if (sha256(bytes) !== f.sha256) throw Error('Preuve modifiee pendant publication : ' + f.path);
        const made = await api('POST', '/git/blobs', { content: bytes.toString('base64'), encoding: 'base64' });
        if (made.sha !== f.gitBlobSha) throw Error('SHA de blob inattendu : ' + f.path);
        return made.sha;
      })());
      entries[i] = { path: f.path, mode: '100644', type: 'blob', sha: await pending.get(f.gitBlobSha) };
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, all.length) }, worker));
  const tree = await api('POST', '/git/trees', { tree: entries });
  const commit = await api('POST', '/git/commits', { message: 'Preuves C1 ' + ctx.runId + '/' + ctx.job + '/' + o.lot,
    tree: tree.sha, parents: [] });
  await api('POST', '/git/refs', { ref: 'refs/heads/' + branch, sha: commit.sha });
  const ref = await api('GET', '/git/ref/heads/' + branch);
  if (ref.object?.sha !== commit.sha) throw Error('Reference distante inattendue');
  const receipt = { format: 'bitume-ciel-publication-api-v1', ...ctx, branch, commit: commit.sha, tree: tree.sha,
    indexBlob: index.gitBlobSha, indexSHA256: index.sha256, files: files.length, videos: films.index.length,
    url: 'https://github.com/' + ctx.repository + '/tree/' + commit.sha };
  writeFileSync(path.join(o.source, 'PUBLICATION-PREUVES.json'), JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify(receipt));
  if (films.index.some(v => v.errorExtraction)) { console.error('Preuves publiees ; extraction video incomplete, voir INDEX-PREUVES.json.'); process.exitCode = 1; }
}
await main().catch(error => { console.error(error.message); process.exitCode = 1; });
