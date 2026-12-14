(function(B){'use strict';B.poste=B.poste||{};
  // Barre transversale : x avant, y haut, z droite. Cotes en metres.
  const TAU=2*Math.PI, H=.030, R=.0125;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palettes={chrome:[1.25,[.58,.60,.62]],denture:[1.125,[.37,.39,.41]],
    carters:[1.125,[.25,.27,.29]],joints:[7.25,[.024,.027,.025]],
    graisse:[7,[.125,.083,.037]],croutes:[7,[.065,.047,.027]]};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 174;
  }
  function rng(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
  // Repere direct, avec extremite laterale miroir sans inverser le winding.
  function repere(w){const u=Math.abs(w[2])>.5?[1,0,0]:[0,1,0];return[u,cross(w,u)];}
  function tri(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  // Profil axial ferme : rayons positifs, extremites planes. Les chanfreins
  // restent nets et les normales circumferentielles sont interpolees.
  function tour(p,o,w,profil,n){
    const [u,v]=repere(w), dirs=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(TAU*i/n+Math.PI/2)),mul(v,Math.sin(TAU*i/n+Math.PI/2))));
    const rings=profil.map(([z,r])=>dirs.map(d=>add(add(o,mul(w,z)),mul(d,r))));
    for(let k=0;k<profil.length-1;k++){
      const [za,ra]=profil[k],[zb,rb]=profil[k+1], pente=(rb-ra)/(zb-za);
      const ns=dirs.map(d=>unit(sub(d,mul(w,pente))));
      for(let i=0;i<n;i++){const j=(i+1)%n,a=rings[k][i],b=rings[k][j],c=rings[k+1][j],d=rings[k+1][i];
        tri(p,a,b,c,ns[i],ns[j],ns[j]);tri(p,a,c,d,ns[i],ns[j],ns[i]);}
    }
    const a=rings[0],b=rings[rings.length-1],m=mul(w,-1);
    for(let i=1;i<n-1;i++){tri(p,a[0],a[i+1],a[i],m,m,m);tri(p,b[0],b[i],b[i+1],w,w,w);}
  }
  // Meplat taille dans la barre : aucune seconde tige superposee.
  function barre(p){
    const n=20,zs=[-.55,-.160,-.155,.155,.160,.55];
    const dirs=Array.from({length:n},(_,i)=>[Math.cos(TAU*i/n+Math.PI/2),Math.sin(TAU*i/n+Math.PI/2),0]);
    const rings=zs.map((z,k)=>dirs.map(d=>[R*d[0],k===2||k===3?Math.min(H+R*d[1],.038):H+R*d[1],z]));
    for(let k=0;k<zs.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=rings[k][i],b=rings[k][j],c=rings[k+1][j],d=rings[k+1][i];
      const face=(a,b,c,na,nb,nc)=>{const f=unit(cross(sub(b,a),sub(c,a)));
        if(k===1||k===3||Math.abs(f[1]-1)<1e-8)tri(p,a,b,c,f,f,f);else tri(p,a,b,c,na,nb,nc);};
      face(a,b,c,dirs[i],dirs[j],dirs[j]);face(a,c,d,dirs[i],dirs[j],dirs[i]);
    }
    const a=rings[0],b=rings[rings.length-1],m=[0,0,-1],w=[0,0,1];
    for(let i=1;i<n-1;i++){tri(p,a[0],a[i+1],a[i],m,m,m);tri(p,b[0],b[i],b[i+1],w,w,w);}
  }
  // Spheres a poles uniques, normales analytiques (aucun triangle degenere).
  function boule(p,c,r,n,l){
    const rings=[], norms=[];
    for(let k=1;k<=l;k++){const a=Math.PI*k/(l+1),s=Math.sin(a),z=-Math.cos(a);
      const ns=Array.from({length:n},(_,i)=>{const t=TAU*i/n+Math.PI/2;return[s*Math.cos(t),s*Math.sin(t),z];});
      norms.push(ns);rings.push(ns.map(v=>add(c,mul(v,r))));}
    const bas=add(c,[0,0,-r]),haut=add(c,[0,0,r]),bn=[0,0,-1],hn=[0,0,1];
    for(let i=0;i<n;i++){const j=(i+1)%n;tri(p,bas,rings[0][j],rings[0][i],bn,norms[0][j],norms[0][i]);
      for(let k=0;k<l-1;k++){const a=rings[k][i],b=rings[k][j],d=rings[k+1][i],e=rings[k+1][j],na=norms[k][i],nb=norms[k][j],nd=norms[k+1][i],ne=norms[k+1][j];tri(p,a,b,e,na,nb,ne);tri(p,a,e,d,na,ne,nd);}
      tri(p,rings[l-1][i],rings[l-1][j],haut,norms[l-1][i],norms[l-1][j],hn);}
  }
  // Prismes convexes et ecailles : normales de face aux aretes usinees.
  function volume(p,pts,faces){const centre=mul(pts.reduce(add,[0,0,0]),1/pts.length);
    for(const f of faces){let [a,b,c]=f.map(i=>pts[i]),n=cross(sub(b,a),sub(c,a));
      if(dot(n,sub(a,centre))<0){[b,c]=[c,b];n=mul(n,-1);}n=unit(n);tri(p,a,b,c,n,n,n);}}
  const facesPrisme=[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]];
  function dent(p,z,largeur,base,sommet,y0,y1){
    const pts=[];for(const x of [-largeur/2,largeur/2])pts.push([x,y0,z-base/2],[x,y0,z+base/2],[x,y1,z+sommet/2],[x,y1,z-sommet/2]);
    volume(p,pts,facesPrisme);
  }
  function ecailles(p,z,signe,largeur,longueur,ep,r){
    // Trace ambrée en croûte mince, tangente à la tige (pas de goutte liquide).
    const angle=signe>0?.42:Math.PI-.42, d=[Math.cos(angle),Math.sin(angle),0], t=[-d[1],d[0],0];
    const c=add([0,H,z],mul(d,R-.00055));
    const a=add(c,add(mul(t,-largeur*.5),[0,0,-longueur*.46]));
    const b=add(c,add(mul(t,largeur*.46),[0,0,-longueur*.29]));
    const e=add(c,add(mul(t,largeur*.22),[0,0,longueur*.55]));
    const f=add(c,add(mul(t,largeur*(r()-.5)*.4),mul(d,ep)));
    volume(p,[a,b,e,f],[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);
  }
  B.poste['baton-directeur']={
    placement:{recul:[0,0],pas:1.25,souplesse:0,rayon:.604,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],parNom=Object.create(null);
      const piece=nom=>{if(!parNom[nom]){const [mat,couleur]=palettes[nom];parNom[nom]={nom:'poste-baton-directeur-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'baton-directeur'};pieces.push(parNom[nom]);}return parNom[nom];};
      const centre=[0,H,0], axe=[0,0,1];
      if(loin)tour(piece('chrome'),centre,axe,[[-.55,R],[.55,R]],6);else barre(piece('chrome'));
      const nd=loin?5:25,pas=.310/nd;
      for(let i=0;i<nd;i++)dent(piece('denture'),(i-(nd-1)/2)*pas,.019, pas*.84,pas*.30,loin?.036:.0375,.050);
      for(const s of [-1,1]){
        const w=[0,0,s];
        if(loin){
          tour(piece('carters'),centre,w,[[.529,.014],[.568,.030],[.600,.018]],6);
          tour(piece('chrome'),[0,H,s*.57],[1,0,0],[[.015,.009],[.055,.006]],4);
        }else{
          tour(piece('carters'),centre,w,[[.515,.014],[.520,.018],[.536,.020],[.555,.025],[.562,.023]],10);
          tour(piece('joints'),centre,w,[[.531,.0205],[.534,.0215],[.539,.0215]],10);
          boule(piece('chrome'),[0,H,s*.570],.030,14,5);
          tour(piece('chrome'),[0,H,s*.57],[1,0,0],[[.021,.014],[.031,.014],[.037,.010],[.062,.006]],10);
        }
      }
      for(let i=0;i<(loin?2:24);i++){
        const z=loin?(i? .092:-.089):(-.147+i*.294/23+(r()-.5)*.004);
        ecailles(piece(i%3===0?'croutes':'graisse'),z,i%2?1:-1,.0045+r()*.005, .006+r()*.008,.0015+r()*.0012,r);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
