/* BITUME Mac — la géométrie provient des modules du jeu. Sans dépendance ni contexte graphique.
   node natif/macos/export.cjs <dossier Resources de l’application> */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const racine = path.resolve(__dirname, '../..');
assert(process.argv.length === 3, 'node natif/macos/export.cjs DOSSIER_RESSOURCES');
const dossier = path.resolve(process.argv[2]);
fs.mkdirSync(dossier, {recursive:true});
function publier(nom, donnees) {
  fs.writeFileSync(path.join(dossier, nom), donnees);
}
const lire = nom => fs.readFileSync(path.join(racine, 'src', nom + '.js'), 'utf8');
const contexte = vm.createContext({console, atob, btoa, TextDecoder, TextEncoder});
contexte.window = contexte;
function charger(modules) {
  for (const nom of modules) vm.runInContext(lire(nom), contexte, {filename:nom + '.js'});
}
function flottant(buf, offset, x) {
  assert(Number.isFinite(Math.fround(x)), 'composante invalide');
  buf.writeFloatLE(x, offset);
}
charger(['circuit','couverts','circuit-raccords-data','circuit-raccords','route-des-cimes','marseille','marseille-relief-data']);
const B = contexte.BITUME;
const catalogue = vm.runInContext(lire('jeu').match(/  const CATALOGUE = \[[\s\S]*?\n  \];/)[0] + '\nCATALOGUE', contexte);
assert.equal(catalogue.length, 9);
function exporterPiste(k) {
  // Comme jeu.js, fonction circuit. Les profils complets des reliefs et les tremplins
  // sont appliqués avant de prendre un seul échantillon de l’axe.
  const c = k.troncons ? B.raccords.creer(k) : k.id === 'marseille'
    ? B.marseille.creer(k.graine)
    : B.circuit.creer(k.graine, {theme:k.theme, longueur:k.longueur, nom:k.nom, partition:k.partition});
  B.circuit.adoucirRelief(c, c.croisement ? {garder:[{debut:c.croisement.haut-63, fin:c.croisement.haut+63}]} : undefined);
  if (k.sauts) B.circuit.poserSauts(c, typeof k.sauts === 'number' ? {nombre:k.sauts} : k.sauts);
  assert(c.n > 2 && c.pas > 0 && c.longueur > 0);
  const buffer = Buffer.alloc(4 + 32*c.n);
  const ia = Buffer.alloc(8*c.n);
  buffer.writeUInt32LE(c.n);
  for (let i=0; i<c.n; i++) {
    const s = i*c.pas;
    const {r} = B.circuit.repere(c, s);
    flottant(ia, i*8, c.ligne[i]);
    flottant(ia, i*8+4, c.vitesse[i]);
    // Le dévers inclinant le ruban, la traverse en 3D est plus longue que
    // sa projection sur le plan horizontal. Conserver les deux bords réels.
    const gauche = B.circuit.largeurA(c, s, -1), droite = B.circuit.largeurA(c, s, 1);
    const demiLargeur = (droite + gauche) * .5 / Math.cos(c.devers[i]);
    const centre = B.circuit.point(c, s, (droite - gauche) * .5);
    assert(demiLargeur > 1 && Math.abs(Math.hypot(...r)-1) < 1e-6);
    [...centre, demiLargeur, ...r, s].forEach((x,j)=>flottant(buffer,4+32*i+4*j,x));
  }
  const nom = k.id + '.bin';
  publier(nom, buffer);
  publier(k.id + ".ia", ia);
  console.log(nom, c.n, 'points', c.longueur, 'm', c.ouvert ? 'arrivée à ' + c.arrivee : 'boucle');
  const ligne = [k.id,k.nom,k.theme,c.longueur,c.ouvert ? 1 : 0,c.depart||0,c.ouvert ? c.arrivee : c.longueur];
  if (c.croisement) {
    // Mêmes rangées que les lèvres du maillage dans decor.js.
    const bord = s => Math.round(s/c.pas)*c.pas;
    ligne.push(bord(c.croisement.envol), bord(c.croisement.reception), B.circuit.echantillon(c,c.croisement.bas).y);
  }
  return ligne.join('\t');
}
const index = catalogue.map(exporterPiste);
charger(['moteur/renderer','ferro/vehicle-dynamics','pneus','usure-pneus','chaussee','conduite','course',
  'carene','world/ferro-human','pilote-anatomie','main','cockpit-matieres','poste/aileron-avant-a','poste/derive-avant-a',
  'poste/aileron-arriere-a','poste/roue','poste/train','pneus-lettrage','poste/coque','voiture',
  'poste/cuve','poste/cadrans','poste/volant','poste/gants','poste/retroviseurs','poste/suspension','poste/pneus']);
