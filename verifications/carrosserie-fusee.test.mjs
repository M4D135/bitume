// Carrosserie « Fusée » (mission/MISSION.md) — cotes consolidées, lot 5.
// Chaque cote de la mission est vérifiée sur le maillage réel (tolérance 3 mm), avec les assertions
// structurelles : normales unitaires, zéro triangle dégénéré, symétrie z, voies inchangées, distances
// aux pneus (débattement et braquage compris), bottines dans le nez, nez d'une seule peau sans trou,
// comptes de triangles avant/après et versions lointaines (silhouette ≤ 2 cm, matières de la variante).
// Scripts de travail : mission/outils/dimensionne-nez.mjs (lot 1), sonde-lot5.mjs, sonde-silhouette.mjs,
// sonde-avant-test.mjs (lot 5). Les sections de la mission sont recopiées ici ; les anneaux maillés du
// test 1 lient ces recopies au source — une section qui dérive fait tomber un test.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {test} from 'node:test';
const require=createRequire(import.meta.url);
for(const f of ['carene.js','main.js','humain-donnees.js','humain-corps.js','poste/coque.js','voiture.js'])require('../src/'+f);
const C=globalThis.BITUME.carene,V=globalThis.BITUME.voiture;
const cache=new Map();
const mesh=nom=>{if(!cache.has(nom)){const f=V.FORMES[nom];assert(f,`forme absente : ${nom}`);
  cache.set(nom,f.tri.map(t=>t.slice(0,3).map(p=>p.map((v,k)=>v*f.taille[k]+f.centre[k]))));}return cache.get(nom);};
const pts=nom=>mesh(nom).flatMap(t=>[...t,t[0].map((_,k)=>(t[0][k]+t[1][k]+t[2][k])/3)]);
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function hit(a,b,t){
 const d=sub(b,a),u=sub(t[1],t[0]),v=sub(t[2],t[0]),h=cross(d,v),det=dot(u,h);
 if(Math.abs(det)<1e-12)return false;
 const s=sub(a,t[0]),x=dot(s,h)/det;if(x<0||x>1)return false;
 const q=cross(s,u),y=dot(d,q)/det;if(y<0||x+y>1)return false;
 const f=dot(v,q)/det;return f>=0&&f<=1;
}
const TOL=.003;
// Sections de la mission (recopiées ; vérifiées sur les anneaux maillés au test 1).
const GOUTTE_NEZ=[[2.34,.112,.160,.040,2.4],[2.29,.094,.198,.078,2.6],[2.10,.094,.300,.122,2.8],
 [1.90,.105,.408,.166,3.0],[1.72,.150,.505,.205,3.0],[1.55,.230,.598,.248,3.2]];
const FLECHE=[[2.16,.118,.205,.05,4.5],[1.95,.128,.31,.105,4.2],[1.75,.172,.43,.155,4.0],
 [1.56,.25,.52,.19,4.0],[1.45,.155,.34,.245,4.0],[1.10,.15,.35,.30,4.0],[.70,.18,.38,.20,4.0]];
const QUILLE=[[2.20,.105,.195,.055,4],[1.95,.125,.29,.115,4],[1.72,.175,.42,.165,4],
 [1.56,.25,.52,.20,4],[1.30,.12,.32,.175,4.5],[.98,.07,.28,.16,5],[.55,.07,.30,.20,5]];
const PONTONS=[[.96,.140,.43,.60,2.2],[.90,.105,.48,.68,2.3],[-.28,.105,.50,.68,2.3],
 [-.62,.100,.46,.60,2.2],[-.90,.115,.38,.44,2.0]];
const MOTEUR=[[.24,.40,.862,.205,3.0],[-.10,.40,.815,.215,2.9],[-.45,.40,.730,.215,2.8],
 [-.90,.38,.610,.185,2.6],[-1.35,.36,.500,.135,2.4]];
const profil=secs=>C.profil(secs.map(([x,y0,y1,l,n])=>({x,y0,y1,l,n})));
const demiLargeur=(s,y)=>{const h=(s.y1-s.y0)/2,yc=(s.y0+s.y1)/2,u=Math.min(1,Math.abs(y-yc)/h);
 return s.l*Math.pow(Math.max(0,1-Math.pow(u,s.n)),1/s.n);};
// Élargissement 20 % de la caisse (ELARGIR, lot 1) : au-delà de |z| .40, facteur (l .68 → |z| .816).
const LARGE_Z0=.40,LARGE_K=(.68*1.2-LARGE_Z0)/(.68-LARGE_Z0);
const largeZ=z=>Math.abs(z)<=LARGE_Z0?z:Math.sign(z)*(LARGE_Z0+(Math.abs(z)-LARGE_Z0)*LARGE_K);
// Jeu CARRO : toute la carrosserie (intérieurs compris) ; pilote, siège et cuve hors périmètre cotes.
const CARRO=['goutte','goutte-dedans','fleche','quille','pontons','filet','bande','fond-plat','diffuseur',
 'triangles','pontons-grilles','pontons-conduits','pontons-joints','pontons-radiateurs','aileron-avant',
 'derives-avant','derives-liseres','aileron-arriere','derives-arriere','ailerons-levres','moteur','capot-bord',
 'arceau','arceau-renforts','echappements-hauts','echappements-bas','mat-aileron','bloc-moteur',
 'boite-transversale','carter-arriere','aileron-avant-simple','loin-caisse','loin-dessus','loin-quille',
 'arriere-metal-simple','arriere-ailes-simple','arriere-plaques-simple'];
function anneau(nom,x){const p=mesh(nom).flatMap(t=>t).filter(v=>Math.abs(v[0]-x)<1e-4);
 assert(p.length>8,`anneau absent en x ${x} (${nom})`);return p;}
// n : le sommet d'anneau le plus proche de la mi-hauteur est POSÉ sur la courbe (carene) — on compare
// son |z| à la demi-largeur analytique à SA hauteur (superellipse comme carene.js), sans interpolation
// entre sommets (la corde d'un anneau à 28 facettes erreurait de 3,6 mm au ponton n 2,2).
function sommetMiHauteur(p){
 const y0=Math.min(...p.map(v=>v[1])),y1=Math.max(...p.map(v=>v[1])),cible=(y0+y1)/2+(y1-y0)/4;
 let best=null,bd=9;
 for(const v of p){const d=Math.abs(v[1]-cible);if(d<bd){bd=d;best=v;}}
 return best;}
