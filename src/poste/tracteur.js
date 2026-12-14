(function(B){'use strict';B.poste=B.poste||{};
// Tracteur de dépannage, x avant, y haut, z droite. Couleurs linéaires.
const T=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/Math.hypot(...a));
const palette={gomme:[7.25,[.026,.028,.026]],jaune:[17,[.52,.245,.031]],acier:[7,[.065,.071,.070]],jante:[17,[.29,.29,.25]],verre:[1.25,[.072,.125,.14]],chrome:[1.125,[.44,.46,.45]],toit:[17,[.61,.56,.42]],phare:[1.25,[.77,.73,.60]],rouge:[16,[.48,.028,.014]],boue:[18.125,[.135,.088,.045]],boueclaire:[18.125,[.22,.151,.078]],godet:[7,[.115,.12,.105]],ambre:[16,[.70,.22,.025]]};
function hasard(g){let s=46;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
// Convexes fermés. Normales de face aux plis, interpolation sur les arrondis.
function mesh(p,v,f,smooth=false){const c=mul(v.reduce(add,[0,0,0]),1/v.length), ns=v.map(()=>[0,0,0]), faces=[];
 for(const a of f){let [i,j,k]=a;let n=unit(cross(sub(v[j],v[i]),sub(v[k],v[i])));if(dot(n,sub(v[i],c))<0){[j,k]=[k,j];n=mul(n,-1);}faces.push([i,j,k,n]);if(smooth)for(const h of [i,j,k])ns[h]=add(ns[h],n);}
 const normals=smooth?ns.map(unit):ns;
 for(const [i,j,k,n] of faces)p.tri.push([v[i],v[j],v[k],...[i,j,k].map(h=>smooth&&dot(n,normals[h])>.06?normals[h]:n)]);
}
function quad(f,a,b,c,d){f.push([a,b,c],[a,c,d]);}
// Prisme orienté: sections octogonales chanfreinées ou rectangulaires.
function bloc(p,c,d,u=[1,0,0],v=[0,1,0],ch=0){const w=unit(cross(u,v)),a=d[0]/2,b=d[1]/2,h=d[2]/2;const q=ch?Math.min(ch,a*.45,b*.45):0;
 const profil=q?[[-a+q,-b],[a-q,-b],[a,-b+q],[a,b-q],[a-q,b],[-a+q,b],[-a,b-q],[-a,-b+q]]:[[-a,-b],[a,-b],[a,b],[-a,b]];
 const pts=[],f=[],n=profil.length;for(const z of [-h,h])for(const [x,y] of profil)pts.push(add(c,add(add(mul(u,x),mul(v,y)),mul(w,z))));
 for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);for(let i=0;i<n;i++){const j=(i+1)%n;quad(f,i,j,j+n,i+n);}mesh(p,pts,f);
}
function barre(p,a,b,largeur,epaisseur,ch=0){const u=unit(sub(b,a)), v=unit(cross([0,0,1],u));bloc(p,mul(add(a,b),.5),[Math.hypot(...sub(b,a)),epaisseur,largeur],u,v,ch);}
// Cylindres et pneus: profil axial, normales analytiques de révolution.
function tour(p,a,b,profil,n){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u),len=Math.hypot(...sub(b,a)), pts=[],ns=[];
 for(let j=0;j<profil.length;j++){const [t,r]=profil[j],avant=profil[Math.max(0,j-1)],apres=profil[Math.min(profil.length-1,j+1)],dt=(apres[0]-avant[0])*len,dr=apres[1]-avant[1];for(let i=0;i<n;i++){const ang=T*i/n,rad=add(mul(u,Math.cos(ang)),mul(v,Math.sin(ang)));pts.push(add(a,add(mul(w,t*len),mul(rad,r))));ns.push(unit(add(mul(rad,dt),mul(w,-dr))));}}
 const tri=(i,j,k)=>p.tri.push([pts[i],pts[j],pts[k],ns[i],ns[j],ns[k]]);
 for(let j=0;j<profil.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;tri(a,b,b+n);tri(a,b+n,a+n);}
 const k=(profil.length-1)*n;for(let i=0;i<n;i++){const j=(i+1)%n;p.tri.push([a,pts[j],pts[i],mul(w,-1),mul(w,-1),mul(w,-1)],[b,pts[k+i],pts[k+j],w,w,w]);}
}
function cyl(p,a,b,r,n,r2=r){tour(p,a,b,[[0,r],[1,r2]],n);}
function plaque(p,pts,ep){const normal=unit(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]))),v=pts.concat(pts.map(q=>add(q,mul(normal,ep)))),f=[],n=pts.length;for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i+1,n+i]);for(let i=0;i<n;i++){const j=(i+1)%n;quad(f,i,j,n+j,n+i);}mesh(p,v,f);}
// Aile continue, normale radiale lissée le long de la courbe, plis nets aux bords.
function aile(p,z,n){const a0=.17,a1=Math.PI-.17,pts=[],rad=[];
 for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,dir=[Math.cos(t),Math.sin(t),0];rad.push(dir);for(const [r,dz] of [[.90,-.31],[.94,-.31],[.94,.31],[.90,.31]])pts.push([-1.28+r*dir[0],.82+r*dir[1],z+dz]);}
 const tr=(i,j,k,na,nb,nc)=>{if(dot(cross(sub(pts[j],pts[i]),sub(pts[k],pts[i])),na)<0){[j,k]=[k,j];[nb,nc]=[nc,nb];}p.tri.push([pts[i],pts[j],pts[k],na,nb,nc]);};
 for(let i=0;i<n;i++)for(let j=0;j<4;j++){const k=(j+1)%4,a=i*4+j,b=i*4+k,c=(i+1)*4+k,d=(i+1)*4+j;const normal=t=>j===0?[0,0,-1]:j===2?[0,0,1]:mul(rad[t],j===1?1:-1);const na=normal(i),nb=normal(i+1);tr(a,b,c,na,na,nb);tr(a,c,d,na,nb,nb);}
 for(const i of [0,n]){const a=i*4,v=rad[i],normal=mul([-v[1],v[0],0],i===0?-1:1);tr(a,a+1,a+2,normal,normal,normal);tr(a,a+2,a+3,normal,normal,normal);}
}
// Pellicules irrégulières de boue, géométrie fermée et basse, sans texture.
function tache(p,c,u,v,rx,ry,r){const normal=unit(cross(u,v)),pts=[];for(let i=0;i<5;i++){const t=i*T/5,rr=.78+.22*r();pts.push(add(c,add(mul(u,rx*rr*Math.cos(t)),mul(v,ry*rr*Math.sin(t)))));}plaque(p,pts,.006+.008*r());}
B.poste.tracteur={placement:{recul:[4,10],pas:35,souplesse:0,rayon:2.9,raccord:0},creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=hasard(o.graine),pieces=[],par={};
 const P=k=>{if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-tracteur-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'tracteur'};pieces.push(par[k]);}return par[k];};
 const box=(k,c,d,ch=0)=>bloc(P(k),c,d,[1,0,0],[0,1,0],loin?0:ch), beam=(k,a,b,l,e,ch=0)=>barre(P(k),a,b,l,e,loin?0:ch), tube=(k,a,b,rr,n=10,r2=rr)=>cyl(P(k),a,b,rr,loin?5:n,r2);
 // Châssis, essieux et moteur sous capot trapézoïdal.
 box('acier',[-2.25,.62,0],[.50,.19,.63],.025);box('acier',[-.27,.64,0],[3.32,.37,.70],.06);box('acier',[-.40,.99,0],[1.75,.65,.76],.045);
 box('jaune',[.41,1.31,0],[1.83,.56,.82],.08);box('acier',[1.35,1.28,0],[.075,.45,.69],.025);
 box('jaune',[-.61,1.10,0],[.44,.23,1.46],.025);
 if(!loin){for(let j=0;j<8;j++)box('acier',[1.395,1.10+j*.047,0],[.022,.018,.60]);for(const s of [-1,1])for(let j=0;j<6;j++)box('acier',[.02+j*.105,1.36,s*.419],[.060,.095,.013],.009);}
 box('acier',[-1.28,.82,0],[.28,.23,1.56]);box('acier',[.91,.54,0],[.20,.18,1.40]);
 // Les roues sont implantées sur le sol et les chevrons sont de vrais volumes.
 for(const [x,R,W,Z] of [[-1.28,.82,.47,.86],[.91,.54,.32,.78]])for(const s of [-1,1]){
  const y=R,z=s*Z,N=loin?12:24,rr=R-(loin?0:.045),a=[x,y,z-W/2],b=[x,y,z+W/2];
  tour(P('gomme'),a,b,loin?[[0,rr*.83],[.5,rr],[1,rr*.83]]:[[0,rr*.67],[.08,rr*.88],[.25,rr],[.75,rr],[.92,rr*.88],[1,rr*.67]],N);
  const face=z+s*W/2; cyl(P('jante'),[x,y,face+s*.001],[x,y,face+s*.025],R*.55,loin?6:20,R*.51);
  if(!loin){tube('acier',[x,y,face+s*.025],[x,y,face+s*.045],R*.32,18);tube('jante',[x,y,face+s*.045],[x,y,face+s*.115],R*.20,12);for(let i=0;i<6;i++){const t=i*T/6;const cx=x+R*.33*Math.cos(t),cy=y+R*.33*Math.sin(t);tube('chrome',[cx,cy,face+s*.025],[cx,cy,face+s*.048],.027,6);}}
  if(!loin){const M=R>.7?23:18,phase=Math.floor(r()*4);for(let i=0;i<M;i++)for(const h of [-1,1]){const t=T*(i+(h>0?.30:0))/M,rad=[Math.cos(t),Math.sin(t),0],tan=[-Math.sin(t),Math.cos(t),0],ax=[0,0,1],u=unit(add(mul(ax,.89),mul(tan,h*.46))),v=rad;
   const radC=R-.027, d=[W*.53,.052,R*.17],w=unit(cross(u,v)), demiY=(Math.abs(u[1])*d[0]+Math.abs(v[1])*d[1]+Math.abs(w[1])*d[2])/2;bloc(P('gomme'),[x+radC*rad[0],Math.max(demiY,y+radC*rad[1]),z+h*W*.22],d,u,v);
   if((i+(h>0?1:0)+phase)%4===0){const c=[x+(radC+.023)*rad[0],Math.max(.065,y+(radC+.023)*rad[1]),z+h*W*.22];bloc(P(r()<.6?'boue':'boueclaire'),c,[W*(.18+r()*.24),.012,R*.095],u,v);}
  }for(let i=0;i<6;i++){const t=(i+ .45*r())*T/6,rad=[Math.cos(t),Math.sin(t),0],tan=[-Math.sin(t),Math.cos(t),0];tache(P(i%3?'boue':'boueclaire'),[x+R*.61*rad[0],y+R*.61*rad[1],face+s*.001],mul(tan,-s),rad,.055+.03*r(),.016+.022*r(),r);}}else{for(let i=0;i<3;i++){const t=(i+.22*r())*T/3,rad=[Math.cos(t),Math.sin(t),0],tan=[-Math.sin(t),Math.cos(t),0];tache(P('boue'),[x+R*.68*rad[0],y+R*.68*rad[1],face+s*.001],mul(tan,-s),rad,.055,.022,r);}}
 }
 // Ailes enveloppantes: secteurs distincts de tôle pliée, marchepieds et cabine.
 for(const s of [-1,1]){
  const z=s*.86; aile(P('jaune'),z,loin?3:16);
  if(!loin)for(let i=0;i<8;i++){const t=.35+i*.32+.12*r(),rad=[Math.cos(t),Math.sin(t),0],tan=[-Math.sin(t),Math.cos(t),0];tache(P(i%3?'boue':'boueclaire'),[-1.28+.944*rad[0],.82+.944*rad[1],z+(r()-.5)*.49],[0,0,-1],tan,.035+.06*r(),.025+.055*r(),r);}
  if(!loin){box('acier',[-.56,.60,s*.76],[.46,.085,.38],.025);box('acier',[-.56,.87,s*.68],[.38,.075,.22],.018);box('rouge',[-1.94,1.53,s*.57],[.11,.12,.22],.02);}
 }
 // Cabine vitrée: vitrage teinté en l'absence de matière transparente FERRO.
 const ar=-1.77,av=-.46,bas=1.38,haut=2.57,large=.58;
 box('verre',[-1.11,1.99,0],[1.27,1.10,1.11],.06);box('toit',[-1.10,2.62,0],[1.52,.15,1.33],.055);
 for(const s of [-1,1]){for(const x of [ar,av])beam('acier',[x,bas,s*large],[x,haut,s*large],.065,.065);if(!loin){beam('acier',[-1.23,1.48,s*.568],[-1.23,2.55,s*.568],.035,.035);box('jaune',[-1.09,1.44,s*.57],[1.30,.18,.07],.02);box('chrome',[-1.18,1.55,s*.603],[.16,.025,.025]);box('acier',[-.38,2.36,s*.79],[.13,.19,.075],.025);beam('acier',[-.52,2.28,s*.56],[-.38,2.36,s*.79],.03,.03);}}
 tube('ambre',[-1.38,2.69,0],[-1.38,2.82,0],.085,14,.075);
 tube('acier',[-.20,1.55,-.34],[-.20,2.35,-.34],.052,12);if(!loin)tube('acier',[-.20,2.349,-.34],[-.10,2.43,-.34],.052,10);for(const s of [-1,1])box('phare',[1.39,1.45,s*.27],[.055,.15,.18],.018);

 if(!loin){
  // Essuie-glace, contrepoids arrière, feux de travail et rétroviseurs polis.
  const a=[-.468,1.71,-.43],b=[-.468,2.20,.04],u=unit(sub(b,a));bloc(P('acier'),mul(add(a,b),.5),[Math.hypot(...sub(b,a)),.025,.018],u,[1,0,0]);
  const c=[-.465,2.04,-.10],d=[-.465,2.40,.24],v=unit(sub(d,c));bloc(P('acier'),mul(add(c,d),.5),[Math.hypot(...sub(d,c)),.035,.022],v,[1,0,0]);
  for(const s of [-1,1]){box('phare',[-.405,2.56,s*.48],[.08,.12,.19],.012);box('chrome',[-.445,2.36,s*.793],[.006,.145,.055]);box('acier',[-2.09,.77,s*.26],[.18,.19,.15],.012);}
  box('jaune',[-2.08,.93,0],[.38,.22,.70],.02);
 }else for(const s of [-1,1])box('rouge',[-1.94,1.53,s*.57],[.11,.12,.22]);
 // Bras de levage en deux longerons, vérins et traverse. Chargeur en position basse.
 for(const s of [-1,1]){const z=s*.56;box('acier',[-.50,1.39,z],[.34,1.03,.22],.035);beam('jaune',[-.49,1.77,z],[.73,1.50,z],.18,.21,.03);beam('jaune',[.73,1.50,z],[1.87,.67,z],.16,.19,.025);
  if(!loin){tube('acier',[-.50,1.76,z-.12],[-.50,1.76,z+.12],.086,12);tube('acier',[.73,1.50,z-.12],[.73,1.50,z+.12],.07,12);tube('acier',[-.31,.91,z],[.30,1.24,z],.070,12);tube('chrome',[.27,1.22,z],[.73,1.50,z],.039,12);tube('acier',[.96,1.30,z],[1.35,.90,z],.044,10);tube('chrome',[1.33,.92,z],[1.87,.67,z],.026,10);}
 }
 box('acier',[1.83,.70,0],[.20,.20,1.31],.02);
 // Godet, fond, dos incliné, joues et lèvre d'usure. Longueur totale 5 m.
 const q=P('godet');plaque(q,[[1.72,.279,-.85],[2.50,.189,-.85],[2.50,.189,.85],[1.72,.279,.85]],.065);plaque(q,[[1.718,.28,-.85],[1.578,.91,-.85],[1.578,.91,.85],[1.718,.28,.85]],.055);
 for(const s of [-1,1])plaque(q,[[1.72,.28,s*.85],[2.50,.19,s*.85],[2.30,.47,s*.85],[1.58,.91,s*.85]],s*.055);
 box('chrome',[2.46,.21,0],[.08,.055,1.78],.008);
 if(!loin){for(const z of [-.6,-.3,0,.3,.6])beam('acier',[1.60,.78,z],[1.77,.32,z],.06,.08,.008);}
 // Boue agglomérée sur les pneus, projections sur ailes, bas de caisse et godet.
 for(let i=0;i<(loin?5:20);i++){const s=i%2?1:-1,x=-1.85+2.55*r(),y=.54+.22*r(),z=s*.351;const k=i%3?'boue':'boueclaire';if(loin)box(k,[x,y,z],[.09,.04,.016]);else tache(P(k),[x,y,z],[1,0,0],[0,s,0],.035+.06*r(),.012+.03*r(),r);}
 if(!loin)for(let i=0;i<18;i++){const x=1.79+.59*r(),z=(r()-.5)*1.48,y=.345-(x-1.72)*.115;tache(P(i%3?'boue':'boueclaire'),[x,y,z],[0,0,1],unit([1,-.115,0]),.022+.06*r(),.018+.06*r(),r);}
 return pieces;
}};
})(globalThis.BITUME=globalThis.BITUME||{});
