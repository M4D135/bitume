/* Projection CPU d'une parcelle plane. Les quatre positions d'échantillon
   sont un motif de contrôle, pas une mesure du rasteriseur Metal. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const zlib=require('node:zlib');
assert.equal(process.argv.length,3,'node tests/prairie-radiance.cjs <ressources>');
const lire=nom=>fs.readFileSync(path.join(process.argv[2],nom));
const metal=fs.readFileSync(path.join(__dirname,'..','Piste.metal'),'utf8').replace(/\s/g,'');
for(const formule of [
  'float3 p [[centroid_perspective]];', 'float2 uv [[centroid_perspective]];', 'half3 pigment [[flat]];',
  'float4 poids=float4(1.f-max(s,z),max(z-s,0.f),min(s,z),max(s-z,0.f));',
  'float3(dot(poids,r*r),dot(poids,g*g),dot(poids,b*b))*(1.f/65025.f)',
  'pigmentRive(pigments[local*4u+saison],(t.d.w+u)/t.a.w,z)',
  'pigment*=1.f-.35f*.79f*v.temps.w*v.gazon.w*(1.f-smoothstep(.48f,.78f,pigment.b));',
  'float fibre=.30f+saturate(f.uv.x)+.46f*f.uv.y;',
  'float blond=(.18f+.53f*pointe)*(.55f+.55f*f.uv.y)*(1.f-smoothstep(3.f,42.f,d));',
  'float3 c=float3(f.pigment)*fibre*(diffus(v)+source(v)*(saturate(v.soleil.y)*e));'
])assert.ok(metal.includes(formule.replace(/\s/g,'')),formule);
function alea(x){
  x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>8)/16777216;
}
function lisse(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
const echantillons=[[3/8,1/8],[7/8,3/8],[1/8,5/8],[5/8,7/8]];
function projection(champ,fps){
  const focale=1710/Math.tan(champ*Math.PI/360);
  let couverts=0,horsCentre=0,horsCentroide=0;
  for(let ligne=147;ligne>=42;ligne-=90/fps)for(let i=0;i<234;i++){
    const z=alea(3*i),u=alea(3*i+1),r=alea(3*i+2),h=.058+.197*r;
    const x=7+4.3*z,d=ligne+u/1.35;
    const base=.034*(1-lisse(42,145,Math.hypot(x,.779,d)));
    if(!base)continue;
    function sommet(b,y){
      const iz=1/(d+(.5-z)*b);
      return [1710+focale*(x+(.5-u)*b)*iz,1073+focale*(.779+.019-y)*iz,iz];
    }
    const [xa,ya,ia]=sommet(base,0),[xb,yb,ib]=sommet(-base,0),[xc,yc,ic]=sommet(.42*h,h);
    const det=(yb-yc)*(xa-xc)+(xc-xb)*(ya-yc);
    // Coordonnée verticale de la lame, avec correction de perspective.
    function niveau(x,y,masquer){
      const a=((yb-yc)*(x-xc)+(xc-xb)*(y-yc))/det,b=((yc-ya)*(x-xc)+(xa-xc)*(y-yc))/det,c=1-a-b;
      if(masquer&&Math.min(a,b,c)<0)return -1;
      return c*ic/(a*ia+b*ib+c*ic);
    }
    const finX=Math.ceil(Math.max(xa,xb,xc)),finY=Math.ceil(Math.max(ya,yb,yc));
    for(let py=Math.floor(Math.min(ya,yb,yc));py<finY;py++)
      for(let px=Math.floor(Math.min(xa,xb,xc));px<finX;px++){
        for(const [dx,dy] of echantillons){
          const t=niveau(px+dx,py+dy,true);
          if(t<.019/h)continue;
          const centre=niveau(px+.5,py+.5,false);
          if(!(centre>=0&&centre<=1))horsCentre++;
          if(!(t>=0&&t<=1))horsCentroide++;
          couverts++;
          break;
        }
      }
  }
  assert.ok(couverts>0&&horsCentre>0,'Le témoin doit reproduire les extrapolations');
  assert.equal(horsCentroide,0);
  console.log({champ,fps,couverts,horsCentre,horsCentroide});
}
for(const champ of [45,65,105])for(const fps of [7,60])projection(champ,fps);

// Intégrer la rampe sur la partie visible des triangles, sans texture,
// ombre portée ni voile. La largeur aléatoire est indépendante de r.
let energie=0,aire=0;
for(let i=0;i<10000;i++){
  const r=(i+.5)/10000,h=.058+.197*r,t=.019/h;
  const a=h*(1-t)**2;
  energie+=a*(.30+t+(1-t)/3+.46*r);
  aire+=a;
}
const rampe=energie/aire;
assert.ok(Math.abs(rampe-1)<.002,'Radiance moyenne de la rampe');
let pistes=0,bandes=0,raccord=0;
for(const ligne of lire('index.txt').toString().trim().split('\n')){
  const [nom,,biome]=ligne.split('\t');
  if(['sierra','baikal','hiver'].includes(biome))continue;
  const sol=zlib.inflateRawSync(lire(nom+'.btd')),tons=zlib.inflateRawSync(lire(nom+'.saisons'));
  const n=sol.readUInt32LE(4),nb=sol.readUInt32LE(44);
  assert.ok(nb>0);assert.equal(tons.length,8+12*n);
  for(let i=0;i<nb;i++){
    const s=alea(i*2),z=alea(i*2+1);
    const poids=[1-Math.max(s,z),Math.max(z-s,0),Math.min(s,z),Math.max(s-z,0)];
    const ids=[0,1,2,3].map(j=>sol.readUInt32LE(sol.length+16*(i-nb)+4*j));
    for(const id of ids)assert.ok(id<n);
    for(const saison of [0,1,2,3]){
      const couleur=id=>saison===2?sol.readUInt32LE(48+20*id+16):
        tons.readUInt32LE(8+4*((saison===3?2:saison)*n+id));
      const coins=ids.map(couleur);
      let bleu;
      for(const decalage of [16,8,0]){
        const v=coins.map(c=>(((c>>>decalage)&255)/255)**2);
        const [a,b,c,d]=v;
        const terrain=s<z?a*(1-z)+b*(z-s)+c*s:a*(1-s)+c*z+d*(s-z);
        const pigment=v.reduce((sum,x,j)=>sum+poids[j]*x,0);
        if(decalage===16)bleu=terrain;
        for(const pluie of [0,1]){
          const solMouille=terrain*(1-.35*(.58+.42*.5)*pluie*(1-lisse(.48,.78,bleu)));
          const brin=pigment*rampe*(1-.35*.79*pluie*(1-lisse(.48,.78,bleu)));
          if(solMouille>0)raccord=Math.max(raccord,Math.abs(brin/solMouille-1));
          else assert.equal(brin,0);
        }
      }
    }
  }
  pistes++;bandes+=nb;
}
assert.equal(pistes,7);assert.ok(raccord<.002);
console.log({pistes,bandes,rampe,ecartRelatifModele:raccord});