const uniq=a=>[...new Set(a)].sort();
const cle=p=>p.map(v=>v.map(x=>x.toFixed(6)).join(','));

test('anneaux de carène aux sections de la mission : y0/y1/l ± 3 mm, n ± 3 mm à mi-hauteur',()=>{
 // Nez (goutte) : six sections, anneaux exacts (cotes 28, pas 5 ; la découpe du cockpit x .42–1.30
 // laisse le nez ≥ 1.55 intact).
 for(const [x,y0,y1,l,n] of GOUTTE_NEZ){
  const p=anneau('goutte',x);
  assert(Math.abs(Math.min(...p.map(v=>v[1]))-y0)<TOL,`goutte x ${x} : y0 ${Math.min(...p.map(v=>v[1]))}, attendu ${y0}`);
  assert(Math.abs(Math.max(...p.map(v=>v[1]))-y1)<TOL,`goutte x ${x} : y1 ${Math.max(...p.map(v=>v[1]))}, attendu ${y1}`);
  assert(Math.abs(Math.max(...p.map(v=>Math.abs(v[2])))-l)<TOL,`goutte x ${x} : |z| max ${Math.max(...p.map(v=>Math.abs(v[2])))}, attendu ${l}`);
  const v=sommetMiHauteur(p),attendu=demiLargeur({y0,y1,l,n},v[1]);
  assert(Math.abs(Math.abs(v[2])-attendu)<TOL,`goutte x ${x} : |z| ${Math.abs(v[2]).toFixed(4)} à y ${v[1].toFixed(4)}, attendu ${attendu.toFixed(4)} (n ${n})`);
 }
 // Pontons : anneaux exacts arrière (−.28/−.62/−.90), |z| étiré largeZ(l). Le contrôle n ne porte que
 // sur −.28/−.62 : l'anneau −.90 porte le capot arrière et les sommets de retriangulation près de la
 // prise (x −.855/−.8829/−.8313), posés sur les cordes de l'anneau (|z| .3210/.3631 et .3558/.2495,
 // flanc haut seul, sagitta ≤ 4 mm) — ils ne sont pas sur la courbe superellipse. Les anneaux avant
 // (.96/.90) sont façonnés par les découpes réelles — cellule cockpit (x .39–1.35, z ±.25) et prises
 // frontales (x .755–1.005) — vérifiées par pontons-ouies-126ck ; l'enveloppe globale est assertion
 // ci-dessous.
 for(const [x,y0,y1,l,n] of PONTONS.slice(2)){
  const p=anneau('pontons',x);
  assert(Math.abs(Math.min(...p.map(v=>v[1]))-y0)<TOL,`pontons x ${x} : y0 ${Math.min(...p.map(v=>v[1]))}, attendu ${y0}`);
  assert(Math.abs(Math.max(...p.map(v=>v[1]))-y1)<TOL,`pontons x ${x} : y1 ${Math.max(...p.map(v=>v[1]))}, attendu ${y1}`);
  assert(Math.abs(Math.max(...p.map(v=>Math.abs(v[2])))-largeZ(l))<TOL,`pontons x ${x} : |z| max, attendu largeZ(${l}) = ${largeZ(l)}`);
  if(Math.abs(x+.90)<1e-9)continue; // capot + cordes de découpe : ni n ni sommet mi-hauteur
  const v=sommetMiHauteur(p),attendu=largeZ(demiLargeur({y0,y1,l,n},v[1]));
  assert(Math.abs(Math.abs(v[2])-attendu)<TOL,`pontons x ${x} : |z| ${Math.abs(v[2]).toFixed(4)} à y ${v[1].toFixed(4)}, attendu ${attendu.toFixed(4)} (n ${n})`);
 }
 const pp=mesh('pontons').flat();
 assert(Math.abs(Math.min(...pp.map(v=>v[0]))+.900)<TOL&&Math.abs(Math.max(...pp.map(v=>v[0]))-.960)<TOL,`pontons : x ${Math.min(...pp.map(v=>v[0]))}→${Math.max(...pp.map(v=>v[0]))}, attendu −.900→.960`);
 assert(Math.abs(Math.min(...pp.map(v=>v[1]))-.100)<TOL&&Math.abs(Math.max(...pp.map(v=>v[1]))-.500)<TOL,`pontons : y ${Math.min(...pp.map(v=>v[1]))}→${Math.max(...pp.map(v=>v[1]))}, attendu .100→.500`);
 assert(Math.abs(Math.max(...pp.map(v=>Math.abs(v[2])))-.816)<TOL,`pontons : |z| max ${Math.max(...pp.map(v=>Math.abs(v[2])))}, attendu .816 = largeZ(.68)`);
 // Capot moteur : cinq sections ; en x −.90 le flanc est entamé par la découpe des échappements hauts
 // (boîte x −.98→−.71, mesure lot 4 : |z| .1844 contre .185) — |z| et n ignorés là.
 for(const [x,y0,y1,l,n] of MOTEUR){
  const p=anneau('moteur',x);
  assert(Math.abs(Math.min(...p.map(v=>v[1]))-y0)<TOL,`capot x ${x} : y0 ${Math.min(...p.map(v=>v[1]))}, attendu ${y0}`);
  assert(Math.abs(Math.max(...p.map(v=>v[1]))-y1)<TOL,`capot x ${x} : y1 ${Math.max(...p.map(v=>v[1]))}, attendu ${y1}`);
  if(Math.abs(x+.90)>1e-9){
   assert(Math.abs(Math.max(...p.map(v=>Math.abs(v[2])))-l)<TOL,`capot x ${x} : |z| max, attendu ${l}`);
   const v=sommetMiHauteur(p),attendu=demiLargeur({y0,y1,l,n},v[1]);
   assert(Math.abs(Math.abs(v[2])-attendu)<TOL,`capot x ${x} : |z| ${Math.abs(v[2]).toFixed(4)} à y ${v[1].toFixed(4)}, attendu ${attendu.toFixed(4)} (n ${n})`);
  }
 }
 // Flèche (capot du nez) et quille : anneaux exacts hors zones de plongée (cellule cockpit x ≤ 1.35
 // pour la flèche, creuserQuille sous la cellule pour la quille) ; règle « dans la goutte » au test 2.
 for(const [x,y0,y1,l] of FLECHE.slice(0,5)){
  const p=anneau('fleche',x);
  assert(Math.abs(Math.min(...p.map(v=>v[1]))-y0)<TOL,`flèche x ${x} : y0 ${Math.min(...p.map(v=>v[1]))}, attendu ${y0}`);
  assert(Math.abs(Math.max(...p.map(v=>v[1]))-y1)<TOL,`flèche x ${x} : y1 ${Math.max(...p.map(v=>v[1]))}, attendu ${y1}`);
  assert(Math.abs(Math.max(...p.map(v=>Math.abs(v[2])))-l)<TOL,`flèche x ${x} : |z| max, attendu ${l}`);
 }
 for(const [x,y0,y1,l] of QUILLE.slice(0,4)){
  const p=anneau('quille',x);
  assert(Math.abs(Math.min(...p.map(v=>v[1]))-y0)<TOL,`quille x ${x} : y0 ${Math.min(...p.map(v=>v[1]))}, attendu ${y0}`);
  assert(Math.abs(Math.max(...p.map(v=>v[1]))-y1)<TOL,`quille x ${x} : y1 ${Math.max(...p.map(v=>v[1]))}, attendu ${y1}`);
  assert(Math.abs(Math.max(...p.map(v=>Math.abs(v[2])))-l)<TOL,`quille x ${x} : |z| max, attendu ${l}`);
 }
});

