(function(B){
  'use strict';
  B.poste=B.poste||{};
  // Double lisse profil W, rayon mesuré sur l'axe de la lisse : 25 m.
  // La chaussée est à gauche (z négatif), la marche vers x positif.
  const NOM='glissiere-courbe-d', R=25, TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function graineEntiere(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function alea(g){
    let s=g>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  const courbe=(s,y,z)=>[(R-z)*Math.sin(s/R),y,R-(R-z)*Math.cos(s/R)];
  const PALETTE={
    acier:[1.125,[.34,.29,.25]], recouvrement:[1.125,[.325,.282,.247]],
    poteaux:[1.125,[.249,.217,.187]], entretoises:[1.125,[.283,.245,.211]],
    rondelles:[1.125,[.222,.191,.165]], boulons:[1.125,[.39,.345,.30]],
    zinc:[1.125,[.435,.389,.348]], poussiere:[18.125,[.235,.183,.135]],
    oxydation:[18.125,[.122,.069,.035]]
  };
  // Profil vertical, côté route. Deux nervures rondes, gorge centrale et ourlets.
  const PROFIL=[[-.152,.008],[-.145,-.005],[-.126,-.026],[-.100,-.052],
    [-.069,-.064],[-.036,-.049],[0,-.013],[.036,-.049],[.069,-.064],
    [.100,-.052],[.126,-.026],[.145,-.005],[.152,.008]];
  const EPAIS=.0032;
  // Normales par angle de coin, lissées seulement à travers un dièdre modéré.
  // Les plis d'ourlet, les coupes, les faces de boulon restent distincts.
  function maillage(piece,p,f,convexe=false,seuil=.58){
    const centre=convexe?mul(p.reduce((a,b)=>add(a,b),[0,0,0]),1/p.length):null;
    const vois=p.map(()=>[]), faces=[];
    for(const ff of f){
      const ids=ff.slice();
      let n=cross(sub(p[ids[1]],p[ids[0]]),sub(p[ids[2]],p[ids[0]]));
      if(centre&&dot(n,sub(p[ids[0]],centre))<0){[ids[1],ids[2]]=[ids[2],ids[1]];n=mul(n,-1);}
      n=unit(n);
      const face={ids,n};faces.push(face);
      for(let j=0;j<3;j++){
        const a=sub(p[ids[(j+1)%3]],p[ids[j]]),b=sub(p[ids[(j+2)%3]],p[ids[j]]);
        vois[ids[j]].push({n,w:Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))});
      }
    }
    for(const {ids,n} of faces){
      const ns=ids.map(i=>unit(vois[i].reduce((a,v)=>dot(n,v.n)>seuil?add(a,mul(v.n,v.w)):a,[0,0,0])));
      piece.tri.push([...ids.map(i=>p[i]),...ns]);
    }
  }
  function boite(piece,s0,s1,y0,y1,z0,z1){
    const p=[];
    for(const s of [s0,s1])for(const y of [y0,y1])for(const z of [z0,z1])p.push(courbe(s,y,z));
    maillage(piece,p,[[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],
      [2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]],true);
  }
  // Petits cylindres sur la face de la lisse. Le premier anneau entre dans la tôle.
  function anneaux(piece,s,y,z,n,etages,angle){
    const p=[],f=[];
    for(const [dz,r] of etages)for(let i=0;i<n;i++){
      const a=angle+i*TAU/n;
      p.push(courbe(s+r*Math.cos(a),y+r*Math.sin(a),z+dz));
    }
    for(let k=0;k<etages.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const last=(etages.length-1)*n;
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[last,last+i,last+i+1]);
    maillage(piece,p,f,true);
  }
  function boulonLoin(piece,s,y,z){
    const p=[courbe(s-.012,y-.012,z+.002),courbe(s+.012,y-.012,z+.002),
      courbe(s+.012,y+.012,z+.002),courbe(s-.012,y+.012,z+.002),courbe(s,y,z-.013)];
    maillage(piece,p,[[0,1,2],[0,2,3],[0,4,1],[1,4,2],[2,4,3],[3,4,0]],true);
  }
  // La tôle amont passe devant l'aval, avec un jeu nominal de 2,8 mm.
  // Pas de variation aux extrémités : les profils restent raccordables.
  function lisse(piece,h,amont,loin,r){
    const prof=loin?PROFIL.filter((_,i)=>[0,3,4,6,8,9,12].includes(i)):PROFIL;
    // Au loin, le segment de recouvrement reste partagé par les deux tôles.
    const ss=loin?(amont?[-2,-.08,.08]:[-.08,.08,2]):
      (amont?[-2,-1.7,-1.4,-1.1,-.8,-.55,-.30,-.13,-.08,.08]:
        [-.08,.08,.23,.50,.75,1,1.3,1.6,2]);
    const n=prof.length, m=2*n, p=[],f=[],facesAvant=[];
    const bosses=ss.map(s=>{
      const bord=Math.min(1,Math.max(0,(2-Math.abs(s))/.30));
      const joint=Math.abs(s)<.24?0:1;
      return loin?0:bord*joint*(r()-.5)*.010;
    });
    const crete=ss.map((s,k)=>prof.map(([dy,dz])=>{
      const rec=amont?-.0060*Math.min(1,Math.max(0,(s+.30)/.22)):0;
      const deformation=bosses[k]*(.25+.75*Math.max(0,1-Math.abs(Math.abs(dy)-.069)/.085));
      return [h+dy,dz+rec+deformation];
    }));
    for(let k=0;k<ss.length;k++){
      for(const [y,z] of crete[k])p.push(courbe(ss[k],y,z));
      for(let j=n-1;j>=0;j--){const [y,z]=crete[k][j];p.push(courbe(ss[k],y,z+EPAIS));}
    }
    for(let k=0;k<ss.length-1;k++)for(let j=0;j<m;j++){
      const a=k*m+j,b=k*m+(j+1)%m;
      const t0=[a,b,b+m],t1=[a,b+m,a+m];
      f.push(t0,t1);
      if(j<n-1)facesAvant.push(t0,t1);
    }
    for(let j=0;j<n-1;j++){
      const a=j,b=j+1,c=m-2-j,d=m-1-j,fin=(ss.length-1)*m;
      f.push([a,c,b],[a,d,c],[fin+a,fin+b,fin+c],[fin+a,fin+c,fin+d]);
    }
    maillage(piece,p,f,false,loin?.30:.58);
    // Évaluation sur les mêmes triangles que la tôle, pour éviter des marques flottantes.
    function surface(s,dy){
      let k=0,j=0;
      while(k<ss.length-2&&s>ss[k+1])k++;
      while(j<n-2&&dy>prof[j+1][0])j++;
      const u=(s-ss[k])/(ss[k+1]-ss[k]),v=(dy-prof[j][0])/(prof[j+1][0]-prof[j][0]);
      const a=p[k*m+j],b=p[k*m+j+1],c=p[(k+1)*m+j+1],d=p[(k+1)*m+j];
      return v>=u?add(a,add(mul(sub(b,a),v-u),mul(sub(c,a),u))):
        add(a,add(mul(sub(d,a),u-v),mul(sub(c,a),v)));
    }
    return {p,facesAvant,surface};
  }
  // Écailles très fines, allongées dans le sens du frottement.
  // Les prismes partent sous la surface réelle et la dépassent de moins d'un mm.
  function marque(piece,mesh,r,genre){
    const f=mesh.facesAvant[Math.floor(r()*mesh.facesAvant.length)],p=f.map(i=>mesh.p[i]);
    const n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
    const u=unit([1,0,-n[0]/n[2]]),v=unit(cross(n,u));
    const a=.23+.30*r(),b=.22+.13*r();
    const c=add(mul(p[0],a),add(mul(p[1],b),mul(p[2],1-a-b)));
    const l=genre===0?.010+.013*r():.004+.010*r();
    const w=genre===0?.0007+.0015*r():.0012+.002*r();
    const q=[add(c,mul(u,-l)),add(c,add(mul(u,l*.38),mul(v,w))),
      add(c,mul(u,l*.85)),add(c,add(mul(u,-l*.21),mul(v,-w*.7)))];
    // Réduire la marque si elle s'approche d'une arête du triangle porteur.
    const e0=sub(p[1],p[0]),e1=sub(p[2],p[0]),d00=dot(e0,e0),d01=dot(e0,e1),d11=dot(e1,e1);
    const det=d00*d11-d01*d01;
    function dedans(x){
      const d=sub(x,p[0]),d20=dot(d,e0),d21=dot(d,e1);
      const b=(d11*d20-d01*d21)/det,a=(d00*d21-d01*d20)/det;
      return Math.min(a,b,1-a-b)>.015;
    }
    let limite=1;
    while(limite>.01&&!q.every(x=>dedans(mix(c,x,limite))))limite*=.5;
    const contour=q.map(x=>mix(c,x,limite));
    const pts=contour.map(x=>add(x,mul(n,-.00015))).concat(contour.map(x=>add(x,mul(n,.00055))));
    maillage(piece,pts,[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],
      [1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]],true);
  }
  B.poste[NOM]={
    placement:{recul:[.45,2],pas:4,souplesse:0,rayon:2.08,raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const r=alea(graineEntiere(o.graine)),pieces=[],index=Object.create(null);
      const piece=nom=>{
        if(!index[nom]){
          const [mat,couleur]=PALETTE[nom];
          index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};
          pieces.push(index[nom]);
        }
        return index[nom];
      };
      const hauteur=[.39,.76];
      const rails=hauteur.map(h=>[lisse(piece('recouvrement'),h,true,loin,r),lisse(piece('acier'),h,false,loin,r)]);
      // Deux poteaux H, espacés de 2 m. Le web et les semelles sont continus.
      for(const s of [-1,1]){
        const h=.899+.006*r();
        boite(piece('poteaux'),s-.055,s+.055,0,h,.105,.120);
        boite(piece('poteaux'),s-.055,s+.055,0,h,.230,.245);
        boite(piece('poteaux'),s-.009,s+.009,0,h-.006,.115,.235);
        for(let i=0;i<hauteur.length;i++){
          const y=hauteur[i],p=rails[i][s<0?0:1].surface(s,0);
          // La corde simplifiée du LOD recule la tôle de quelques mm.
          // L'entretoise suit son dos réel et ne traverse jamais la gorge.
          const dos=R-Math.hypot(p[0],R-p[2])+EPAIS+.003;
          boite(piece('entretoises'),s-.045,s+.045,y-.073,y+.073,dos,.110);
        }
      }
      function vis(mesh,s,h,dy){
        const p=mesh.surface(s,dy);
        // Conversion du point interpolé (corde) en rayon local exact.
        const theta=Math.atan2(p[0],R-p[2]),z=R-Math.hypot(p[0],R-p[2]);
        s=theta*R;
        if(loin){boulonLoin(piece('boulons'),s,h+dy,z);return;}
        anneaux(piece('rondelles'),s,h+dy,z,8,[[.001,.016],[-.003,.016]],0);
        anneaux(piece('boulons'),s,h+dy,z,6,[[-.002,.0115],[-.010,.0115],[-.013,.0085]],r()*TAU);
      }
      rails.forEach(([amont,aval],i)=>{
        const h=hauteur[i];
        for(const dy of [-.069,.069]){
          if(loin)vis(amont,0,h,dy);
          else for(const s of [-.041,.041])vis(amont,s,h,dy);
        }
        vis(amont,-1,h,0);vis(aval,1,h,0);
        if(!loin){
          for(const mesh of [amont,aval]){
            for(let k=0;k<6;k++)marque(piece('zinc'),mesh,r,0);
            for(let k=0;k<5;k++)marque(piece('poussiere'),mesh,r,1);
            for(let k=0;k<3;k++)marque(piece('oxydation'),mesh,r,2);
          }
        }
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
