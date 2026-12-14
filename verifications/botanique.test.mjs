// Réception géométrique : petites feuilles ajourées, bois séparé, LOD et enveloppes bornés.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const require=createRequire(import.meta.url);
require('../src/botanique.js');
const A=globalThis.BITUME.botanique;
let controles=0;
const verifier=(nom,f)=>{f();controles++;console.log('ok '+nom);};
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex');
const sous=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=(e,l,q,v=0)=>A.forme(e,l,q,'bois',v).length+A.forme(e,l,q,'toutes',v).length;
const boite=t=>t.reduce((b,f)=>{for(const p of f.slice(0,3))for(let k=0;k<3;k++){b.min[k]=Math.min(b.min[k],p[k]);b.max[k]=Math.max(b.max[k],p[k]);}return b;},{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
verifier('essences, variantes et formes mémoïsées ; couleurs et bois restent indépendants',()=>{
  assert.deepEqual(A.ESSENCES,['feuillu','pin','conifere']);
  for(const e of A.ESSENCES)for(const q of A.QUALITES)for(const l of [false,true])for(let v=0;v<A.VARIANTES;v++) {
    for(const partie of ['bois','toutes','feuillage','clair']) {
      const f=A.forme(e,l,q,partie,v);assert.equal(f,A.forme(e,l,q,partie,v));assert(f.length>0);
    }
    assert.equal(A.forme(e,l,q).length,A.forme(e,l,q,'feuillage').length+A.forme(e,l,q,'clair').length);
  }
  for(const e of A.ESSENCES)assert.equal(new Set(Array.from({length:A.VARIANTES},(_,v)=>hash(A.forme(e,false,'high','bois',v)))).size,A.VARIANTES);
});
verifier('toutes les faces sont finies, unitaires, orientées et dans le cube de culling',()=>{
  for(const e of A.ESSENCES)for(const q of A.QUALITES)for(const l of [false,true])for(let v=0;v<A.VARIANTES;v++)
    for(const partie of ['bois','toutes'])for(const t of A.forme(e,l,q,partie,v)) {
      assert.equal(t.length,6);
      for(const p of t)assert(p.every(Number.isFinite));
      for(const p of t.slice(0,3))assert(p.every(n=>Math.abs(n)<=.50000001),`${e}/${q}/${l}/${v}`);
      const n=cross(sous(t[1],t[0]),sous(t[2],t[0])),aire=Math.hypot(...n);
      assert(aire>1e-12,'pas de triangle dégénéré');
      for(const p of t.slice(3)){assert(Math.abs(Math.hypot(...p)-1)<1e-9);assert(dot(n,p)/aire>(partie==='bois'?.4:.99999));}
    }
});
verifier('les feuilles sont de petits organes à deux faces, avec plis et orientations variées',()=>{
  for(const e of A.ESSENCES) {
    const f=A.forme(e,false,'high'),normales=new Set();
    for(let i=0;i<f.length;i+=2) {
      const a=f[i],b=f[i+1];assert.deepEqual(b.slice(0,3),[a[0],a[2],a[1]]);
      assert(dot(a[3],b[3])<-.99999);
      const taille=Math.max(Math.hypot(...sous(a[0],a[1])),Math.hypot(...sous(a[1],a[2])),Math.hypot(...sous(a[2],a[0])));
      assert(taille<=.036,'aucun gros panneau remplaçant un houppier');
      normales.add(a[3].map(x=>Math.round(x*8)).join(','));
    }
    assert(normales.size>80,'le soleil rencontre de nombreuses orientations de feuilles');
  }
  const pli=A.forme('feuillu',false,'high','feuillage');
  assert(dot(pli[0][3],pli[2][3])<.99,'courbure du limbe de part et d’autre de la nervure');
  assert(A.organes('feuillu','high').feuilles>=1500);
  assert(A.organes('conifere','high').feuilles>=900);
});
verifier('le bois est orienté vers l’extérieur et se subdivise sans couronne opaque',()=>{
  const bois=A.forme('feuillu',false,'high','bois');
  for(let i=0;i<48;i+=2){const t=bois[i],c=[0,1,2].map(k=>(t[0][k]+t[1][k]+t[2][k])/3);assert(t[3][0]*c[0]+t[3][2]*c[2]>0);}
  assert(A.organes('feuillu','high').branches>90);
  for(const q of A.QUALITES)for(const loin of [false,true])
    assert.equal(A.formeNue(loin,q),A.forme('feuillu',loin,q,'bois'),'même bois en été et en hiver');
});
verifier('coûts de détail bornés, LOD allégé et pieds/cimes inchangés',()=>{
  for(const e of A.ESSENCES)for(const q of A.QUALITES)for(let v=0;v<A.VARIANTES;v++) {
    const proche=total(e,false,q,v),loin=total(e,true,q,v);
    assert(proche<24000,'budget de détail proche par arbre');assert(loin<2400);
    assert(loin<proche);
    if(q==='high')assert(loin*3<proche,'les feuilles individuelles ne coûtent pas autant au loin');
    const p=boite(A.forme(e,false,q,'bois',v).concat(A.forme(e,false,q,'toutes',v)));
    const l=boite(A.forme(e,true,q,'bois',v).concat(A.forme(e,true,q,'toutes',v)));
    assert.equal(p.min[1],-.5);assert.equal(l.min[1],p.min[1]);
    assert(p.max[1]>.30&&p.max[1]<=.5);assert(l.max[1]>.30&&l.max[1]<=.5);
    assert(Math.abs(p.max[1]-l.max[1])<.12,'la couronne réelle reste à la même hauteur, sans pic artificiel');
  }
  for(const e of A.ESSENCES)assert(total(e,false,'low')<total(e,false,'medium')&&total(e,false,'medium')<total(e,false,'high'));
});
verifier('le feuillu Fine concentre le détail dans les pousses et le pigment clair en périphérie',()=>{
  const richesse=A.organes('feuillu','high');
  assert(richesse.rameaux>=210&&richesse.feuilles>=2800);
  function exposition(triangles) {
    let somme=0;
    for(const [a,b,c] of triangles){
      const x=(a[0]+b[0]+c[0])/3, y=(a[1]+b[1]+c[1])/3, z=(a[2]+b[2]+c[2])/3;
      somme+=2.4*Math.hypot(x,z)+.85*y;
    }
    return somme/triangles.length;
  }
  for(let v=0;v<A.VARIANTES;v++) {
    assert(total('feuillu',false,'high',v)<=16000);
    assert(total('feuillu',true,'high',v)<=1250);
    const interieur=exposition(A.forme('feuillu',false,'high','feuillage',v));
    const peripherie=exposition(A.forme('feuillu',false,'high','clair',v));
    assert(peripherie>interieur+.1,'les pousses éclairées occupent les zones exposées');
  }
});
verifier('la flèche du fût finit à une fourche du houppier en Fine',()=>{
  const facesFut=16,segments=A.BUDGETS.high.segments.proche+3,flancs=2*facesFut*segments;
  for(const essence of ['feuillu','pin'])for(let variante=0;variante<A.VARIANTES;variante++){
    const bois=A.forme(essence,false,'high','bois',variante);
    const sommet=bois[flancs][0],branches=bois.slice(flancs+facesFut);
    assert(branches.some(t=>t.slice(0,3).some(p=>Math.hypot(...sous(p,sommet))<.011)),
      essence+' : la dernière charpentière rejoint le sommet du tronc');
  }
});
verifier('instances regroupées par matière, même pose, même squelette en hiver et deux pigments',()=>{
  const pose={p:[17,3,-11],s:[8,10,8],r:[0,.42,0]},options={variante:2,couleur:[.13,.27,.11],ecorce:[.31,.20,.12]};
  const ete=A.modeles('feuillu','high',pose,options),hiver=A.modeles('feuillu','high',pose,{...options,nu:true});
  for(const L of ['proche','loin']) {
    assert.equal(ete[L].length,L==='proche'?3:2);assert.equal(hiver[L].length,1);
    assert.equal(ete[L][0].mat,A.matiere('ecorce'));assert(ete[L][0].boisArbre);assert(ete[L].slice(1).every(o=>o.mat===27&&!o.boisArbre));
    if(L==='proche')assert.notDeepEqual(ete[L][1].color,ete[L][2].color);
    for(const o of ete[L].concat(hiver[L]))for(const k of ['p','s','r'])assert.deepEqual(o[k],pose[k]);
    assert.equal(hiver[L][0].shape,A.nomFormeNue(L==='loin','high',2));
    assert(!ete[L].some(o=>o.collision||o.solidePhysX),'feuilles et branches visuelles ne deviennent pas obstacles');
  }
});
verifier('installation complète, sans formes absentes ni réévaluation en course',()=>{
  assert.equal(A.installer(null),false);const formes=new Map();assert(A.installer({forme:(n,t)=>formes.set(n,t)}));
  let triangles=0;for(const f of formes.values())triangles+=f.length;assert(triangles<300000);
  for(const e of A.ESSENCES)for(const q of A.QUALITES)for(let v=0;v<A.VARIANTES;v++)for(const nu of [false,true]) {
    const m=A.modeles(e,q,{p:[0,0,0],s:[1,1,1]},{variante:v,nu});
    for(const o of m.proche.concat(m.loin))assert(formes.has(o.shape),o.shape);
  }
  const avant=hash(A.forme('feuillu',false,'high'));
  delete require.cache[require.resolve('../src/botanique.js')];require('../src/botanique.js');
  assert.equal(hash(globalThis.BITUME.botanique.forme('feuillu',false,'high')),avant);
});
console.log(JSON.stringify({controles,comptes:Object.fromEntries(A.ESSENCES.map(e=>[e,Object.fromEntries(A.QUALITES.map(q=>[q,{...A.organes(e,q),proche:total(e,false,q),loin:total(e,true,q)}]))]))}));