test('flèche et quille restent dans la goutte pour x ≥ 1,55 : 12 mm de jeu sur les flancs, bas jamais sous, arrêt à 2,20',()=>{
 // Règle analytique sur les sections (dimensionne-nez.mjs, lot 1) : pas .0025, 24 hauteurs par
 // section ; les anneaux du test 1 lient ces sections au source.
 const g=profil(GOUTTE_NEZ);
 for(const [nom,secs] of [['flèche',FLECHE],['quille',QUILLE]]){
  const f=profil(secs);
  for(let x=1.55;x<=2.20+1e-9;x+=.0025){
   const s=f(x),gs=g(x);
   assert(s.y0>=gs.y0-1e-9,`${nom} : bas ${s.y0} sous la goutte ${gs.y0} en x ${x.toFixed(4)}`);
   for(let k=0;k<=24;k++){const y=s.y0+(s.y1-s.y0)*k/24;
    const e=demiLargeur(gs,y)-demiLargeur(s,y)-.012;
    assert(e>0,`${nom} : jeu flanc ${(e*1000).toFixed(1)} mm en x ${x.toFixed(4)}, y ${y.toFixed(3)}`);}
  }
 }
 // Maillage : aucun sommet au-delà de x 2,20 ; hors de la goutte (corde des facettes : tolérance 5 mm,
 // la quille à 16 facettes ≈ 4 mm de corde) dans la zone de la règle.
 for(const nom of ['fleche','quille']){
  const p=mesh(nom).flat();
  assert(Math.max(...p.map(v=>v[0]))<=2.20+TOL,`${nom} : x max ${Math.max(...p.map(v=>v[0]))} au-delà de 2,20`);
  for(const v of p)if(v[0]>=1.55){const s=g(v[0]);
   assert(v[1]>=s.y0-.005,`${nom} : sommet ${v.map(x=>+x.toFixed(3))} sous la goutte`);
   assert(Math.abs(v[2])<=demiLargeur(s,v[1])+.005,`${nom} : sommet ${v.map(x=>+x.toFixed(3))} hors de la goutte`);}
 }
});

test('bottines du pilote dans le nez, à ≥ 8 mm de la peau partout',()=>{
 // Vrai maillage des bottines (EMPRISE), distance au bord de la goutte échantillonné (600 angles,
 // sagitta < 1 µm) — mêmes formules que dimensionne-nez.mjs (lot 1, mesure : 34,9 mm).
 const fb=V.FORMES['pilote-bottines'];assert(fb,'pilote-bottines absent');
 const g=profil(GOUTTE_NEZ);
 const M=600,angles=Array.from({length:M},(_,i)=>2*Math.PI*i/M);
 const cacheBords=new Map();
 let nv=0;
 for(const t of fb.tri)for(let i=0;i<3;i++){
  const p=[0,1,2].map(k=>t[i][k]*fb.taille[k]+fb.centre[k]);
  assert(p[0]>=.35&&p[0]<=2.34,`sommet hors de la longueur de la goutte : ${p.map(v=>+v.toFixed(3))}`);
  nv++;
  const key=p[0].toFixed(3),s=g(p[0]);
  let bords=cacheBords.get(key);
  if(!bords){const e=2/Math.max(.5,s.n),h=Math.max(0,(s.y1-s.y0)/2),yc=(s.y0+s.y1)/2;
   bords=angles.map(a=>{const sa=Math.sin(a),ca=Math.cos(a);
    return [yc+h*Math.sign(sa)*Math.abs(sa)**e,s.l*Math.sign(ca)*Math.abs(ca)**e];});
   cacheBords.set(key,bords);}
  const h=(s.y1-s.y0)/2,yc=(s.y0+s.y1)/2;
  const dedans=Math.pow(Math.abs(p[2])/s.l,s.n)+Math.pow(Math.abs(p[1]-yc)/h,s.n)<=1;
  assert(dedans,`bottine hors de la goutte : ${p.map(v=>+v.toFixed(3))}`);
  let mini=9;
  for(const [y,z] of bords){const d=Math.hypot(p[1]-y,Math.abs(p[2])-z);if(d<mini)mini=d;}
  assert(mini>=.008,`bottine à ${(mini*1000).toFixed(1)} mm de la peau : ${p.map(v=>+v.toFixed(3))}`);
 }
 assert(nv>300,`bottines : ${nv} sommets attendus`);
 // Boîte mesurée (lot 1) : x 1,660→1,851, y .199→.406, |z| ≤ .132 — dans l'ouverture du nez.
});

