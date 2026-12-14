(function(B){'use strict';B.poste=B.poste||{};
  // Roncier de lisière : cannes bisannuelles, feuilles palmées, drupéoles.
  const NOM='murier-ronce', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 31;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Les indices des primitives forment des surfaces fermées orientées. Normales
  // pondérées par angle, limitées au côté extérieur pour les dents concaves.
  function mesh(p,pts,faces){const acc=pts.map(()=>[0,0,0]), ns=[];
    for(const f of faces){const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));ns.push(n);
      for(let j=0;j<3;j++){const k=f[j],a=sub(pts[f[(j+1)%3]],pts[k]),b=sub(pts[f[(j+2)%3]],pts[k]);acc[k]=add(acc[k],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=acc.map(unit);for(let i=0;i<faces.length;i++){const f=faces[i],n=ns[i];p.tri.push([...f.map(k=>pts[k]),...f.map(k=>dot(n,smooth[k])>1e-7?smooth[k]:n)]);}}
  function frame(d){const w=unit(d),u=unit(cross(w,Math.abs(w[1])>.94?[1,0,0]:[0,1,0]));return[u,cross(w,u)];}
  function tube(p,centres,rayons,n){const pts=[],faces=[],last=centres.length-1;
    for(let k=0;k<=last;k++){const d=k===0?[0,1,0]:sub(centres[Math.min(last,k+1)],centres[k-1]),[u,v]=frame(d);
      // Repère transporté : éviter un demi-tour lorsque la tangente devient verticale.
      if(k>0){const prev=sub(pts[(k-1)*n],centres[k-1]);if(dot(prev,u)<0){for(let j=0;j<3;j++){u[j]*=-1;v[j]*=-1;}}}
      for(let j=0;j<n;j++){const a=j*TAU/n;pts.push(add(centres[k],mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),rayons[k])));}}
    for(let k=0;k<last;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;faces.push([a,b,b+n],[a,b+n,a+n]);}
    for(let j=1;j<n-1;j++)faces.push([0,j+1,j],[last*n,last*n+j,last*n+j+1]);mesh(p,pts,faces);}
  function pointe(p,a,b,r){const [u,v]=frame(sub(b,a)),pts=[b];for(let j=0;j<3;j++){const t=j*TAU/3;pts.push(add(a,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),r)));}mesh(p,pts,[[1,3,2],[1,2,0],[2,3,0],[3,1,0]]);}
  // Foliole ovale à pointe aiguë, bord doublement denté et nervure bombée.
  function feuille(p,a,d,l,w,roulis,loin,simple){const f=unit(d),[u,v]=frame(f),side=add(mul(u,Math.cos(roulis)),mul(v,Math.sin(roulis))),up=cross(f,side);
    if(up[1]<0){for(let i=0;i<3;i++){side[i]*=-1;up[i]*=-1;}}
    const pos=(t,s,h)=>add(a,add(mul(f,t*l),add(mul(side,s*w),mul(up,h*l))));
    if(loin){const pts=[pos(0,0,0),pos(.48,-1,0),pos(1,0,0),pos(.49,1,.05)];mesh(p,pts,[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);return;}
    const contour=simple?[[0,0],[.44,-1],[1,0],[.44,1]]:[[0,0],[.28,-.85],[.43,-.65],[.63,-1],[1,0],[.63,1],[.43,.65],[.28,.85]];
    const pts=contour.map(([t,s])=>pos(t,s,-.018*Math.abs(s)));pts.push(pos(.48,0,.036),pos(.48,0,-.030));const fs=[];
    const n=contour.length;for(let j=0;j<n;j++){const k=(j+1)%n;fs.push([n,j,k],[n+1,k,j]);}mesh(p,pts,fs);}
  function boule(p,c,rx,ry,rz){const pts=[add(c,[rx,0,0]),add(c,[0,0,rz]),add(c,[-rx,0,0]),add(c,[0,0,-rz]),add(c,[0,ry,0]),add(c,[0,-ry,0])],fs=[];
    for(let j=0;j<4;j++){const k=(j+1)%4;fs.push([4,k,j],[5,j,k]);}mesh(p,pts,fs);}
  function mure(p,c,r,loin,phase){if(loin){const a=add(c,[0,-r,0]),b=add(c,[0,r,0]),pts=[a,b];for(let j=0;j<3;j++){const t=phase+j*TAU/3;pts.push(add(c,[r*Math.cos(t),0,r*Math.sin(t)]));}mesh(p,pts,[[0,2,3],[0,3,4],[0,4,2],[1,3,2],[1,4,3],[1,2,4]]);return;}
    // Quatre drupéoles supérieures et une inférieure : silhouette non sphérique.
    for(let j=0;j<4;j++){const t=phase+j*TAU/4;boule(p,add(c,[r*.47*Math.cos(t),r*.16,r*.47*Math.sin(t)]),r*.62,r*.70,r*.62);}boule(p,add(c,[0,-r*.51,0]),r*.65,r*.67,r*.65);}
  const feuilles={printemps:[[.073,.150,.035],[.102,.182,.044],[.048,.108,.023]],ete:[[.038,.093,.019],[.058,.132,.029],[.086,.160,.037]],automne:[[.054,.116,.026],[.086,.143,.031],[.105,.097,.033]],hiver:[[.069,.048,.025],[.112,.052,.025],[.043,.061,.022]]};
  B.poste[NOM]={placement:{recul:[.75,2.4],pas:2.6,souplesse:.62,rayon:1.65,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(feuilles,o.saison)?o.saison:'automne',hiver=saison==='hiver';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const pieces=[],table=Object.create(null),piece=(nom,mat,couleur)=>table[nom]||(table[nom]={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]},pieces.push(table[nom]),table[nom]);
    const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    for(let i=0;i<12;i++){
      const r=tirage(1,i),s=i<6?-1:1,zone=i%6,root=[-1.10+.44*zone+.18*(r()-.5),0,s*(.09+.1*r())];
      const dx=clamp(root[0]+(i%2?-1:1)*(.38+.34*r())+.28*(r()-.5),-1.34,1.34)-root[0];
      const dz=s*(.26+.14*r()),h=.48+.50*r(),phase=r()*TAU;
      const cane=t=>[root[0]+dx*t+.11*Math.sin(TAU*t)*Math.sin(phase)+vent*.075*t*t, h*Math.sin(Math.PI*t)+.18*t,root[2]+dz*t+.06*Math.sin(TAU*t)*Math.cos(phase)];
      const tige=piece(i%3?'cannes-rouges':'cannes-brunes',26,i%3?[.077,.033,.019]:[.051,.039,.022]);
      const n=loin?3:8,cs=[],rs=[];for(let k=0;k<n;k++){const t=k/(n-1);cs.push(cane(t));rs.push((.006+.003*(i%3)/2)*(1-.82*t));}tube(tige,cs,rs,3);
      const ancrage=t=>{const k=Math.min(n-2,Math.floor(t*(n-1)));return mix(cs[k],cs[k+1],t*(n-1)-k);};
      if(!loin)for(let k=0;k<3;k++){const t=.24+.23*k,a=ancrage(t),b=add(a,[.013*Math.sin(phase+k*2.4),-.017,.017*Math.cos(phase+k*2.4)]);pointe(tige,a,b,.005);}
      const nodes=loin?4:5;
      for(let j=0;j<nodes;j++){
        if(hiver&&(loin?j!==1:(j!==1&&j!==3)))continue;
        const q=tirage(2,i*5+j),t=(loin?[.08,.30,.57,.86]:[.06,.22,.40,.65,.89])[j],a=ancrage(t),az=phase+j*2.39996323;
        const outward=[.95*Math.cos(az),.05+.43*q(),s*(.58+.42*Math.sin(az))],f=unit(outward);
        const b=add(a,mul(f,.09+.06*q()));
        const p=piece('feuilles-'+(i+j)%3,27,feuilles[saison][(i+j)%3]);
        if(loin){feuille(p,a,f,.31+.045*q(),.13,.25*(q()-.5),true);continue;}
        pointe(tige,a,b,.0025);
        const angle=Math.atan2(f[2],f[0]);
        for(let k=0;k<5;k++){
          const ang=angle+[0,-.69,.69,-1.45,1.45][k],d=[Math.cos(ang),k===0?.25+.62*q():-.10+1.05*q(),Math.sin(ang)];
          feuille(p,b,d,(k===0?.245:k<3?.220:.18)*(.80+.4*q()),(k===0?.095:k<3?.085:.070)*(.8+.4*q()),1.9*(q()-.5),false,k!==0||j===0);
        }
      }
      if(!hiver){const q=tirage(3,i),a=ancrage(.71+.10*q()),c=add(a,loin?[.009*Math.cos(phase),-.010,.009*s]:[.025*Math.cos(phase),-.045,.065*s]);
        if(saison==='printemps'){
          const p=piece('fleurs',27,[.68,.56,.58]);
          if(loin)mure(p,c,.020,true,phase);else{pointe(tige,a,c,.002);const centre=piece('coeurs',27,[.36,.27,.055]);for(let k=0;k<5;k++){const az=phase+k*TAU/5;boule(p,add(c,[.012*Math.cos(az),.004,.012*Math.sin(az)]),.009,.0035,.009);}boule(centre,c,.008,.006,.008);}
        }else{
          const couleurs=[[.094,.173,.027],[.38,.025,.035],[.024,.012,.025]];
          const noms=['vertes','rouges','noires'];const nb=!loin&&i%4===0?2:1;
          for(let k=0;k<nb;k++){const idx=(i+k)%3,p=piece('mures-'+noms[idx],17,couleurs[idx]);const fruit=add(c,[k*.027,-k*.016,0]);if(!loin)pointe(tige,a,fruit,.002);mure(p,fruit,.016+.003*q(),loin,phase);}
        }
      }
    }
    // Ajustement métrique de l'enveloppe, avec transformation inverse des normales.
    // Ne jamais relever le pied : tous les niveaux partent de y=0.
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)for(let a=0;a<3;a++){min[a]=Math.min(min[a],t[k][a]);max[a]=Math.max(max[a],t[k][a]);}
    const sc=[3/(max[0]-min[0]),1.2/max[1],1.2/(max[2]-min[2])],mid=[(max[0]+min[0])/2,0,(max[2]+min[2])/2];
    for(const p of pieces)for(const t of p.tri){for(let k=0;k<3;k++)t[k]=t[k].map((v,a)=>(v-mid[a])*sc[a]);const face=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let k=3;k<6;k++){const n=unit(t[k].map((v,a)=>v/sc[a]));t[k]=dot(face,n)>1e-7?n:face.slice();}}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
