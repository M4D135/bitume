(function(B){'use strict';B.poste=B.poste||{};
  // Jupe droite, x avant, y haut, z vers l'extérieur. Cotes en mètres.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  // Normales par angle, séparées aux arêtes de fabrication et aux coupes.
  function mesh(p,V,F){
    const N=V.map(()=>[0,0,0]);
    const faces=F.map(f=>unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]]))));
    F.forEach((f,i)=>f.forEach((j,k)=>{
      const a=sub(V[f[(k+1)%3]],V[j]),b=sub(V[f[(k+2)%3]],V[j]);
      N[j]=add(N[j],mul(faces[i],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
    }));
    F.forEach((f,i)=>p.tri.push([...f.map(j=>V[j]),...f.map(j=>{
      const n=unit(N[j]);return dot(n,faces[i])>1e-5?n:faces[i];
    })]));
  }
  function bands(F,n,m){for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=i*m+j,b=(i+1)*m+j,c=(i+1)*m+(j+1)%m,d=i*m+(j+1)%m;
    F.push([a,b,c],[a,c,d]);
  }}
  // Coupes fermées de la coque : la face arrière est concave, donc pas de
  // triangulation en éventail traversant le vide entre les deux peaux.
  function cap(p,ring,m,sens){
    const F=[];for(let j=0;j<m-1;j++)F.push([j,j+1,2*m-j-1],[j,2*m-j-1,2*m-j]);
    F.push([m-1,m,m+1],[2*m,2*m+1,0]);
    mesh(p,ring,sens?F.map(f=>[f[0],f[2],f[1]]):F);
  }
  B.poste['bache-roue']={
    placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.65,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const h=seed(o.graine),phase=((Math.imul(h^0x9e3779b9,0x85ebca6b)>>>0)/4294967296)*TAU;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-bache-roue-'+nom,tri:[],mat,couleur,groupe:'bache-roue'};pieces.push(p);return p;};
      const coque=piece('coque-carbone',7.125,[.028,.029,.031]);
      const platine=piece('platines-inox',1.125,[.31,.32,.33]);
      const tete=loin?null:piece('verrous-inox',1.25,[.46,.47,.48]);
      const anneau=loin?null:piece('anneaux-rapides',1.25,[.56,.57,.58]);
      const fente=loin?null:piece('empreintes',7,[.017,.018,.019]);
      const limites=x=>{const u=x/.6,e=Math.pow(Math.abs(u),8);return [.026*e,.4-.018*e];};
      function point(x,t,ep=0){
        const [bas,haut]=limites(x),u=x/.6;
        const z=.030*(1-u*u)+.021*Math.sin(Math.PI*t)-.014*Math.exp(-t/.055)-.010*Math.exp(-(1-t)/.055)
          +.0015*(1-u*u)*Math.sin(Math.PI*t)*Math.sin(phase+2*u);
        return [x,bas+(haut-bas)*t,z-ep];
      }
      const ts=loin?[.015,.15,.5,.86,.985]:[.008,.026,.065,.19,.40,.65,.85,.955,.985,.992];
      const m=ts.length,n=loin?4:18,k=2*m+2,V=[],F=[];
      for(let i=0;i<=n;i++){
        const x=-.6+1.2*i/n,ring=ts.map(t=>point(x,t));
        ring.push(point(x,1,.003));
        for(let j=m-1;j>=0;j--)ring.push(point(x,ts[j],.006));
        ring.push(point(x,0,.003));V.push(...ring);
      }
      bands(F,n,k);mesh(coque,V,F);cap(coque,V.slice(0,k),m,false);cap(coque,V.slice(n*k),m,true);
      // Les verrous sont perpendiculaires à la peau locale, pas à l'axe global.
      function surface(x,t){
        const pos=(x+.6)*n/1.2,i=Math.min(n-1,Math.max(0,Math.floor(pos))),a=pos-i;
        let j=0;while(j<m-2&&t>ts[j+1])j++;
        const b=(t-ts[j])/(ts[j+1]-ts[j]),A=V[i*k+j],D=V[i*k+j+1],C=V[(i+1)*k+j+1],E=V[(i+1)*k+j];
        return a>=b?add(add(mul(A,1-a),mul(E,a-b)),mul(C,b)):add(add(mul(A,1-b),mul(D,b-a)),mul(C,a));
      }
      function repere(x,t){
        const c=surface(x,t),u=unit(sub(surface(x+.0001,t),surface(x-.0001,t)));
        const w=unit(cross(u,sub(surface(x,t+.0001),surface(x,t-.0001)))),v=cross(w,u);
        return (a,b,d)=>add(c,add(mul(u,a),add(mul(v,b),mul(w,d))));
      }
      // Rondelles et têtes embouties : profils étagés, arêtes adoucies,
      // faces de fermeture séparées pour garder un reflet net.
      function bouton(p,T,rx,ry,profil,s){
        const V=[],F=[];for(const [r,z] of profil)for(let j=0;j<s;j++){
          const a=j*TAU/s;V.push(T(rx*r*Math.cos(a),ry*r*Math.sin(a),z));
        }
        // Ici l'axe des anneaux est z ; l'orientation des bandes est inversée.
        bands(F,profil.length-1,s);mesh(p,V,F.map(f=>[f[0],f[2],f[1]]));
        const bas=[],haut=[];for(let j=1;j<s-1;j++){bas.push([0,j+1,j]);haut.push([0,j,j+1]);}
        mesh(p,V.slice(0,s),bas);mesh(p,V.slice(-s),haut);
      }
      function boucle(p,T){
        // Anneau D rabattable : segment inférieur droit et dos arrondi.
        const P=[[-.008,-.004],[-.008,.002],[-.006,.007],[-.003,.009],[.003,.009],[.006,.007],[.008,.002],[.008,-.004],[.004,-.004],[-.004,-.004]];
        const V=[],F=[],s=6;
        for(let i=0;i<P.length;i++){
          const a=P[(i+P.length-1)%P.length],b=P[(i+1)%P.length],u=unit([b[0]-a[0],b[1]-a[1],0]);
          for(let j=0;j<s;j++){const q=j*TAU/s,r=.00125;V.push(T(P[i][0]-u[1]*r*Math.cos(q),P[i][1]+u[0]*r*Math.cos(q),.008+.004*(P[i][1]+.004)/.013+r*Math.sin(q)));}
        }
        for(let i=0;i<P.length;i++)for(let j=0;j<s;j++){
          const a=i*s+j,b=((i+1)%P.length)*s+j,c=((i+1)%P.length)*s+(j+1)%s,d=i*s+(j+1)%s;
          F.push([a,d,c],[a,c,b]);
        }
        mesh(p,V,F);
      }
      const attaches=[[-.49,.86],[-.17,.86],[.17,.86],[.49,.86],[-.48,.15],[.48,.15]];
      attaches.forEach(([x,t],i)=>{
        const T=repere(x,t);
        if(loin){bouton(platine,T,.019,.013,[[1,-.0025],[.77,.005]],6);return;}
        bouton(platine,T,.019,.014,[[.88,-.002],[1,.000],[.93,.0028],[.80,.0035]],10);
        bouton(tete,T,.0095,.0095,[[.90,.003],[1,.004],[.84,.0068]],10);
        if(i<4)boucle(anneau,T);
        else bouton(fente,T,.0055,.0011,[[1,.0065],[1,.007]],4);
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
