(function(B){'use strict';B.poste=B.poste||{};
  // Talus de schiste et calcaire, côté chaussée vers -z. Un module de 5 m.
  const N='rocher-route', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const U=[1,0,0], V=unit([0,1.85,2.35]), W=unit(cross(V,U));
  const longueur=Math.hypot(1.85,2.35);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 109;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palette={socle:[23,[.122,.113,.098]],
    schiste:[23,[.150,.152,.140]],gris:[23,[.194,.190,.173]],
    clair:[23,[.247,.233,.202]],sombre:[23,[.106,.113,.105]],
    ocre:[23,[.195,.160,.120]],fil:[1.125,[.205,.217,.208]],
    retour:[1.125,[.205,.217,.208]],cable:[1.125,[.091,.102,.100]],ancrage:[1.125,[.183,.175,.151]],
    rouille:[7,[.139,.074,.036]]};
  // Fermeture et normales pondérées ; les cassures de roche restent visibles.
  function volume(piece,p,f,lissage){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length), acc=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{let [a,b,d]=t;let n=cross(sub(p[b],p[a]),sub(p[d],p[a]));
      if(dot(n,sub(p[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}n=unit(n);const ids=[a,b,d];
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        acc[i]=add(acc[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return [ids,n];});
    const ns=acc.map(a=>Math.hypot(...a)>1e-10?unit(a):[0,1,0]);
    for(const [ids,n] of faces)piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(ns[i],n)>.16?unit(mix(n,ns[i],lissage)):n)]);
  }
  // Fil réellement volumique : prisme triangulaire avec normales radiales.
  // Aux extrémités du module, les sections sont coupées sur x=+-2,5 m.
  function tube(piece,a,b,r,cotes=3){
    const w=unit(sub(b,a)),signe=w[0]<0?-1:1,u=mul(unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:U)),signe),v=cross(w,u);
    const p=[],ns=[];
    for(const c of [a,b])for(let i=0;i<cotes;i++){
      const t=TAU*i/cotes;let n=add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),q=add(c,mul(n,r));
      if(Math.abs(Math.abs(c[0])-2.5)<1e-8&&Math.abs(w[0])>.01){
        const radial=[0,-signe*Math.sin(t),Math.cos(t)];q=add(c,mul(radial,r));n=unit(sub(radial,mul(w,dot(radial,w))));
      }
      p.push(q);ns.push(n);
    }
    function face(i,j,k,na,nb,nc){const f=unit(cross(sub(p[j],p[i]),sub(p[k],p[i])));piece.tri.push([p[i],p[j],p[k],...[na,nb,nc].map(n=>dot(n,f)>.04?n:f)]);}
    for(let i=0;i<cotes;i++){const j=(i+1)%cotes,k=i+cotes,l=j+cotes;
      face(i,j,l,ns[i],ns[j],ns[l]);face(i,l,k,ns[i],ns[l],ns[k]);}
    const normal=(i,j,k)=>unit(cross(sub(p[j],p[i]),sub(p[k],p[i])));
    for(let i=1;i<cotes-1;i++){let n=normal(0,i+1,i);face(0,i+1,i,n,n,n);
      n=normal(cotes,cotes+i,cotes+i+1);face(cotes,cotes+i,cotes+i+1,n,n,n);}
  }
  const plan=(x,t)=>[x,.12+1.85*t,-1.23+2.35*t];
  // Le filet épouse la pente, avec des ventres locaux et des bords invariants.
  function filet(x,t,g){const bord=Math.sin(Math.PI*(x+2.5)/5);
    const d=.108+.246*Math.sin(Math.PI*t)+.025*bord*Math.sin(x*3.1+t*8+g);
    return add(plan(x,t),mul(W,d));}
  function bloc(piece,x,t,rx,rv,h,r,n,detail){
    const c=plan(x,t),a=r()*TAU, incl=(r()-.5)*.8, p=[],f=[];
    const base=add(c,mul(W,-Math.min(.075,h*.35)));
    p.push(base);const centreH=add(c,add(mul(U,(r()-.5)*rx*.63),add(mul(V,(r()-.5)*rv*.63),mul(W,h))));
    p.push(centreH);
    for(let j=0;j<n;j++){
      const ang=a+j*TAU/n, co=Math.cos(ang),si=Math.sin(ang),k=.68+.32*r();
      const dx=rx*co*k,dy=rv*si*k;
      const u=dx*Math.cos(incl)-dy*Math.sin(incl),v=dx*Math.sin(incl)+dy*Math.cos(incl);
      p.push(add(c,add(mul(U,u),add(mul(V,v),mul(W,h*(.12+.15*r()))))));
      if(detail){const s=.58+.24*r();p.push(add(c,add(mul(U,u*s),add(mul(V,v*s),mul(W,h*(.69+.22*r()))))));}
    }
    for(let j=0;j<n;j++){const i=2+j*(detail?2:1),k=2+((j+1)%n)*(detail?2:1);
      f.push([0,k,i]);if(detail)f.push([i,k,k+1],[i,k+1,i+1],[1,i+1,k+1]);else f.push([1,i,k]);}
    volume(piece,p,f,detail?.32:.40);
  }
  function talus(piece,loin,g){
    // Profil de raccord fixe, relief fracturé sur la face du talus.
    const n=loin?1:12,k=loin?1:8,p=[],f=[],m=k+4;
    for(let i=0;i<=n;i++){
      const x=-2.5+5*i/n,bord=Math.sin(Math.PI*i/n),r=rng(g^Math.imul(i+1,0x9e3779b1));
      p.push([x,0,-1.4]);
      for(let j=0;j<=k;j++){
        const t=j/k,relief=loin?0:(r()-.5)*.26*bord*Math.sin(Math.PI*t)+(j===k?.06*bord*Math.sin(x*5+g%19):0);
        p.push(add(plan(x,t),mul(W,relief)));
      }
      p.push([x,1.43,1.4],[x,0,1.4]);
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;f.push([a,b,c],[a,c,d]);}
    for(const i of [0,n]){const c=p.length;p.push([-2.5+5*i/n,.65,.25]);
      for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m;f.push(i?[c,a,b]:[c,b,a]);}}
    for(const [a,b,c] of f){const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));piece.tri.push([p[a],p[b],p[c],n,n,n]);}
  }
  B.poste[N]={placement:{recul:[1.7,3.8],pas:5,souplesse:0,rayon:2.9,raccord:5},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const pieces=[],by=Object.create(null),piece=k=>{if(!by[k]){const [mat,couleur]=palette[k];by[k]={nom:'poste-'+N+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:N};pieces.push(by[k]);}return by[k];};
      const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      talus(piece('socle'),loin,g);
      const teintes=['schiste','gris','clair','sombre','ocre'];
      // Grandes dalles obliques, puis éclats intermédiaires et gravillons.
      // Les quatorze blocs majeurs gardent leur implantation aux deux LOD.
      function pierres(f,nb,colonnes,rx0,rv0,h0,n,detail){for(let i=0;i<nb;i++){
        const r=tirage(f,i),rang=Math.floor(i/colonnes),lignes=Math.ceil(nb/colonnes);
        let x=-2.5+(i%colonnes+.5+(r()-.5)*.64)*5/colonnes;
        let t=f===3?.015+.97*(rang+.5+(r()-.5)*.76)/lignes:.13+.75*(rang+.5+(r()-.5)*.76)/lignes;
        let rx=rx0*(.63+.55*r()),rv=rv0*(.63+.60*r());
        const h=Math.min(h0*(.50+.50*r()),.09+.24*Math.sin(Math.PI*t));
        x=Math.max(-2.5+rx+rv*.4+.015,Math.min(2.5-rx-rv*.4-.015,x));
        t=Math.max(.025+(rx*.4+rv)/longueur,Math.min(.995-(rx*.4+rv)/longueur,t));
        bloc(piece(teintes[(i+f)%5]),x,t,rx,rv,h,r,n,detail);
      }}
      pierres(1,14,7,.48,.48,.34,loin?4:7,!loin);
      if(!loin){pierres(4,4,4,.40,.37,.31,7,true);pierres(2,40,10,.30,.29,.24,6,true);pierres(3,96,16,.17,.145,.14,5,false);}
      // Treillis losangé en fils galvanisés, indépendant de la géologie.
      // Les noeuds de bord sont communs aux modules adjacents, même avec une autre graine.
      const colonnes=loin?5:14,lignes=loin?4:10,phase=(g%1009)*.017;
      const p=(j,i)=>filet(-2.5+5*i/colonnes,.025+.95*j/lignes,phase);
      for(let j=0;j<lignes;j++)for(let i=0;i<colonnes;i++){
        const a=j%2?p(j,i+.5):p(j+1,i+.5),b=j%2?p(j+1,i):p(j,i),c=j%2?p(j+1,i+1):p(j,i+1);
        tube(piece(j%2?'retour':'fil'),a,b,loin?.009:.0065);tube(piece(j%2?'fil':'retour'),a,c,loin?.009:.0065);
      }
      // Deux câbles porteurs et des ancrages traversant la nappe.
      for(const j of [0,lignes])for(let i=0;i<colonnes;i++)tube(piece('cable'),p(j,i),p(j,i+1),loin?.018:.013,loin?3:4);
      const nb=loin?3:8;
      for(let i=0;i<nb;i++){
        const x=-2.5+(i+.5)*5/nb,t=i%2?.12:.92,a=filet(x,t,phase),b=add(plan(x,t),mul(W,-.025));
        tube(piece('ancrage'),b,add(a,mul(W,.02)),loin?.027:.018,loin?3:5);
        if(!loin)tube(piece('rouille'),add(a,mul(W,-.018)),add(a,mul(W,.016)),.042,6);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