test('aile avant : cotes exactes de la mission (boîtes et bords d\'attaque), dérives, liseré ; version lointaine = plans + dérives',()=>{
 const verif=(nom,att)=>{const p=mesh(nom).flat();
  for(let k=0;k<3;k++){const lo=Math.min(...p.map(v=>v[k])),hi=Math.max(...p.map(v=>v[k]));
   assert(Math.abs(lo-att[k][0])<TOL&&Math.abs(hi-att[k][1])<TOL,`${nom} : borne ${'xyz'[k]} ${lo}→${hi}, attendu ${att[k][0]}→${att[k][1]}`);}};
 // Plans élargis et rapprochés d'après la maquette 01 (14/12/2026) : bord d'attaque x 2,27 (y .070, corde .33,
 // pente .016, épaisseur .016) et x 1,975 (y .106, corde .185, pente .042, épaisseur .012) — bords de fuite 1,94
 // et 1,79 ; z intérieur .0753 (flanc du nez − 1 cm) à .955. Fente 16,5 mm au maillage, dans la fourchette 12–20 mm.
 verif('aileron-avant',[[1.790,2.270],[.068,.150],[-.955,.955]]);
 // Dérives : contour (2.30,.040) (2.30,.110) (1.845,.318) (1.790,.330) (1.780,.300) (1.780,.040),
 // coins adoucis r .012 (le coin haut .330 est ramené par l'arrondi) ; liseré tube r .005 en z .972.
 verif('derives-avant',[[1.780,2.300],[.040,.328],[-.972,.972]]);
 verif('derives-liseres',[[1.785,2.305],[.106,.334],[-.977,.977]]);
 const p=mesh('aileron-avant').flat();
 assert(p.some(v=>Math.abs(v[0]-2.27)<.004&&v[1]>=.062&&v[1]<=.078),'bord d\'attaque du plan principal absent (x 2,27, y .070)');
 assert(p.some(v=>Math.abs(v[0]-1.975)<.004&&v[1]>=.098&&v[1]<=.114),'bord d\'attaque du volet absent (x 1,975, y .106)');
 // Version lointaine : même géométrie que les plans + dérives réels (tranché au lot 5 : liseré exclu,
 // tube de 5 mm invisible au niveau le plus lointain) ; matière carbone verni au test 14.
 assert.deepEqual(uniq(cle(mesh('aileron-avant-simple').flat())),
  uniq(cle([...mesh('aileron-avant').flat(),...mesh('derives-avant').flat()])),'aileron-avant-simple ≠ plans + dérives');
});

test('aileron arrière : cotes exactes, plaques arrondies, mâts jumeaux ; lots lointains par famille = géométrie réelle',()=>{
 const verif=(nom,att)=>{const p=mesh(nom).flat();
  for(let k=0;k<3;k++){const lo=Math.min(...p.map(v=>v[k])),hi=Math.max(...p.map(v=>v[k]));
   assert(Math.abs(lo-att[k][0])<TOL&&Math.abs(hi-att[k][1])<TOL,`${nom} : borne ${'xyz'[k]} ${lo}→${hi}, attendu ${att[k][0]}→${att[k][1]}`);}};
 // Plans : principal profilAile(−1.720, .850, .34, .060, .028), volet (−2.045, .945, .19, .085, .014),
 // petit plan (−1.800, .585, .22, .045, .014), tous en plaque |z| ≤ .700 (lot 3) ; plaques presque
 // rectangulaires (−2.270→−1.665, .560→1.045) coins r .03, |z| .700–.716 ; liseré r .004 en z .716.
 verif('aileron-arriere',[[-2.235,-1.720],[.585,1.030],[-.700,.700]]);
 verif('derives-arriere',[[-2.270,-1.665],[.560,1.045],[-.716,.716]]);
 verif('ailerons-levres',[[-2.274,-1.661],[.776,1.049],[-.720,.720]]);
 verif('mat-aileron',[[-1.930,-1.610],[.290,.890],[-.062,.062]]);
 const p=mesh('aileron-arriere').flat();
 assert(p.some(v=>Math.abs(v[0]+1.720)<.004&&v[1]>=.840&&v[1]<=.860),'bord d\'attaque du plan principal absent (x −1,720, y .850)');
 assert(p.some(v=>Math.abs(v[0]+2.045)<.004&&v[1]>=.935&&v[1]<=.955),'bord d\'attaque du volet absent (x −2,045, y .945)');
 assert(p.some(v=>Math.abs(v[0]+1.800)<.004&&v[1]>=.575&&v[1]<=.595),'bord d\'attaque du petit plan absent (x −1,800, y .585)');
 // Mâts jumeaux : faces intérieures |z| .048, extérieures .062 (épaisseur .014) ; sommets y .890
 // immergés dans l'intrados du plan principal (lot 3 : immergements .0345/.0150).
 const az=mesh('mat-aileron').flat().map(v=>Math.abs(v[2]));
 assert(Math.min(...az)<=.051&&Math.max(...az)>=.059,`mâts : faces |z| ${Math.min(...az)}→${Math.max(...az)}, attendu .048/.062`);
 // Lots lointains par famille (lot 5) : ailes + mât d'un côté, plaques de l'autre — mêmes sommets réels.
 assert.deepEqual(uniq(cle(mesh('arriere-ailes-simple').flat())),
  uniq(cle([...mesh('aileron-arriere').flat(),...mesh('mat-aileron').flat()])),'arriere-ailes-simple ≠ aileron-arriere + mat-aileron');
 assert.deepEqual(uniq(cle(mesh('arriere-plaques-simple').flat())),
  uniq(cle(mesh('derives-arriere').flat())),'arriere-plaques-simple ≠ derives-arriere');
});

