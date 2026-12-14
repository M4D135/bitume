(function(B){'use strict';B.poste=B.poste||{};
  // 4 m de rive droite. x longitudinal, z positif vers l'accotement.
  const NOM='bord-effrite-b', TAU=2*Math.PI;
  const PALETTE={
    enrobe:[7,[.075,.062,.055]], terre:[18.125,[.105,.075,.045]],
    bitume:[7,[.049,.042,.038]], eclat:[7,[.096,.082,.070]],
    gravier0:[23,[.122,.107,.087]], gravier1:[23,[.19,.166,.133]],
    gravier2:[23,[.083,.076,.064]], motte0:[18.125,[.091,.066,.040]], motte1:[18.125,[.119,.084,.050]]
  };
  const HERBE={printemps:[[.045,.077,.016],[.079,.115,.027]],ete:[[.057,.069,.015],[.128,.119,.039]],automne:[[.048,.052,.013],[.126,.091,.028]],hiver:[[.041,.039,.014],[.100,.075,.032]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const mix=(a,b,t)=>a+(b-a)*t;
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 386;}
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Volumes fermes, orientation globale, normales par groupe de lissage.
  function mesh(piece,p,f){
    let volume=0;const origine=p[0];
    for(const [a,b,c] of f)volume+=dot(sub(p[a],origine),cross(sub(p[b],origine),sub(p[c],origine)));
    if(volume<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    const n=new Map(), faces=[];
    for(const t of f){const [a,b,c,g=0]=t, ids=[a,b,c], d=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));faces.push(d);
      for(let j=0;j<3;j++){const k=ids[j]+':'+g,u=sub(p[ids[(j+1)%3]],p[ids[j]]),v=sub(p[ids[(j+2)%3]],p[ids[j]]),w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));const q=n.get(k)||[0,0,0];n.set(k,q.map((x,i)=>x+d[i]*w));}}
    for(const [k,v] of n)n.set(k,unit(v));
    f.forEach(([a,b,c,g=0],i)=>{const d=faces[i], ns=[a,b,c].map(k=>{const v=n.get(k+':'+g);return dot(v,d)>.08?v:d;});piece.tri.push([p[a],p[b],p[c],...ns]);});
  }
  // Les coupes extremes sont invariantes pour toutes les graines et les LOD.
  function stations(n,r,profil){const rows=[];for(let i=0;i<=n;i++){const bout=i===0||i===n,x=-2+4*(i+(bout?0:(r()-.5)*.72))/n;rows.push(profil(x,bout,r));}return rows;}
  function bande(piece,rows){const p=rows.flat(), f=[],m=rows[0].length,n=rows.length-1;
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m,c=a+m,d=b+m;const g=j===1||j===2?1:j===3||j===4?2:j+3;f.push([a,b,c,g],[b,d,c,g]);}
    for(let j=1;j<m-1;j++)f.push([0,j+1,j,10],[n*m,n*m+j,n*m+j+1,11]);mesh(piece,p,f);
  }
  // Surface exacte du triangle du dessus : placement des granulats sans flottement.
  function surface(rows,x,z,fin=2){let i=0;while(i+1<rows.length-1&&rows[i+1][0][0]<x)i++;const a=rows[i],b=rows[i+1],t=(x-a[0][0])/(b[0][0]-a[0][0]);
    for(let j=1;j<=fin;j++){const l=mix(a[j][2],b[j][2],t),h=mix(a[j+1][2],b[j+1][2],t);if(z<=h||j===fin){const d=mix(a[j+1][2],b[j][2],t),yl=mix(a[j][1],b[j][1],t),yd=mix(a[j+1][1],b[j][1],t),yh=mix(a[j+1][1],b[j+1][1],t);return z<=d?mix(yl,yd,Math.max(0,Math.min(1,(z-l)/(d-l||1)))):mix(yd,yh,Math.max(0,Math.min(1,(z-d)/(h-d||1))));}}return 0;
  }
  function limite(rows,x){let i=0;while(i+1<rows.length-1&&rows[i+1][0][0]<x)i++;return mix(rows[i][3][2],rows[i+1][3][2],(x-rows[i][0][0])/(rows[i+1][0][0]-rows[i][0][0]));}
  function caillou(piece,r,x,z,y,rx,rz,h,gros){const p=[],f=[],a=TAU*r(),n=gros?5:(rx<.013?3:4);
    if(gros){for(let j=0;j<n;j++){const t=a+TAU*j/n+(r()-.5)*.32,k=.72+.28*r();const dx=rx*Math.cos(t)*k,dz=rz*Math.sin(t)*k;p.push([x+dx,y,z+dz]);p.push([x+dx*(.62+.23*r())+.12*rx,y+h*(.62+.38*r()),z+dz*(.64+.24*r())-.10*rz]);}
      for(let j=0;j<n;j++){const a=2*j,b=2*((j+1)%n);f.push([a,a+1,b],[b,a+1,b+1]);}for(let j=1;j<n-1;j++)f.push([0,2*j,2*j+2],[1,2*j+3,2*j+1]);
    }else{p.push([x-.12*rx,y,z+.08*rz],[x+.23*rx,y+h,z-.17*rz]);for(let j=0;j<n;j++){const t=a+TAU*j/n+(r()-.5)*.36,k=.68+.32*r();p.push([x+rx*k*Math.cos(t),y+h*(.22+.35*r()),z+rz*k*Math.sin(t)]);}for(let j=0;j<n;j++){const a=2+j,b=2+(j+1)%n;f.push([0,a,b],[1,b,a]);}}
    mesh(piece,p,f);
  }
  function brin(piece,r,x,y,z,loin,saison){const a=TAU*r(),dx=Math.cos(a),dz=Math.sin(a),w=.004+.005*r(),h=(.025+.055*r())*(saison==='hiver'?.65:saison==='printemps'?1.1:1),l=h*(.24+.54*r());
    const p=[[x-w*dz,y,z+w*dx],[x+w*dz,y,z-w*dx],[x+.001*dx,y,z+.001*dz]];
    const fin=[x+l*dx,y+h*.78,z+l*dz];
    if(loin){p.push(fin);mesh(piece,p,[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);return;}
    const mx=x+l*.36*dx,mz=z+l*.36*dz; p.push([mx-w*.66*dz,y+h*.55,mz+w*.66*dx],[mx+w*.66*dz,y+h*.55,mz-w*.66*dx],[mx+.0008*dx,y+h*.55,mz+.0008*dz],fin);
    const f=[[0,1,2]];for(let j=0;j<3;j++){const k=(j+1)%3;f.push([j,j+3,k],[k,j+3,k+3],[j+3,6,k+3]);}mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:0,rayon:2.12,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(HERBE,o.saison)?o.saison:'automne';
    const pieces=[],table=Object.create(null),piece=nom=>{if(!table[nom]){const [mat,couleur]=nom==='herbe0'||nom==='herbe1'?[27,HERBE[saison][+nom.slice(-1)]]:PALETTE[nom];table[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[nom]);}return table[nom];};
    const r=alea(s^0x97e415), phase=r()*TAU, phase2=r()*TAU;
    const route=stations(loin?8:49,r,(x,bout,r)=>{const t=(x+2)/4,env=Math.min(1,t*8,(1-t)*8),z=bout?0:env*(.037*Math.sin(x*5.7+phase)+.024*Math.sin(x*13.9+phase2)+.086*(r()-.5)),y=bout?.043:.043+env*.015*(r()-.5);
      return [[x,0,-.36],[x,.043,-.36],[x,bout?.043:.043+env*.006*(r()-.5),-.18],[x,y,z],[x,bout?.016:.014+.005*r(),z+(bout?.013:.006+.014*r())],[x,0,z+.022]];});
    const sol=stations(loin?5:17,alea(s^0x1b7289),(x,bout,r)=>{const t=(x+2)/4,env=Math.min(1,t*8,(1-t)*8),v=()=>env*(r()-.5);return [[x,0,-.16],[x,.009,-.16],[x,.017+.022*v(),.16+.065*v()],[x,.010+.017*v(),.43+.06*v()],[x,.003,.68],[x,0,.68]];});
    bande(piece('enrobe'),route);bande(piece('terre'),sol);
    // Ecailles detachees au pied des arrachements : tailles et orientations non periodiques.
    const a=alea(s^0x37a9d2), n=loin?5:24;
    for(let i=0;i<n;i++){const x=-1.87+3.74*(i+.02+.96*a())/n, z=limite(route,x)+.027+.15*a()*a(),rx=.011+.055*a()*a(),rz=.008+.03*a(),h=.005+.017*a();caillou(piece(i%3?'bitume':'eclat'),a,x,z,Math.max(0,surface(sol,x,z,3)-.003),rx,rz,h,!loin&&i%2===0);}
    // Granulats : certains encore pris dans le goudron, d'autres eparpilles dans la terre.
    const g=alea(s^0x7f39ae),ng=loin?10:94;
    for(let i=0;i<ng;i++){const x=-1.93+3.86*g(), e=limite(route,x),sur=i%3===0,z=sur?e-.008-.15*g()*g():e+.012+.31*g()*g(),rx=.005+.0075*g()*g(),rz=rx*(.53+.47*g()),h=.004+.008*g();const y=surface(sur?route:sol,x,z,sur?2:3);caillou(piece('gravier'+Math.floor(g()*3)),g,x,z,Math.max(0,y-h*.38),rx,rz,h,false);}
    if(!loin){const m=alea(s^0x387f15);for(let i=0;i<18;i++){const x=-1.91+3.82*m(),z=.075+.46*m(),rx=.010+.036*m(),rz=.008+.026*m();caillou(piece('motte'+i%2),m,x,z,Math.max(0,surface(sol,x,z,3)-.0018),rx,rz,.002+.004*m(),false);}}
    // Fragments a demi scelles dans la tranche : neuf ruptures locales, sans liseré continu.
    if(!loin){const k=alea(s^0x9c0fea);for(let i=0;i<9;i++){const x=-1.87+3.74*(i+.07+.86*k())/9,z=limite(route,x)-.005+.012*(k()-.5),rx=.005+.007*k(),rz=.006+.005*k();caillou(piece(i%2?'eclat':'bitume'),k,x,z,Math.max(0,surface(route,x,z)-.009),rx,rz,.011+.006*k(),false);}}
    // Petites touffes de graminees, jamais sur la chaussee. Hiver : chaume plus court.
    const v=alea(s^0x49c171),nt=loin?5:15;
    for(let i=0;i<nt;i++){const x=-1.84+3.68*(i+.12+.76*v())/nt,z=.17+.40*v(),nb=loin?2:3+Math.floor(v()*4);for(let j=0;j<nb;j++){const bx=x+.10*(v()-.5),bz=z+.095*(v()-.5),y=Math.max(0,surface(sol,bx,bz,3)-.001);brin(piece('herbe'+(v()<.64?0:1)),v,bx,y,bz,loin||j>=2,saison);}}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
