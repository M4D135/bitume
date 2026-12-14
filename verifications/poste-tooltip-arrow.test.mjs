import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tooltip-arrow.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tooltip-arrow.js'});
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),performance:Object.freeze({now:interdit('performance.now')}),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),
    require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin','tooltip-arrow']);
  return {f:contexte.BITUME.poste['tooltip-arrow'],contexte};
}
const empreinte=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
const proche=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<=eps,String(a)+' ≠ '+String(b));
function verifier(s){
  assert.ok([...s.sommets,...s.indices,s.angle,s.ancrageX,s.ancrageY,s.pointeX,s.pointeY,
    s.normaleX,s.normaleY,s.largeurBase,s.hauteur].every(Number.isFinite));
  if(!s.visible){assert.equal(s.nombreTriangles,0);assert.equal(s.nombreSommets,0);
    assert.equal(s.cote,null);assert.ok(s.sommets.every(v=>v===0));return;}
  assert.equal(s.nombreTriangles,13);assert.equal(s.nombreSommets,14);
  assert.equal(s.sommets.length,28);assert.equal(s.indices.length,39);
  assert.ok(s.largeurBase>=1&&s.largeurBase<=12);
  assert.ok(s.hauteur>=.25&&s.hauteur<=6);
  proche(Math.hypot(s.normaleX,s.normaleY),1);
  const dx=s.pointeX-s.ancrageX,dy=s.pointeY-s.ancrageY;
  proche(dx*s.normaleX+dy*s.normaleY,s.hauteur,1e-7);
  proche(Math.atan2(dy,dx),s.angle);
  const a=s.sommets;
  proche(a[14],s.pointeX);proche(a[15],s.pointeY);
  for(let i=0;i<s.indices.length;i+=3){
    const u=s.indices[i]*2,v=s.indices[i+1]*2,w=s.indices[i+2]*2;
    assert.ok(u<a.length&&v<a.length&&w<a.length);
    const aire=(a[v]-a[u])*(a[w+1]-a[u+1])-(a[v+1]-a[u+1])*(a[w]-a[u]);
    assert.ok(aire>0,'triangle non dégénéré, sens horaire');
  }
  // Les deux extrémités du liseré sont sur le bord ; le pied est enterré.
  for(const i of [s.debutTrait,s.finTrait]){
    proche((a[2*i]-s.ancrageX)*s.normaleX+(a[2*i+1]-s.ancrageY)*s.normaleY,0,1e-7);
  }
  for(const i of [1,13])assert.ok((a[2*i]-s.ancrageX)*s.normaleX+(a[2*i+1]-s.ancrageY)*s.normaleY<0);
}