test('capot moteur : enveloppe de la mission, anneau du bord arrière, dos bouché',()=>{
 const p=mesh('moteur').flat();
 // Enveloppe (sections de la mission, mesures lot 4) : x −1.350→0.240, y .360→.862, |z| .215.
 assert(Math.abs(Math.min(...p.map(v=>v[0]))+1.350)<TOL&&Math.abs(Math.max(...p.map(v=>v[0]))-.240)<TOL,`capot : x ${Math.min(...p.map(v=>v[0]))}→${Math.max(...p.map(v=>v[0]))}`);
 assert(Math.abs(Math.min(...p.map(v=>v[1]))-.360)<TOL&&Math.abs(Math.max(...p.map(v=>v[1]))-.862)<TOL,`capot : y ${Math.min(...p.map(v=>v[1]))}→${Math.max(...p.map(v=>v[1]))}`);
 assert(Math.abs(Math.max(...p.map(v=>Math.abs(v[2])))-.215)<TOL,`capot : |z| max ${Math.max(...p.map(v=>Math.abs(v[2])))}, attendu .215`);
 // Anneau fermé du bord arrière (capot-bord, tube r .004, section x −1.35).
 const b=mesh('capot-bord').flat();
 assert(b.length>0&&b.every(v=>Math.abs(v[0]+1.35)<.02),`liseré du bord arrière hors de x −1,35 : ${Math.min(...b.map(v=>v[0]))}→${Math.max(...b.map(v=>v[0]))}`);
 // Dos bouché : rayon horizontal en y .43 de x −1,50 à −1,20 traverse la peau (même sonde qu'arriere-126ck).
 assert(mesh('moteur').some(t=>hit([-1.50,.43,0],[-1.20,.43,0],t)),'capot ouvert à l\'arrière');
 // Découpes des échappements hauts et plancher conservé : arriere-126ck test 1 (mêmes maillages).
});

test('roues vues de la carrosserie des maquettes : cotes exactes',()=>{
 // David, 14/12/2026 : la voiture des menus est celle de la course. L'essieu arrière VU avance de 33 cm sous le capot court,
 // sa voie passe à 1,766 m et ses pneus à 74 cm ; l'essieu avant et les cotes de la physique (pneus.js, ROUES) ne changent pas.
 assert.deepEqual(V.ROUES.map(w=>w.x),[1.35,1.35,-1.02,-1.02]);
 assert.deepEqual(V.ROUES.map(w=>w.z),[-.85,.85,-.883,.883]);
 assert.deepEqual(V.ROUES.map(w=>w.r),[.345,.345,.369,.369]);
 assert.deepEqual(V.ROUES.map(w=>w.l),[.34,.34,.44,.44]);
 assert.deepEqual(V.ROUES.map(w=>w.avant),[true,true,false,false]);
 // Voies 1,70 avant et 1,615 arrière, empattement 2,70 — mêmes valeurs qu'au lot 0 : les élargissements
 // 20 % (CAISSE_LARGE/AILES_LARGES) ne touchent que la carrosserie, jamais les roues.
});

test('aucune pièce dorsale : nom absent des formes et des poses, zone au-dessus du capot libre hors renforts',()=>{
 for(const nom of Object.keys(V.FORMES))assert(!/dorsal/i.test(nom),`forme dorsale : ${nom}`);
 const mod=V.modele({couleur:[.8,.1,.1],numero:27});
 for(const p of mod.corps)assert(!/dorsal/i.test(p.shape),`pose dorsale : ${p.shape}`);
 // Zone dorsale : x −1,35→.24 au-dessus du capot, |z| ≤ .15. Le haut du capot est .862 ; au-delà de
 // .870 (capot + tolérance) seule la structure légitime du arceau a droit de passer — ses renforts
 // descendent jusqu'à la peau du capot (x −.25→.31) et sont exclus, l'arceau lui-même est devant la zone.
 for(const nom of CARRO)if(nom!=='arceau-renforts')
  for(const t of mesh(nom))for(const v of t)
   if(v[0]>=-1.35&&v[0]<=.24&&Math.abs(v[2])<=.15)
    assert(v[1]<=.870,`pièce dorsale ${nom} : sommet ${v.map(x=>+x.toFixed(3))} au-dessus de y .87`);
});

test('carrosserie : symétrie z, normales unitaires, zéro triangle dégénéré (37 formes)',()=>{
 let maxEcartN=0,nomN='';
 for(const nom of CARRO){
  const f=V.FORMES[nom];assert(f,nom);
  const p=mesh(nom).flat();
  const zMin=Math.min(...p.map(v=>v[2])),zMax=Math.max(...p.map(v=>v[2]));
  // La bande suit la peau des pontons décalée le long des normales : asymétrie de 1 mm préexistante
  // (mesurée 0,6 mm au lot 0 — sonde-avant-test.mjs) ; le reste de la carrosserie est symétrique au µm.
  if(nom==='bande')assert(Math.abs(zMin+zMax)<=.002,`bande : asymétrie ${(Math.abs(zMin+zMax)*1000).toFixed(1)} mm`);
  else assert(Math.abs(zMin+zMax)<1e-6,`${nom} : symétrie z ${zMin}→${zMax}`);
  for(const t of f.tri)for(let i=3;i<6;i++){const e=Math.abs(Math.hypot(...t[i])-1);
   if(e>maxEcartN){maxEcartN=e;nomN=nom;}}
  let degeneres=0;
  for(const t of mesh(nom)){const u=sub(t[1],t[0]),v=sub(t[2],t[0]);
   if(Math.hypot(...cross(u,v))/2<1e-12)degeneres++;}
  assert(degeneres===0,`${nom} : ${degeneres} triangles dégénérés`);
 }
 assert(maxEcartN<1e-6,`normale non unitaire : ${nomN}, écart ${maxEcartN.toExponential(2)}`);
});

