(function(B){'use strict';B.poste=B.poste||{};
  const NOM='gravier-bord-d', TAU=2*Math.PI;
  const couleurs=[[.075,.062,.055],[.125,.111,.097],[.181,.168,.148]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 573;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const tirage=(s,i)=>rng(s^Math.imul(i+1,0x9e3779b1));
  // Normales pondérées par angle, adoucies aux cassures seulement :
  // les plans de clivage gardent leur contraste sous une lumière rasante.
  function emettre(piece,p,f,adouci){
    const n=p.map(()=>[0,0,0]), faces=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,k)=>t.forEach((i,j)=>{const a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));for(let l=0;l<3;l++)n[i][l]+=faces[k][l]*w;}));
    const lisses=n.map(v=>Math.hypot(...v)>0?unit(v):[0,1,0]);
    f.forEach((t,k)=>{const v=faces[k];piece.tri.push([...t.map(i=>p[i]),...t.map(i=>unit(v.map((a,j)=>a*(1-adouci)+lisses[i][j]*adouci)))]);});
  }
  // Enveloppe convexe d'un petit éclat : pas de facettes intérieures ni de
  // diagonales arbitraires. Les 3 à 5 sommets du pied sont presque coplanaires.
  function coque(p){const f=[];for(let i=0;i<p.length-2;i++)for(let j=i+1;j<p.length-1;j++)for(let k=j+1;k<p.length;k++){
    const n=cross(sub(p[j],p[i]),sub(p[k],p[i]));if(Math.hypot(...n)<1e-10)continue;
    let pos=false,neg=false;for(let l=0;l<p.length;l++)if(l!==i&&l!==j&&l!==k){const d=dot(n,sub(p[l],p[i]));if(d>1e-13)pos=true;else if(d< -1e-13)neg=true;if(pos&&neg)break;}
    if(pos!==neg)f.push(pos?[i,k,j]:[i,j,k]);
  }return f;}
  function caillou(piece,c,s,loin){
    const r=tirage(s,c.i+1000), a=r()*TAU, allongement=.43+.53*r(), hauteur=.16+.44*r(), pente=(r()-.5)*.31;
    const n=loin?3:3+Math.floor(r()*3), m=loin?2:8-n+(c.i<50?1:0), p=[];
    const phase=r()*TAU, decalX=(r()-.5)*.28,decalZ=(r()-.5)*.24;
    for(let k=0;k<2;k++){
      const count=k?m:n;
      for(let j=0;j<count;j++){
        const t=phase+j*TAU/count+(k?.35:0)+(r()-.5)*.35;
        const q=(k?.40:.76)+(k?.49:.24)*r();
        const x=q*Math.cos(t)+(k?decalX:0),z=q*Math.sin(t)*allongement+(k?decalZ:0);
        const y=k?hauteur*(.70+.30*r())+pente*x:.045*r();
        p.push([x*Math.cos(a)-z*Math.sin(a),y,x*Math.sin(a)+z*Math.cos(a)]);
      }
    }
    let diam=0;for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)diam=Math.max(diam,Math.hypot(...sub(p[i],p[j])));
    const sc=c.d/diam, xmin=Math.min(...p.map(v=>v[0])),xmax=Math.max(...p.map(v=>v[0])),zmin=Math.min(...p.map(v=>v[2])),zmax=Math.max(...p.map(v=>v[2])),ymin=Math.min(...p.map(v=>v[1]));
    const pts=p.map(v=>[c.x+(v[0]-(xmin+xmax)/2)*sc,(v[1]-ymin)*sc,c.z+(v[2]-(zmin+zmax)/2)*sc]);
    emettre(piece,pts,coque(pts),loin?.20:.42);
  }
  // Lit de fines compactées, épaisseur millimétrique, bord à zéro. L'empreinte
  // reste la même aux deux LOD. Le gravier n'est pas une dalle surélevée.
  function lit(piece,s,loin){
    const nx=loin?6:16,nz=loin?2:6,p=[],f=[],bord=[];
    const phase=tirage(s,999)()*TAU;
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const u=-1+2*i/nx,t=j/nz, enveloppe=Math.sin(Math.PI*i/nx), r=tirage(s,2000+Math.round(i*48/nx)*13+Math.round(j*12/nz));
      const x=u-Math.sign(u)*Math.pow(Math.abs(u),12)*.10*Math.pow(Math.abs(2*t-1),1.4);
      const gauche=-.3+.035*(.5+.5*Math.sin(13*u+phase))*Math.abs(u)+.045*Math.pow(Math.abs(u),5);
      const droite=.3-.038*(.5+.5*Math.sin(17*u-phase))*Math.abs(u)-.045*Math.pow(Math.abs(u),5);
      const z=gauche+(droite-gauche)*t;
      const y=(i===0||i===nx||j===0||j===nz)?0:(.0007+.0034*r())*Math.sin(Math.PI*t)*Math.min(1,enveloppe*3);
      p.push([x,y,z]);
    }
    const idx=(i,j)=>i*(nz+1)+j;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const a=idx(i,j),b=idx(i+1,j),c=idx(i+1,j+1),d=idx(i,j+1);
      if((i===0&&j===0)||(i===nx-1&&j===nz-1))f.push([a,d,c],[a,c,b]);else f.push([a,d,b],[b,d,c]);
    }
    for(let i=0;i<nx;i++)bord.push(idx(i,0));for(let j=0;j<nz;j++)bord.push(idx(nx,j));for(let i=nx;i>0;i--)bord.push(idx(i,nz));for(let j=nz;j>0;j--)bord.push(idx(0,j));
    const fond=p.length;p.push([0,0,0]);for(let i=0;i<bord.length;i++)f.push([fond,bord[i],bord[(i+1)%bord.length]]);
    // Normales du dessus indépendantes du fond au pli de la lisière.
    emettre(piece,p,f.slice(0,-bord.length),.72);
    for(const t of f.slice(-bord.length))piece.tri.push([...t.map(i=>p[i]),[0,-1,0],[0,-1,0],[0,-1,0]]);
  }
  function repartition(s){
    const centres=[], phase=tirage(s,997)()*TAU;
    for(let i=0;i<260;i++){
      const r=tirage(s,i),d=.010+.030*Math.pow(r(),.90), teinte=r(), couleur=teinte<.38?0:teinte<.81?1:2;
      let best=null, marge=-Infinity;
      for(let k=0;k<100;k++){
        const x=(r()*2-1)*(.998-d/2), z=(r()*2-1)*(.298-d/2);
        const centre=.045+.055*Math.sin(x*6+phase), poche=.25+.75*Math.pow(.5+.5*Math.sin(x*19+phase),2);
        const densite=.10+.90*Math.exp(-Math.pow((z-centre)/.115,2))*poche;
        if(r()>densite)continue;
        let m=1;for(const c of centres)m=Math.min(m,Math.hypot(x-c.x,z-c.z)-.49*(d+c.d));
        if(m>marge){best={i,x,z,d,couleur};marge=m;}if(m>=.001)break;
      }
      if(!best){best={i,x:(r()*2-1)*(.998-d/2),z:(r()*2-1)*(.298-d/2),d,couleur};}
      centres.push(best);
    }
    return centres;
  }
  B.poste[NOM]={placement:{recul:[.31,.55],pas:2,souplesse:0,rayon:Math.hypot(1,.3),raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const pieces=couleurs.map((couleur,i)=>({nom:'poste-'+NOM+'-pierre-'+i,tri:[],mat:23,couleur:couleur.slice(),groupe:NOM}));
    const fond={nom:'poste-'+NOM+'-fines',tri:[],mat:7,couleur:couleurs[0].slice(),groupe:NOM};
    lit(fond,s,loin);
    let c=repartition(s);if(loin)c=c.slice().sort((a,b)=>b.d-a.d||a.i-b.i).slice(0,68).sort((a,b)=>a.i-b.i);
    for(const v of c)caillou(pieces[v.couleur],v,s,loin);
    return [fond,...pieces.filter(p=>p.tri.length)];
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
