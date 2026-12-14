(function(B){'use strict';
  B.poste=B.poste||{};
  // Arceau en acier chromé cintré, derrière le pilote. Métres, x avant.
  const NOM='arceau-cockpit-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const rej=(a,w)=>sub(a,mul(w,dot(a,w)));
  const angle=(j,n)=>TAU*j/n;
  const radial=(u,v,t)=>add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
  const vertical=[0,1,0], inclinaison=.14;
  const axe=unit([-inclinaison,1,0]), avant=unit([1,inclinaison,0]);
  const X=y=>.028-inclinaison*(y-.008);
  const R=.020, haut=.420-R*axe[1], cintre=.095, demi=.190;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function face(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  // Anneaux dans le sens direct autour de la tangente : l'ordre des faces est
  // local, jamais déduit du barycentre (l'intérieur du U est concave).
  function surface(p,P,N,ferme=false){
    const m=P.length,n=P[0].length;
    for(let i=0;i<(ferme?m:m-1);i++){
      const k=(i+1)%m;
      for(let j=0;j<n;j++){
        const l=(j+1)%n;
        face(p,P[i][j],P[i][l],P[k][l],N[i][j],N[i][l],N[k][l]);
        face(p,P[i][j],P[k][l],P[k][j],N[i][j],N[k][l],N[k][j]);
      }
    }
    if(!ferme){
      const cap=(r,inverse)=>{
        const w=unit(cross(sub(r[1],r[0]),sub(r[2],r[0]))),nrm=inverse?mul(w,-1):w;
        for(let j=1;j<r.length-1;j++){
          if(inverse)face(p,r[0],r[j+1],r[j],nrm,nrm,nrm);
          else face(p,r[0],r[j],r[j+1],nrm,nrm,nrm);
        }
      };
      cap(P[0],true);cap(P[m-1],false);
    }
  }
  function tubeU(p,loin){
    const n=loin?6:20,k=loin?2:9, chemin=[];
    const point=(y,z,dy,dz)=>chemin.push({c:[X(y),y,z],w:unit([-inclinaison*dy,dy,dz])});
    point(.008,-demi,1,0);
    for(let j=0;j<=k;j++){
      const t=j*Math.PI/(2*k);
      point(haut-cintre+cintre*Math.sin(t),-demi+cintre*(1-Math.cos(t)),Math.cos(t),Math.sin(t));
    }
    for(let j=0;j<=k;j++){
      const t=j*Math.PI/(2*k);
      point(haut-cintre+cintre*Math.cos(t),demi-cintre+cintre*Math.sin(t),-Math.sin(t),Math.cos(t));
    }
    point(.008,demi,-1,0);
    const P=[],N=[];
    chemin.forEach(({c,w},i)=>{
      const v=cross(w,avant),norm=[],pts=[];
      for(let j=0;j<n;j++){
        const d=radial(avant,v,angle(j,n)+Math.PI/2);
        let q=add(c,mul(d,R));
        if(i===0||i===chemin.length-1)q=add(q,mul(w,(.007-q[1])/w[1]));
        pts.push(q);norm.push(d);
      }
      P.push(pts);N.push(norm);
    });
    surface(p,P,N);
  }
  function coupeSol(c,w,d,r,y){const q=add(c,mul(d,r));return add(q,mul(w,(y-q[1])/w[1]));}
  // Gueuse de soudure en boucle, cadre local transporté et micro-ondulation.
  function cordon(p,centres,repere,r,cotes,phase){
    const P=[],N=[],n=centres.length;
    for(let j=0;j<n;j++){
      const c=centres[j],w=unit(sub(centres[(j+1)%n],centres[(j+n-1)%n]));
      const u=unit(rej(repere[j],w)),v=cross(w,u),pts=[],norm=[];
      const rr=r*(1+.12*Math.cos(phase+angle(j,n)*5));
      for(let k=0;k<cotes;k++){
        const d=radial(u,v,angle(k,cotes));pts.push(add(c,mul(d,rr)));norm.push(d);
      }
      P.push(pts);N.push(norm);
    }
    surface(p,P,N,true);
  }
  function pied(p,c,w,u,v,r,phase){
    const centres=[],norm=[];
    for(let j=0;j<10;j++){
      const d=radial(u,v,angle(j,10));
      centres.push(coupeSol(c,w,d,r+.0008,.009));norm.push(vertical);
    }
    cordon(p,centres,norm,.00165,4,phase);
  }
  function jambe(p,soudure,a,b,loin,phase){
    const w=unit(sub(b,a)),u=unit(cross(w,vertical)),v=cross(w,u),r=.014;
    const n=loin?6:16,P=[[],[]],N=[[],[]],seam=[],rep=[];
    const m=rej(w,axe),mm=dot(m,m);
    // Coupe en gueule-de-loup analytique sur le cylindre de l'arceau.
    function contact(d){
      const o=rej(mul(d,r),axe),om=dot(o,m);
      const t=(-om-Math.sqrt(Math.max(0,om*om-mm*(dot(o,o)-R*R))))/mm;
      return add(add(b,mul(d,r)),mul(w,t));
    }
    for(let j=0;j<n;j++){
      const d=radial(u,v,angle(j,n));
      P[0].push(coupeSol(a,w,d,r,.007));P[1].push(add(contact(d),mul(w,.0025)));
      N[0].push(d);N[1].push(d);
    }
    // La coupe haute n'est pas plane. On la ferme par un éventail vers un
    // centre intérieur; le raccord visible est couvert par le cordon.
    const fin=P[1],centre=mul(fin.reduce(add,[0,0,0]),1/n);
    // La surface générique ferme les anneaux. Ici seules les faces du dessus
    // ont besoin d'une normale de face distincte, car la selle est courbe.
    const debut=p.tri.length;surface(p,P,N);
    p.tri.splice(debut+2*n+(n-2),n-2);
    for(let j=0;j<n;j++){
      const q=fin[j],z=fin[(j+1)%n],nn=unit(cross(sub(q,centre),sub(z,centre)));
      face(p,centre,q,z,nn,nn,nn);
    }
    if(!loin){
      for(let j=0;j<16;j++){
        const d=radial(u,v,angle(j,16));seam.push(contact(d));rep.push(d);
      }
      cordon(soudure,seam,rep,.00175,5,phase);
      pied(soudure,a,w,u,v,r,phase+.9);
    }
  }
  // Prismes horizontaux avec normales séparées sur les plans de serrage.
  function prisme(p,c,contour,profils,lisse){
    const P=[],N=[],n=contour.length;
    for(let i=0;i<profils.length;i++){
      const [y,s,ny]=profils[i],pts=[],norm=[];
      for(let j=0;j<n;j++){
        const [x,z]=contour[j];pts.push([c[0]+x*s,y,c[2]+z*s]);
        const a=contour[(j+n-1)%n],b=contour[(j+1)%n];
        const e=unit([z-a[1],0,a[0]-x]),f=unit([b[1]-z,0,x-b[0]]);
        const d=mul(unit(add(e,f)),-1);norm.push(unit([d[0],ny,d[2]]));
      }
      P.push(pts);N.push(norm);
    }
    const depart=p.tri.length;surface(p,P,N);
    if(!lisse)for(let i=depart;i<depart+2*n*(P.length-1);i++){
      const t=p.tri[i],d=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));t[3]=t[4]=t[5]=d;
    }
  }
  function contourR(n,r,phase=0){return Array.from({length:n},(_,j)=>[r*Math.cos(angle(j,n)+phase),-r*Math.sin(angle(j,n)+phase)]);}
  function platine(p,vis,rondelle,c,loin,phase){
    const a=.046,b=.030,k=.006;
    const contour=loin?[[a,b],[a,-b],[-a,-b],[-a,b]]:[[a,b-k],[a,-b+k],[a-k,-b],[-a+k,-b],[-a,-b+k],[-a,b-k],[-a+k,b],[a-k,b]];
    prisme(p,c,contour,loin?[[0,1,0],[.008,1,0]]:[[0,.96,-.55],[.0012,1,-.2],[.0068,1,.2],[.008,.96,.55]],!loin);
    for(const s of [-1,1]){
      const q=add(c,[s*.034,0,0]);
      if(!loin)prisme(rondelle,q,contourR(8,.010),[[.008,1,0],[.010,1,0]],true);
      prisme(vis,q,contourR(6,.0076,phase+s*.37),loin?[[.008,1,0],[.016,1,0]]:[[.010,1,0],[.0145,1,0],[.016,.84,0]],false);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.35,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const g=seed(o.graine),phase=(g%65521)/65521*TAU,pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const arceau=piece('tube',1.25,[.66,.68,.70]),jambes=piece('jambes',1.25,[.59,.61,.63]);
      const platines=piece('platines',1.125,[.33,.34,.35]),vis=piece('boulons',1.125,[.49,.50,.51]);
      const soudure=loin?null:piece('soudures',1.125,[.46,.43,.39]),rondelle=loin?null:piece('rondelles',1.125,[.22,.24,.25]);
      tubeU(arceau,loin);
      for(const s of [-1,1]){
        const c=[X(.008),.008,s*demi],a=[-.258,.008,s*.153],b=[X(.278),.278,s*demi];
        jambe(jambes,soudure,a,b,loin,phase+s);
        if(!loin)pied(soudure,c,axe,avant,cross(axe,avant),R,phase-s);
        platine(platines,vis,rondelle,c,loin,phase+s*.5);
        platine(platines,vis,rondelle,a,loin,phase-s*.7);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
