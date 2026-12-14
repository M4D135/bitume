(function(B){'use strict';B.poste=B.poste||{};
  const NOM='vibreur-droit-b';
  const palette={
    terre:[7,[.065,.044,.026]], rouge:[18.125,[.42,.022,.016]],
    rouge2:[18.125,[.34,.028,.021]], rouge3:[18.125,[.37,.025,.018]],
    blanc:[18.125,[.72,.62,.50]], blanc2:[18.125,[.61,.53,.44]],
    blanc3:[18.125,[.66,.57,.46]], beton:[23,[.25,.221,.183]],
    grain:[23,[.36,.32,.27]], gomme:[7.25,[.056,.060,.068]],
    poussiere:[7,[.136,.104,.070]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 379;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Faces orientees explicitement : le dessus est parcouru de z- vers z+,
  // les quatre flancs ferment la peau. Pli net au contact du sol.
  function mesh(piece,p,faces){
    const ns=faces.map(f=>unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]))));
    const adj=p.map(()=>[]);faces.forEach((f,i)=>f.forEach(j=>adj[j].push(i)));
    faces.forEach((f,i)=>{const normals=f.map(j=>{
      const a=[0,0,0];for(const k of adj[j])if(dot(ns[i],ns[k])>.76)for(let q=0;q<3;q++)a[q]+=ns[k][q];
      const n=unit(a);return dot(n,ns[i])>0?n:ns[i];});
      piece.tri.push([...f.map(j=>p[j]),...normals]);});
  }
  // Ferme une grille de hauteur par son contour et un fond en eventail.
  // Les indices partagent la geometrie exacte entre faces voisines.
  function bloc(piece,p,n,m,sol){
    const f=[],top=[];
    for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){
      const a=i*m+j,b=a+m,c=b+1,d=a+1;
      const ff=(i+j)%2?[[a,d,b],[d,c,b]]:[[a,d,c],[a,c,b]];
      f.push(...ff);top.push(...ff.map(t=>t.map(k=>p[k])));
    }
    const rim=[];
    for(let j=0;j<m;j++)rim.push(j);
    for(let i=1;i<n;i++)rim.push(i*m+m-1);
    for(let j=m-2;j>=0;j--)rim.push((n-1)*m+j);
    for(let i=n-2;i>0;i--)rim.push(i*m);
    const k=p.length,L=rim.length;
    for(const i of rim)p.push([p[i][0],sol,p[i][2]]);
    const c=p.length;p.push([rim.reduce((s,i)=>s+p[i][0],0)/L,sol,rim.reduce((s,i)=>s+p[i][2],0)/L]);
    for(let i=0;i<L;i++){const j=(i+1)%L;
      f.push([rim[i],k+i,rim[j]],[rim[j],k+i,k+j],[c,k+j,k+i]);}
    mesh(piece,p,f);return top;
  }
  // Ecailles et incrustations minces, inscrites sur un triangle reel du beton.
  // Le bord inferieur penetre legerement la surface : aucune decal flottante.
  function eclat(piece,t,r,taille,relief,large){
    const n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0]))),p=[],f=[];
    const u=.18+.40*r(),v=.12+(.70-u)*r();
    const N=large?6:4+Math.floor(r()*3),phase=r()*6.28318530718;
    const centre=[0,1,2].map(k=>t[0][k]*(1-u-v)+t[1][k]*u+t[2][k]*v);
    const e=unit(sub(t[1],t[0])),d=cross(n,e);
    // Rayon borne par les trois droites du triangle support.
    let limite=Infinity;
    for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3];limite=Math.min(limite,Math.hypot(...cross(sub(centre,a),sub(b,a)))/Math.hypot(...sub(b,a)));}
    const rayon=Math.min(taille,limite*.84);
    const ring=[];
    if(large){
      // Polygone tronque et irregulier inscrit dans la face, plus large qu'un grain.
      const facteur=.46+.38*r();
      for(let i=0;i<3;i++)for(const f of [.15+.15*r(),.70+.15*r()]){
        const a=t[i],b=t[(i+1)%3];ring.push(centre.map((q,k)=>q+facteur*(a[k]*(1-f)+b[k]*f-q)));
      }
    }else for(let i=0;i<N;i++){const a=phase+i*6.28318530718/N,rr=rayon*(.55+.45*r());ring.push(centre.map((q,k)=>q+rr*(e[k]*Math.cos(a)+d[k]*Math.sin(a))));}
    for(const q of ring)p.push(q.map((v,k)=>v+n[k]*relief));
    for(const q of ring)p.push(q.map((v,k)=>v-n[k]*.0003));
    for(let i=1;i<N-1;i++)f.push([0,i,i+1],[N,N+i+1,N+i]);
    for(let i=0;i<N;i++){const j=(i+1)%N;f.push([i,N+i,j],[j,N+i,N+j]);}
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:0,rayon:Math.hypot(2,.45),raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,s=seed(o.graine),r=rng(s);
    const pieces=[],by=Object.create(null);
    function piece(k){if(!by[k]){const [mat,couleur]=palette[k];by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[k]);}return by[k];}
    // Lit de terre compact, visible uniquement dans les joints et en pied.
    bloc(piece('terre'),[[-2,.006,-.45],[-2,.006,.45],[2,.006,-.45],[2,.006,.45]],2,2,0);
    const cuts=[-2];for(let i=1;i<6;i++)cuts.push(-2+i*4/6+(r()-.5)*.064);cuts.push(2);
    const Z=loin?[-.45,-.427,.17,.42,.45]:[-.45,-.427,-.37,-.23,-.04,.17,.34,.42,.45];
    const U=loin?[0,.30,.80,1]:[0,.045,.15,.30,.47,.63,.77,.88,.955,1];
    const joint=cuts.map((x,i)=>({x,g:i===0||i===6?0:.006+.006*r(),a:(r()-.5)*.013,b:(r()-.5)*.009}));
    const jx=(j,z)=>j.x+(j.g?j.a*(z/.45)+j.b*Math.sin(z*8):0);
    // La dent est dissymetrique : une montee douce, une petite retombee.
    const H=[0,.002,.007,.015,.025,.032,.036,.023,.005,0];
    for(let i=0;i<6;i++){
      const rr=rng(s^Math.imul(i+1,0x9e3779b1)),p=[],a=joint[i],b=joint[i+1];
      const cle=(i%2?'blanc':'rouge')+(i<2?'':i<4?'2':'3');
      const amp=.72+.28*rr();
      for(let k=0;k<U.length;k++)for(let j=0;j<Z.length;j++){
        const u=U[k],z=Z[j],v=(z+.45)/.9;
        let x=(jx(a,z)+a.g)*(1-u)+(jx(b,z)-b.g)*u;
        if(k!==0&&k!==U.length-1&&j!==0&&j!==Z.length-1&&!loin)x+=(rr()-.5)*.012;
        const h0=.018+.073*v;
        const bevel=z===-.45?.006:z===.45?.020:0;
        const dent=loin?[0,.016,.029,0][k]:H[k];
        const marge=k===0||k===U.length-1;
        const usure=marge||loin?0:(rr()-.5)*.004;
        const arrondi=!loin&&k!==0&&k!==U.length-1&&(k===1||k===U.length-2)?(.002+.006*rr()):0;
        // Les deux extremites conservent le meme profil pour toutes les graines.
        const y=Math.max(.009,h0-bevel+dent*amp*(.48+.52*v)+usure-arrondi);
        // Petits retraits des bords erodes, jamais aux extremites de raccord.
        const retrait=!loin&&!marge&&(j===0||j===Z.length-1)?(.001+.007*rr())*(j===0?1:-1):0;
        p.push([x,y,z+retrait]);
      }
      const top=bloc(piece(cle),p,U.length,Z.length,.006);
      if(!loin){
        // Plusieurs tailles et teintes, sans grille de decalques repetee.
        const indices=top.map((_,j)=>j);
        const route=indices.filter(j=>top[j].reduce((v,p)=>v+p[2],0)/3<.12);
        for(let j=0;j<15;j++){
          const choix=j<7?route:indices;
          const id=choix[Math.floor(rr()*choix.length)],t=top[id];
          for(const a of [route,indices]){const k=a.indexOf(id);if(k>=0)a.splice(k,1);}
          const k=j<5?'beton':j<8?'grain':j<11?'gomme':'poussiere';
          eclat(piece(k),t,rr,(j<6?.040:.023)*(.50+rr()),j<5?.0009:.00045,j<4||j===9||j===11);
        }
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