const creerGants=B.poste.gants.creer;
const ajusterPrise=require('./Prise.cjs');
// Sommets des quatre doigts de la main droite, au pas de 5 µm, relevés
// avant le regroupement des peaux par matière. Le shader desserre le majeur,
// l'annulaire et l'auriculaire pendant le passage de rapport (groupe 5,625
// dans cockpit.bin) ; l'index garde sa forme (5,6875).
const doigtsDroits=new Map();
const pasSommet=p=>p.map(v=>Math.round(v*2e5));
B.poste.gants.creer=(...args)=>{
  const peaux=ajusterPrise(creerGants(...args));
  for (const peau of peaux) {
    if (peau.groupe!=='main-d' || !/-(index|majeur|annulaire|auriculaire)-/.test(peau.nom)) continue;
    const marque=/-index-/.test(peau.nom) ? 5.6875 : 5.625;
    for (const tri of peau.tri) for (const p of tri.slice(0,3)) doigtsDroits.set(pasSommet(p).join(','),marque);
  }
  return peaux;
};
function doigtDroit(p) {
  const [x,y,z]=pasSommet(p);
  for (let a=-1;a<=1;a++) for (let b=-1;b<=1;b++) for (let c=-1;c<=1;c++) {
    const marque=doigtsDroits.get((x+a)+','+(y+b)+','+(z+c));
    if (marque) return marque;
  }
  return 0;
}
charger(['poste-pilotage','ferroview-geometrie']);
const V = B.voiture, R = contexte.FRender;
// Un seul repère pour les embouchures de la carrosserie et les jets Metal.
const pots=require('./Echappements.cjs');
V.ARRIERE_126CK={...V.ARRIERE_126CK,...pots.cotes};
charger(['echappement']);
const echappements = Buffer.alloc(4*16);
const sorties=B.echappement.SORTIES;
assert.equal(sorties.length,4);
sorties.forEach(({x,y,z,r},i)=>{
  [x+B.echappement.RENTREE,y,z,r].forEach((v,j)=>flottant(echappements,i*16+j*4,v));
});
publier('echappements.bin',echappements);
B.ferroviewGeometrie.enregistrerMonoplace(R);
const [couleur,seconde,casque] = B.course.LIVREE_JOUEUR;
const mod = V.modele({couleur,seconde,casque,combinaison:seconde,numero:1,pneus:'slicks'},{peintureSRVB:true});
const pose = {p:[0,0,0],cap:0,v:0,roule:0,braquage:0};
const joueur = [], cockpit = [];
V.poser(mod,pose,joueur,{detail:'complet',rouesDetail:0,contactSol:true});
assert(B.postePilotage.pour(mod));
V.cockpit(mod,pose,cockpit,{poste:true,volant:0,regime:0,rapport:1,passage:1});
pots.monter(B,R,joueur,sorties);
const poste = mod.objetsRendu.poste;
const groupes = new Map(poste.pieces.map(p => [p.objet,p.g.nom]));
const {vertices,indices,ranges} = R.shared.geometry(false);
function groupe(p) {
  const g = groupes.get(p) || '';
  if (p.shape==='bitume-pilote-visiere') return 13;
  if (p.shape==='bitume-pilote-casque') return 14;
  if (g === 'volant' || g.startsWith('main-')) return 5;
  if (g === 'aiguille-tours') return 6;
  // Garder les quinze cabochons distincts de la laque de la carrosserie.
  if (p.shape === 'bitume-feu-stop-lentille') return 7;
  if (g === 'glace-g') return 11;
  if (g === 'glace-d') return 12;
  if (g.startsWith('avant-bras-')) return 10;
  if (/^bitume-(pneu-|jante-|rayons-|moyeu-roue-|bague-pneu-|valve-roue)/.test(p.shape))
    return (p.p[0] > 0 ? 1 : 3) + Number(p.p[2] > 0);
  if (p.mat >= 16 && p.mat < 18 && p.color[0]>.25) {
    if (p.color[1]<.1 && p.color[2]<.1) return 8;
    if (p.color[1]>.40 && p.color[2]>.35) return 9;
  }
  return 0;
}
// Ombre des vrais replis de la combinaison et du gant, dans leur pose de
// repos. Aux coutures, les panneaux du même groupe partagent leur courbure
// même si les sommets dupliqués ont des couleurs différentes.
function patinerPilote(buffer, triangles) {
  const peau = new Map(), lire = i => buffer.readFloatLE(i);
  const cle = i => [lire(i+44), ...[0,4,8].map(a=>Math.round(lire(i+a)*1e5))].join('/');
  for (const t of triangles) {
    for (let i=t; i<t+144; i+=48) {
      const j = i===t+96 ? t : i+48;
      let longueur2=0, pente=0;
      for (let a=0; a<12; a+=4) {
        const d = lire(j+a)-lire(i+a);
        longueur2 += d*d;
        pente += d*(lire(j+a+12)-lire(i+a+12));
      }
      // Écarter les points de fil submillimétriques et les grandes calottes.
      if (longueur2<1e-6 || longueur2>144e-6) continue;
      const courbure = Math.max(-190,Math.min(190,pente/longueur2));
      for (const k of [cle(i),cle(j)]) {
        const q = peau.get(k) || {somme:0,n:0};
        q.somme+=courbure; q.n++;
        peau.set(k,q);
      }
    }
  }
  for (const t of triangles) for (let i=t; i<t+144; i+=48) {
    const q = peau.get(cle(i));
    if (!q) continue;
    const h = q.somme/q.n;
    const gain = 1 + (h<0 ? .43 : .19)*h/(65+Math.abs(h));
    for (let a=i+24; a<i+36; a+=4) flottant(buffer,a,lire(a)*gain);
  }
}
// Repère de la monoplace Metal, en mètres. Replacer l’écran du casque à
// la hauteur de l’œil en cockpit (779 mm). L’avance de 10 mm laisse le
// galbe arrière près de l’appuie-tête sans empiéter sur le volant.
const descente = .876 - .779;
function posture(shape) {
  if (/^bitume-pilote-(casque|bande|joint|attaches|visage|visiere)$/.test(shape))
    return p => { p[0]+=.010; p[1]-=descente; };
  if (shape==='bitume-pilote-cou-robe' || shape==='bitume-pilote-corps-robe') {
    // Raccourcir la nuque et le col. Garder les ancrages du dossier,
    // les épaules, les coudes et les poignets dans leur position de repos.
    const [bas,haut]=shape==='bitume-pilote-cou-robe'?[.560,.730]:[.565,.710];
    return (p,n)=>{
      if (p[1]<=bas) return;
      if (p[1]<haut) n[1]*=(haut-bas)/(haut-bas-descente);
      p[1]-=descente*Math.min(1,(p[1]-bas)/(haut-bas));
    };
  }
  if (shape==='bitume-robe-garniture') {
    // Le liseré de cuir de la maquette flottait devant la tempe droite.
    // L'encastrer dans la partie bombée du coussin, de la base au sommet.
    return (p,n)=>{
      p[0]=.345+.20*(p[0]+.30*(p[1]-.704)-.621);
      p[2]=.0945+.47*(p[2]-.288);
      n[1]-=.30*n[0];
      n[0]/=.20;
      n[2]/=.47;
    };
  }
  if (shape==='bitume-robe-poste' || shape==='bitume-ferroview-accueil-goutte-dedans' || shape==='bitume-robe-jonc') {
    // Creuser la lèvre arrière sous le casque. Le raccord de la coque à
    // x=350 mm reste fixe. Le jonc conserve son diamètre sur le bord.
    const jonc=shape==='bitume-robe-jonc';
    return (p,n)=>{
      const x=p[0],z=Math.abs(p[2]);
      if (x>.49 || x<=.350 || z>=.240) return;
      const u=jonc?1:Math.min(1,(x-.350)/.070);
      const t=Math.min(1,(.240-z)/.162);
      const v=t*t*(3-2*t);
      p[0]-=.056*u*v;
      // Inverse transposée de la déformation locale de la garniture.
      if (u<1) n[0]/=1-.056*v/.070;
      n[2]-=n[0]*Math.sign(p[2])*.056*u*6*t*(1-t)/.162;
    };
  }
  return null;
}
// Groupes 15 à 18, dans l'ordre des quatre roues. La partie fractionnaire
// vaut la moitié du débattement relatif, y compris dans la passe d'ombre.
// Une pièce peut contenir les deux côtés ou même les quatre étriers.
function liaison(shape) {
  // voiture.js et poste/train.js : les tubes droits n'ont que deux bouts,
  // reliés directement par leurs triangles. Les chapes et rotules côté
  // caisse restent fixes, les bagues opposées suivent le porte-moyeu.
  function bras(x,y,z) {
    assert(z<.31 || z>.47, 'Nouvel ancrage à qualifier '+shape);
    return z>.47 ? 1 : 0;
  }
  const arbre = z => (z-.225)/(.640-.225);
  switch (shape) {
    case 'bitume-robe-bras':
    case 'bitume-robe-rotules':
    case 'bitume-suspension-arriere': return bras;
    case 'bitume-robe-fonds':
    case 'bitume-etriers-freins': return () => 1;
    case 'bitume-cardans-arriere': return (x,y,z) => arbre(z);
    case 'bitume-freins-arriere': return (x,y,z) => {
      // train.js range aussi les colliers de soufflet dans ce lot. Leurs
      // deux rayons autour du demi-arbre les distinguent du porte-moyeu.
      const r=Math.hypot(x-V.ROUES[2].x,y-.410);
      if (Math.abs(r-.0155)<1e-6 || Math.abs(r-.019)<1e-6) return arbre(z);
      return bras(x,y,z);
    };
    case 'bitume-amortisseurs-arriere':
    case 'bitume-ressorts-arriere': {
      // Axe commun ressortA → ressortB de voiture.js, dans la robe courte.
      // Projeter les spires sur cet axe pour ne pas onduler avec leur rayon.
      const dx=-.19, dy=V.ROUES[2].r-.135-.36, dz=.20;
      return (x,y,z) => ((x+1.22-V.AVANCE_ROBE)*dx+(y-.36)*dy+(z-.30)*dz)/(dx*dx+dy*dy+dz*dz);
    }
    default: return null;
  }
}
const {abriter}=require('./Abri.cjs');
// Les pièces qui tournent ou se braquent n'abritent ni ne reçoivent rien de la
// caisse : leur place dans la pose de repos ne vaut que pour elle. Une roue,
// solide de révolution, s'abrite elle-même et ombrage l'aile et le ponton.
function abriterVoiture(buffer) {
  const famille=g=>Math.floor(g), roue=g=>g>=1 && g<5, mobile=g=>[5,6,10,11,12].includes(famille(g));
  abriter(buffer,{recoit:g=>!roue(g) && !mobile(g), cache:g=>!mobile(g)});
  for (const id of [1,2,3,4]) abriter(buffer,{recoit:g=>famille(g)===id, cache:g=>famille(g)===id, portee:.3});
}
function exporterVoiture(nom, pieces) {
  const n = pieces.reduce((t,p)=>t + ranges[p.shape].count,0);
  assert(n && n % 3 === 0);
  const buffer = Buffer.alloc(n*48), totaux = {}, pilote = [];
  const plages=[];
  let i=0;
  // La bulle est dessinée après les opaques. Les ombres de contact se font au sol côté Metal.
  pieces.sort((a,b)=>Number(a.alpha!=null)-Number(b.alpha!=null));
  for (const p of pieces) {
    const {offset,count} = ranges[p.shape], debut = offset/4, M = V.euler(...p.r);
    const id = groupe(p), poids = liaison(p.shape);
    const ajuster = nom==='voiture' && posture(p.shape);
    plages.push({shape:p.shape,groupe:groupes.get(p)||'',debut:i,fin:i+count*48});
    if (id===10 || (groupes.get(p)||'').startsWith('main-')) {
      for (let k=0;k<count;k+=3) pilote.push(i+k*48);
    }
    let fixe=false, mobile=false;
    for (let k=debut;k<debut+count;k++) {
      const j = indices[k]*6;
      const pos = V.mul(M,[vertices[j]*p.s[0],vertices[j+1]*p.s[1],vertices[j+2]*p.s[2]]);
      const normale = V.mul(M,[vertices[j+3]/p.s[0],vertices[j+4]/p.s[1],vertices[j+5]/p.s[2]]);
      for (let a=0;a<3;a++) pos[a]+=p.p[a];
      if (ajuster) ajuster(pos,normale);
      const l = Math.hypot(...normale);
      assert(l>0);
      for (let a=0;a<3;a++) {
        flottant(buffer,i+a*4,pos[a]);
        flottant(buffer,i+12+a*4,normale[a]/l);
        flottant(buffer,i+24+a*4,p.color[a]);
      }
      flottant(buffer,i+36,p.alpha??1);
      flottant(buffer,i+40,p.mat);
      let g=id;
      if (poids) {
        const [x,y,z]=pos;
        const t=Math.max(0,Math.min(1,poids(x,y,Math.abs(z))));
        fixe ||= t<1e-5;
        mobile ||= t>1-1e-5;
        g=(x>0?15:17)+Number(z>0)+.5*t;
      }
      flottant(buffer,i+44,g);
      if ((k-debut)%3===0) {
        const famille=Math.floor(g);
        totaux[famille]=(totaux[famille] || 0)+1;
      }
      i+=48;
    }
    if (poids) {
      const solidaire=p.shape==='bitume-robe-fonds'||p.shape==='bitume-etriers-freins';
      assert(mobile && (solidaire ? !fixe : fixe), 'Ancrages incomplets '+p.shape);
    }
  }
  assert.equal(i,buffer.length);
  for (const id of nom==='cockpit' ? [1,2,5,6,10,15,16] : [1,2,3,4,8,9,15,16,17,18]) assert(totaux[id], nom+' sans groupe '+id);
  if (nom==='cockpit') {
    patinerPilote(buffer,pilote);
    ajusterPrise.ombrer(buffer,pilote);
    // Marquage du gant droit, après l'ombrage qui lit le groupe 5 exact.
    // 5,5 pour la main qui quitte la jante au passage de rapport, 5,625
    // pour les trois doigts que le shader desserre, 5,6875 pour l'index. La
    // partie entière reste 5 : volant, gants et doublures gardent leurs
    // matières et leur rotation.
    const mains={'main-g':0,'main-d':0};
    let doigts=0,index=0;
    for (const {groupe:cote,debut,fin} of plages) if (cote in mains) {
      mains[cote]+=(fin-debut)/144;
      for (let j=debut;j<fin;j+=48) {
        assert.equal(buffer.readFloatLE(j+44),5,'Main hors du groupe 5');
        const position=[0,4,8].map(a=>buffer.readFloatLE(j+a));
        assert(cote==='main-d' ? position[2]>.05 : position[2]<-.05,'Main du mauvais côté');
        if (cote!=='main-d') continue;
        const doigt=doigtDroit(position);
        doigts+=doigt>0;index+=doigt===5.6875;
        flottant(buffer,j+44,doigt||5.5);
      }
    }
    assert(mains['main-d']>0 && mains['main-d']===mains['main-g'],'Gants dissymétriques');
    assert(index>0 && index%3===0 && doigts>index && doigts%3===0,'Doigts de la main droite introuvables');
    console.log('gant droit',mains['main-d'],'triangles dont',doigts/3,'de doigts,',index/3,'pour l’index');
    // Le premier sommet de chaque triangle est le pivot du miroir.
    // Les deux passes arrière y projettent chacune leur propre point de vue.
    const centres = [[.295,.5605,-.335],[.295,.557,.3377]];
    for (const id of [11,12]) assert.equal(totaux[id],32);
    for (let debut=0;debut<buffer.length;debut+=144) {
      const id=buffer.readFloatLE(debut+44);
      if (id!==11 && id!==12) continue;
      const pivot=centres[id-11];
      for (let a=0;a<3;a++) assert(Math.abs(buffer.readFloatLE(debut+4*a)-pivot[a])<1e-6);
      for (const j of [0,48,96]) assert(pivot[2]*buffer.readFloatLE(debut+j+8)>0);
    }
    for (const shape of ['bitume-robe-bulle','bitume-robe-jonc-bulle']) {
      const p=pieces.find(e=>e.shape===shape);
      assert(p,'vitrage absent '+shape);
      console.log(shape,ranges[shape].count/3,'triangles, opacité',p.alpha??1);
    }
  }
  if (nom==='voiture') {
    assert.equal(totaux[7],15*8*3,'Cabochons du feu stop incomplets');
    require('./tests/pilote.cjs')(buffer,plages);
    require('./tests/echappements.cjs')(buffer,plages,echappements,B.echappement.RENTREE);
  }
  abriterVoiture(buffer);
  publier(nom+'.bin',buffer);
  console.log(nom,pieces.length,'instances,',n/3,'triangles,',JSON.stringify(totaux));
}
exporterVoiture('voiture',joueur);
exporterVoiture('cockpit',cockpit);
publier('index.txt',index.join('\n')+'\n');
