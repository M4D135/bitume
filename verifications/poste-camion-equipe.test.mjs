import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/camion-equipe.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/camion-equipe.js'});
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const registre={poste:{temoin},temoin};
  const contexte=vm.createContext({BITUME:registre,Math:Object.freeze(math),Date:interdit('Date'),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),
    crypto:Object.freeze({getRandomValues:interdit('crypto.getRandomValues')})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  return {api:registre.poste['camion-equipe'],registre,temoin,creer(options){
    contexte.optionsDeTest=options;
    try{return vm.runInContext("BITUME.poste['camion-equipe'].creer(optionsDeTest)",contexte,{timeout:3000});}
    finally{delete contexte.optionsDeTest;}
  }};
}

function suites(test,assert,charger,source,octets){
  const nom='camion-equipe', graines=[0,1,116,-17,0xffffffff,20261214,'ecurie',''], saisons=['printemps','ete','automne','hiver'];
  const matieres=new Set([1.125,1.25,7,7.25,7.375,16,17,26]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const signature=JSON.stringify, compter=ps=>ps.reduce((s,p)=>s+p.tri.length,0);
  function volumes(p,desc){
    const sommets=new Map(),aretes=new Map(),parents=p.tri.map((_,i)=>i);
    const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const sommet=v=>{const k=signature(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
    p.tri.forEach((t,i)=>{
      const ids=t.slice(0,3).map(sommet);
      for(let j=0;j<3;j++){
        const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
        if(!aretes.has(k))aretes.set(k,[]);
        const e=aretes.get(k);
        if(e.length)parents[racine(i)]=racine(e[0][0]);
        e.push([i,a<b?1:-1]);
      }
    });
    for(const [k,e] of aretes){
      assert.equal(e.length,2,desc+' arête fermée '+k);
      assert.equal(e[0][1]+e[1][1],0,desc+' arête orientée '+k);
    }
    const composantes=new Map();
    p.tri.forEach((t,i)=>{
      const id=racine(i);
      if(!composantes.has(id))composantes.set(id,{o:t[0],v:0});
      const c=composantes.get(id);
      c.v+=dot(sub(t[0],c.o),cross(sub(t[1],c.o),sub(t[2],c.o)))/6;
    });
    for(const c of composantes.values())assert.ok(c.v>0,desc+' volume positif');
  }
  function verifier(ps,niveau,graine){
    const d='LOD '+niveau+', '+graine;
    assert.ok(Array.isArray(ps)&&ps.length>0&&ps.length<=14,d+' pièces');
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
    let lisses=0,rampe=0,echelle=0,obstacle=0;
    for(const p of ps){
      const desc=d+' '+p.nom;
      assert.match(p.nom,/^poste-camion-equipe-.+$/);
      assert.ok(!noms.has(p.nom),desc+' nom unique');noms.add(p.nom);
      assert.equal(p.groupe,nom,desc+' groupe');
      assert.ok(matieres.has(p.mat),desc+' matière');
      assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1),desc+' couleur');
      assert.ok(Array.isArray(p.tri)&&p.tri.length>0,desc+' triangles');
      for(const t of p.tri){
        assert.ok(t.length===6&&t.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)),desc+' six vecteurs finis');
        const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
        assert.ok(aire>1e-12,desc+' triangle non dégénéré');
        for(const n of [na,nb,nc]){
          assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,desc+' normale unitaire');
          assert.ok(dot(f,n)/aire>1e-8,desc+' normale extérieure');
        }
        if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
        for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        const centre=a.map((v,i)=>(v+b[i]+c[i])/3);
        if(centre[0]<-4.1&&centre[1]>1.20&&centre[1]<1.38&&Math.abs(centre[2])<1.18)rampe++;
        if(centre[0]<-4.5&&centre[1]<1.18&&centre[2]>1.3)echelle++;
        if(centre[0]>-4.01&&centre[0]<-3.89&&centre[1]>1.45&&centre[1]<3.38&&Math.abs(centre[2])<.95)obstacle++;
      }
      volumes(p,desc);
    }
    assert.ok(lisses>0,d+' normales lissées');
    assert.equal(min[0],-5.5);assert.equal(max[0],5.5);
    assert.ok(Math.abs(min[1])<1e-8&&max[1]>=3.6&&max[1]<3.8,d+' sol et hauteur');
    assert.ok(min[2]>=-1.6&&max[2]<=1.85,d+' largeur échelle incluse');
    assert.ok(rampe>0&&echelle>0&&obstacle===0,d+' hayon, échelle et ouverture libre');
    assert.ok(compter(ps)<=(niveau?1300:11000),d+' budget');
    assert.equal(compter(ps),niveau?1256:10352,d+' comptage reproductible');
    for(const k of ['rouge','ivoire','vitres','gomme','acier','bois'])assert.ok(noms.has('poste-'+nom+'-'+k),d+' matière conservée '+k);
  }
  test('camion : module autonome, taille et placement',()=>{
    const {api,registre,temoin}=charger();
    assert.equal(registre.temoin,temoin);assert.equal(registre.poste.temoin,temoin);
    assert.deepEqual(Object.keys(registre.poste).sort(),[nom,'temoin']);
    assert.equal(typeof api.creer,'function');
    const p=api.placement;
    assert.ok(Array.isArray(p.recul)&&p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
    assert.ok(p.pas>11&&p.rayon>=5.5&&p.souplesse===0&&p.raccord===0);
    assert.ok(octets<=14000,'limite 14 Ko');
    const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
    assert.doesNotMatch(code,/\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
    assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
    assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);
  });
  for(const niveau of [0,1])test('camion : géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
    const {creer}=charger();
    for(const graine of graines)verifier(creer({graine,niveau}),niveau,graine);
  });
  test('camion : déterminisme entre VM, variations de graine et options immuables',()=>{
    const a=charger(),b=charger();
    for(const niveau of [0,1]){
      const options=Object.freeze({graine:116,niveau}),attendu=signature(a.creer(options));
      assert.notEqual(signature(a.creer({graine:117,niveau})),attendu);
      assert.equal(signature(a.creer(options)),attendu);
      assert.equal(signature(b.creer(options)),attendu);
      assert.deepEqual(options,{graine:116,niveau});
    }
  });
  test('camion : quatre saisons et vent sans effet sur le véhicule rigide',()=>{
    const {creer}=charger();
    for(const niveau of [0,1]){
      const attendu=signature(creer({niveau}));
      for(const saison of saisons)assert.equal(signature(creer({niveau,saison,vent:1})),attendu);
    }
  });
  test('camion : valeurs non finies, absentes ou hors domaine',()=>{
    const {creer}=charger(),defaut=signature(creer());
    for(const options of [null,false,0,'camion',{}])assert.equal(signature(creer(options)),defaut);
    for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(signature(creer({graine})),defaut);
    for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(signature(creer({niveau})),defaut);
  });
  test('camion : aucun tableau mutable partagé entre créations',()=>{
    const {creer}=charger();
    for(const niveau of [0,1]){
      const a=creer({niveau}),b=creer({niveau}),attendu=signature(b);
      a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
      assert.equal(signature(b),attendu);
      assert.equal(signature(creer({niveau})),attendu);
    }
  });
}

suites(test,assert,charger,source,Buffer.byteLength(source,'utf8'));
