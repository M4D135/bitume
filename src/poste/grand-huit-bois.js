(function(B){'use strict';B.poste=B.poste||{};
  // Travée droite : x longitudinal, y vertical, z transversal. Toutes les
  // extrémités de la voie sont fixes, indépendamment du LOD et de la graine.
  const NOM='grand-huit-bois';
  const PAL={
    chene:[26,[.178,.121,.078]], gris:[26,[.205,.178,.137]],
    brun:[26,[.145,.096,.060]], miel:[26,[.224,.153,.098]],
    traverses:[26,[.205,.143,.090]], lame:[26,[.265,.209,.146]],
    fer:[7,[.072,.079,.081]], rouille:[18.125,[.135,.069,.032]],
    rail:[1.125,[.26,.28,.29]], bande:[1.25,[.45,.46,.47]],
    pierre:[23,[.22,.215,.195]], fibres:[26,[.091,.066,.044]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function semence(s){
    if(typeof s==='number'&&Number.isFinite(s))return s>>>0;
    if(typeof s==='string'){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
    return 152;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function repere(a,b){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.98?[1,0,0]:[0,1,0],w));return [u,cross(w,u),w];}
  // Prisme fermé. Pli net aux coupes de bois, lissage local des petits chanfreins.
  function prisme(p,a,b,section,lissage){
    const [u,v,w]=repere(a,b),n=section.length;
    const anneau=c=>section.map(([x,y])=>add(c,add(mul(u,x),mul(v,y))));
    const A=anneau(a),B=anneau(b);
    const normales=section.map((_,i)=>unit(cross(sub(A[(i+1)%n],A[i]),w)));
    const face=(a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n,k=(i+n-1)%n,ns=normales[i];
      const ni=unit(add(ns,mul(normales[k],lissage))),nj=unit(add(ns,mul(normales[j],lissage)));
      face(A[i],A[j],B[j],ni,nj,nj);face(A[i],B[j],B[i],ni,nj,ni);
    }
    const inverse=mul(w,-1);
    for(let i=1;i<n-1;i++){face(A[0],A[i+1],A[i],inverse,inverse,inverse);face(B[0],B[i],B[i+1],w,w,w);}
  }
  function bois(p,a,b,l,h,chanfrein){
    const x=l/2,y=h/2,c=Math.min(chanfrein,x*.22,y*.22);
    const s=c? [[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c],[-x,-y+c]]:
      [[-x,-y],[x,-y],[x,y],[-x,y]];
    prisme(p,a,b,s,c?.19:0);
  }
  function rond(p,a,b,r,n){
    const [u,v,w]=repere(a,b),ns=[],A=[],B=[];
    for(let i=0;i<n;i++){const t=2*Math.PI*i/n,q=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));ns.push(q);A.push(add(a,mul(q,r)));B.push(add(b,mul(q,r)));}
    const f=(a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f(A[i],A[j],B[j],ns[i],ns[j],ns[j]);f(A[i],B[j],B[i],ns[i],ns[j],ns[i]);}
    const nw=mul(w,-1);for(let i=1;i<n-1;i++){f(A[0],A[i+1],A[i],nw,nw,nw);f(B[0],B[i],B[i+1],w,w,w);}
  }
  B.poste[NOM]={placement:{recul:[8,18],pas:8,souplesse:0,rayon:4.8,raccord:8},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(semence(o.graine));
    const pieces=[],groupes=Object.create(null);
    function p(n){if(!groupes[n]){const [mat,couleur]=PAL[n];groupes[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(groupes[n]);}return groupes[n];}
    const teintes=['chene','gris','brun','miel'];
    const teinte=()=>teintes[Math.floor(r()*teintes.length)];
    const poutre=(a,b,l,h,n=teinte(),c=.012)=>bois(p(n),a,b,l,h,loin?0:c);
    const zP=y=>2.17-(y-.18)*.077;
    const pos=(x,y,s)=>[x,y,s*zP(y)];
    const xs=[-3,-1,1,3], etages=[.36,3.8,7.63];
    for(const x of xs){
      for(const s of [-1,1]){
        const pied=pos(x,.18,s),haut=pos(x,8.35,s);
        poutre([x,0,pied[2]],[x,.22,pied[2]],.49,.49,'pierre',.025);
        poutre(pied,haut,.30,.34,teinte(),.012);
        // Longues fentes superficielles et irrégulières dans le fil du poteau.
        if(!loin)for(let k=0;k<4;k++){
          const y=.58+k*1.72+r()*.32,fin=y+.38+r()*.85,dx=(r()-.5)*.17;
          poutre([x+dx,y,s*(zP(y)+.151)],[x+dx+.011*(r()-.5),fin,s*(zP(fin)+.151)],.009,.008,'fibres',.001);
        }
      }
      // Portiques transversaux et contreventement dans le plan transversal.
      for(const y of (loin?etages.slice(1):etages)){const d=zP(y)+.19;poutre([x,y,-d],[x,y,d],.29,.29,teinte(),.012);}
      if(!loin)for(let k=0;k<2;k++)for(const s of [-1,1]){
        poutre(pos(x+.075,etages[k],s),pos(x+.075,etages[k+1],-s),.17,.20,teinte(),.009);
      }
      else poutre(pos(x,.36,-1),pos(x,7.63,1),.18,.19);
      // Chapeaux de portiques sous la voie et appuis des passerelles.
      poutre([x,8.30,-1.78],[x,8.30,1.78],.31,.30,'traverses');
      poutre([x,7.94,-2.45],[x,7.94,2.45],.22,.19,'traverses');
      if(!loin)for(const y of etages.slice(1))for(const s of [-1,1]){
        const z=s*zP(y), faceX=x+(x<0?-.18:.18), d=x<0?-1:1;
        poutre([faceX,y,z-.19],[faceX,y,z+.19],.026,.31,'rouille',.002);
        for(const dz of [-.105,.105])for(const dy of [-.084,.084]){
          const a=[faceX,y+dy,z+dz],b=[faceX+d*.026,y+dy,z+dz],c=[faceX+d*.056,y+dy,z+dz];
          rond(p('fer'),a,b,.041,8);rond(p('rail'),b,c,.028,6);
        }
      }
    }
    // Les pièces longitudinales atteignent exactement x = ±4.
    for(const s of [-1,1]){
      for(const y of [3.8,7.63])poutre([-4,y,s*(zP(y)+.12)],[4,y,s*(zP(y)+.12)],.21,.23,teinte());
      for(let i=0;i<xs.length-1;i++){
        const a=xs[i],b=xs[i+1];
        for(let k=0;k<2;k++){
          if(loin&&i===(k===0?2:0))continue;
          const y=etages[k],h=etages[k+1];
          for(const sens of [-1,1]){
            const x0=sens===1?a:b,x1=sens===1?b:a,offset=s*(.14+(sens===1?0:.14));
            const A=pos(x0,y,s),C=pos(x1,h,s);A[2]+=offset;C[2]+=offset;
            poutre(A,C,.16,.22,teinte(),.009);
          }
        }
      }
      // Longrines, empilement de lames et rail de roulement acier.
      poutre([-4,8.50,s*.66],[4,8.50,s*.66],.31,.28,'brun',0);
      poutre([-4,8.72,s*.66],[4,8.72,s*.66],.25,.16,'traverses',0);
      poutre([-4,8.83,s*.66],[4,8.83,s*.66],.20,.06,'lame',0);
      poutre([-4,8.923,s*.66],[4,8.923,s*.66],.095,.126,'rail',0);
      poutre([-4,8.987,s*.66],[4,8.987,s*.66],.071,.026,'bande',0);
      // Deux passages d'inspection latéraux ; garde-corps plus bas que la voie.
      if(loin)poutre([-4,8.08,s*2.04],[4,8.08,s*2.04],.70,.09,'gris');
      else for(let j=0;j<4;j++)poutre([-4,8.08,s*(1.77+j*.18)],[4,8.08,s*(1.77+j*.18)],.168,.085,j%2?'gris':'lame',.004);
      poutre([-4,8.91,s*2.40],[4,8.91,s*2.40],.075,.075,'gris',.004);
      if(!loin){
        for(const z of [1.78,2.30])poutre([-4,7.99,s*z],[4,7.99,s*z],.10,.10,'brun',.006);
        poutre([-4,8.49,s*2.40],[4,8.49,s*2.40],.060,.064,'gris',.004);
      }
      for(const x of (loin?[-3,1]:xs))poutre([x,8.04,s*2.40],[x,8.91,s*2.40],.085,.085,'gris',.004);
    }
    const n=loin?8:20;
    for(let i=0;i<n;i++){
      const x=-4+(i+.5)*8/n;
      poutre([x,8.61,-1.23],[x,8.61,1.23],loin?.28:.15,.15,loin?'traverses':teinte(),.006);
      if(!loin)for(const s of [-1,1]){
        const z=s*.86;
        rond(p('fer'),[x,8.691,z],[x,8.709,z],.027,6);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
