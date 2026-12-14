(function(B){'use strict';B.poste=B.poste||{};
  // Jauge analogique FERRO : demi-disque vertical, face +x, y haut, z droite.
  // Toutes les longueurs sont en mètres ; palette RGB linéaire.
  const NOM = 'fuel-gauge', PI = Math.PI;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const finite = (v, d) => Number.isFinite(v) ? v : d;
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const AV = [1,0,0], AR = [-1,0,0];
  function face(p,a,b,c,na,nb=na,nc=na) {
    // Les triangles sont orientés suivant la normale extérieure fournie.
    if(dot(cross(sub(b,a),sub(c,a)),na)<0) p.tri.push([a,c,b,na.slice(),nc.slice(),nb.slice()]);
    else p.tri.push([a,b,c,na.slice(),nb.slice(),nc.slice()]);
  }
  const pt = (x,q)=>[x,q[0],q[1]];
  const angle0=.21, angle1=PI-.21, CY=.0036;
  const pol = (r,a,y=CY,z=0)=>[y+r*Math.sin(a),z-r*Math.cos(a)];

  // Coque fermée : profils successifs [x, rayon, hauteur du diamètre].
  // Les normales des anneaux suivent la pente du chanfrein ; les plans
  // avant/arrière et le dessous conservent leurs arêtes franches.
  function coque(p,prof,n) {
    const rings=prof.map(([x,r,y])=>Array.from({length:n+1},(_,i)=>pt(x,pol(r,PI*i/n,y))));
    const pente=(k,a)=>{const [x,r,y]=prof[k], [X,R,Y]=prof[k+1];
      return unit([-((R-r)+(Y-y)*Math.sin(a))/(X-x),Math.sin(a),-Math.cos(a)]);};
    const normale=(k,i)=>{const a=PI*i/n;
      if(k===0)return pente(0,a);
      if(k===prof.length-1)return pente(k-1,a);
      return unit(add(pente(k-1,a),pente(k,a)));};
    for(let k=0;k<prof.length-1;k++){
      const a=rings[k],b=rings[k+1];
      for(let i=0;i<n;i++){
        const u=normale(k,i),v=normale(k,i+1),w=normale(k+1,i+1),t=normale(k+1,i);
        face(p,a[i],a[i+1],b[i+1],u,v,w);face(p,a[i],b[i+1],b[i],u,w,t);
      }
      const q=unit([(prof[k+1][2]-prof[k][2])/(prof[k+1][0]-prof[k][0]),-1,0]);
      face(p,a[n],a[0],b[0],q);face(p,a[n],b[0],b[n],q);
    }
    for(const k of [0,prof.length-1]){
      const a=rings[k],normal=k?AV:AR;
      for(let i=1;i<n;i++)face(p,a[0],a[i],a[i+1],normal);
    }
  }

  // Extrusion fermée d'une forme plane, contour antihoraire (y,z).
  // Les normales du flanc peuvent être interpolées uniquement aux sommets
  // d'un arc ; les extrémités de ruban restent nettes.
  function volume(p,poly,tris,x0,x1,lisser=()=>false){
    const a=poly.map(q=>pt(x0,q)),b=poly.map(q=>pt(x1,q)),n=poly.length;
    for(const [i,j,k] of tris){face(p,a[i],a[j],a[k],AR);face(p,b[i],b[j],b[k],AV);}
    const ns=poly.map((q,i)=>{const r=poly[(i+1)%n];return unit([0,r[1]-q[1],q[0]-r[0]]);});
    for(let i=0;i<n;i++){
      const j=(i+1)%n, u=lisser(i)?unit(add(ns[(i+n-1)%n],ns[i])):ns[i],
        v=lisser(j)?unit(add(ns[i],ns[j])):ns[i];
      face(p,a[i],a[j],b[j],u,v,v);face(p,a[i],b[j],b[i],u,v,u);
    }
  }
  function convexe(p,q,x0,x1,lisse=false){
    let aire=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];aire+=a[0]*b[1]-b[0]*a[1];}
    if(aire<0)q=q.slice().reverse();
    const t=[];for(let i=1;i<q.length-1;i++)t.push([0,i,i+1]);
    volume(p,q,t,x0,x1,()=>lisse);
  }
  function rect(p,y,z,h,w,x0,x1){convexe(p,[[y-h/2,z-w/2],[y+h/2,z-w/2],[y+h/2,z+w/2],[y-h/2,z+w/2]],x0,x1);}
  function ruban(p,droite,gauche,x0,x1,lisse){
    const n=droite.length-1,q=droite.concat(gauche.slice().reverse()),t=[];
    for(let i=0;i<n;i++){const j=2*n+1-i;t.push([i,i+1,j-1],[i,j-1,j]);}
    volume(p,q,t,x0,x1,i=>lisse&&i!==0&&i!==n&&i!==n+1&&i!==2*n+1);
  }
  function arc(p,a,b,r0,r1,n,x0,x1){
    if(b-a<1e-4)return;
    const ex=[],inr=[];for(let i=0;i<=n;i++){const t=a+(b-a)*i/n;ex.push(pol(r1,t));inr.push(pol(r0,t));}
    ruban(p,ex,inr,x0,x1,true);
  }
  function trait(p,a,b,w,x0,x1){const dy=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dy,dz),u=[-dz*w/(2*d),dy*w/(2*d)];
    convexe(p,[sub(a,u),sub(b,u),add(b,u),add(a,u)],x0,x1);}
  function tuyau(p,points,w,x0,x1){
    const r=[],l=[];
    for(let i=0;i<points.length;i++){
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const d=unit(sub(b,a)),u=[-d[1]*w/2,d[0]*w/2];r.push(sub(points[i],u));l.push(add(points[i],u));
    }
    ruban(p,r,l,x0,x1,false);
  }
  function etat(o){
    const t=Math.max(0,finite(o.temps,0)),initial=clamp(finite(o.carburantInitial,.82),0,1),
      debit=clamp(finite(o.consommation,.00065),0,1);
    const v=clamp(finite(o.carburant,initial-(debit===0?0:t*debit)),0,1),bas=v<=.15;
    const phase=t%(2/3),allume=phase<1/3;
    return {v,bas,allume,angle:angle0+(angle1-angle0)*v};
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.075,souplesse:0,rayon:.031,raccord:0},
    // temps en secondes de simulation ; carburant explicite (0..1) prioritaire.
    // Sans télémétrie : décroissance linéaire, 0,065 % du plein par seconde.
    // Aucun état global mutable : le même instant rend le même maillage.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,e=etat(o),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
      const n=loin?8:40;
      coque(piece('carter',7.375,[.028,.021,.017]),loin?[[-.005,.030,0],[.001,.030,0]]:[[-.006,.028,.0003],[-.0045,.030,0],[.001,.030,0],[.002,.0292,.0005]],n);
      coque(piece('cerclage',1.125,[.30,.20,.12]),loin?[[.0008,.029,.0008],[.0035,.028,.0014]]:[[.00185,.029,.0008],[.0032,.029,.0008],[.0042,.028,.0014]],n);
      if(!loin)coque(piece('filet',1.25,[.44,.31,.19]),[[.0040,.0277,.00155],[.00452,.02735,.00165]],n);
      const fond=[.010,.008,.006];
      coque(piece('cadran',7,fond),loin?[[.0033,.0265,.0021],[.0046,.0265,.0021]]:[[.00405,.0268,.0018],[.005,.0268,.0018]],n);
      const x=loin?.0046:.005;
      const repere=piece('graduations',18.125,[.66,.47,.29]);
      const ambre=e.bas?(e.allume?[.98,.025,.008]:[.25,.009,.005]):[.98,.37,.025];
      const rouge=piece('reserve',18.125,e.bas?ambre:[.52,.045,.013]);
      const graduations=loin?4:12;
      for(let i=0;i<=graduations;i++){
        const a=angle0+(angle1-angle0)*i/graduations,long=i%(loin?2:3)===0;
        trait(i===0?rouge:repere,pol(long?.0210:.0222,a),pol(.0241,a),long?.00076:.00042,x+.00008,x+.00028);
      }
      const total=loin?6:48,act=e.v>0?Math.max(1,Math.round(total*e.v)):0;
      const inact=e.v<1?Math.max(1,total-act):0;
      if(e.angle>angle0+1e-4)arc(piece('niveau',16,ambre),angle0,e.angle,.0179,.0193,act,x+.0001,x+.00045);
      if(e.angle<angle1-1e-4)arc(piece('rail',7,[.075,.049,.027]),e.angle,angle1,.0179,.0193,inact,x+.0001,x+.00045);
      // Pictogramme de pompe, sans texte : corps, fenêtre en creux optique,
      // flexible et pistolet intégrés au tracé vectoriel en relief.
      const icone=piece('pompe',18.125,[.62,.45,.28]);
      rect(icone,.0100,-.0017,.0064,.0042,x+.0001,x+.00025);
      tuyau(icone,loin?[[.0076,.00025],[.0076,.0032],[.0115,.0032],[.0126,.0023]]:[[.0076,.00025],[.0076,.0026],[.0080,.0032],[.0110,.0032],[.0118,.0029],[.0126,.0023]],.00074,x+.0001,x+.00025);
      rect(piece('fenetre',7,fond),.0111,-.0017,.00165,.00265,x+.00026,x+.00036);
      if(!loin)rect(icone,.00625,-.0017,.00046,.0056,x+.0001,x+.00025);
      // Aiguille taillée, montée sur un pivot séparé ; la course va de gauche à droite.
      const a=e.angle,d=[Math.sin(a),-Math.cos(a)],s=[-d[1],d[0]],c=[CY,0],
        base=add(c,d.map(v=>v*-.0014)),bout=add(c,d.map(v=>v*.0184));
      convexe(piece('aiguille',16,ambre),[add(base,s.map(v=>v*.0010)),sub(base,s.map(v=>v*.0010)),bout],x+.00055,x+.00115);
      const moyeu=piece('pivot',1.25,[.24,.17,.10]),m=loin?6:24;
      convexe(moyeu,Array.from({length:m},(_,i)=>pol(.0017,2*PI*i/m)),x+.00048,x+.00175,true);
      if(!loin)convexe(piece('cabochon',17,[.052,.037,.023]),Array.from({length:20},(_,i)=>pol(.00124,2*PI*i/20)),x+.0017,x+.00195,true);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