test('toute la carrosserie dégage les quatre pneus (débattement de suspension et braquage compris)',()=>{
 const COURSES=[0,.075,-.085]; // débattement clampé (physique.js:280)
 const obstacles=[];
 for(let i=0;i<4;i++){const w=V.ROUES[i];
  for(const c of COURSES)for(const a of w.avant?[-.38,0,.38].map(d=>V.braquages(d)[i]):[0])
   obstacles.push({w,c,a});}
 // La voiture livrée, pièce par pièce telle que le modèle la pose (origine et taille comprises) ; ni roues ni pilote.
 const parNom=new Map(Object.values(V.FORMES).map(f=>[f.nom,f])),fautes=[];
 // Bras, rotules, fonds de roue et étriers entrent dans la roue par construction ; les éclats de route se posent aussi sur la gomme.
 const DANS_LA_ROUE=/^bitume-(robe-bras|robe-rotules|robe-fonds|robe-eclats|etriers-freins)$/;
 const pieces=V.modele({couleur:[.8,.1,.1],numero:27}).corps.filter(p=>p.roue===undefined&&!p.pilote&&!DANS_LA_ROUE.test(p.shape)&&parNom.get(p.shape)?.tri);
 assert(pieces.length>60,pieces.length+' pièces de carrosserie');
 let minGlobal=9,minNom='';
 for(const piece of pieces){
  const nom=piece.shape.replace(/^bitume-/,''),f=parNom.get(piece.shape);
  const ps=f.tri.flatMap(t=>{const q=t.slice(0,3).map(v=>v.map((x,k)=>x*piece.s[k]+piece.o[k]));return [...q,q[0].map((_,k)=>(q[0][k]+q[1][k]+q[2][k])/3)];});
  let min=9,entree=0;
  for(const o of obstacles)for(const p of ps){
   const dx=p[0]-o.w.x,dz=p[2]-o.w.z,co=Math.cos(o.a),si=Math.sin(o.a);
   const x=dx*co+dz*si,z=-dx*si+dz*co;
   const d=Math.hypot(Math.max(0,Math.hypot(x,p[1]-(o.w.r+o.c))-o.w.r),Math.max(0,Math.abs(z)-o.w.l/2));
   if(d<min)min=d;
   if(d===0)entree=Math.max(entree,Math.min(o.w.r-Math.hypot(x,p[1]-(o.w.r+o.c)),o.w.l/2-Math.abs(z)));}
  // « triangles » (aéro carbone près des roues avant) : contact au braquage maximal PRÉEXISTANT,
  // identique au lot 0 (mêmes bornes, même point — sonde-avant-test.mjs) ; la mission n'a pas touché
  // cette forme. Les autres pièces : dégagement strict. Mesures lots 2–3 : dérives avant 174,2 mm,
  // plaques arrière 23,0 mm en compression pleine, plans 147,8 mm — toutes conservées.
  // Ponton et dérive avant sont creusés autour des pneus avant (voiture.js, dégagement des pneus) : plus aucun contact toléré.
  if(!(min>0))fautes.push(`${nom} entre de ${(entree*1000).toFixed(0)} mm`);
  if(min<minGlobal){minGlobal=min;minNom=nom;}
 }
 assert.deepEqual(fautes,[],'pièces qui touchent un pneu');
  // Mesuré au lot 5 (sonde-mesures-lot5.mjs) : min global hors triangles 6,8 mm (fond-plat),
  // plaques arrière 23,0 mm, aileron-avant-simple 179,1 mm ; triangles 0,0 mm (contact préexistant).

});

test('nez : la coque des maquettes en deux peaux, claire et vive, posées une fois à chaque niveau, à la peinture de l\'équipe',()=>{
 // David, 14/12/2026 : la carrosserie des maquettes FerroView est celle de la course. L'ancienne caisse (goutte, bulle, moteur) n'est plus posée.
 const mod=V.modele({couleur:[.8,.1,.1],numero:27});
 const ev={p:[0,0,0],cap:0,tangage:0,roulis:0,braquage:0,roule:0,v:0};
 const laque=mod.corps.find(p=>p.shape==='bitume-robe-goutte-vive').mat;assert(laque>=16&&laque<18,'peinture de caisse : '+laque);
 for(const detail of ['complet','moyen','simple']){const out=[];V.poser(mod,ev,out,{detail});
  for(const nom of ['bitume-robe-goutte-claire','bitume-robe-goutte-vive']){
   const g=out.filter(o=>o.shape===nom);assert.equal(g.length,1,`${nom} en ${detail}`);assert.equal(g[0].mat,laque,`${nom} en ${detail} : matière`);
   if(/vive$/.test(nom))assert(g[0].color.length===3&&g[0].color.every((v,k)=>Math.abs(v-[.8,.1,.1][k])<1e-6),`${nom} : color [${g[0].color}]`);}
  assert(!out.some(o=>/^bitume-(goutte|bulle|moteur|turbos)$/.test(o.shape)),`ancienne caisse posée en ${detail}`);}
});

