(function(B){'use strict';B.poste=B.poste||{};
  // Carte en relief, face vers +x ; u = z (droite), v = y (haut).
  const NOM='track-map-full', TAU=2*Math.PI;
  const def=[[-.78,-.63],[.18,-.78],[.73,-.60],[.86,-.18],[.59,.05],[.16,-.10],[-.10,.17],[.13,.53],[.67,.51],[.72,.80],[-.10,.85],[-.70,.57],[-.85,.13],[-.54,-.14],[-.78,-.35]];
  const equipes=[[.93,.105,.055],[.07,.42,.90],[.10,.68,.34],[.56,.23,.90]];
  const fini=(x,d)=>typeof x==='number'&&Number.isFinite(x)?x:d;
  const mod=x=>((x%1)+1)%1;
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const norm=(u,v)=>{const l=Math.hypot(u,v);return l>1e-12?[u/l,v/l]:[1,0];};
  const pt=(p,x)=>[x,p[1],p[0]], n3=p=>[0,p[1],p[0]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  function tri(p,a,b,c,na,nb,nc){
    const f=cross(sub(b,a),sub(c,a)), l=Math.hypot(...f);
    if(l<1e-16)return;
    const n=f.map(v=>v/l), sure=q=>dot(q,n)>1e-7?q:n;
    p.tri.push([a,b,c,sure(na),sure(nb),sure(nc)]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  const front=[1,0,0],back=[-1,0,0];
  function rond(w,h,r,k){
    const a=[];
    for(let i=0;i<4;i++)for(let j=0;j<=k;j++){
      const t=(i+j/k)*Math.PI/2, c=i===0||i===3?1:-1, s=i<2?1:-1;
      a.push([c*(w/2-r)+r*Math.cos(t),.075+s*(h/2-r)+r*Math.sin(t)]);
    }return a;
  }
  function prisme(p,a,lo,hi,biseau=0){
    const n=a.length,b=a.map(q=>pt(q,lo)),c=a.map(q=>pt(q,hi-biseau)), ns=a.map((q,i)=>{
      const x=a[(i+n-1)%n],y=a[(i+1)%n],u=norm(q[1]-x[1],x[0]-q[0]),v=norm(y[1]-q[1],q[0]-y[0]);
      return n3(norm(u[0]+v[0],u[1]+v[1]));
    });
    const d=biseau?a.map((q,i)=>[hi,q[1]-ns[i][1]*biseau,q[0]-ns[i][2]*biseau]):c;
    const nb=ns.map(n=>[Math.SQRT1_2,n[1]*Math.SQRT1_2,n[2]*Math.SQRT1_2]);
    for(let i=1;i<n-1;i++){tri(p,b[0],b[i],b[i+1],back,back,back);tri(p,d[0],d[i+1],d[i],front,front,front);}
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,b[i],c[i],c[j],b[j],ns[i],ns[i],ns[j],ns[j]);
      if(biseau)quad(p,c[i],d[i],d[j],c[j],nb[i],nb[i],nb[j],nb[j]);}
  }
  function disque(p,u,v,r,k,lo,hi,biseau=0){const a=[];for(let i=0;i<k;i++){const t=TAU*i/k;a.push([u+r*Math.cos(t),v+r*Math.sin(t)]);}prisme(p,a,lo,hi,biseau);}
  function trait(p,q,n,long,larg,lo,hi){
    const a=[];for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])a.push([q[0]+i*long*n[0]-j*larg*n[1],q[1]+i*long*n[1]+j*larg*n[0]]);
    prisme(p,a,lo,hi);
  }
  // Points de circuit optionnels [x,z], ou {x,z}; normalisation sans déformation.
  function boucle(o,n){
    let a=[];const c=o.circuit, liste=Array.isArray(c), axes=c&&c.x&&c.z;
    const taille=liste?c.length:axes?Math.min(c.x.length,c.z.length):0;
    const compte=Number.isSafeInteger(taille)?Math.min(512,taille):0;
    for(let i=0;i<compte;i++){
      const j=Math.floor(i*taille/compte),p=liste?c[j]:null;
      const u=liste?(Array.isArray(p)?p[0]:p?.x):c.x[j],v=liste?(Array.isArray(p)?p[1]:p?.z):c.z[j];
      if(Number.isFinite(u)&&Number.isFinite(v)&&Math.abs(u)<1e9&&Math.abs(v)<1e9&&(!a.length||Math.hypot(u-a.at(-1)[0],v-a.at(-1)[1])>1e-7))a.push([u,v]);
    }
    if(a.length>1&&Math.hypot(a[0][0]-a.at(-1)[0],a[0][1]-a.at(-1)[1])<1e-7)a.pop();
    const demo=a.length<4;if(demo)a=def.map(p=>[p[0]*1.35,p[1]]);
    // Les circuits échantillonnés par FERRO sont déjà lisses : conserver leur tracé.
    for(let k=0;k<(demo?3:a.length<40?1:0);k++){const b=[];a.forEach((p,i)=>{const q=a[(i+1)%a.length];b.push(mix(p,q,.25),mix(p,q,.75));});a=b;}
    const u=a.map(p=>p[0]),v=a.map(p=>p[1]),um=Math.min(...u),uM=Math.max(...u),vm=Math.min(...v),vM=Math.max(...v);
    if(uM-um<1e-7||vM-vm<1e-7||Math.min(uM-um,vM-vm)/Math.max(uM-um,vM-vm)<.025)return boucle({},n);
    const s=Math.min(.168/(uM-um),.116/(vM-vm));
    a=a.map(p=>[(p[0]-(um+uM)/2)*s,.075+(p[1]-(vm+vM)/2)*s]);
    const cumul=[0];a.forEach((p,i)=>{const q=a[(i+1)%a.length];cumul.push(cumul[i]+Math.hypot(q[0]-p[0],q[1]-p[1]));});
    const total=cumul.at(-1);
    function lire(t){let d=mod(t)*total,i=0;while(i<a.length-1&&cumul[i+1]<=d)i++;const q=a[(i+1)%a.length],p=a[i],l=cumul[i+1]-cumul[i];return mix(p,q,l>1e-12?(d-cumul[i])/l:0);}
    const points=Array.from({length:n},(_,i)=>lire(i/n));
    const ns=points.map((p,i)=>{const a=points[(i+n-1)%n],b=points[(i+1)%n];return norm(a[1]-b[1],b[0]-a[0]);});
    // Les marqueurs suivent précisément le même LOD que les deux rails.
    function position(t){const j=mod(t)*n,i=Math.floor(j),k=(i+1)%n,p=mix(points[i],points[k],j-i),d=norm(points[i][1]-points[k][1],points[k][0]-points[i][0]);return [p,d];}
    return {points,ns,position};
  }
  function rail(p,b,offset,larg,lo,hi){
    const {points,ns}=b,n=points.length;
    const ligne=(d,x)=>points.map((q,i)=>pt([q[0]+ns[i][0]*d,q[1]+ns[i][1]*d],x));
    const a=ligne(offset+larg,lo),b0=ligne(offset-larg,lo),c=ligne(offset+larg,hi),d=ligne(offset-larg,hi);
    for(let i=0;i<n;i++){
      const j=(i+1)%n,na=n3(ns[i]),nb=n3(ns[j]),ra=na.map(v=>-v),rb=nb.map(v=>-v);
      quad(p,c[i],c[j],d[j],d[i],front,front,front,front);
      quad(p,a[i],b0[i],b0[j],a[j],back,back,back,back);
      quad(p,a[i],a[j],c[j],c[i],na,nb,nb,na);
      quad(p,b0[i],d[i],d[j],b0[j],ra,ra,rb,rb);
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.22,souplesse:0,rayon:.126,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
    prisme(piece('coque',17,[.045,.032,.023]),rond(.2,.15,.008,loin?1:5),0,.0042,loin?0:.0008);
    if(!loin)prisme(piece('liseret',1.125,[.18,.107,.055]),rond(.197,.147,.007,5),.0042,.0045);
    prisme(piece('ecran',7,[.012,.011,.010]),rond(.192,.142,.006,loin?1:5),loin?.0042:.0045,.0055);
    const b=boucle(o,loin?18:112);
    if(!loin)rail(piece('chaussee',7.375,[.048,.033,.019]),b,0,.0036,.0055,.0060);
    const or=piece('double-ambre',16,[1,.49,.055]);
    rail(or,b,-.0031,.00085,loin?.0055:.006,.0072);rail(or,b,.0031,.00085,loin?.0055:.006,.0072);
    const s=piece('secteurs',1.125,[.62,.36,.13]),depart=piece('depart',1.25,[.91,.78,.54]);
    let fractions=Array.isArray(o.secteurs)?o.secteurs.slice(0,3):[];
    if(fractions.length!==3||!fractions.every(Number.isFinite)||fractions[0]<0||fractions[2]>=1||fractions[1]-fractions[0]<.02||fractions[2]-fractions[1]<.02||1+fractions[0]-fractions[2]<.02)fractions=[0,1/3,2/3];
    for(let i=0;i<3;i++){const [q,n]=b.position(fractions[i]);
      // Une, deux, trois traverses : secteurs identifiables sans lettres ni chiffres.
      for(let j=0;j<=i;j++){const d=(j-i/2)*.0022;trait(i===0?depart:s,[q[0]+n[1]*d,q[1]-n[0]*d],n,.0065,.00055,.00725,.008);}}
    const curs=Array.isArray(o.curseurs)?o.curseurs:[{position:.08,equipe:0},{position:.31,equipe:1},{position:.56,equipe:2},{position:.81,equipe:3}];
    const groupes=[],vus=new Set(),places=new Map();
    const cerclage=!loin&&curs.length?piece('cerclage',7,[.022,.017,.013]):null;
    for(const c of curs.slice(0,6)){
      if(!c||typeof c!=='object')continue;
      const t=mod(fini(c.position,0)),e=((Math.trunc(fini(c.equipe,0))%4)+4)%4;
      const cle=e+':'+t;if(vus.has(cle))continue;vus.add(cle);
      const [q,n]=b.position(t),rang=places.get(t)||0;places.set(t,rang+1);
      const decalage=[0,.0048,-.0048,.0096][rang]||0,u=q[0]+n[0]*decalage,v=q[1]+n[1]*decalage;
      const p=groupes[e]||(groupes[e]=piece('equipe-'+e,16,equipes[e]));
      if(cerclage)disque(cerclage,u,v,.0042,12,.006,.0082);
      disque(p,u,v,.0032,loin?4:14,loin?.006:.0082,.0100,loin?0:.00055);
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
