/* Export de la pose joueur BITUME pour la mire Metal. Aucune dépendance npm. */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process'), { createHash } = require('node:crypto');
assert(process.argv[2], 'node export.cjs REPERTOIRE_OU_ARCHIVE_DES_SOURCES');
const racine = path.resolve(process.argv[2]);
// Dans le ZIP fourni, une seule racine contient src/voiture.js. Lecture sans extraction.
const archive = fs.statSync(racine).isFile();
const unzip = (...args) => execFileSync('/usr/bin/unzip',args,{encoding:'utf8',maxBuffer:32*1024*1024});
let prefixe = '';
if (archive) {
  const voitures = unzip('-Z1',racine).split(/\r?\n/).filter(f => /^(?:[A-Za-z0-9._-]+\/)?src\/voiture\.js$/.test(f));
  assert.equal(voitures.length,1,'Le ZIP doit contenir une seule racine avec src/voiture.js');
  prefixe = voitures[0].slice(0,-'src/voiture.js'.length);
}
const c = vm.createContext({console});
c.window = c;
for (const module of ['moteur/renderer','ferro/vehicle-dynamics','pneus','usure-pneus','chaussee','conduite','course',
  'carene','world/ferro-human','pilote-anatomie','main','cockpit-matieres','poste/aileron-avant-a','poste/derive-avant-a',
  'poste/aileron-arriere-a','poste/roue','poste/train','pneus-lettrage','poste/coque','voiture','ferroview-geometrie']) {
  const fichier = 'src/' + module + '.js';
  const texte = archive ? unzip('-p',racine,prefixe+fichier) : fs.readFileSync(path.join(racine,fichier),'utf8');
  vm.runInContext(texte,c,{filename:fichier});
}
const B = c.BITUME, V = B.voiture, R = c.FRender;
B.ferroviewGeometrie.enregistrerMonoplace(R);
const [couleur,seconde,casque] = B.course.LIVREE_JOUEUR;
const modele = V.modele({couleur,seconde,casque,combinaison:seconde,numero:1,pneus:'slicks'},{peintureSRVB:true});
const pieces = [];
V.poser(modele, {p:[0,0,0],cap:0,v:0,roule:0,braquage:0}, pieces, {detail:'complet',rouesDetail:0});
const {vertices,indices,ranges} = R.shared.geometry(false);
const triangles = pieces.reduce((n,p) => n + ranges[p.shape].count / 3, 0);
console.log(pieces.length,'instances,',triangles,'triangles');
assert.equal(pieces.filter(p => /^bitume-pneu-(av|ar)$/.test(p.shape)).length,4);
for (const nom of ['ferroview-accueil-avant-lames','pilote-casque','main-gant-g','main-gant-d','robe-bulle'])
  assert(pieces.some(p => p.shape === 'bitume-' + nom),nom);
const largeur = 3420, hauteur = 2146;
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const unit = a => { const m = Math.hypot(...a) || 1; return a.map(x => x/m); };
const oeil = [7.6,1.14,3.8], axe = unit(sub([.23,.54,0],oeil));
const droite = unit([-axe[2],0,axe[0]]);
const haut = [-axe[1]*droite[2],axe[0]*droite[2]-axe[2]*droite[0],axe[1]*droite[0]];
const soleil = unit([-.28,.65,.71]), proche = 1, loin = 24;
const buf = Buffer.alloc(triangles*3*32);
let i=0, g=Infinity, d=-Infinity, bas=Infinity, h=-Infinity;
function ecrire(v) { buf.writeFloatLE(v, i); i+=4; }
// D'abord les opaques, puis la bulle et les couches translucides du modèle.
pieces.sort((a,b) => Number(a.alpha!=null)-Number(b.alpha!=null));
for (const p of pieces) {
  const {offset,count} = ranges[p.shape], debut = offset/4, M = V.euler(...p.r);
  const materiau = Math.floor(p.mat), vernis = materiau===16 || materiau===17;
  const metal = materiau===0 || materiau===1, gomme = p.mat===7.25;
  const corps = vernis ? .94 : metal ? .66 : gomme ? .39 : .73;
  const teinte = p.color.map(x => x*corps);
  for (let k=debut;k<debut+count;k++) {
    const j = indices[k]*6;
    const P = V.mul(M,[vertices[j]*p.s[0],vertices[j+1]*p.s[1],vertices[j+2]*p.s[2]]);
    for (let a=0;a<3;a++) P[a]+=p.p[a];
    const N = unit(V.mul(M,[vertices[j+3]/p.s[0],vertices[j+4]/p.s[1],vertices[j+5]/p.s[2]]));
    const rel = sub(P,oeil), w = dot(rel,axe), x = dot(rel,droite), y = dot(rel,haut);
    assert(w>proche && w<loin);
    g=Math.min(g,x/w); d=Math.max(d,x/w); bas=Math.min(bas,y/w); h=Math.max(h,y/w);
    ecrire(x); ecrire(y); ecrire((w-proche)*loin/(loin-proche)); ecrire(w);
    const VU = unit(sub(oeil,P)), demi = unit([soleil[0]+VU[0],soleil[1]+VU[1],soleil[2]+VU[2]]);
    const soleilDirect = Math.max(0,dot(N,soleil)), ciel = Math.max(0,.5+.5*N[1]);
    const fresnel = (1-Math.min(1,Math.abs(dot(VU,N))))**4;
    const reflet = Math.max(0,dot(N,demi))**(vernis?135:metal?58:21);
    const lustre = (vernis?1.9:metal?1.18:gomme?.045:.09)*reflet
      + (vernis ? .40 : metal ? .26 : gomme ? .058 : .06)*fresnel*ciel;
    const ao = .45+.55*Math.min(1,Math.max(0,P[1]*4));
    const amb = (.26+.51*ciel)*ao, direct = 1.80*soleilDirect*ao;
    ecrire(teinte[0]*(amb+direct)+lustre);
    ecrire(teinte[1]*(amb*.98+direct*.80)+lustre*.92);
    ecrire(teinte[2]*(amb*1.04+direct*.56)+lustre*.79);
    ecrire(p.alpha ?? 1);
  }
}
assert.equal(i,buf.length);
const s = Math.min(1.70/(d-g),1.35*hauteur/largeur/(h-bas));
for (let j=0;j<i;j+=32) {
  const w = buf.readFloatLE(j+12);
  buf.writeFloatLE((buf.readFloatLE(j)-w*(g+d)/2)*s,j);
  buf.writeFloatLE((buf.readFloatLE(j+4)-w*(bas+h)/2)*s*largeur/hauteur-.07*w,j+4);
  for (let k=0;k<32;k+=4) assert(Number.isFinite(buf.readFloatLE(j+k)));
}
console.log('Emprise px', [largeur*(.5-s*(d-g)/4),hauteur*.535-largeur*s*(h-bas)/4,
  largeur*(.5+s*(d-g)/4),hauteur*.535+largeur*s*(h-bas)/4].map(Math.round));
const sortie = path.join(__dirname,'triangles.bin');
if (!fs.existsSync(sortie) || !fs.readFileSync(sortie).equals(buf)) fs.writeFileSync(sortie,buf);
console.log('triangles.bin',buf.length,'octets, SHA-256',createHash('sha256').update(buf).digest('hex'));
