import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/marque-frein.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/marque-frein.js'});
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,
    performance:Object.freeze({now:interdit}),crypto:Object.freeze({getRandomValues:interdit})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {api:contexte.BITUME.poste['marque-frein'],contexte};
}
function empreinte(e){
  const h=createHash('sha256');
  for(const a of [e.positions.subarray(0,e.nbSommets*3),e.opacites.subarray(0,e.nbSommets),
    e.indices.subarray(0,e.nbIndices),e.normale])h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
  return h.digest('hex');
}
const proche=(a,b,t=2e-5)=>assert.ok(Math.abs(a-b)<t,String(a)+" != "+String(b));
const graines=[0,1,46,-17,0xffffffff,'gomme',''];

test('registre autonome, taille et fonctions',()=>{
  const {api,contexte}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['marque-frein','temoin']);
  for(const nom of ['creer','opacite','actualiser'])assert.equal(typeof api[nom],'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
});

test('opacité pure, croissante, bornée, bords et extrémités transparents',()=>{
  const {api}=charger();
  for(const g of graines)for(let i=1;i<40;i++)for(let j=-10;j<=10;j++){
    const x=i*.1,z=j*.01,l=4;
    let avant=0;
    for(const f of [0,.15,.4,.7,1,2]){
      const a=api.opacite(x,z,l,f,g);
      assert.ok(Number.isFinite(a)&&a>=avant&&a<=.94);
      if(Math.abs(z)<.1&&f>0&&f<=1)assert.ok(a>avant);
      if(Math.abs(z)>=.1)assert.equal(a,0);
      avant=a;
    }
  }
  for(const x of [-1,0,4,5,NaN,Infinity,-Infinity,Number.MAX_VALUE])assert.equal(api.opacite(x,0,4,1),0);
  for(const z of [-.2,.1,.2,NaN,Infinity])assert.equal(api.opacite(2,z,4,1),0);
  for(const l of [0,-1,NaN,Infinity])assert.equal(api.opacite(2,0,l,1),0);
  for(const f of [-1,NaN,Infinity,undefined])assert.equal(api.opacite(2,0,4,f),0);
  assert.ok(Number.isFinite(api.opacite(2,0,Number.MAX_VALUE,1)));
});

for(const niveau of [0,1])test('cotes, normales, indices, pente et budget LOD '+niveau,()=>{
  const {api}=charger();
  for(const g of graines){
    const e=api.creer({graine:g,niveau,longueurMax:64});
    for(const l of [.015,.2,3.8,24,64,100]){
      const dx=.6,dz=.8,pente=.17,devers=-.08, longueur=Math.min(l,64);
      assert.equal(api.actualiser(e,2,1,-3,dx,dz,l,.82,pente,devers),e.nbIndices);
      assert.equal(e.longueur,longueur);
      assert.ok(e.triangles>0&&e.triangles<=(niveau?512:8192));
      assert.equal(e.nbIndices,e.triangles*3);
      const p=e.positions,a=e.opacites,n=e.normale,b=e.bandes;
      proche(Math.hypot(...n),1);assert.ok(n[1]>0);
      assert.ok(e.nbSommets<=p.length/3&&e.nbIndices<=e.indices.length);
      for(let k=0;k<e.nbSommets;k++){
        const x=p[k*3]-2,y=p[k*3+1]-1,z=p[k*3+2]+3;
        assert.ok([x,y,z,a[k]].every(Number.isFinite));
        const u=x*dx+z*dz,v=-x*dz+z*dx;
        proche(v,.2*(k%(b+1)/b-.5));
        assert.ok(u>=-2e-5&&u<=longueur+2e-5);
        proche(y,.002+pente*u+devers*v);
        assert.ok(a[k]>=0&&a[k]<=.94);
        if(k%(b+1)===0||k%(b+1)===b||k<b+1||k>=e.nbSommets-b-1)proche(a[k],0);
      }
      const fin=(e.nbSommets-b-1)*3;
      proche((p[fin]-p[0])*dx+(p[fin+2]-p[2])*dz,longueur);
      for(let k=0;k<e.nbIndices;k+=3){
        const i=e.indices[k]*3,j=e.indices[k+1]*3,q=e.indices[k+2]*3;
        assert.ok(Math.max(i,j,q)<e.nbSommets*3);
        const ax=p[j]-p[i],ay=p[j+1]-p[i+1],az=p[j+2]-p[i+2];
        const bx=p[q]-p[i],by=p[q+1]-p[i+1],bz=p[q+2]-p[i+2];
        assert.ok((ay*bz-az*by)*n[0]+(az*bx-ax*bz)*n[1]+(ax*by-ay*bx)*n[2]>0);
      }
    }
  }
});

test('déterminisme, variation des graines, saisons neutres, indépendance',()=>{
  const a=charger().api,b=charger().api, vus=new Set();
  for(const g of graines){
    const e=a.creer({graine:g});a.actualiser(e,0,0,0,1,0,5,.9);const h=empreinte(e);vus.add(h);
    for(const saison of ['printemps','ete','automne','hiver']){
      const o=Object.freeze({graine:g,saison});const autre=b.creer(o);
      b.actualiser(autre,0,0,0,1,0,5,.9);assert.equal(empreinte(autre),h);
      assert.notEqual(autre.positions,e.positions);
    }
    a.actualiser(e,1,0,0,0,1,2,.4);a.actualiser(e,0,0,0,1,0,5,.9);assert.equal(empreinte(e),h);
  }
  assert.equal(vus.size,graines.length);
  const proche=a.creer(),loin=a.creer({niveau:1});
  a.actualiser(proche,0,0,0,1,0,5,1);a.actualiser(loin,0,0,0,1,0,5,1);
  assert.ok(loin.triangles<proche.triangles);
});

test('tampons stables, aucune construction après creer, arrêt sûr',()=>{
  const {api,contexte}=charger(),e=api.creer({longueurMax:.2});
  const refs=[e.positions,e.opacites,e.indices,e.normale,e.couleur];
  vm.runInContext('for(const n of ["Array","Float32Array","Uint16Array","ArrayBuffer","Object","Map","Set"]) globalThis[n]=function(){throw Error("Allocation "+n)}',contexte);
  for(let i=0;i<60;i++)api.actualiser(e,0,0,0,1,0,.1,.5);
  for(const [i,n] of ['positions','opacites','indices','normale','couleur'].entries())assert.equal(e[n],refs[i]);
  assert.ok(e.nbSommets>0&&e.opacites.some(a=>a>0));
  for(const params of [[0,0,0,1,0,0,1],[0,0,0,0,0,1,1],[NaN,0,0,1,0,1,1],
    [0,0,0,Infinity,0,1,1],[0,0,0,1,0,NaN,1],[0,0,0,1,0,1,0]]){
    assert.equal(api.actualiser(e,...params),0);assert.equal(e.nbIndices,0);assert.equal(e.nbSommets,0);
  }
});
