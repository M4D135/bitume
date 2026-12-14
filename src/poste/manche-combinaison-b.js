(function(B){'use strict';B.poste=B.poste||{};
  const NOM='manche-combinaison-b', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const gauss=(x,s)=>Math.exp(-((x/s)**2));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 407;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Indexation commune : continuité des normales sur les plis, et orientation
  // topologique (la manche est un tube creux, pas un volume étoilé plein).
  function emettre(piece,p,f){
    const accum=p.map(()=>[0,0,0]), faces=[];
    for(const ids of f){
      const [a,b,c]=ids.map(i=>p[i]), n=unit(cross(sub(b,a),sub(c,a)));
      faces.push(n);
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)accum[i][k]+=w*n[k];
      }
    }
    const normals=accum.map(unit);
    f.forEach((ids,i)=>piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(normals[j],faces[i])>1e-7?normals[j]:faces[i])]));
  }
  function flanc(f,a,b,n,inverse=false){
    for(let j=0;j<n;j++){
      const k=(j+1)%n, t=[a+j,a+k,b+k],u=[a+j,b+k,b+j];
      f.push(inverse?t.reverse():t,inverse?u.reverse():u);
    }
  }
  function tubeFerme(piece,anneaux){
    const n=anneaux[0].length,p=anneaux.flat(),f=[];
    for(let i=1;i<anneaux.length;i++)flanc(f,(i-1)*n,i*n,n);
    const k=(anneaux.length-1)*n;
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[k,k+j,k+j+1]);
    // Les anneaux sont dans le plan yz, dans le sens +y vers +z.
    emettre(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.18,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const phase=(r()-.5)*.8, biais=(r()-.5)*.008;
      const plis=[
        // t, largeur, amplitude, azimut et pente de chaque pli : pas de
        // répétition d'anneaux parfaits ni de symétrie autour de l'avant-bras.
        [.043,.027,.0048,1.1,.022],[.112,.042,-.0056,2.2,-.032],
        [.184,.051,.0058,-.25,.04],[.271,.048,-.0028,-1.7,-.029],
        [.675,.075,.0023,1.8,.031],[.785,.034,-.0046,.4,-.038],
        [.851,.033,.0056,-.65,.032],[.921,.027,-.0045,2.65,-.022],
        [.963,.022,.0031,1.35,.014]
      ].map(([t,w,h,a,p])=>[t+(r()-.5)*.012,w*(.9+.2*r()),h*(.83+.34*r()),a+phase+(r()-.5)*.35,p]);
      const pieces=[];
      function piece(nom,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat:29.125,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;}
      const toile=piece('toile-creme',[.69,.59,.47]);
      const liseret=piece('liseret-rouge',[.36,.030,.023]);
      const couture=piece('couture-ivoire',[.49,.405,.306]);
      const n=loin?12:32,L=loin?9:38;
      const trace=t=>.78+phase*.14+.075*Math.sin(4.2*t+.45)+.033*Math.sin(9*t+phase);
      const ligne=t=>1.83+phase*.2+.10*Math.sin(4.6*t+.7)-.024*Math.sin(11*t);
      function centre(t){return [.32*t,.078+.016*Math.sin(Math.PI*t*.83)-.017*t, .009*Math.sin(Math.PI*t*1.12)+biais*t];}
      function profil(t,a){
        const c=centre(t), taper=.063-.025*t+.0032*gauss(t-.21,.19);
        let dr=.0018*Math.cos(3*a+2.7*t+phase)+.0012*Math.sin(2*a-3*t+phase);
        for(const [u,w,h,b,p] of plis){
          const d=t-u-p*Math.cos(a-b)-.009*Math.sin(2*a+b);
          const local=.37+.63*((1+Math.cos(a-b))/2)**2;
          dr+=1.38*h*local*gauss(d,w);
        }
        // Tension oblique du tissu sur le radius, plus calme à mi-bras.
        dr+=.0023*Math.sin(a+7*t+phase)*gauss(t-.37,.24);
        // Pincements dissymétriques du tissu sur le dessus de l'articulation.
        const pince=.5+.5*Math.cos(a-.8+phase);
        dr+=pince**4*(.0038*gauss(t-.138-.020*Math.sin(a),.024)-.0026*gauss(t-.165-.020*Math.sin(a),.020));
        dr+=pince**3*(.0036*gauss(t-.885+.020*Math.cos(a),.022)-.0025*gauss(t-.912+.020*Math.cos(a),.019));
        dr+=.0032*gauss(t-.018-.006*Math.cos(a+.7),.018);
        dr+=.0028*gauss(t-.985+.006*Math.sin(a),.019);
        return [c,taper*.94+dr,taper*1.04+dr];
      }
      function surface(t,a,offset=0){const [c,ry,rz]=profil(t,a);return [c[0],c[1]+(ry+offset)*Math.cos(a),c[2]+(rz+offset)*Math.sin(a)];}
      // Coque textile continue, épaisseur réelle aux deux ouvertures.
      // La doublure intérieure sobre est volontairement moins tessellée.
      const p=[],f=[];
      const ts=Array.from({length:L+1},(_,i)=>loin?[0,.065,.16,.28,.48,.69,.79,.875,.945,1][i]:i/L);
      // Deux colonnes épousent exactement le ruban et la couture ; les
      // autres répartissent leurs angles autour de cette trame asymétrique.
      const s=loin?2:5, seam=s+2;
      function angles(t){
        const a=trace(t), b=ligne(t),[,ry,rz]=profil(t,a),[,sy,sz]=profil(t,b);
        const d=.0042/((ry+rz)*.5), e=.00085/((sy+sz)*.5);
        const u=[a-d,a+d];
        for(let i=1;i<=s;i++)u.push(a+d+(b-e-a-d)*i/(s+1));
        u.push(b-e,b+e);
        const m=n-u.length;
        for(let i=1;i<=m;i++)u.push(b+e+(a-d+TAU-b-e)*i/(m+1));
        return u;
      }
      for(const t of ts)for(const a of angles(t))p.push(surface(t,a));
      for(let i=0;i<L;i++)flanc(f,i*n,(i+1)*n,n);
      const interieur=p.length;
      for(const [t,retrait] of [[0,.0026],[.065,.014],[.935,.014],[1,.0026]])
        for(const a of angles(t))p.push(surface(t,a,-retrait));
      for(let i=0;i<3;i++)flanc(f,interieur+i*n,interieur+(i+1)*n,n,true);
      // À x=0, le bord va de l'anneau extérieur vers l'intérieur ; à x=.32,
      // l'ordre est inversé. Chaque arête a exactement deux incidences.
      for(let j=0;j<n;j++){
        const k=(j+1)%n,a=j,b=k,c=interieur+j,d=interieur+k;
        f.push([a,c,d],[a,d,b]);
        const e=L*n+j,g=L*n+k,h=interieur+3*n+j,i=interieur+3*n+k;
        f.push([e,g,i],[e,i,h]);
      }
      emettre(toile,p,f);
      // Le ruban est appliqué sur le pli, et non une bande droite flottante.
      // Son profil est fermé, la sous-face est légèrement encastrée.
      function bande(piece,col,relief){
        const rings=[];
        for(let i=0;i<=L;i++){
          const t=ts[i], a=angles(t);
          const point=(j,d)=>{const v=p[i*n+j];return [v[0],v[1]+d*Math.cos(a[j]),v[2]+d*Math.sin(a[j])];};
          rings.push([point(col,relief),point(col+1,relief),point(col+1,-.00075),point(col,-.00075)]);
        }
        tubeFerme(piece,rings);
      }
      bande(liseret,0,.00048);
      bande(couture,seam,.00085);
      // Points de surpiqûre en relief dans les deux zones proches du pilote.
      // Les autres points se fondent dans le cordon continu à cette échelle.
      if(!loin){
        const fil=piece('points-surpiqure',[.37,.285,.205]);
        for(let i=0;i<16;i++){
          const t=(i<8?.035+i*.013:.862+(i-8)*.015)+(r()-.5)*.004;
          const k=Math.min(L-1,Math.floor(t*L)), v=t*L-k,a=ligne(t);
          const q=[0,1,2].map(j=>((p[k*n+seam][j]+p[k*n+seam+1][j])*(1-v)+(p[(k+1)*n+seam][j]+p[(k+1)*n+seam+1][j])*v)*.5);
          q[1]+=.00092*Math.cos(a);q[2]+=.00092*Math.sin(a);
          const h=.00022+.00008*r(), w=.00032+.00009*r(), l=.0009+.0002*r();
          const verts=[[q[0]-l,q[1],q[2]],[q[0]+l,q[1],q[2]]];
          for(let j=0;j<4;j++){
            const b=j*Math.PI/2, R=h*Math.cos(b), T=w*Math.sin(b);
            verts.push([q[0],q[1]+R*Math.cos(a)-T*Math.sin(a),q[2]+R*Math.sin(a)+T*Math.cos(a)]);
          }
          const faces=[];for(let j=0;j<4;j++){const a=2+j,b=2+(j+1)%4;faces.push([0,b,a],[1,a,b]);}
          emettre(fil,verts,faces);
        }
      }
      // Recalage au plan local de pose y=0, sans toucher aux normales.
      let min=Infinity;const vus=new Set();
      for(const pc of pieces)for(const tr of pc.tri)for(let k=0;k<3;k++){const v=tr[k];vus.add(v);min=Math.min(min,v[1]);}
      for(const v of vus)v[1]-=min;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
