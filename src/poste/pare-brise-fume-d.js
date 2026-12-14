(function(B){'use strict';B.poste=B.poste||{};
  const NOM='pare-brise-fume-d', TAU=2*Math.PI, A=1.48;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), Y=[0,1,0];
  function alea(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Arc de cockpit : centre en avant, retours vers le pilote, haut incliné en arrière.
  function repere(a){
    const t=unit([-.205*Math.sin(a),0,.267*Math.cos(a)/Math.sin(A)]);
    return {p:[.205*Math.cos(a)-.085,0,.267*Math.sin(a)/Math.sin(A)],t,n:cross(Y,t)};
  }
  const hauteur=a=>.043+.093*Math.pow(Math.max(0,Math.cos(a/A*Math.PI/2)),1.35);
  function verre(a,v,d=0){
    const {p,n}=repere(a), retrait=(.010*v+.032*Math.pow(v,1.6))*(.65+.35*Math.cos(a));
    return add(add(p,mul(n,d-retrait)),[0,.007+(hauteur(a)-.010)*v,0]);
  }
  // Interpolation sur les vrais triangles extérieurs : les dépôts ne flottent
  // pas au-dessus de la surface idéale entre deux anneaux du maillage.
  function surface(a,v,loin=false){
    const n=loin?9:30,u=(a+A)*n/(2*A),i=Math.min(n-1,Math.floor(u)),f=u-i;
    const noeuds=loin?[0,.52,1]:[.018,.33,.68,.982];let j=0;
    while(j<noeuds.length-2&&v>noeuds[j+1])j++;
    const g=(v-noeuds[j])/(noeuds[j+1]-noeuds[j]);
    const a0=-A+2*A*i/n,a1=a0+2*A/n;
    const p=verre(a0,noeuds[j],.0019),q=verre(a0,noeuds[j+1],.0019);
    const b=verre(a1,noeuds[j+1],.0019),c=verre(a1,noeuds[j],.0019);
    return g>=f?add(add(mul(p,1-g),mul(q,g-f)),mul(b,f)):
      add(add(mul(p,1-f),mul(b,g)),mul(c,f-g));
  }
  function poser(p,pts,faces,lisse=true){
    const normales=pts.map(()=>[0,0,0]), fn=[];
    for(const f of faces){
      const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));fn.push(n);
      if(lisse)for(let k=0;k<3;k++){
        const i=f[k],u=sub(pts[f[(k+1)%3]],pts[i]),v=sub(pts[f[(k+2)%3]],pts[i]);
        normales[i]=add(normales[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const ns=normales.map(n=>Math.hypot(...n)>1e-15?unit(n):Y);
    faces.forEach((f,i)=>p.tri.push([...f.map(j=>pts[j]),...f.map(j=>lisse&&dot(ns[j],fn[i])>1e-7?ns[j]:fn[i])]));
  }
  // Anneaux en section n/y ; parois lissées, coiffes orientées séparément.
  function balayer(p,n,k,anneau,plaque=false){
    const pts=[],faces=[];
    for(let i=0;i<=n;i++)pts.push(...anneau(-A+2*A*i/n));
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){
      const a=i*k+j,b=i*k+(j+1)%k,c=b+k,d=a+k;faces.push([a,b,c],[a,c,d]);
    }
    poser(p,pts,faces);
    for(const fin of [false,true]){
      const q=pts.slice(fin?n*k:0,fin?(n+1)*k:k), f=[];
      if(plaque){for(let j=0;j<k/2-1;j++)f.push([j,j+1,k-2-j],[j,k-2-j,k-1-j]);}
      else{q.push(mul(q.reduce(add,[0,0,0]),1/k));for(let j=0;j<k;j++)f.push([k,j,(j+1)%k]);}
      poser(p,q,fin?f:f.map(a=>[a[0],a[2],a[1]]),false);
    }
  }
  function tube(p,n,k,centre,rayon){
    balayer(p,n,k,a=>{
      const c=centre(a), {n:ext}=repere(a);
      return Array.from({length:k},(_,j)=>{const t=TAU*j/k;return add(c,add(mul(ext,rayon[0]*Math.cos(t)),mul(Y,rayon[1]*Math.sin(t))));});
    });
  }
  // Petit volume fermé orienté suivant la normale locale. Les têtes éloignées
  // restent présentes, les fentes et dépôts ne sont conservés qu'au niveau 0.
  function lentille(p,c,n,u,rx,ry,bas,haut,k,etage=0){
    const v=cross(n,u),pts=[add(c,mul(n,bas))],f=[];
    const ring=(h,s)=>{for(let j=0;j<k;j++){const a=TAU*j/k;pts.push(add(add(c,mul(n,h)),add(mul(u,rx*s*Math.cos(a)),mul(v,ry*s*Math.sin(a)))));}};
    ring(etage?bas*.35:0,1);
    if(etage)ring(haut*.62,.89);
    const sommet=pts.length;pts.push(add(c,mul(n,haut)));
    for(let j=0;j<k;j++){
      const a=1+j,b=1+(j+1)%k;f.push([0,b,a]);
      if(etage)f.push([a,b,b+k],[a,b+k,a+k],[sommet,a+k,b+k]);
      else f.push([sommet,a,b]);
    }
    poser(p,pts,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.30,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const vitre=piece('polycarbonate-fume',16,[.040,.044,.046]);
      const section=loin?[[0,1],[.52,1],[1,1],[1,-1],[.52,-1],[0,-1]]:
        [[0,.5],[.018,1],[.33,1],[.68,1],[.982,1],[1,.5],[1,-.5],[.982,-1],[.68,-1],[.33,-1],[.018,-1],[0,-.5]];
      balayer(vitre,loin?9:30,section.length,a=>section.map(([v,d])=>verre(a,v,d*.0019)),true);
      const bord=piece('chant-arrondi',16,[.030,.028,.025]);
      tube(bord,loin?9:30,loin?4:8,a=>add(verre(a,1),[0,.002,0]),[.0034,.005]);
      const joint=piece('joint-gomme',7.25,[.022,.023,.024]);
      tube(joint,loin?9:24,loin?4:8,a=>add(repere(a).p,[0,.0055,0]),[.0052,.0055]);
      const vis=piece('sept-vis-inox',1.125,[.24,.23,.21]);
      const fente=loin?null:piece('fentes',7,[.022,.019,.016]);
      for(let i=0;i<7;i++){
        const a=-1.22+2.44*i/6,{n,t}=repere(a),v=.15+(r()-.5)*.014;
        const axe=unit(add(n,[0,.25,0])), u=t,c=surface(a,v,loin);
        lentille(vis,c,axe,u,.0043,.0043,-.0012,.0020,loin?4:8,!loin);
        if(!loin){const phi=r()*Math.PI,dir=add(mul(u,Math.cos(phi)),mul(cross(axe,u),Math.sin(phi)));
          lentille(fente,add(c,mul(axe,.00186)),axe,dir,.00285,.00047,-.00022,.00016,4);}
      }
      if(!loin){
        const poussiere=piece('poussiere-et-micro-rayures',17,[.066,.060,.052]);
        for(let i=0;i<15;i++){
          const a=(r()*2-1)*1.32,v=.11+.48*Math.pow(r(),2),{n,t}=repere(a),axe=unit(add(n,[0,.30,0]));
          const phi=(r()-.5)*.8,dir=add(mul(t,Math.cos(phi)),mul(cross(axe,t),Math.sin(phi)));
          const centre=surface(a,v),longueur=i<10?.0012+.0018*r():.003+.003*r();
          lentille(poussiere,centre,axe,dir,longueur,i<10?.00055:.00024,-.00022,.00018,4);
        }
        const eclats=piece('chant-frotte',17,[.079,.070,.057]);
        for(let i=0;i<8;i++){
          const a=(r()*2-1)*1.39,{n,t}=repere(a),axe=unit(add(n,[0,.6,0]));
          const c=add(add(verre(a,1),[0,.002,0]),add(mul(n,.0026),[0,.00325,0]));
          lentille(eclats,c,axe,t,.0012+.002*r(),.00045,-.0002,.00022,4);
        }
      }
      // Largeur nominale conservée exactement à tous les LOD ; correction des normales.
      let zmin=Infinity,zmax=-Infinity,ymax=0;
      for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){zmin=Math.min(zmin,t[i][2]);zmax=Math.max(zmax,t[i][2]);ymax=Math.max(ymax,t[i][1]);}
      const s=.55/(zmax-zmin),milieu=(zmax+zmin)/2,h=.14/ymax;
      for(const p of pieces)p.tri=p.tri.map(t=>t.map((v,i)=>i<3?[v[0],v[1]*h,(v[2]-milieu)*s]:unit([v[0],v[1]/h,v[2]/s])));
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
