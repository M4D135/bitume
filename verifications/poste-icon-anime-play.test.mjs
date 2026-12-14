import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='icon-anime-play';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
function charger(){
  const interdit=nom=>()=>{throw Error('interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,2);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,2);
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-icon-anime-play-(gauche|droite)$/);
    assert.equal(p.groupe,nom);assert.equal(p.mat,17);assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.couleur[0]>p.couleur[1]&&p.couleur[1]>p.couleur[2]);
    const aretes=new Map(), cle=v=>v.map(a=>Math.round(a*1e12)).join(',');
    let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle dégénéré');
      for(const u of ns){proche(Math.hypot(...u),1,1e-6);assert.ok(dot(n,u)/aire>1e-8,'normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(const [e0,e1] of [[a,b],[b,c],[c,a]]){
        const A=cle(e0),B=cle(e1),k=A<B?A+';'+B:B+';'+A;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=A<B?1:-1;aretes.set(k,e);
      }
    }
    for(const [n,s] of aretes.values()){assert.equal(n,2,'volume fermé');assert.equal(s,0,'arête orientée');}
    assert.ok(volume>0,'volume orienté vers extérieur');total+=p.tri.length;
  }
  assert.equal(total,niveau===1?32:192);assert.ok(total<=(niveau===1?50:400));
  if(niveau===0)assert.ok(lisses>0,'biseaux lissés');
  const {min,max}=bornes(pieces);
  proche(min[1],0);proche(max[1],.020);proche(min[2]+max[2],0);
  assert.ok(max[2]-min[2]<=.020+1e-9);assert.ok(max[0]-min[0]<=.0013+1e-9);
}
test('enveloppe, placement et absence de dépendances',()=>{
  const m=charger();assert.equal(m.dureeMs,200);assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);
  assert.ok(m.placement.pas>=2*m.placement.rayon);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"])/);
});
for(const niveau of [0,1])test('volumes, cotes, normales et budget LOD '+niveau,()=>{
  const m=charger();
  for(const pixelsParMetre of [600,1000,4000])for(let tempsMs=0;tempsMs<=200;tempsMs+=2)verifier(m.creer({niveau,tempsMs,pixelsParMetre}),niveau);
});
test('lecture en triangle, pause en barres, épaisseur de 2 px durant le morphing',()=>{
  const m=charger();
  for(const pixelsParMetre of [600,1000,4000]){
    const w=2/pixelsParMetre;
    for(let tempsMs=0;tempsMs<=200;tempsMs+=2){
      const [g,d]=m.creer({niveau:1,tempsMs,pixelsParMetre});
      const G=bornes([g]);proche(G.max[2]-G.min[2],w);
      // Les quatre triangles du cap de droite ont leurs sommets dans le plan yz.
      const [ob,tip,itip]=d.tri[0];const [,,ib]=d.tri[2];
      const a=sub(tip,ob),b=sub(ib,ob),c=sub(itip,tip);
      proche(Math.abs(cross(a,b)[0])/Math.hypot(...a),w);
      proche(Math.abs(cross(a,c)[0])/Math.hypot(...a),w);
      // Coutures jointives à t=0 ; les extrémités suivent les mêmes hauteurs,
      // puis le bord intérieur du chevron quitte celui de la barre gauche.
      proche(ib[1],g.tri[0][1][1]);assert.ok(ib[2]>=G.max[2]-1e-9);
    }
    const debut=m.creer({niveau:1,pixelsParMetre}),fin=m.creer({niveau:1,pixelsParMetre,pause:true});
    proche(bornes(debut).max[2]-bornes(debut).min[2],.018);
    proche(bornes(fin).max[2]-bornes(fin).min[2],.012);
    for(const p of fin){const b=bornes([p]);proche(b.max[2]-b.min[2],w);}
    assert.ok(bornes([fin[0]]).max[2]<bornes([fin[1]]).min[2]);
  }
});
test('chronologie réversible, bornée et continue, 200 ms',()=>{
  const m=charger();proche(m.progression(0),0);proche(m.progression(100),.5);proche(m.progression(200),1);
  for(const niveau of [0,1]){
    const debut=hash(m.creer({niveau})),fin=hash(m.creer({niveau,pause:true}));
    assert.notEqual(debut,fin);assert.equal(hash(m.creer({niveau,tempsMs:-1})),debut);assert.equal(hash(m.creer({niveau,tempsMs:201})),fin);
    assert.equal(hash(m.creer({niveau,tempsMs:0,inverse:true})),fin);assert.equal(hash(m.creer({niveau,tempsMs:200,inverse:true})),debut);
    for(let t=0;t<=200;t+=10){const a=m.creer({niveau,tempsMs:t}),b=m.creer({niveau,tempsMs:200-t,inverse:true});
      for(let i=0;i<a.length;i++)for(let j=0;j<a[i].tri.length;j++)for(let k=0;k<6;k++)for(let l=0;l<3;l++)proche(a[i].tri[j][k][l],b[i].tri[j][k][l],1e-7);
    }
  }
});
test('déterminisme, saisons sans effet, options invalides, créations indépendantes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,tempsMs:76}),h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,46,-7,'bitume',NaN])assert.equal(hash(a.creer({...o,saison,graine,vent:1})),h);
    assert.equal(hash(b.creer(o)),h);const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=0;assert.equal(hash(a.creer(o)),h);
    assert.equal(hash(a.creer({niveau,tempsMs:NaN,pixelsParMetre:Infinity})),hash(a.creer({niveau})));
  }
  for(const o of [null,undefined,0,false,'pause',{}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