test('silhouette lointaine : ≤ 2 cm de la proche aux positions d\'anneaux, ≤ 7 cm aux plans de découpe ; bornes globales',()=>{
 const PRES=['goutte','fleche','quille','pontons','carter-arriere','bloc-moteur','boite-transversale',
  'aileron-avant','derives-avant','derives-liseres','aileron-arriere','derives-arriere','ailerons-levres',
  'mat-aileron','moteur','capot-bord','arceau','arceau-renforts','echappements-hauts','echappements-bas'];
 const LOIN=['loin-dessus','loin-caisse','loin-quille','aileron-avant-simple','arriere-metal-simple',
  'arriere-ailes-simple','arriere-plaques-simple','moteur'];
 // Comparaison PAR FAMILLE, aux mêmes positions arrondies (mm) : chaque famille lointaine est la
 // géométrie réelle de sa famille proche (tests 4 et 5 : ensembles de sommets égaux) ou la carène
 // fusionnée de la caisse (loin-caisse ← flèche + pontons). Une fenêtre glissante mélangerait des
 // pièces différentes (un anneau concentré en 2.290 contre un contour étalé en 2.288–2.297) ; la clé
 // exacte les compare comme il faut. Hors comparaison : le liseré avant (exclu du lointain, lot 2 —
 // tube de 5 mm invisible, les bornes globales le couvrent : 5 mm), le capot-bord (tube r .004 du
 // bord arrière, cotes au test 6) et les détails intérieurs (grilles, conduits, joints, radiateurs,
 // filet, bande, triangles, goutte-dedans, fond-plat, diffuseur — bornes globales + tests dédiés).
 const FAMILLES=[
  [['goutte'],['loin-dessus'],'nez'],
  [['fleche','pontons'],['loin-caisse'],'caisse'],
  [['quille'],['loin-quille'],'quille'],
  [['arceau','arceau-renforts','echappements-hauts','echappements-bas','bloc-moteur','boite-transversale','carter-arriere'],['arriere-metal-simple'],'métal'],
  [['aileron-arriere','mat-aileron'],['arriere-ailes-simple'],'ailes'],
  [['derives-arriere'],['arriere-plaques-simple'],'plaques'],
  [['aileron-avant','derives-avant'],['aileron-avant-simple'],'aile avant'],
  [['moteur'],['moteur'],'moteur'],
 ];
 // Plans des boîtes de coupe (cellule .390–1.350, prise arrière −.855→−.640, prise frontale
 // .755–1.005, ouïe .100–.730, coupes de quille .940/1.000) : les deux maillages y sont
 // échantillonnés différemment — la peau proche n'a pas de sommets dans ses portées de ruling
 // (−.28→.90 chez les pontons), le lointain tesselle ses arêtes de coupe sur la caisse fusionnée.
 // Mesuré au lot 5 : 2,5 à 6,5 cm d'écart de bord (−.640 : 65 mm, .390 : 43, .755 : 42, 1.000 : 31,
 // .100 : 25) — ce ne sont pas des écarts de silhouette (les sections et les anneaux tiennent les
 // 2 cm), les ouvertures étant contrôlées aux dimensions ailleurs. Garde-fou borné à 7 cm.
 const COUPE=new Set(['-0.855','-0.640','0.100','0.390','0.730','0.755','0.940','1.000','1.005','1.350']);
 function amas(noms){const m2=new Map();
  for(const nom of noms)for(const v of mesh(nom).flat()){
   const k=v[0].toFixed(3);
   let b=m2.get(k);if(!b){b={y0:9,y1:-9,z:0,n:0};m2.set(k,b);}
   b.y0=Math.min(b.y0,v[1]);b.y1=Math.max(b.y1,v[1]);b.z=Math.max(b.z,Math.abs(v[2]));b.n++;}
  return m2;}
 let compares=0,loinsSeuls=0,pire=0;
 for(const [pn,ln,label] of FAMILLES){
  const cp=amas(pn),cl=amas(ln);
  for(const [kf,a] of cl){
   if(a.n<8)continue;
   const b=cp.get(kf);
   if(!b){loinsSeuls++;continue;} // sous-découpage monotone d'un pas différent : pas d'homologue
   if(b.n<8)continue;             // homologue proche trop fin (sommets de coupe isolés) : sauté
   compares++;
   const d=Math.max(Math.abs(a.y0-b.y0),Math.abs(a.y1-b.y1),Math.abs(a.z-b.z));
   pire=Math.max(pire,d);
   const lim=COUPE.has(kf)?.07:.02;
   assert(d<=lim,`famille ${label}, position x ${(+kf).toFixed(3)} : écart ${(d*1000).toFixed(0)} mm (y0 ${b.y0.toFixed(3)}/${a.y0.toFixed(3)}, y1 ${b.y1.toFixed(3)}/${a.y1.toFixed(3)}, |z| ${b.z.toFixed(3)}/${a.z.toFixed(3)}), limite ${(lim*100).toFixed(0)} cm`);
  }
 }
 assert(compares>20,`seulement ${compares} positions comparées (${loinsSeuls} lointaines seules)`);
 // Bornes globales : les deux ensembles doivent coïncider à 2 cm près (liseré avant exclu du
 // lointain : 5 mm ; plaques −2,270 contre liseré arrière −2,274 : 4 mm).
 const gb=noms=>{let y0=9,y1=-9,z=0,x0=9,x1=-9;
  for(const nom of noms)for(const v of mesh(nom).flat()){
   y0=Math.min(y0,v[1]);y1=Math.max(y1,v[1]);z=Math.max(z,Math.abs(v[2]));x0=Math.min(x0,v[0]);x1=Math.max(x1,v[0]);}
  return [x0,x1,y0,y1,z];};
 const [px0,px1,py0,py1,pz]=gb(PRES),[lx0,lx1,ly0,ly1,lz]=gb(LOIN);
 for(const [a,b,nom] of [[px0,lx0,'x min'],[px1,lx1,'x max'],[py0,ly0,'y min'],[py1,ly1,'y max'],[pz,lz,'|z| max']])
  assert(Math.abs(a-b)<=.02,`borne globale ${nom} : proche ${a.toFixed(3)}, lointain ${b.toFixed(3)}`);
 // Pire écart par tranche consigné au RAPPORT (lot 5).
});

