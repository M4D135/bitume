(function(B){'use strict';B.poste=B.poste||{};
  const NOM='tapis-feuilles-e', TAU=2*Math.PI;
  const placement={recul:[0,4],pas:2,souplesse:0,rayon:Math.SQRT2,raccord:2};
  // Pigments lineaires : humus, chene humide, hetre, cuivre, ocre, or terni.
  const palette=[[.054,.031,.015],[.082,.044,.019],[.123,.059,.022],
    [.168,.069,.023],[.235,.097,.030],[.285,.143,.040],
    [.390,.233,.052],[.190,.130,.036],[.091,.074,.025]];
  const saisons={printemps:[.76,.84,.83],ete:[.91,1.08,1.24],automne:[1,1,1],hiver:[.62,.65,.68]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque limbe est un volume mince, sans tige couteuse ni face dupliquee.
  // Le pli du bord separe les normales des deux faces; lissage sur chaque peau.
  function limbe(piece,x,z,az,L,W,r,detail){
    const c=Math.cos(az),s=Math.sin(az), n=detail?5:4, m=detail?3:2;
    const ventre=(r()-.5)*.24, asym=.72+.48*r();
    const contour=detail?[[.5,0],[.10,.42],[-.24,.47],[-.5,0],[ventre-.10,-.5]]:
      [[.5,0],[ventre,.5],[-.5,0],[ventre-.08,-.5]];
    const pente=(r()-.5)*.045, bordG=(r()-.5)*.018,bordD=(r()-.5)*.018;
    const pointe=r()<.35?.010+.025*r():.001+.005*r();
    const racine=.001+.005*r(), ep=.0012+.004*r();
    const local=contour.map(([u,v])=>{
      const a=u*L,b=v*W*(v>0?asym:1/asym);
      // Une face inferieure plane par demi-limbe, le bout peut se relever.
      const h=racine+(u+.5)*(pointe-racine)+pente*v+(v>0?bordG*v:-bordD*v);
      return [c*a-s*b,h,s*a+c*b];
    });
    const minX=Math.min(...local.map(p=>p[0])),maxX=Math.max(...local.map(p=>p[0]));
    const minZ=Math.min(...local.map(p=>p[2])),maxZ=Math.max(...local.map(p=>p[2]));
    x=clamp(x,-1-minX,1-maxX);z=clamp(z,-1-minZ,1-maxZ);
    const h0=.0004-Math.min(...local.map(p=>p[1]))+r()*.002;
    const p=local.map(v=>[x+v[0],h0+v[1],z+v[2]]);
    p.push([x,h0+(racine+pointe)*.5+ep,z]);
    const haut=[],bas=[];
    // Le contour est antihoraire dans x,z : inverse pour la peau haute (+y).
    for(let j=0;j<n;j++)haut.push([n,(j+1)%n,j]);
    for(let j=1;j<m;j++)bas.push([0,j,j+1]);
    for(let j=m;j<n-1;j++)bas.push([0,j,j+1]);
    function peau(faces){
      const ns=p.map(()=>[0,0,0]);
      for(const [a,b,c] of faces){const f=cross(sub(p[b],p[a]),sub(p[c],p[a]));
        for(const j of [a,b,c])for(let k=0;k<3;k++)ns[j][k]+=f[k];}
      for(let j=0;j<ns.length;j++)if(dot(ns[j],ns[j])>0)ns[j]=unit(ns[j]);
      for(const [a,b,c] of faces)piece.tri.push([p[a],p[b],p[c],ns[a],ns[b],ns[c]]);
    }
    peau(haut);peau(bas);
  }
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), loin=o.niveau===1;
    const saison=typeof o.saison==='string'&&Object.hasOwn(saisons,o.saison)?o.saison:'automne';
    const pieces=palette.map((couleur,i)=>({nom:'poste-'+NOM+'-pigment-'+i,tri:[],mat:27,
      couleur:couleur.map((v,j)=>v*saisons[saison][j]),groupe:NOM}));
    // 250 ancrages stratifies; le bruit basse frequence brise les alignements.
    for(let i=0;i<250;i++){
      if(loin&&(i>=246||i%6!==Math.floor(rng(g^Math.imul(Math.floor(i/6)+1,0x85ebca6b))()*6)))continue;
      const r=rng(g^Math.imul(i+1,0x9e3779b1));
      const slot=Math.floor(i*256/250),ix=slot%16,iz=Math.floor(slot/16),u=(ix+.5)/16,v=(iz+.5)/16;
      const x=2*u-1+(r()-.5)*.24+.080*Math.sin(TAU*(v*2.7+u));
      const z=2*v-1+(r()-.5)*.24+.080*Math.sin(TAU*(u*2.2-v));
      const az=r()*TAU, facteur=.74+.48*r();
      const L=(.100+.095*r())*facteur*(loin?2.05:1), W=L*(.40+.30*r());
      const t=r(), teinte=t<.21?0:t<.34?1:t<.49?2:t<.61?3:t<.73?4:t<.84?5:t<.90?6:t<.96?7:8;
      limbe(pieces[teinte],x,z,az,L,W,r,!loin&&i%2===0);
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
