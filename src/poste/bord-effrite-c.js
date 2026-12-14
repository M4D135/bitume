(function(B){'use strict';B.poste=B.poste||{};
  const NOM='bord-effrite-c', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){if(Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 479;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, avec pli préservé aux arêtes concaves.
  function mesh(p,v,f,fix){
    const n=v.map(()=>[0,0,0]), faces=[];
    for(const t of f){const a=v[t[0]],b=v[t[1]],c=v[t[2]],d=unit(cross(sub(b,a),sub(c,a)));faces.push(d);
      for(let j=0;j<3;j++){const i=t[j],u=sub(v[t[(j+1)%3]],v[i]),w=sub(v[t[(j+2)%3]],v[i]);const k=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));for(let q=0;q<3;q++)n[i][q]+=d[q]*k;}}
    const smooth=n.map(a=>Math.hypot(...a)>1e-12?unit(a):[0,1,0]);
    f.forEach((t,i)=>p.tri.push([...t.map(j=>v[j]),...t.map(j=>{const a=fix?fix(j,i,smooth[j],faces[i]):smooth[j];return dot(a,faces[i])>.48?a:faces[i];})]));
  }
  // Profil longitudinal fermé. Sections dans le plan yz, sens positif en x.
  function bande(p,n,profil){const v=[],f=[];let m=0;
    for(let i=0;i<=n;i++){const x=-2+4*i/n,r=profil(x);m=r.length;for(const [y,z] of r)v.push([x,y,z]);}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;f.push([a,b,c],[a,c,d]);}
    for(let j=0;j<m-2;j++)f.push([m-1,j+1,j],[n*m+m-1,n*m+j,n*m+j+1]);
    const cotes=2*n*m;
    function fixe(j,i,normale,face){
      if(i>=cotes)return face;
      const section=Math.floor(j/m),k=j%m;
      if(k===0)return face[1]>.5?[0,1,0]:face;
      if(k===m-2||k===m-1)return face;
      if(section!==0&&section!==n)return normale;
      const o=section*m,a=v[o+(k+m-1)%m],b=v[j],c=v[o+(k+1)%m];
      const u=unit([0,a[2]-b[2],b[1]-a[1]]),w=unit([0,b[2]-c[2],c[1]-b[1]]);
      return unit(u.map((q,i)=>-q-w[i]));
    }
    mesh(p,v,f,fixe);
  }
  // Éclats anguleux à deux couronnes : flanc brut et arête supérieure émoussée.
  function eclat(p,x,z,y,rx,rz,h,r,detail){const n=detail?5:3, v=[[x,y,z],[x+.12*rx,y+h,z-.08*rz]], f=[],angle=TAU*r();
    for(let j=0;j<n;j++){const a=angle+j*TAU/n,k=.76+.24*r(),dx=rx*Math.cos(a)*k,dz=rz*Math.sin(a)*k;
      v.push([x+dx,y+h*(.19+.13*r()),z+dz]);if(detail)v.push([x+dx*.74,y+h*(.69+.20*r()),z+dz*.74]);}
    for(let j=0;j<n;j++){const a=2+j*(detail?2:1),b=2+((j+1)%n)*(detail?2:1);f.push([0,a,b]);if(detail)f.push([a,a+1,b+1],[a,b+1,b],[1,b+1,a+1]);else f.push([1,b,a]);}
    mesh(p,v,f);
  }
  function brin(p,x,z,y,h,w,a,vent,detail){const dx=Math.cos(a),dz=Math.sin(a),s=[-dz,0,dx],d=[dx,0,dz];
    const v=[],f=[];function section(t,largeur,ep){const cx=x+dx*h*t*t*.54+vent*h*t*t*.25,cz=z+dz*h*t*t*.54,cy=y+h*t;
      v.push([cx+s[0]*largeur,cy,cz+s[2]*largeur],[cx-s[0]*largeur,cy,cz-s[2]*largeur],[cx+d[0]*ep,cy,cz+d[2]*ep]);}
    section(0,w,.001);if(detail)section(.52,w*.74,.0011);
    const tip=v.length;v.push([x+dx*h*.54+vent*h*.25,y+h,z+dz*h*.54]);f.push([0,2,1]);
    if(detail)for(let j=0;j<3;j++){const k=(j+1)%3;f.push([j,k,k+3],[j,k+3,j+3]);}
    const o=detail?3:0;for(let j=0;j<3;j++)f.push([o+j,o+(j+1)%3,tip]);
    mesh(p,v,f.map(t=>[t[0],t[2],t[1]]));
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:.08,rayon:2.12,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const tir=(fam,i)=>rng(g^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const phase=tir(1,0)()*TAU, pieces=[], par=Object.create(null);
    const palette={enrobe:[7,[.075,.062,.055]],terre:[7,[.086,.060,.038]],motte:[7,[.112,.083,.051]],eclat0:[7,[.051,.045,.040]],eclat1:[7,[.086,.072,.060]],granulat0:[23,[.132,.115,.096]],granulat1:[23,[.092,.083,.072]],granulat2:[23,[.174,.143,.109]]};
    const verts={printemps:[[.038,.071,.016],[.071,.106,.025]],ete:[[.055,.066,.018],[.145,.123,.039]],automne:[[.039,.044,.014],[.135,.091,.028]],hiver:[[.032,.035,.017],[.092,.071,.039]]}[saison];
    palette.herbe0=[27,verts[0]];palette.herbe1=[27,verts[1]];
    function piece(k){if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];}
    const env=x=>{const t=Math.min(1,Math.max(0,(2-Math.abs(x))/.28));return t*t*(3-2*t);};
    const bruit=x=>Math.sin(17*x+phase)*.021+Math.sin(39*x+phase*.7)*.014;
    const bord=x=>env(x)*Math.max(-.090,Math.min(.090,.033*Math.sin(5.3*x+phase)+.025*Math.sin(12*x-phase)+bruit(x)-.038*Math.pow(Math.max(0,Math.sin(8.7*x+phase)),5)));
    const terreY=(x,z)=>.009+env(x)*(.004*Math.sin(16*x+z*28+phase)+.0035*Math.cos(23*z-8*x));
    bande(piece('enrobe'),loin?8:38,x=>{const e=bord(x),b=env(x)*Math.sin(27*x+phase);return [[.048,-.32],[.048+.003*b,-.12],[.045+.004*b,e-.014],[.031+.005*b,e+.003],[.013+.004*b,e+.014],[0,e+.016],[0,-.32]];});
    bande(piece('terre'),loin?6:21,x=>{const e=bord(x);return [[.006,-.19],[terreY(x,e+.06),e+.06],[terreY(x,.24)+.003,.24],[terreY(x,.46),.46],[.003,.64],[0,.64],[0,-.19]];});
    // Les éclats se concentrent sur la lèvre, puis se dispersent vers la terre.
    for(let i=0;i<(loin?8:24);i++){const r=tir(2,i),x=-1.87+3.74*(i+.10+.78*r())/(loin?8:24),z=bord(x)+.028+.20*r()*r();const rx=.014+.045*r(),rz=rx*(.38+.48*r());eclat(piece('eclat'+i%2),x,z,.006,rx,rz,.010+.023*r(),r,!loin);}
    for(let i=0;i<(loin?3:82);i++){const r=tir(3,i),x=-1.94+3.88*r(),z=bord(x)-.085+.24*r(),rx=.006+.009*r(),rz=rx*(.55+.45*r());const y=z<bord(x)-.018?.048:Math.max(.008,terreY(x,z)-.001);eclat(piece('granulat'+i%3),x,z,y,rx,rz,.005+.006*r(),r,false);}
    if(!loin)for(let i=0;i<7;i++){const r=tir(6,i),x=-1.8+3.6*(i+.3*r())/7,z=bord(x)+.022+.026*r();eclat(piece('eclat0'),x,z,.006,.015+.019*r(),.009+.011*r(),.010+.015*r(),r,false);}
    if(!loin)for(let i=0;i<9;i++){const r=tir(5,i),x=-1.8+3.6*r(),z=.23+.30*r();eclat(piece('motte'),x,z,.006,.026+.025*r(),.018+.016*r(),.008+.009*r(),r,false);}
    // Petites touffes séparées par des plages de sol nu, pas de gazon uniforme.
    const n=loin?8:48;
    for(let i=0;i<n;i++){const r=tir(4,i),c=Math.floor(i/(loin?2:6)),centre=-1.7+3.4*(c+.5)/(loin?4:8),x=centre+.13*(r()-.5),z=.38+.11*(r()-.5)+.095*Math.sin(c*2.7+phase),h=(.028+.050*r())*(saison==='hiver'?.72:1),a=TAU*r();brin(piece('herbe'+(r()<.65?0:1)),x,z,.003,h,.004+.003*r(),a,vent,!loin);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