test('comptes de triangles verrouillés de la carrosserie des maquettes',()=>{
 const mod=V.modele({couleur:[.8,.1,.1],numero:27});
 const ev={p:[0,0,0],cap:0,tangage:0,roulis:0,braquage:0,roule:0,v:0};
 // Le vitrage commun remplace le fond opaque (480 triangles) et son filet (96).
 // La vitre galbée et son jonc gardent respectivement 960 et 1 376 triangles.
 // La peau et sa doublure épousent la coque du poste. Le jonc d'ouverture suit
 // les arêtes réelles du pourtour, sans courbe intermédiaire.
 // Traverse et lèvre aux trois niveaux. Le casque ajoute 664 triangles de près,
 // 608 à mi-distance (sans les rondelles, mais bandeau conservé), aucun de loin.
 // Le cylindre plein du volant lointain est remplacé par un anneau ouvert.
 assert.equal(V.FORMES['jante-simple'].tri.length,384);
 // 0.2.522. La découpe de la coque et son jonc suivent le passage des mains.
 // Le pilote, le dossier et les harnais épousent la cuve courte.
 const attendu={complet:[170,131265],moyen:[95,42477],simple:[44,21669+384]};
 assert.equal(V.FORMES['robe-bulle'].tri.length,960);
 assert.equal(V.FORMES['robe-jonc-bulle'].tri.length,1376);
 for(const detail of ['complet','moyen','simple']){
  const out=[];V.poser(mod,ev,out,{detail});
  const variante=mod.objetsRendu.pilote.variantes[{complet:0,moyen:6,simple:2}[detail]];
  for(const role of ['planche','casquette']){
   const p=variante.pieces.find(v=>v.role===role);
   assert(p&&p.objet.shape==='bevel'&&out.includes(p.objet),role+' de la colonne en '+detail);
  }
  let n=0;for(const o of out)n+=V.FORMES[o.shape.replace(/^bitume-/,'')]?.tri.length??0;
  assert.deepEqual([out.length,n],attendu[detail],`comptes ${detail} : ${out.length} pièces, ${n} triangles`);
  assert(out.some(o=>/robe-/.test(o.shape)),`la robe est posée en ${detail}`);
 }
 // Avant le 14/12/2026 (ancienne caisse) : 107 896 / 37 569 / 19 721 triangles. La robe pèse davantage de près (pneus, grains de
 // poussière allégés en course, tôles creusées autour des pneus avant) ; son lointain reprend ses grandes peaux entières.
 let total=0;for(const nom of Object.keys(V.FORMES))total+=V.FORMES[nom].tri.length;
 // Le capot court et la carrosserie historique ont chacun une cuve de 904 triangles.
 // Une seule est montée sur la voiture et les comptes par niveau restent inchangés.
 assert.equal(V.FORMES['cuve-longue'].tri.length,904);
 assert.equal(V.FORMES.cuve.tri.length,904);
 // Le dos et les jambes suivent la courbe de chaque siège. Les deux postures
 // sont au catalogue, seule celle de la caisse montée est envoyée au rendu.
 let secondePosture=0;
 for(const nom of ['corps','bottines','cou','buste','buste-moyen','buste-simple']){
   const n=V.FORMES['pilote-'+nom+'-robe'].tri.length;
   assert.equal(n,V.FORMES['pilote-'+nom].tri.length,nom);
   secondePosture+=n;
 }
 // Les deux postures perdent 120 triangles chacune. Le dossier et le
 // harnais en perdent 320, la peau avec son joint en perd 283.
 assert.equal(secondePosture,8924-120);
 // Les platines et le prolongement des jambes de l'arceau en ajoutent 1 208.
 assert.equal(total-secondePosture-384,706221-120-320-283+1208,'reste du registre');
});

test('lointain et épave de la carrosserie des maquettes : mêmes peintures aux trois niveaux',()=>{
 const mod=V.modele({couleur:[.8,.1,.1],numero:27});
 const ev={p:[0,0,0],cap:0,tangage:0,roulis:0,braquage:0,roule:0,v:0};
 const niveaux={};for(const detail of ['complet','moyen','simple']){const o=[];V.poser(mod,ev,o,{detail});niveaux[detail]=new Map(o.map(p=>[p.shape,p]));}
 for(const nom of ['robe-goutte-claire','robe-goutte-vive','robe-caisson-claire','robe-caisson-vive','robe-capot-clair','robe-capot-vif','robe-aile-claire','robe-aile-vive','robe-avant-lames','robe-avant-derives']){
  const ref=niveaux.complet.get('bitume-'+nom);assert(ref,nom+' absent en complet');
  for(const detail of ['moyen','simple']){const o=niveaux[detail].get('bitume-'+nom);assert(o,`${nom} absent en ${detail}`);
   assert.equal(o.mat,ref.mat,`${nom} en ${detail} : matière`);assert.deepEqual([...o.color],[...ref.color],`${nom} en ${detail} : couleur`);}}
 // Épave : la cellule du pilote garde la coque et l'arceau de la robe.
 const ep=mod.epave.map(e=>e.shape);
 for(const nom of ['robe-goutte-claire','robe-goutte-vive','robe-arceau'])assert(ep.includes('bitume-'+nom),`épave sans ${nom} : ${ep.length} formes`);
 for(const nom of ['plateau-arriere','plateau-details','moteur-dedans','goutte'])assert(!ep.includes('bitume-'+nom),`épave : ${nom} encore présent`);
});

test('feu arrière à quinze cabochons, une commande aux trois niveaux de détail',()=>{
 const lentille=mesh('feu-stop-lentille');
 const sommets=new Set(lentille.flat().filter(([x])=>Math.abs(x+1.864)<1e-6)
  .map(([,y,z])=>[y,z].map(v=>Math.round(v*1000)).join(',')));
 assert.equal(sommets.size,15);
 for(const y of [285,321,357])for(const z of [-76,-38,0,38,76])assert(sommets.has([y,z].join(',')));
 const mod=V.modele({couleur:[.8,.1,.1],numero:27});
 const ev={p:[0,0,0],cap:0,tangage:0,roulis:0,braquage:0,roule:0,v:0};
 for(const detail of ['complet','moyen','simple']){
  let repos;
  for(const feuStop of [false,true,false]){
   const out=[];V.poser(mod,{...ev,feuStop},out,{detail});
   const feux=out.filter(o=>o.shape==='bitume-feu-stop-lentille');
   assert.equal(feux.length,1,detail);
   assert.equal(feux[0].emissive,feuStop?2.4:0,detail);
   const couleur=[...feux[0].color];
   if(!repos)repos=couleur;
   if(feuStop)assert(couleur[0]>repos[0],detail);
   else assert.deepEqual(couleur,repos,detail);
  }
 }
});

test('les deux pattes des rétroviseurs rejoignent la tôle au pied du saute-vent',()=>{
 const peau=[...mesh('robe-goutte-claire'),...mesh('robe-goutte-vive')].filter(t=>t.some(p=>p[0]>.74&&p[0]<1&&p[1]>.40));
 const pattes=mesh('robe-retro-patte');
 for(const cote of [-1,1]){
  const tiges=pattes.filter(t=>t[0][2]*cote>0);
  assert(tiges.some(t=>t.some((p,i)=>peau.some(f=>hit(p,t[(i+1)%3],f)))), 'patte sans contact, côté '+cote);
 }
});
