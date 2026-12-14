(function(B){'use strict';B.poste=B.poste||{};
  // Mission 0217. Construction en mm, export en m. x avant, y haut, z droite.
  const nom = 'loquet-rapide';
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const tau = 2*Math.PI;
  function empreinte(g){
    if(typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  // Surfaces fermées, normales pondérées par angle, plis usinés conservés.
  function maillage(piece,p,f,convexe=true,seuil=.60){
    const centre=mul(p.reduce(add,[0,0,0]),1/p.length);
    const faces=f.map(t=>t.slice());
    const adj=p.map(()=>[]);
    const normales=faces.map((t,i)=>{
      let n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      if(convexe && dot(n,sub(p[t[0]],centre))<0){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}
      for(let j=0;j<3;j++){
        const u=sub(p[t[(j+1)%3]],p[t[j]]),v=sub(p[t[(j+2)%3]],p[t[j]]);
        adj[t[j]].push([i,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);
      }
      return n;
    });
    const metres=p.map(v=>mul(v,.001));
    for(let i=0;i<faces.length;i++){
      const t=faces[i],n=normales[i];
      const ns=t.map(k=>{
        const s=adj[k].reduce((a,[j,w])=>dot(n,normales[j])>=seuil?add(a,mul(normales[j],w)):a,[0,0,0]);
        const v=unit(s);return dot(v,n)>.05?v:n.slice();
      });
      piece.tri.push([...t.map(k=>metres[k]),...ns]);
    }
  }
  function facesPrisme(n){
    const f=[];
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j],[i,n+j,n+i]);}
    return f;
  }
  function prisme(piece,contour,a,b,axe,seuil){
    const p=[];
    for(const k of [a,b])for(const [u,v] of contour)p.push(axe==='y'?[u,k,v]:[u,v,k]);
    maillage(piece,p,facesPrisme(contour.length),true,seuil);
  }
  function cylindre(piece,x,y,z0,z1,r,n,phase=0){
    const c=Array.from({length:n},(_,i)=>[x+r*Math.cos(phase+i*tau/n),y+r*Math.sin(phase+i*tau/n)]);
    prisme(piece,c,z0,z1,'z',.35);
  }
  function bille(piece,c,r){
    const p=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(v=>add(c,mul(v,r)));
    maillage(piece,p,[[0,2,4],[4,2,1],[1,2,5],[5,2,0],[0,4,3],[4,1,3],[1,5,3],[5,0,3]],true,-.1);
  }
  // Fil continu : deux tours et deux extrémités d'accrochage. Section triangulaire
  // au budget, l'éclairage interpolé lui restitue une section quasi circulaire.
  function ressort(piece,phase){
    const centres=[[-6.5,2.2,5.4]];
    for(let i=0;i<=12;i++){
      const t=i/12,a=phase+2*tau*t;
      centres.push([-3+10*t,5.3+1.7*Math.cos(a),6.35+1.7*Math.sin(a)]);
    }
    centres.push([13,10.7,3.15]);
    const p=[],f=[],n=3;
    for(let i=0;i<centres.length;i++){
      const w=unit(sub(centres[Math.min(i+1,centres.length-1)],centres[Math.max(0,i-1)]));
      const u=unit(cross(w,[0,0,1])),v=cross(w,u);
      for(let j=0;j<n;j++){const a=j*tau/n;p.push(add(centres[i],add(mul(u,.33*Math.cos(a)),mul(v,.33*Math.sin(a)))));}
    }
    f.push([0,2,1]);
    for(let i=0;i<centres.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const k=p.length-n;f.push([k,k+1,k+2]);
    maillage(piece,p,f,false,-.85);
  }
  B.poste[nom]={
    placement:{recul:[0,0],pas:.055,souplesse:0,rayon:.024,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const loin=o.niveau===1,h=empreinte(o.graine);
      const nuance=(h%101)/100;
      const pieces=[];
      const piece=(suffixe,mat,couleur)=>{const p={nom:'poste-'+nom+'-'+suffixe,tri:[],mat,couleur,groupe:nom};pieces.push(p);return p;};
      const noir=[.032+.008*nuance,.035+.008*nuance,.040+.008*nuance];
      const socle=piece('socle-anodise',1.125,noir);
      const levier=piece('levier-excentre',1.125,noir.map(v=>v*1.48));
      if(loin){
        prisme(socle,[[-20,-7.5],[20,-7.5],[20,7.5],[-20,7.5]],0,2.2,'y');
        prisme(levier,[[-14,6.8],[-11,12],[18,13.2]],-4.3,4.3,'z');
        cylindre(piece('axe-et-came',1.25,[.10,.11,.12]),-10,6.0,-7.5,7.5,3.8,3,-Math.PI/2);
        return pieces;
      }
      prisme(socle,[[-20,-5.5],[-18,-7.5],[18,-7.5],[20,-5.5],[20,5.5],[18,7.5],[-18,7.5],[-20,5.5]],0,2.2,'y');
      prisme(levier,[[-14,8],[-11.8,10.8],[-4.5,11.8],[15.4,14],[18,13.2],[16.4,11.4],[-10.8,6.9]],-3.5,3.5,'z');
      cylindre(piece('came',1.125,[.043,.048,.053]),-9.2,5.95,-5.3,5.3,4.1,8,Math.PI/8);
      cylindre(piece('goupille',1.25,[.38,.40,.42]),-10.4,6.4,-7.4,8.0,1.52,7,0);
      bille(piece('bille-verrouillage',1.25,[.48,.49,.50]),[-10.4,7.66,7.35],.65);
      ressort(piece('ressort-rappel',1.125,[.21,.23,.25]),.20+nuance*.20);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
