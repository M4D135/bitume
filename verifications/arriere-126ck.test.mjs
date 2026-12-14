// Géométrie réelle de l'arrière 126 CK, sans prétendre à des cotes constructeur.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {test} from 'node:test';
const require=createRequire(import.meta.url);
for(const f of ['carene.js','main.js','voiture.js','echappement.js'])require('../src/'+f);
const V=globalThis.BITUME.voiture, X=globalThis.BITUME.echappement;
const mesh=name=>{const f=V.FORMES[name];assert(f,name);return f.tri.map(t=>t.slice(0,3).map(p=>p.map((v,k)=>v*f.taille[k]+f.centre[k])));};
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function hit(a,b,t){
 const d=sub(b,a),u=sub(t[1],t[0]),v=sub(t[2],t[0]),h=cross(d,v),det=dot(u,h);
 if(Math.abs(det)<1e-12)return false;
 const s=sub(a,t[0]),x=dot(s,h)/det;if(x<0||x>1)return false;
 const q=cross(s,u),y=dot(d,q)/det;if(y<0||x+y>1)return false;
 const f=dot(v,q)/det;return f>=0&&f<=1;
}
test('capot moteur : sections de la mission, peau conservée et découpes nettes des échappements hauts',()=>{
 const peau=mesh('moteur'),pts=peau.flat();
 // Mission, lot 4 : le capot est une seule peau fermée, de la section avant x .24 (derrière l'arceau)
 // à l'anneau arrière x −1.35. Les anciennes bornes (arche ouverte y .49–.60, bord x −.30 à y .84,
 // raccord au plateau) décrivaient le capot et le plateau d'avant mission.
 const COTES=[[.24,.40,.862,.205],[-.10,.40,.815,.215],[-.45,.40,.730,.215],[-.90,.38,.610,.185],[-1.35,.36,.500,.135]];
 for(const [x,y0,y1,l] of COTES){
  const anneau=pts.filter(p=>Math.abs(p[0]-x)<1e-4);
  assert(anneau.length>0,`anneau absent en x ${x}`);
  const a=Math.min(...anneau.map(p=>p[1])),b=Math.max(...anneau.map(p=>p[1])),c=Math.max(...anneau.map(p=>Math.abs(p[2])));
  assert(Math.abs(a-y0)<.002&&Math.abs(b-y1)<.002,`section x ${x} : y ${a}→${b}, attendu ${y0}→${y1}`);
  if(Math.abs(x+.90)>1e-9)assert(Math.abs(c-l)<.002,`section x ${x} : |z| max ${c}, attendu ${l}`);
 }
 // Peau supérieure conservée (rayons verticaux) et capot fermé à l'arrière (coque bouchée, point 4 de la mission).
 for(const z of [-.20,0,.20])
  assert(peau.some(t=>hit([-.40,1,z],[-.40,.50,z],t)),'la peau supérieure doit être réellement présente');
 assert(peau.some(t=>hit([-1.00,1,0],[-1.00,.40,0],t)),'peau supérieure absente en x −1.00');
 assert(peau.some(t=>hit([-1.50,.43,0],[-1.20,.43,0],t)),"capot ouvert à l'arrière");
 // Découpes nettes des deux échappements hauts (tubes z ±.215, y .575, r .052) : ouverture réelle,
 // plancher conservé sous y .49, aucun sommet du capot dans le volume des tubes (x −.73 → −1.42).
 for(const k of [1,-1]){
  assert(!peau.some(t=>hit([-.85,.575,k*.40],[-.85,.575,k*.05],t)),`découpe bouchée côté ${k>0?'+z':'−z'}`);
  assert(peau.some(t=>hit([-.85,.44,k*.40],[-.85,.44,0],t)),`plancher de découpe percé côté ${k>0?'+z':'−z'}`);
 }
 let rad=9;
 for(const p of pts)if(p[0]>=-1.42&&p[0]<=-.73)rad=Math.min(rad,Math.hypot(p[1]-.575,Math.abs(p[2])-.215));
 assert(rad>=.052,`capot dans le volume des tubes : radial ${(rad*1000).toFixed(1)} mm`);
 // Liseré du bord arrière : anneau fermé posé sur la section x −1.35 (capot-bord).
 const bord=mesh('capot-bord').flat();
 assert(bord.length>0&&bord.every(p=>Math.abs(p[0]+1.35)<.02),"liseré du bord arrière hors de x −1.35");
 // Témoin négatif : un disque ajouté devant l'arche est correctement détecté.
 assert(hit([-1.05,.55,0],[-.31,.55,0],[[-.8,.4,-.3],[-.8,.4,.3],[-.8,.8,0]]));
});
test('arceau et renforts sont implantés, le plateau et le dedans moteur ont disparu',()=>{
 // Mission, lot 4 : plateau métallique, ses détails et le dedans moteur sont supprimés ; l'arceau
 // reste entier et visible et ses renforts descendent se poser sur la peau du capot (x −.255).
 for(const nom of ['plateau-arriere','plateau-details','moteur-dedans'])assert(!V.FORMES[nom],`forme supprimée encore présente : ${nom}`);
 const a=mesh('arceau').flat(),r=mesh('arceau-renforts').flat(),peau=mesh('moteur').flat();
 assert(Math.min(...a.map(v=>v[0]))>.30&&Math.max(...a.map(v=>v[0]))<.34);
 assert(Math.max(...a.map(v=>v[1]))>1.03&&Math.max(...a.map(v=>v[1]))<1.051);
 assert(Math.min(...r.map(v=>v[0]))<-.25&&Math.max(...r.map(v=>v[0]))>.31);
 assert(r.some(v=>v[2]<-.17)&&r.some(v=>v[2]>.17));
 const bas=Math.min(...r.map(v=>v[1])),pres=peau.filter(p=>Math.abs(p[0]+.255)<.03);
 const haut=Math.max(...pres.map(p=>p[1]));
 assert(bas>haut-.012&&bas<haut+.006,`renforts non posés sur le capot : bas ${bas}, peau du capot ${haut}`);
});
test('détails lointains : l\'arrière réparti en trois lots matière garde ses vrais sommets ; capot posé à part',()=>{
 // Mission, lot 5 : le lot lointain de l'arrière est réparti par famille (métal / inox poli, ailes et mât
 // / carbone verni, plaques / rouge de livrée — les matières de la variante fusee lues de près) ; le capot
 // (moteur) reste posé à part aux trois niveaux pour que la silhouette arrière tienne même de loin, le
 // liseré du bord en complet seulement (lot 4).
 const dans=nomLot=>{const agregat=new Set(mesh(nomLot).flat().map(p=>p.map(x=>x.toFixed(6)).join(',')));
  return nom=>{for(const p of mesh(nom).flat())assert(agregat.has(p.map(x=>x.toFixed(6)).join(',')),`sommet perdu ${nom} (lot ${nomLot}): ${p}`);};};
 const metal=dans('arriere-metal-simple'),ailes=dans('arriere-ailes-simple'),plaques=dans('arriere-plaques-simple');
 for(const nom of ['arceau','arceau-renforts','echappements-hauts','echappements-bas'])metal(nom);
 ailes('aileron-arriere');ailes('mat-aileron');plaques('derives-arriere');
 const mod=V.modele({couleur:[.8,.1,.1],numero:27}),ev={p:[0,0,0],cap:0,tangage:0,roulis:0,braquage:0,roule:0,v:0};
 for(const detail of ['complet','moyen','simple']){
  const out=[];V.poser(mod,ev,out,{detail});
  // Carrosserie des maquettes (14/12/2026) : capot et aileron de la robe aux trois niveaux, plus d'ancien lot lointain.
  assert(out.some(o=>o.shape==='bitume-robe-capot-clair')&&out.some(o=>o.shape==='bitume-robe-capot-vif'),`capot absent ${detail}`);
  assert(out.some(o=>o.shape==='bitume-robe-aile-claire'),`aileron arrière absent ${detail}`);
  assert.equal(out.some(o=>/^bitume-(moteur|arriere-(metal|ailes|plaques)-simple)$/.test(o.shape)),false,`ancienne caisse posée au détail ${detail}`);
  if(detail==='complet')assert(out.some(o=>o.shape==='bitume-robe-jonc-capot'),'jonc du capot absent en complet');
  for(const o of out)for(const k of ['p','s','r'])assert(o[k].every(Number.isFinite),`${detail}: ${o.shape}.${k}`);
 }
});
test('les quatre flammes partent des embouchures ouvertes, supérieures plus grosses que les inférieures',()=>{
 for(const S of X.SORTIES){
  const nom=S.haut?'echappements-hauts':'echappements-bas',triangles=mesh(nom);
  const bord=triangles.flat().filter(p=>Math.abs(p[0]-(S.x-(V.AVANCE_ROBE||0)))<1e-8&&Math.sign(p[2])===Math.sign(S.z));
  assert(bord.length>0,'embouchure absente');
  assert(bord.every(p=>Math.abs(Math.hypot(p[1]-S.y,p[2]-S.z)-S.r)<1e-8));
  assert(!triangles.some(t=>hit([S.x-.02,S.y,S.z],[S.x+.03,S.y,S.z],t)),'tube bouché');
 }
 // Dimensions du modèle affiné en .88 (b9513bc), également vérifiées sur les vrais sommets ci-dessus.
 assert.equal(X.SORTIES[0].r, .052);
 assert.equal(X.SORTIES[2].r, .033);
 assert(X.SORTIES[0].x>X.SORTIES[2].x+.3);
});
test('aile avant et arrière ont des profils de volume fini dans les bornes physiques conservées',()=>{
 for(const nom of ['aileron-avant','derives-avant','aileron-arriere','derives-arriere']){
  const tris=mesh(nom),p=tris.flat();assert(tris.length>20);
  // Mission, lots 2 et 3 : arête basse des dérives avant à y .040 (borne >= .04) ; plaques arrière
  // x ≥ −2.270 et y ≤ 1.045. Les anciennes bornes −2.231 / 1.02 décrivaient la carrosserie d'avant mission.
  assert(p.every(v=>v.every(Number.isFinite)&&v[0]>=-2.271&&v[0]<=2.301&&v[1]>=.04&&v[1]<1.05));
  assert(Math.max(...p.map(v=>v[2]))>0.6&&Math.min(...p.map(v=>v[2]))<-.6);
 }
 assert.deepEqual(V.ROUES.map(w=>w.x),[1.35,1.35,-1.02,-1.02]);   // essieu arrière vu de la robe
});
