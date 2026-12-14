(function(B){'use strict';B.poste=B.poste||{};
  const NOM='canopee-voute-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 558;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={
    automne:[[.022,.031,.007],[.150,.096,.016],[.30,.158,.028],[.62,.36,.06],[.093,.040,.015]],
    printemps:[[.033,.059,.012],[.074,.136,.021],[.135,.225,.043],[.24,.34,.075],[.095,.079,.025]],
    ete:[[.018,.032,.006],[.032,.073,.012],[.055,.115,.019],[.11,.18,.029],[.067,.062,.015]],
    hiver:[[.038,.029,.012],[.079,.042,.014],[.12,.063,.021],[.19,.10,.032],[.052,.028,.012]]
  };
  // Charpentières de deux rives, décalées en profondeur. Pas de tronc flottant.
  const chemins=[
    [[-2.95,5.25,-4.76],[-2.93,6.45,-3.35],[-2.40,7.63,-1.67],[-1.88,8.35,.76]],
    [[-.22,5.31,-4.76],[.30,6.53,-3.10],[-.53,7.72,-1.95],[-.83,8.47,-.78]],
    [[2.78,5.30,-4.76],[2.96,6.55,-3.15],[2.12,7.77,-1.28],[2.10,8.43,1.26]],
    [[-2.62,5.24,4.76],[-2.72,6.35,3.05],[-2.01,7.46,1.57],[-1.06,8.20,-.52]],
    [[.48,5.31,4.76],[.64,6.45,3.10],[.78,7.47,1.72],[.96,8.42,.94]],
    [[2.89,5.32,4.76],[2.78,6.55,3.05],[2.72,7.64,1.51],[2.79,8.45,-.65]]
  ];
  const interieur=p=>[clamp(p[0],-3.31,3.31),clamp(p[1],5.19,8.77),clamp(p[2],-4.77,4.77)];
  // Trouée oblique, asymétrique, conservée à chaque LOD et chaque saison.
  function ouverture(p){const x=(p[0]-.12)/.77,z=(p[2]+.27-.24*p[0])/.91;return x*x+z*z<1+.13*Math.sin(5*x+3*z);}
  function degager(p){for(let i=0;i<6&&ouverture(p);i++){p[0]+=(p[0]<.12?-1:1)*.23;p[2]+=(p[2]<-.27?-1:1)*.13;}return interieur(p);}
  // Maillage fermé orienté par construction, normales pondérées par angle.
  function mesh(piece,p,faces){const ns=p.map(()=>[0,0,0]), fn=[];
    for(const f of faces){const n=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));fn.push(n);
      for(let j=0;j<3;j++){const k=f[j],a=sub(p[f[(j+1)%3]],p[k]),b=sub(p[f[(j+2)%3]],p[k]);ns[k]=add(ns[k],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=ns.map(unit);
    faces.forEach((f,i)=>{const n=fn[i];piece.tri.push([...f.map(k=>p[k]),...f.map(k=>dot(n,smooth[k])>.035?smooth[k]:n)]);});
  }
  function tube(piece,path,radii,n,r,rough){const p=[],f=[],phase=r()*TAU;
    for(let k=0;k<path.length;k++){const w=unit(sub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)]));
      const u=unit(cross(Math.abs(w[1])<.94?[0,1,0]:[1,0,0],w)),v=cross(w,u);
      for(let j=0;j<n;j++){const a=phase+j*TAU/n,rr=radii[k]*(1+rough*(r()-.5));p.push(add(path[k],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));}}
    for(let k=0;k<path.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;f.push([a,b,c],[a,c,d]);}
    const start=p.length,end=start+1,last=(path.length-1)*n;p.push(path[0],path[path.length-1]);
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([start,k,j],[end,last+j,last+k]);}mesh(piece,p,f);
  }
  // Une feuille bombée fermée, à pointe et épaules inégales. La nervure
  // est le pli central, pas une carte ni une sphère de feuillage.
  function feuille(piece,c,d,L,W,r,mode){const w=unit(d),u=unit(cross(Math.abs(w[1])<.94?[0,1,0]:[1,0,0],w));
    const a=(r()-.5)*2.1, v=cross(w,u), side=add(mul(u,Math.cos(a)),mul(v,Math.sin(a))), n=cross(w,side);
    const p=[add(c,mul(w,-.52*L)),add(c,add(mul(w,-.08*L),mul(side,.5*W))),add(c,add(mul(w,.55*L),mul(n,(r()-.34)*.21*L)))];
    if(mode!==1)p.push(add(c,add(mul(w,.02*L),mul(side,-.5*W))));
    else p[1]=add(p[1],mul(side,-.07*W));
    // Contour à trois pointes légèrement dissymétrique, bombé et non colinéaire.
    if(mode===1){p[0]=add(p[0],mul(side,-.63*W));p[2]=add(p[2],mul(side,-.28*W));}
    if(mode===2){
      // Quatre sommets non coplanaires : limbe plié, silhouette entière.
      p[1]=add(p[1],mul(n,L*.12));p[3]=add(p[3],mul(n,-L*.035));
      let f=[[0,1,2],[0,2,3],[0,3,1],[1,3,2]];
      if(dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),sub(p[3],p[0]))>0)f=f.map(t=>[t[0],t[2],t[1]]);
      mesh(piece,p,f);return;
    }
    const m=p.length,centre=mul(p.reduce(add,[0,0,0]),1/m);
    p.push(add(centre,mul(n,L*(.055+.04*r()))),add(centre,mul(n,-L*.022)));
    const f=[];for(let i=0;i<m;i++){const j=(i+1)%m;f.push([m,j,i],[m+1,i,j]);}
    // Le contour base -> épaule -> pointe est horaire vu depuis n.
    mesh(piece,p,f);
  }
  const point=(path,t)=>{const s=t*(path.length-1),i=Math.min(path.length-2,Math.floor(s));return mix(path[i],path[i+1],s-i);};
  B.poste[NOM]={placement:{recul:[0,0],pas:7,souplesse:.24,rayon:Math.hypot(3.5,5),raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne',vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[],map=Object.create(null),tir=(a,b)=>rng(g^Math.imul(a,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      const bois=[[.050,.036,.026],[.028,.020,.013],[.087,.064,.041],[.16,.104,.057]];
      function piece(k,mat,couleur){if(!map[k]){map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(map[k]);}return map[k];}
      const ec=(i)=>piece('ecorce-'+i,26,bois[i]);
      const fl=(i)=>piece('feuille-'+i,27,palettes[saison][i]);
      chemins.forEach((original,i)=>{const r=tir(1,i),path=original.map((p,k)=>k===0?p.slice():degager(add(p,[(r()-.5)*.24,(r()-.5)*.18,(r()-.5)*.25])));
        const courbe=loin?path:[path[0],add(mix(path[0],path[1],.46),[(r()-.5)*.24,-.12,.08*Math.sign(path[0][2])]),path[1],path[2],path[3]];
        tube(ec(i%3),courbe,loin?[.195,.145,.080,.021]:[.195,.174,.145,.080,.021],loin?4:7,r,loin?.09:.32);
        for(let j=0;j<3;j++){const q=tir(2,i*3+j),t=.24+.29*j,base=point(path,t),sgn=(i+j)%2?1:-1;
          const bout=degager(add(base,[sgn*(.64+.59*q()),.41+.34*q(),-Math.sign(base[2])*(.30+.52*q()+.38*(j===2))]));
          const coude=degager(add(mix(base,bout,.56),[(q()-.5)*.27,.14,(q()-.5)*.24]));
          tube(ec((i+j)%3),loin?[base,bout]:[base,coude,bout],loin?[.065,.017]:[.073-.012*j,.042,.012],loin?3:5,q,.21);
          for(let k=0;k<2;k++){const f=tir(3,i*6+j*2+k),ancre=k?bout:coude;
            const extremite=degager(add(ancre,[(k?sgn:-sgn)*(.25+.47*f()),.05+.31*f(),(k?-1:1)*(.18+.43*f())]));
            if(!loin)tube(ec((i+j+1)%3),[ancre,extremite],[.017,.0045],3,f,.20);
            // Bois cassé ponctuel, petit bout pâle, jamais des tronçons réguliers.
            if(!loin&&k===1&&(i+j)%4===0){const fin=interieur(add(ancre,[.08*sgn,-.18,.13]));tube(ec(3),[ancre,fin],[.025,.012],3,f,.35);}
            const nombre=saison==='hiver'?(loin?0:2):loin?2:saison==='printemps'?21:25;
            const phase=f()*TAU, teinteBouquet=f(), hauteur=(extremite[1]-5)/4;
            if(!loin&&k===1){const rameau=degager(add(extremite,[.24*Math.cos(phase),.10,.25*Math.sin(phase)]));tube(ec((i+j)%3),[extremite,rameau],[.008,.0025],3,f,.19);}
            for(let l=0;l<nombre;l++){const a=phase+l*2.39996323+(f()-.5)*.7;
              const radius=(.08+.66*Math.sqrt((l+.45)/nombre))*(loin?.95:1);
              const outward=[Math.cos(a),.30*(f()-.55),Math.sin(a)];
              let c=degager(add(extremite,[radius*outward[0]+vent*.075,(f()-.5)*.62,radius*outward[2]]));
              const L=(loin?.62+.30*f():.19+.23*f())*(saison==='printemps'?.81:saison==='hiver'?.70:1),W=L*(.50+.33*f());
              const margin=(loin?.80:.63)*L+.05; c=[clamp(c[0],-3.5+margin,3.5-margin),clamp(c[1],5+margin,9-margin),clamp(c[2],-5+margin,5-margin)];
              if(ouverture(c))continue;
              const u=clamp(.65*f()+.23*teinteBouquet+.22*hauteur-.07,0,1),teinte=saison==='hiver'?4:u<.22?0:u<.49?1:u<.73?2:u<.93?3:4;
              feuille(fl(teinte),c,add(outward,[vent*.12,(f()-.5)*.8,0]),L,W,f,loin?1:l%6===0?0:2);
            }
          }
        }
      });
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
