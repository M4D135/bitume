// Une quantité de feuilles ne suffit pas : vue depuis la route, une couronne ne doit pas être défoliée.
// Projection indépendante du générateur, dans la même boîte pour les trois qualités, variantes et LOD.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);require('../src/botanique.js');
const A=globalThis.BITUME.botanique,ANGLES=[0,Math.PI/4,Math.PI/2,Math.PI*3/4],PIXELS=240;
const proj=(p,a)=>[p[0]*Math.cos(a)-p[2]*Math.sin(a),p[1]];
function masque(triangles,angle,b) {
  const W=Math.ceil((b[2]-b[0])*PIXELS),H=Math.ceil((b[3]-b[1])*PIXELS),m=new Uint8Array(W*H);
  for(const t of triangles) {
    const [a,c,d]=t.slice(0,3).map(p=>{const q=proj(p,angle);return [(q[0]-b[0])*PIXELS,(q[1]-b[1])*PIXELS];});
    const dx1=c[0]-a[0],dy1=c[1]-a[1],dx2=d[0]-a[0],dy2=d[1]-a[1],det=dx1*dy2-dy1*dx2;
    if(Math.abs(det)<1e-10)continue;
    const x0=Math.max(0,Math.floor(Math.min(a[0],c[0],d[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],c[0],d[0])));
    const y0=Math.max(0,Math.floor(Math.min(a[1],c[1],d[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],c[1],d[1])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
      const px=x+.5-a[0],py=y+.5-a[1],u=(px*dy2-py*dx2)/det,v=(dx1*py-dy1*px)/det;
      if(u>=0&&v>=0&&u+v<=1)m[y*W+x]=1;
    }
  }
  return {m,n:m.reduce((s,x)=>s+x,0)};
}
const minima={feuillu:[.13,.20,.27],pin:[.15,.21,.23],conifere:[.085,.12,.20]},mesures={};
for(const e of A.ESSENCES)for(const angle of ANGLES) {
  const b=[Infinity,Infinity,-Infinity,-Infinity];
  for(const q of A.QUALITES)for(let v=0;v<A.VARIANTES;v++)for(const loin of [false,true])
    for(const t of A.forme(e,loin,q,'toutes',v))for(const p of t.slice(0,3)) {
      const [x,y]=proj(p,angle);b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);
    }
  for(let qi=0;qi<A.QUALITES.length;qi++)for(let v=0;v<A.VARIANTES;v++) {
    const q=A.QUALITES[qi],p=masque(A.forme(e,false,q,'toutes',v),angle,b),l=masque(A.forme(e,true,q,'toutes',v),angle,b);
    const couverture=p.n/p.m.length,ratio=l.n/p.n;let intersection=0,union=0;
    for(let i=0;i<p.m.length;i++){if(p.m[i]&&l.m[i])intersection++;if(p.m[i]||l.m[i])union++;}
    assert(couverture>=minima[e][qi],`${e}/${q}/${v} : la couronne reste feuillue vue de côté`);
    assert(couverture<.75,'houppier ajouré, sans coque opaque');
    assert(ratio>.80&&ratio<1.70,`${e}/${q}/${v} : le LOD conserve la masse foliaire`);
    assert(intersection/union>.28,`${e}/${q}/${v} : les masses de feuilles restent dans les mêmes zones`);
    const cle=e+'/'+q;mesures[cle]=Math.min(mesures[cle]??1,couverture);
  }
}
for(const q of A.QUALITES)for(let v=0;v<A.VARIANTES;v++) {
  const feuilles=A.forme('feuillu',false,q,'toutes',v).flatMap(t=>t.slice(0,3).map(p=>p[1])).sort((a,b)=>a-b);
  const sommetBois=Math.max(...A.forme('feuillu',false,q,'bois',v).flatMap(t=>t.slice(0,3).map(p=>p[1])));
  assert(sommetBois<feuilles[Math.floor(feuilles.length*.99)]+.06,'pas de flèche nue au-dessus de la vraie canopée');
}
console.log('ok couronnes ajourées dans quatre directions, couverture conservée au LOD, sommet feuillu');
console.log(JSON.stringify({couverturesMinimales:mesures}));
