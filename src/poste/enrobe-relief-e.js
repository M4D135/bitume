(function(B){'use strict';
  B.poste=B.poste||{};
  // Dalle 2 x 2 m, relief millimétrique. Bord et sous-face invariants.
  const NOM='enrobe-relief-e', TAU=2*Math.PI;
  const palette=[
    ['liant',7,[.075,.062,.055]],['liant-sombre',7,[.072,.060,.053]],
    ['liant-clair',7,[.079,.065,.057]],['fissures',7,[.027,.023,.020]],
    ['creux',7,[.046,.039,.034]],['granite',23,[.116,.109,.098]],
    ['basalte',23,[.063,.061,.059]],['silex',23,[.146,.132,.113]],
    ['granulat-brun',23,[.093,.079,.065]]
  ];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const normFace=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  // Normales interpolées sur les pentes douces, pli franc aux lèvres des fissures.
  function face(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  function haut(p,a,b,c,na,nb,nc){
    if(cross(sub(b,a),sub(c,a))[1]<0)face(p,a,c,b,na,nc,nb);
    else face(p,a,b,c,na,nb,nc);
  }
  // Granulats compacts : tétraèdres ou octaèdres enterrés, selon le relief.
  // Le lissage partiel garde les arêtes minérales sans aspect de billes.
  function granulat(p,r,x,z,y,large){
    const diam=.008+.006*r(), rad=diam/2, phi=r()*TAU;
    const h=.0009+.00165*r(), apl=.70+.25*r();
    const pts=[[x+(r()-.5)*rad*.52,y+h,z+(r()-.5)*rad*.52]];
    if(large)pts.push([x,y-.0038,z]);
    const nC=large?4:3, off=large?2:1, rayon=large?rad:diam/Math.sqrt(3);
    const jitter=(r()-.5)*.35;
    for(let i=0;i<nC;i++){
      const a=phi+i*TAU/nC+(i%2?jitter:0);
      const rr=rayon*(large&&i%2?apl:1);
      pts.push([x+rr*Math.cos(a),y+(large?-.0003:-.001)+.001*r(),z+rr*Math.sin(a)]);
    }
    // Le diamètre horizontal réel reste dans la plage demandée.
    let span=0;
    for(let i=off;i<pts.length;i++)for(let j=i+1;j<pts.length;j++)span=Math.max(span,Math.hypot(pts[i][0]-pts[j][0],pts[i][2]-pts[j][2]));
    for(const pt of pts){pt[0]=x+(pt[0]-x)*diam/span;pt[2]=z+(pt[2]-z)*diam/span;}
    const fs=[],ns=pts.map(()=>[0,0,0]);
    for(let i=0;i<nC;i++){
      const a=off+i,b=off+(i+1)%nC;
      fs.push([0,b,a]);if(large)fs.push([1,a,b]);
    }
    if(!large)fs.push([1,2,3]);
    for(const f of fs){const n=normFace(...f.map(i=>pts[i]));for(const i of f)for(let k=0;k<3;k++)ns[i][k]+=n[k];}
    const smooth=ns.map(unit);
    for(const f of fs){const n=normFace(...f.map(i=>pts[i]));const nn=f.map(i=>unit(mix(n,smooth[i],.42)));face(p,...f.map(i=>pts[i]),...nn);}
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:2,souplesse:0,rayon:Math.SQRT2,raccord:2},
    creer(options){
      const up=[0,1,0], down=[0,-1,0];
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const s=seed(o.graine), r=rng(s), detail=rng(s^0x9e3779b9);
      const pieces=palette.map(([nom,mat,couleur])=>({nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]}));
      const nx=loin?6:14, nz=12, base=.012;
      const phase=r()*TAU, phase2=r()*TAU;
      const relief=(x,z)=>base+(1-x*x)*(1-z*z)*(.00065*Math.sin(13*x+5*z+phase)+.00045*Math.cos(17*z-7*x+phase2));
      const normale=(x,z)=>{
        if(Math.abs(x)===1||Math.abs(z)===1)return up;
        const e=.0001;
        return unit([(relief(x-e,z)-relief(x+e,z))/(2*e),1,(relief(x,z-e)-relief(x,z+e))/(2*e)]);
      };
      const grille=[], normals=[], surfaces=[];
      for(let i=0;i<=nx;i++){
        const x=-1+2*i/nx;
        // Deux fissures longitudinales sinueuses, interrompues dans la dalle.
        const t=Math.max(0,1-((x+.10)/.78)**4), t2=Math.max(0,1-((x-.13)/.72)**4);
        const bord=Math.min(1,8*(1-Math.abs(x)));
        const c=-.35+bord*(.095*x+.030*Math.sin(10*x+phase)+.012*Math.sin(27*x+phase2));
        const d=.32+bord*(-.20*x+.034*Math.sin(9*x+phase2)+.013*Math.cos(25*x+phase));
        const w=.0003+.0015*t*(.65+.35*Math.sin(12*x+phase)**2);
        const v=.0003+.00125*t2*(.65+.35*Math.cos(14*x+phase2)**2);
        const zs=[-1,-.77,-.57,c-w,c,c+w,-.025,d-v,d,d+v,.62,.80,1];
        const ps=zs.map((z,j)=>[x,relief(x,z)-(j===4?.0031*t:j===8?.0028*t2:0),z]);
        grille.push(ps);normals.push(ps.map(p=>normale(p[0],p[2])));
      }
      const perimeter=[];
      for(let i=0;i<nx;i++)perimeter.push(grille[i][0]);
      for(let j=0;j<nz;j++)perimeter.push(grille[nx][j]);
      for(let i=nx;i>0;i--)perimeter.push(grille[i][nz]);
      for(let j=nz;j>0;j--)perimeter.push(grille[0][j]);
      // Surface sous les pierres : hauteur barycentrique de la vraie dalle.
      function trouver(x,z){
        const i=clamp(Math.floor((x+1)*nx/2),0,nx-1);
        for(const tri of surfaces[i]){
          const [a,b,c]=tri, dx=b[0]-a[0], dz=b[2]-a[2], ex=c[0]-a[0], ez=c[2]-a[2];
          const det=dx*ez-dz*ex,u=((x-a[0])*ez-(z-a[2])*ex)/det,v=(dx*(z-a[2])-dz*(x-a[0]))/det;
          if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
        }
        return relief(x,z);
      }
      // Poches creusées dans des triangles larges, raccordées sans superposition.
      const candidats=[];
      for(let i=1;i<nx-1;i++)for(const j of [1,5,6,10])candidats.push(i*nz+j);
      const trous=new Set();
      while(trous.size<(loin?1:12))trous.add(candidats[Math.floor(detail()*candidats.length)]);
      for(let i=0;i<nx;i++){
        surfaces[i]=[];
        for(let j=0;j<nz;j++){
          const a=grille[i][j],b=grille[i+1][j],c=grille[i+1][j+1],d=grille[i][j+1];
          const na=normals[i][j],nb=normals[i+1][j],nc=normals[i+1][j+1],nd=normals[i][j+1];
          const crack=[3,4,7,8].includes(j), t=(a[0]+b[0])/2;
          const active=crack&&(j<6?Math.abs(t+.10)<.78:Math.abs(t-.13)<.72);
          const col=active?3:(crack||i===0||i===nx-1||j===0||j===nz-1?0:(r()<.65?0:r()<.5?1:2));
          const tris=(i+j)%2?[[a,b,d,na,nb,nd],[b,c,d,nb,nc,nd]]:[[a,b,c,na,nb,nc],[a,c,d,na,nc,nd]];
          tris.forEach((tr,k)=>{
            const [a,b,c,na,nb,nc]=tr;
            if(k===0&&trous.has(i*nz+j)){
              const ctr=a.map((v,l)=>(v+b[l]+c[l])/3);
              const rad=.006+.005*detail();
              const inner=[a,b,c].map(p=>{const e=sub(p,ctr),f=rad/Math.hypot(e[0],e[2]);return mix(ctr,p,f);});
              const bas=[ctr[0],ctr[1]-.0022-.0007*detail(),ctr[2]];
              const outer=[a,b,c], norm=[na,nb,nc];
              for(let l=0;l<3;l++){
                const m=(l+1)%3;
                const fs=[[outer[l],outer[m],inner[m],norm[l],norm[m],up],[outer[l],inner[m],inner[l],norm[l],up,up],[inner[l],inner[m],bas,up,up,up]];
                fs.forEach((f,h)=>{haut(pieces[h===2?4:col],...f);surfaces[i].push(f.slice(0,3));});
              }
            }else{
              if(active){const n=normFace(a,c,b);haut(pieces[col],a,b,c,n,n,n);}
              else haut(pieces[col],a,b,c,na,nb,nc);
              surfaces[i].push([a,b,c]);
            }
          });
        }
      }
      const fond=[0,0,0];
      perimeter.forEach((a,i)=>{
        const b=perimeter[(i+1)%perimeter.length],c=[a[0],0,a[2]],d=[b[0],0,b[2]];
        const n=unit([b[2]-a[2],0,a[0]-b[0]]);
        // Périmètre trigonométrique dans le plan x,z ; extérieur à droite.
        face(pieces[0],a,b,d,n,n,n);face(pieces[0],a,d,c,n,n,n);face(pieces[0],fond,c,d,down,down,down);
      });
      // Echantillonnage stratifié : pas de paquets sur les coutures ni de motifs réguliers.
      const count=loin?20:370, cols=loin?5:20, rows=Math.ceil(count/cols);
      for(let i=0;i<count;i++){
        let x=-.975+1.95*((i%cols)+.04+.92*detail())/cols;
        let z=-.975+1.95*(Math.floor(i/cols)+.04+.92*detail())/rows;
        // Accumulation modérée de minéraux au voisinage des fissures.
        if(!loin&&i%9===0){x=-.76+1.52*detail();const c=i%2?-.35+.095*x+.030*Math.sin(10*x+phase)+.012*Math.sin(27*x+phase2):.32-.20*x+.034*Math.sin(9*x+phase2)+.013*Math.cos(25*x+phase);z=c+(detail()<.5?-1:1)*(.012+.048*detail());}
        const k=detail(), pi=k<.36?5:k<.70?6:k<.83?7:8;
        granulat(pieces[pi],detail,x,z,trouver(x,z),loin?i<2:i%7<2);
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
