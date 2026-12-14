(function(B){'use strict';B.poste=B.poste||{};
  // Travée de fête en acier patiné, ampoules chaudes, en mètres.
  const TAU=2*Math.PI, H=3.8, L=6;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function hasard(g){
    let n=46;
    if(typeof g==='number'&&Number.isFinite(g)) n=g>>>0;
    else if(typeof g==='string'){n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);}
    return ()=>{n=(n+0x6d2b79f5)|0;let t=Math.imul(n^n>>>15,1|n);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};
  }
  // Repère orienté : u × v = axe. Toutes les coutures partagent leurs sommets.
  function anneau(c,u,v,r,n,phase){return Array.from({length:n},(_,i)=>{
    const a=phase+TAU*i/n;return add(c,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));
  });}
  function flanc(p,A,C,na,nc){for(let i=0;i<A.length;i++){
    const j=(i+1)%A.length;
    p.tri.push([A[i],A[j],C[j],na[i],na[j],nc[j]],[A[i],C[j],C[i],na[i],nc[j],nc[i]]);
  }}
  function bout(p,R,n,c,axe,haut,lisse){for(let i=0;i<R.length;i++){
    const j=(i+1)%R.length, N=lisse?n[i]:axe,M=lisse?n[j]:axe;
    p.tri.push(haut?[c,R[i],R[j],axe,N,M]:[c,R[j],R[i],axe,M,N]);
  }}
  // Révolution à profils métriques, normales analytiques du profil ; fonds
  // plats séparés des flancs ou pôles arrondis pour le verre.
  function tourner(p,o,axe,n,phase,profil,poles){
    const u=unit(cross(axe,Math.abs(axe[1])>.9?[1,0,0]:[0,1,0])),v=cross(axe,u);
    const rad=anneau([0,0,0],u,v,1,n,phase), R=[], N=[];
    for(let i=0;i<profil.length;i++){
      const [t,r]=profil[i], a=profil[i-1]||(poles?[poles[0],0]:profil[i]),b=profil[i+1]||(poles?[poles[1],0]:profil[i]);
      const pente=a===b?0:(b[1]-a[1])/(b[0]-a[0]);
      R.push(anneau(add(o,mul(axe,t)),u,v,r,n,phase));
      N.push(rad.map(d=>unit(sub(d,mul(axe,pente)))));
      if(i)flanc(p,R[i-1],R[i],N[i-1],N[i]);
    }
    bout(p,R[0],N[0],add(o,mul(axe,poles?poles[0]:profil[0][0])),mul(axe,-1),false,!!poles);
    const k=R.length-1;
    bout(p,R[k],N[k],add(o,mul(axe,poles?poles[1]:profil[k][0])),axe,true,!!poles);
  }
  B.poste['guirlandes']={placement:{recul:[1.5,4.5],pas:15,souplesse:.35,rayon:6.25,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, on=o.allumee!==false;
      const r=hasard(o.graine), a=19+2*r(), phase=r()*TAU;
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      // Caténaire exacte dans le plan de la charge résultante (poids + vent).
      // x=±6 : mêmes ancrages pour tous vents. Paramètre curviligne s=a*sinh(x/a).
      const theta=.43*vent, ct=Math.cos(theta),st=Math.sin(theta), smax=a*Math.sinh(L/a);
      const point=x=>{const f=a*(Math.cosh(L/a)-Math.cosh(x/a));return [x,H-f*ct,f*st];};
      const tangent=x=>unit([1,Math.sinh(x/a)*ct,-Math.sinh(x/a)*st]);
      const pieces=[];
      function piece(nom,mat,couleur,emissive){const p={nom:'poste-guirlandes-'+nom,tri:[],mat,couleur,groupe:'guirlandes'};if(emissive!==undefined)p.emissive=emissive;pieces.push(p);return p;}
      const acier=piece('poteaux',17,[.057,.049,.038]), beton=piece('socles',23,[.20,.18,.15]);
      const cable=piece('cable',7.25,[.018,.016,.013]), douille=piece('douilles',7.375,[.028,.024,.019]);
      const chaud=piece('ampoules-ambre',on?5:17,on?[1,.62,.22]:[.42,.27,.11],on?1.5:0);
      const ivoire=piece('ampoules-ivoire',on?5:17,on?[1,.84,.48]:[.64,.52,.33],on?1.4:0);
      const y=[0,1,0];
      const metal=loin?null:piece('colliers',1.125,[.25,.23,.19]);
      const rouille=loin?null:piece('patine',18.125,[.16,.071,.032]);
      for(const x of [-L,L]){
        const p=[x,0,0];
        tourner(beton,p,y,loin?4:8,Math.PI/4,loin?[[0,.20],[.16,.16]]:[[0,.20],[.11,.20],[.16,.16]]);
        tourner(acier,p,y,loin?4:10,0,loin?[[.12,.073],[3.91,.042]]:[[.12,.073],[.31,.069],[3.81,.046],[3.91,.042]]);
        if(!loin){
          tourner(metal,p,y,10,0,[[3.74,.055],[3.82,.055]]);
          tourner(metal,p,y,10,0,[[3.91,.043],[3.935,.053],[3.965,.040]]);
          tourner(rouille,p,y,10,0,[[.17,.075],[.235,.074]]);
        }
      }
      const n=loin?3:5, segments=loin?12:32, u=[0,st,ct];
      let prev, normals;
      for(let j=0;j<=segments;j++){
        const x=-L+2*L*j/segments, c=point(x), t=tangent(x), v=cross(t,u);
        const R=anneau(c,u,v,.013,n,0),N=anneau([0,0,0],u,v,1,n,0);
        if(j)flanc(cable,prev,R,normals,N);else bout(cable,R,N,c,mul(t,-1),false,false);
        if(j===segments)bout(cable,R,N,c,t,true,false);
        prev=R;normals=N;
      }
      // Dix-sept suspensions à pas curviligne constant ; le LOD en garde neuf.
      // Le tirage est consommé aussi pour les lampes omises : mêmes positions.
      for(let i=0;i<17;i++){
        const x=a*Math.asinh(smax/a*((i-8)/9)), p=point(x), size=.94+.12*r();
        const angle=.29*vent+.055*Math.sin(i*2.39+phase), d=unit([.02*Math.sin(i*2+phase),-Math.cos(angle),Math.sin(angle)]);
        if(loin&&i%2)continue;
        tourner(douille,p,d,loin?3:5,phase,loin?[[.005,.027],[.09,.025]]:[[.005,.023],[.027,.031],[.077,.026],[.09,.032]]);
        const base=add(p,mul(d,.070)), verre=i%3===0?chaud:ivoire;
        const profil=loin?[[.086*size,.047*size]]:[[.014*size,.024*size],[.041*size,.031*size],[.073*size,.045*size],[.110*size,.047*size],[.142*size,.031*size],[.155*size,.018*size]];
        tourner(verre,base,d,loin?4:8,phase,profil,[0,.163*size]);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
