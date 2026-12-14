(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Harnais de compétition quatre points, posé dans le repère du siège.
  // x vers le volant, y vers le haut, z vers la droite. Toile de 50 mm.
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const frame = d => { const w=unit(d), u=unit(cross([1,0,0],w)); return [u,cross(w,u),w]; };
  function seed(g) {
    if (typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if (typeof g==='string') { let h=2166136261; for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619); return h>>>0; }
    return 196;
  }
  function rng(s) { return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s); t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; }; }
  // Volumes fermés y compris les cadres évidés. Normales pondérées par angle,
  // avec rupture locale seulement si un pli concave l'exige.
  function mesh(p,pts,faces,sharp=false) {
    const o=pts[0]; let vol=0;
    for(const [a,b,c] of faces) vol+=dot(sub(pts[a],o),cross(sub(pts[b],o),sub(pts[c],o)));
    if(vol<0) faces=faces.map(([a,b,c])=>[a,c,b]);
    const sums=pts.map(()=>[0,0,0]),incident=pts.map(()=>[]);
    const ns=faces.map(f=>{
      const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      f.forEach((i,j)=>{const a=sub(pts[f[(j+1)%3]],pts[i]),b=sub(pts[f[(j+2)%3]],pts[i]); const weight=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b)); sums[i]=add(sums[i],mul(n,weight)); incident[i].push([n,weight]);});
      return n;
    });
    const smooth=sums.map(unit);
    faces.forEach((f,i)=>p.tri.push([...f.map(j=>pts[j]),...f.map(j=>sharp?unit(incident[j].filter(([n])=>dot(n,ns[i])>.4).reduce((a,[n,w])=>add(a,mul(n,w)),[0,0,0])):dot(smooth[j],ns[i])>1e-7?smooth[j]:ns[i])]));
  }
  function rect(w,h,b=0) {
    return b ? [[-w+b,-h],[w-b,-h],[w,-h+b],[w,h-b],[w-b,h],[-w+b,h],[-w,h-b],[-w,-h+b]] : [[-w,-h],[w,-h],[w,h],[-w,h]];
  }
  function ringPoints(c,u,v,poly) { return poly.map(([a,b])=>add(c,add(mul(u,a),mul(v,b)))); }
  function quad(f,a,b,c,d){f.push([a,b,c],[a,c,d]);}
  function loft(p,rings,sharp=false) {
    const n=rings[0].length,k=rings.length,pts=rings.flat(),f=[];
    for(let i=0;i<k-1;i++) for(let j=0;j<n;j++){const h=(j+1)%n,a=i*n+j,b=i*n+h;quad(f,a,b,b+n,a+n);}
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[(k-1)*n,(k-1)*n+j,(k-1)*n+j+1]);
    mesh(p,pts,f,sharp);
  }
  function slab(p,c,u,v,poly,half){const w=cross(u,v);loft(p,[-1,1].map(s=>ringPoints(add(c,mul(w,s*half)),u,v,poly)),true);}
  function eye(p,c,u,v,out,inn,half){
    const w=cross(u,v),n=out.length,pts=[],f=[];
    for(const s of [-1,1]) for(const poly of [out,inn])pts.push(...ringPoints(add(c,mul(w,s*half)),u,v,poly));
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(f,i,j,j+2*n,i+2*n);quad(f,i+n,i+3*n,j+3*n,j+n);quad(f,i,i+n,j+n,j);quad(f,i+2*n,j+2*n,j+3*n,i+3*n);}
    mesh(p,pts,f);
  }
  const polyCircle=(n,r)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)]);
  const palette={toile:[29.125,[.019,.018,.017]],surpiqures:[29.125,[.078,.071,.064]],carbone:[7.125,[.032,.035,.039]],inox:[1.125,[.34,.35,.36]],acier:[1.25,[.49,.51,.53]],verrou:[1.125,[.105,.115,.125]]};
  B.poste.harnais={
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.48,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],byName={};
      function part(n){if(!byName[n]){const [mat,couleur]=palette[n];byName[n]={nom:'poste-harnais-'+n,tri:[],mat,couleur:couleur.slice(),groupe:'harnais'};pieces.push(byName[n]);}return byName[n];}
      const centre=[.137,.285,0];
      for(const s of [-1,1])for(const epaule of [true,false]){
        const j=(r()-.5)*.009;
        let path=epaule?[[-.29,.79,s*(.166+j*.35)],[-.15,.670,s*(.156+j)],[.015,.533,s*(.130+j)],[.112,.417,s*.080],[.137,.343,s*.043]]:[[-.065,.047,s*(.31+j*.35)],[.052,.124,s*(.259+j)],[.120,.218,s*.162],[.137,.267,s*.071]];
        if(loin)path=[path[0],mix(path[path.length-1],centre,.45)];
        const fr=path.map((c,i)=>frame(sub(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)])));
        const sec=rect(.025,.0018,loin?0:.0008);
        loft(part('toile'),path.map((c,i)=>ringPoints(c,fr[i][0],fr[i][1],sec)));
        const a=path[0], [u,v,w]=fr[0], mount=add(add(a,mul(w,-.012)),mul(v,-.006));
        if(loin){slab(part('carbone'),mount,mul(w,-1),v,[[-.020,.004],[.024,.004],[.024,-.004]],.033);}
        else{
          eye(part('carbone'),mount,u,mul(w,-1),rect(.036,.024,.004),rect(.027,.011,.002),.004);
          const end=path[path.length-1], [eu,ev,ew]=fr[fr.length-1];
          // Langues plates distinctes, engagées dans le verrou central.
          slab(part('inox'),add(end,mul(ew,.014)),eu,mul(ew,-1),rect(.019,.019),.0025);
          if(epaule){const c=mix(path[1],path[2],.3),[au,av,aw]=frame(sub(path[2],path[1]));eye(part('inox'),add(c,mul(av,.006)),au,mul(aw,-1),rect(.031,.017),rect(.0255,.010),.0025);}
          // Deux petites rangées de surpiqûres en relief près des languettes.
          const prev=path[path.length-2];
          for(const bord of [-1,1])for(const t of [.45,.72]){
            const c=add(add(mix(prev,end,t),mul(eu,bord*.021)),mul(ev,.0023));
            const pts=[add(c,mul(ew,-.007)),add(add(c,mul(ew,.007)),mul(eu,.0011)),add(add(c,mul(ew,.007)),mul(eu,-.0011)),add(c,mul(ev,.0012))];
            mesh(part('surpiqures'),pts,[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);
          }
        }
      }
      // Boîtier central en acier poli, axe d'ouverture orienté vers le pilote.
      slab(part('acier'),centre,[0,1,0],[0,0,1],polyCircle(loin?6:16,.049),.010);
      if(!loin)slab(part('verrou'),add(centre,[.0145,0,0]),[0,1,0],[0,0,1],rect(.012,.036,.006),.005);
      // Origine au plan de montage le plus bas, commune aux deux variantes.
      const pts=new Set(); for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)pts.add(t[i]);
      let ymin=Infinity; for(const p of pts)ymin=Math.min(ymin,p[1]); for(const p of pts)p[1]-=ymin;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