test('tooltip-arrow : registre autonome, capacité et API',()=>{
  const {f}=charger();const s=f.creer();verifier(s);
  assert.equal(s.sommets.constructor.name,'Float64Array');
  assert.equal(s.indices.constructor.name,'Uint16Array');
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  assert.doesNotMatch(code.slice(code.indexOf('function calculer(')),/\bnew\s|\.slice\(|\.map\(|\.filter\(|Array\.from\(/);
});

test('tooltip-arrow : 4 faces, dimensions nominales et suivi en temps réel',()=>{
  const {f}=charger();const s=f.creer();
  for(const [x,y,cote,ax,ay,px,py] of [
    [70,0,'haut',70,28,70,22],[140,49,'droite',116,49,122,49],
    [70,100,'bas',70,70,70,76],[0,49,'gauche',24,49,18,49]]){
    assert.equal(f.calculer(s,24,28,92,42,x,y,9),s);verifier(s);
    assert.equal(s.cote,cote);proche(s.ancrageX,ax);proche(s.ancrageY,ay);
    proche(s.pointeX,px);proche(s.pointeY,py);proche(s.hauteur,6);proche(s.largeurBase,12);
  }
  for(let x=45;x<=95;x+=.25){f.calculer(s,24,28,92,42,x,0,9);proche(s.pointeX,x);proche(s.pointeY,22);}
  f.calculer(s,39,48,92,42,85,0,9);proche(s.ancrageX,85);proche(s.ancrageY,48);
});

test('tooltip-arrow : coins, biais directionnel et cible proche',()=>{
  const {f}=charger();const s=f.creer();
  f.calculer(s,24,28,92,42,33,8,9);verifier(s);
  proche(s.ancrageX,39);proche(s.pointeX,37.2);proche(s.pointeY,22);
  const a=s.sommets;
  assert.ok(a[4]>=33&&a[24]<=107,'liseré limité au segment rectiligne');
  // Le premier segment du raccord est plus tangent au panneau que le flanc.
  const pente=(i,j)=>Math.abs((a[j*2+1]-a[i*2+1])/(a[j*2]-a[i*2]));
  assert.ok(pente(2,3)<pente(6,7));
  f.calculer(s,24,28,92,42,70,24,9);verifier(s);proche(s.pointeY,24);proche(s.hauteur,4);
  f.calculer(s,57,38,26,22,94,34,8);verifier(s);proche(s.largeurBase,6);
  f.calculer(s,24,28,92,42,70,45,9);verifier(s);assert.equal(s.visible,false);
});

test('tooltip-arrow : géométrie finie et orientation sur une grille de positions',()=>{
  const {f}=charger();const s=f.creer();let visibles=0;
  for(const x of [0,999800])for(const w of [1,3,14,26,92])for(const h of [1,3,14,22,42])
    for(const r of [0,1,8,50])for(let i=-16;i<=w+16;i+=4.3)for(let j=-16;j<=h+16;j+=4.3){
      f.calculer(s,x,x,w,h,x+i,x+j,r);verifier(s);
      if(s.visible){visibles++;const v=(x+i-s.ancrageX)*s.normaleX+(x+j-s.ancrageY)*s.normaleY;
        assert.ok(v+1e-7>=s.hauteur);}
    }
  assert.ok(visibles>10000);
});

test('tooltip-arrow : NaN, infinis, coordonnées et dimensions invalides',()=>{
  const {f}=charger();const s=f.creer();const valide=[24,28,92,42,70,0];
  for(let i=0;i<6;i++)for(const v of [NaN,Infinity,-Infinity,undefined,null,'2']){
    f.calculer(s,...valide);assert.ok(s.visible);
    const args=valide.slice();args[i]=v;f.calculer(s,...args);verifier(s);assert.equal(s.visible,false);
  }
  for(const args of [[0,0,0,5,0,-1],[0,0,5,-1,0,-1],[1e7,0,10,10,0,0],[0,0,20,20,10,-.1]]){
    f.calculer(s,...args);verifier(s);assert.equal(s.visible,false);
  }
  f.calculer(s,...valide,NaN);const hash=empreinte(s);f.calculer(s,...valide,8);assert.equal(empreinte(s),hash);
});

test('tooltip-arrow : indépendance, déterminisme et réutilisation des buffers',()=>{
  const {f,contexte}=charger();const autre=charger().f;const a=f.creer(),b=f.creer(),c=autre.creer();
  const sommets=a.sommets,indices=a.indices,keys=Object.keys(a).join(',');
  assert.notEqual(sommets,b.sommets);assert.notEqual(indices,b.indices);
  f.calculer(b,24,28,92,42,70,0,9);autre.calculer(c,24,28,92,42,70,0,9);
  const attendu=empreinte(b);assert.equal(empreinte(c),attendu);
  // Toute nouvelle construction de tableau typé pendant calculer ferait échouer cet appel.
  vm.runInContext('Float64Array=Uint16Array=Array=function(){throw Error("allocation")}',contexte);
  for(let i=0;i<10000;i++){
    f.calculer(a,24,28,92,42,20+i%120,i%100,9);
    assert.equal(a.sommets,sommets);assert.equal(a.indices,indices);assert.equal(Object.keys(a).join(','),keys);
  }
  f.calculer(a,24,28,92,42,70,0,9);assert.equal(empreinte(a),attendu);
  a.sommets[0]=123;assert.equal(empreinte(b),attendu);assert.equal(empreinte(c),attendu);
});
