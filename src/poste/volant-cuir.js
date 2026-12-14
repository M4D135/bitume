(function(B){'use strict';B.poste=B.poste||{};
  // Volant nu, plan YZ, côté pilote vers -X, diamètre extérieur 340 mm.
  const T=2*Math.PI, Y=.17, C=3.927;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 237;
  }
  function tirage(g){let s=g;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Maillage fermé orienté explicitement. Lissage angulaire limité aux plis doux.
  function mesh(p,v,f,pli=.65){
    const voisins=v.map(()=>[]), nf=[];
    for(const t of f){
      const n=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));nf.push(n);
      for(let j=0;j<3;j++){
        const a=sub(v[t[(j+1)%3]],v[t[j]]),b=sub(v[t[(j+2)%3]],v[t[j]]);
        voisins[t[j]].push([n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
      }
    }
    f.forEach((t,k)=>{const ns=t.map(i=>{
      let s=[0,0,0];for(const [n,w] of voisins[i])if(dot(n,nf[k])>=pli)s=add(s,mul(n,w));
      const n=unit(s);return dot(n,nf[k])>0?n:nf[k];
    });p.tri.push([v[t[0]],v[t[1]],v[t[2]],...ns]);});
  }
  function quad(f,a,b,c,d){f.push([a,b,c],[a,c,d]);}
  function grip(t){return Math.pow(Math.abs(Math.sin(t)),10);}
  function rim(t,p,offset=0,detail=true){
    const g=grip(t),r=.015+.009*g,ax=.016+.007*g;
    // Gorge intérieure cousue, dans le cuir, jamais au diamètre extérieur.
    const creux=detail?.00085*Math.max(0,1-Math.abs(p-C)/.105):0;
    const rho=.17-r+(r+offset-creux)*Math.cos(p);
    const x=-.009-.005*g+.002*Math.cos(2*t)+(ax+offset-creux)*Math.sin(p);
    return [x,Y+rho*Math.cos(t),rho*Math.sin(t)];
  }
  function jante(p,loin){
    const n=loin?20:64,ph=Array.from({length:loin?5:16},(_,i)=>T*i/(loin?5:16));
    if(!loin)ph.push(C-.105,C+.105),ph.sort((a,b)=>a-b);
    const m=ph.length,v=[],f=[];
    for(let i=0;i<n;i++)for(const a of ph)v.push(rim(T*i/n,a,0,!loin));
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const k=(i+1)%n,l=(j+1)%m;quad(f,i*m+j,k*m+j,k*m+l,i*m+l);
    }
    mesh(p,v,f,0.12);
  }
  // Profil de révolution, avec méplats axiaux et chanfreins. X croissant.
  function cyl(p,cy,cz,prof,n,phase=0){
    const v=[],f=[];for(const [x,r] of prof)for(let i=0;i<n;i++){
      const t=phase+T*i/n;v.push([x,cy+r*Math.cos(t),cz+r*Math.sin(t)]);
    }
    for(let k=0;k<prof.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n;quad(f,k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i);
    }
    const a=v.push([prof[0][0],cy,cz])-1,b=v.push([prof.at(-1)[0],cy,cz])-1,last=(prof.length-1)*n;
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a,j,i],[b,last+i,last+j]);}
    mesh(p,v,f,.86);
  }
  // Six rayons à fenêtre traversante; huit côtés et double chanfrein au LOD0.
  function rayon(p,a,loin){
    const c=Math.cos(a),s=Math.sin(a),v=[],f=[];
    const contour=(r0,r1,w0,w1,d)=>loin?[[r0,-w0],[r1,-w1],[r1,w1],[r0,w0]]:
      [[r0,-w0+d],[r0+d,-w0],[r1-d,-w1],[r1,-w1+d],[r1,w1-d],[r1-d,w1],[r0+d,w0],[r0,w0-d]];
    const ext=contour(.034,.149,.011,.018,.004),int=contour(.058,.125-.014*grip(a),.0048,.008,.0025),n=ext.length;
    // La face est inclinée vers le cuir, le moyeu est déporté vers +X.
    function ring(poly,d,x,vers){
      for(const [r,t] of poly){
        const rr=r+Math.sign(.092-r)*d*vers,tt=t-Math.sign(t)*d*vers;
        const axe=.012-.021*clamp((rr-.04)/.103,0,1);
        v.push([axe+x,Y+rr*c-tt*s,rr*s+tt*c]);
      }
    }
    if(loin){ring(ext,0,-.004,1);ring(int,0,-.004,-1);ring(ext,0,.004,1);ring(int,0,.004,-1);}
    else{
      ring(ext,.0014,-.0045,1);ring(int,.0011,-.0045,-1);
      ring(ext,0,-.0031,1);ring(int,0,-.0031,-1);
      ring(ext,0,.0031,1);ring(int,0,.0031,-1);
      ring(ext,.0014,.0045,1);ring(int,.0011,.0045,-1);
    }
    const nb=loin?2:4;
    for(let i=0;i<n;i++){
      const j=(i+1)%n,last=(nb-1)*2*n;
      quad(f,i,n+i,n+j,j);quad(f,last+i,last+j,last+n+j,last+n+i);
      for(let k=0;k<nb-1;k++){
        const a=k*2*n,b=a+2*n;
        quad(f,a+i,a+j,b+j,b+i);quad(f,a+n+i,b+n+i,b+n+j,a+n+j);
      }
    }
    mesh(p,v,f,.62);
  }
  function hexLoin(p,y,z,phase){
    const v=[],f=[];for(let i=0;i<6;i++){const a=phase+T*i/6;v.push([-.013,y+.0047*Math.cos(a),z+.0047*Math.sin(a)]);}
    v.push([-.019,y,z]);for(let i=0;i<6;i++)f.push([6,(i+1)%6,i]);
    for(let i=1;i<5;i++)f.push([0,i,i+1]);mesh(p,v,f,.72);
  }
  function fil(p,a,b,r){
    const u=unit(sub(b,a)),q=unit(cross(u,Math.abs(u[0])<.9?[1,0,0]:[0,1,0])),w=cross(u,q),v=[],f=[];
    for(const pt of [a,b])for(let i=0;i<3;i++){const t=T*i/3;v.push(add(pt,add(mul(q,r*Math.cos(t)),mul(w,r*Math.sin(t)))));}
    for(let i=0;i<3;i++){const j=(i+1)%3;quad(f,i,j,j+3,i+3);}
    f.push([0,2,1],[3,4,5]);mesh(p,v,f,.2);
  }
  B.poste['volant-cuir']={
    placement:{recul:[0,0],pas:.36,souplesse:0,rayon:.18,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=tirage(seed(o.graine)),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-volant-cuir-'+nom,tri:[],mat,couleur,groupe:'volant-cuir'};pieces.push(p);return p;};
      jante(piece('jante-cuir',28,[.018,.016,.014]),loin);
      const metal=piece('rayons-ajoures',1.125,[.27,.28,.29]);
      for(let i=0;i<6;i++)rayon(metal,T*i/6+Math.PI/6,loin);
      const moyeu=piece('moyeu-brosse',1.125,[.29,.30,.31]);
      if(loin)cyl(moyeu,Y,0,[[-.013,.044],[.033,.044]],12);
      else{
        cyl(moyeu,Y,0,[[-.013,.041],[-.010,.045],[.017,.045],[.022,.032],[.040,.031]],28);
        cyl(piece('cabochon',7.375,[.018,.019,.020]),Y,0,[[-.019,.019],[-.017,.022],[-.012,.022]],20);
      }
      const boulons=piece('boulons-hexagonaux',1.25,[.49,.50,.51]);
      const rondelles=loin?null:piece('rondelles',1.125,[.20,.21,.22]);
      for(let i=0;i<6;i++){
        const a=T*i/6+Math.PI/6,y=Y+.032*Math.cos(a),z=.032*Math.sin(a),phase=r()*T/6;
        if(loin)hexLoin(boulons,y,z,phase);
        else{
          cyl(rondelles,y,z,[[-.015,.0057],[-.012,.0057]],8,phase);
          cyl(boulons,y,z,[[-.020,.0039],[-.0185,.0048],[-.0145,.0048]],6,phase);
        }
      }
      if(!loin){
        const couture=piece('couture',29.125,[.065,.058,.051]),phase=r()*T/72;
        for(let i=0;i<72;i++){
          const t=phase+T*i/72,dir=i%2?1:-1;
          fil(couture,rim(t-.010*dir,C-.145,.00095),rim(t+.010*dir,C+.145,.00095),.00043);
        }
      }
      // Objet manufacturé : aucune dépendance à la saison ou au vent.
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
