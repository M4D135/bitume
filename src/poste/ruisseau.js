(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => a+(b-a)*t;
  const clamp = t => Math.max(0,Math.min(1,t));
  const smooth = t => {t=clamp(t);return t*t*(3-2*t);};
  function seed(g) {
    if (typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if (typeof g==='string') {let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 108;
  }
  function rng(s) {
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function face(p,a,b,c) {
    const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,n,n,n]);
  }
  // Normales moyennées sur les surfaces continues ; plis francs au contact du sol.
  function surface(p,pts,fs) {
    const ns=pts.map(()=>[0,0,0]);
    for(const f of fs){const [a,b,c]=f.map(i=>pts[i]);const n=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const normals=ns.map(unit);
    for(const f of fs){const [a,b,c]=f;const n=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));
      p.tri.push([...f.map(i=>pts[i]),...f.map(i=>dot(normals[i],n)>1e-7?normals[i]:n)]);}
  }
  // Bande fermée. Les rives, les bouchons et le fond ont leur propre pli.
  function bande(p,xs,ts,point,mince) {
    const pts=[],fs=[],n=ts.length,m=xs.length;
    for(const x of xs)for(const t of ts)pts.push(point(x,t));
    for(let i=0;i<m-1;i++)for(let j=0;j<n-1;j++){
      const a=i*n+j,b=a+1,c=a+n,d=c+1;fs.push([a,b,d],[a,d,c]);}
    surface(p,pts,fs);
    const bas=pts.map(([x,y,z])=>[x,mince?y-.023:0,z]);
    // Parcours de la frontière dans le même sens que la surface supérieure.
    const bord=[];for(let j=0;j<n;j++)bord.push(j);
    for(let i=1;i<m;i++)bord.push(i*n+n-1);
    for(let j=n-2;j>=0;j--)bord.push((m-1)*n+j);
    for(let i=m-2;i>0;i--)bord.push(i*n);
    for(let k=0;k<bord.length;k++){
      const a=bord[k],b=bord[(k+1)%bord.length];
      face(p,pts[b],pts[a],bas[a]);face(p,pts[b],bas[a],bas[b]);}
    if(mince)surface(p,bas,fs.map(([a,b,c])=>[a,c,b]));
    else {const centre=[0,0,0];for(let k=0;k<bord.length;k++)face(p,centre,bas[bord[(k+1)%bord.length]],bas[bord[k]]);}
  }
  // Galet ovoïde à deux couronnes aplaties, incliné dans le courant. Chaque
  // volume est fermé et les normales restent indépendantes des autres galets.
  function galet(p,c,rx,ry,rz,a,r,loin) {
    const n=loin?4:6,pts=[],fs=[],ca=Math.cos(a),sa=Math.sin(a);
    const pos=(u,y,v)=>[c[0]+u*ca-v*sa,c[1]+y,c[2]+u*sa+v*ca];
    pts.push(pos(0,-ry*.52,0),pos(rx*.12,ry,rz*.08));
    const tours=loin?1:2;
    for(let k=0;k<tours;k++)for(let j=0;j<n;j++){
      const t=TAU*j/n,rad=(.88+.12*r())*(k?.73:1);
      pts.push(pos(rx*Math.cos(t)*rad,ry*(k?.64:.06),rz*Math.sin(t)*rad));}
    for(let j=0;j<n;j++){
      const u=2+j,v=2+(j+1)%n;fs.push([0,u,v]);
      if(loin)fs.push([1,v,u]);else{fs.push([u,u+n,v+n],[u,v+n,v],[1,v+n,u+n]);}}
    const centre=mul(pts.reduce(add,[0,0,0]),1/pts.length);
    for(const f of fs){const [a,b,d]=f.map(i=>pts[i]);if(dot(cross(sub(b,a),sub(d,a)),sub(a,centre))<0)[f[1],f[2]]=[f[2],f[1]];}
    surface(p,pts,fs);
  }
  // Plaque irrégulière suivant le relief triangulé, fermée sous la surface.
  function tapis(p,x,z,rx,rz,a,r,hauteur,n) {
    const haut=[[x,hauteur(x,z)+.034,z]],bas=[[x,hauteur(x,z)-.014,z]],fs=[];
    for(let i=0;i<n;i++){
      const t=TAU*i/n,rad=mix(.72,1,r()),u=rx*Math.cos(t)*rad,v=rz*Math.sin(t)*rad;
      const xx=x+u*Math.cos(a)-v*Math.sin(a),zz=z+u*Math.sin(a)+v*Math.cos(a),y=hauteur(xx,zz);
      haut.push([xx,y+.009,zz]);bas.push([xx,y-.014,zz]);
    }
    for(let i=0;i<n;i++){const j=1+i,k=1+(i+1)%n;fs.push([0,k,j]);face(p,haut[j],haut[k],bas[k]);face(p,haut[j],bas[k],bas[j]);}
    surface(p,haut,fs);surface(p,bas,fs.map(([a,b,c])=>[a,c,b]));
  }
  // Lenticule de courant, épousant la pente du ressaut (pas de sprite).
  function ride(p,x,z,rx,rz,a,hauteur) {
    const y=hauteur(x,z),pts=[[x,y-.006,z],[x,y+.013,z]],fs=[];
    for(let i=0;i<4;i++){const t=TAU*i/4,u=rx*Math.cos(t),v=rz*Math.sin(t),
      xx=x+u*Math.cos(a)-v*Math.sin(a),zz=z+u*Math.sin(a)+v*Math.cos(a);
      pts.push([xx,hauteur(xx,zz)+.005,zz]);}
    for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;fs.push([0,j,k],[1,k,j]);}
    surface(p,pts,fs);
  }
  // Altitude exacte sur les deux triangles de la cellule (et non sur une courbe idéale).
  function altitude(xs,ts,point,x,z){
    let i=0;while(i<xs.length-2&&x>xs[i+1])i++;
    const f=clamp((x-xs[i])/(xs[i+1]-xs[i]));
    let j=0;
    while(j<ts.length-2&&z>mix(point(xs[i],ts[j+1])[2],point(xs[i+1],ts[j+1])[2],f))j++;
    const a=point(xs[i],ts[j]),b=point(xs[i],ts[j+1]),c=point(xs[i+1],ts[j]),d=point(xs[i+1],ts[j+1]);
    const zg=mix(a[2],c[2],f),zd=mix(b[2],d[2],f),zm=mix(a[2],d[2],f),ym=mix(a[1],d[1],f);
    if(z<=zm)return mix(mix(a[1],c[1],f),ym,zm-zg>1e-10?clamp((z-zg)/(zm-zg)):0);
    return mix(ym,mix(b[1],d[1],f),zd-zm>1e-10?clamp((z-zm)/(zd-zm)):0);
  }
  const placement={recul:[2.5,8],pas:8,souplesse:0,rayon:Math.hypot(4,1.5),raccord:8};
  B.poste.ruisseau={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const phase=r()*TAU,phase2=r()*TAU;
    const pieces=[],parNom=Object.create(null);
    function piece(nom,mat,couleur){if(!parNom[nom]){parNom[nom]={nom:'poste-ruisseau-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'ruisseau'};pieces.push(parNom[nom]);}return parNom[nom];}
    // Les derniers 25 cm sont strictement invariants, indépendants du LOD et de la graine.
    const enveloppe=x=>smooth((3.75-Math.abs(x))/.65);
    const axe=x=>enveloppe(x)*(.21*Math.sin(x*1.35+phase)+.055*Math.sin(x*2.7+phase2));
    const largeur=x=>.57+enveloppe(x)*(.105*Math.sin(x*1.8+phase2)+.045*Math.cos(x*3.1+phase));
    const chute=(x,a,b,c,d,h)=>h*smooth((x-a)/(b-a))*(1-smooth((x-c)/(d-c)));
    const niveau=x=>.155+chute(x,-3.2,-2.2,-1.85,-1.68,.112)+chute(x,-.75,.65,1.35,1.53,.093);
    const profil=[-1,-.79,-.5,-.26,0,.26,.5,.79,1];
    function berge(x,t){const s=t<0?-1:1,u=Math.abs(t),c=axe(x),w=largeur(x),h=niveau(x),e=enveloppe(x);
      const z=u<=.5?c+s*w*u*2:mix(c+s*w,s*1.5,(u-.5)*2);
      const hauteurs=[h-.105,h-.081,h-.012,h+.16+e*(.034*Math.sin(x*3.7+s*1.7+phase)+.024*Math.sin(x*6.1+phase2)),.018];
      const cle=[0,.26,.5,.79,1];let j=0;while(j<3&&u>cle[j+1])j++;
      return [x,mix(hauteurs[j],hauteurs[j+1],(u-cle[j])/(cle[j+1]-cle[j])),z];}
    function eau(x,t){const e=enveloppe(x),h=niveau(x),v=e*(1-t*t)*(.0028*Math.sin(x*15+t*3+phase)+.0018*Math.cos(x*24-t*5+phase2));return [x,h+v,axe(x)+largeur(x)*t];}
    const stations=[-4,-3.75,-2.6,-1.85,-1.68,-.5,.65,1.35,1.53,3.75,4];
    const xs=[];for(let i=0;i<stations.length-1;i++)for(let j=0;j<(loin?1:4);j++)xs.push(mix(stations[i],stations[i+1],j/(loin?1:4)));xs.push(4);
    const lit=piece('lit-berges',7,[.103,.083,.051]);bande(lit,xs,profil,berge,false);
    const travers=loin?[-1,0,1]:[-1,-.5,0,.5,1];
    const liquide=piece('eau-mince',17,[.054,.100,.092]);bande(liquide,xs,travers,eau,true);
    const sol=(x,z)=>altitude(xs,profil,berge,x,z);
    const nappe=(x,z)=>altitude(xs,travers,eau,x,z);
    const roches=[[.102,.116,.112],[.182,.177,.154],[.065,.077,.072],[.205,.162,.116]];
    const pierre=i=>piece('galets-'+i,23,roches[i]);
    const moss=saison==='printemps'?[[.064,.122,.035],[.105,.157,.046]]:saison==='ete'?[[.074,.095,.028],[.123,.133,.040]]:saison==='hiver'?[[.055,.065,.037],[.084,.092,.057]]:[[.059,.083,.027],[.100,.118,.035]];
    // Galets érodés exposés sur les plages latérales, quelques blocs émergents.
    const nb=loin?23:160;
    for(let i=0;i<nb;i++){
      const s=i%2?1:-1,bloc=i%11===0,rx=bloc?mix(.14,.23,r()):mix(.048,.125,r()),rz=rx*mix(.54,.91,r());
      const x=mix(-3.65,3.65,(Math.floor(i/2)+r())/Math.ceil(nb/2));
      const c=axe(x),w=largeur(x),dansLit=i%9===3,
        d=bloc?w+mix(.025,.25,r()):dansLit?w*mix(.13,.74,r()):w*mix(.80,1.46,r());
      const z=c+s*d,ry=rx*mix(.30,.64,r()),
        y=Math.max(ry*.52,sol(x,z)+ry*.22,dansLit?niveau(x)-ry*mix(.38,.9,r()):0);
      galet(pierre(Math.floor(r()*4)),[x,y,z],rx,ry,rz,r()*TAU,r,loin);
    }
    // Coussinets de mousse sur les talus, variables selon la saison.
    const nm=loin?7:28;
    for(let i=0;i<nm;i++){
      const s=i%2?1:-1,x=mix(-3.55,3.55,(Math.floor(i/2)+r())/Math.ceil(nm/2));
      const z=clamp((Math.abs(axe(x)+s*(largeur(x)+mix(.21,.46,r())))) / 1.22)*1.22*s;
      const rx=mix(.18,.33,r()),rz=rx*mix(.45,.66,r()),m=piece('mousse-'+i%2,27,moss[i%2]);
      if(loin)galet(m,[x,sol(x,z)+.012,z],rx,.031,rz,mix(-.35,.35,r()),r,true);
      else tapis(m,x,z,rx,rz,mix(-.25,.25,r()),r,sol,6);
    }
    // Écume des deux petits ressauts : filets étirés dans l'axe du courant,
    // jamais de rectangle blanc. Ils suivent l'altitude réelle de la nappe.
    const nf=loin?4:26;
    for(let i=0;i<nf;i++){
      const k=i%2,x=(k?1.53:-1.68)+mix(-.10,.32,r()),t=mix(-.78,.78,r()),z=eau(x,t)[2];
      const rx=mix(.055,.105,r()),rz=mix(.010,.026,r());
      ride(piece('ecume-'+(i%3===0?0:1),17,i%3===0?[.43,.51,.48]:[.19,.28,.26]),x,z,rx,rz,mix(-.24,.24,r()),nappe);
    }
    if(!loin)for(let i=0;i<32;i++){
      const x=mix(-3.48,3.48,(i+r())/32),z=eau(x,mix(-.73,.73,r()))[2];
      ride(piece('filets-courant',17,[.078,.139,.129]),x,z,mix(.07,.20,r()),mix(.009,.027,r()),mix(-.20,.20,r()),nappe);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
