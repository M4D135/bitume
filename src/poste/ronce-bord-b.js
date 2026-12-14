(function(B){'use strict';B.poste=B.poste||{};
  // Rubus fruticosus : cannes sarmenteuses, folioles dentées, drupéoles.
  const NOM='ronce-bord-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 371;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const tons={
    printemps:[[.034,.073,.018],[.071,.133,.029],[.125,.206,.047],[.22,.30,.064]],
    ete:[[.020,.046,.010],[.036,.078,.016],[.071,.122,.025],[.115,.162,.036]],
    automne:[[.029,.044,.010],[.073,.092,.019],[.155,.111,.025],[.224,.103,.033]],
    hiver:[[.034,.038,.010],[.061,.054,.016],[.105,.056,.021],[.160,.074,.026]]
  };
  // Maillage fermé orienté par volume signé. Les normales sont moyennées
  // par angle de coin, avec pli de bord volontaire sur les limbes minces.
  function mesh(piece,p,f,pli=0){
    let vol=0;const origine=p[0];
    for(const [a,b,c] of f)vol+=dot(sub(p[a],origine),cross(sub(p[b],origine),sub(p[c],origine)));
    if(vol<0)f=f.map(([a,b,c])=>[a,c,b]);
    const n=p.map(()=>[0,0,0]), m=p.map(()=>[0,0,0]);
    const faces=f.map((t,i)=>{const a=p[t[0]],b=p[t[1]],c=p[t[2]],d=unit(cross(sub(b,a),sub(c,a)));
      const somme=pli&&i>=pli?m:n;
      for(let j=0;j<3;j++){const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);
        somme[k]=add(somme[k],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
      return d;});
    for(let i=0;i<f.length;i++){const t=f[i],d=faces[i],somme=pli&&i>=pli?m:n;
      const normales=t.map(k=>{const v=somme[k],l=Math.hypot(...v);if(l<1e-12)return d.slice();const q=mul(v,1/l);return dot(q,d)>1e-6?q:d.slice();});
      piece.tri.push([...t.map(k=>p[k]),...normales]);}
  }
  function frame(d){const u=unit(cross(d,Math.abs(d[1])<.93?[0,1,0]:[1,0,0]));return [u,cross(d,u)];}
  function tube(piece,pts,rs,n,fix){const p=[],f=[];
    for(let i=0;i<pts.length;i++){
      const w=i===0&&fix?[0,1,0]:unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)]));
      const u=fix?unit(cross(w,fix)):frame(w)[0],v=cross(w,u);
      for(let j=0;j<n;j++){const a=j*TAU/n;p.push(add(pts[i],add(mul(u,rs[i]*Math.cos(a)),mul(v,rs[i]*Math.sin(a)))));}
    }
    for(let i=0;i<pts.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const end=(pts.length-1)*n;
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[end,end+j,end+j+1]);
    mesh(piece,p,f);
  }
  function epine(piece,a,d,out,r){const v=unit(cross(d,out)),p=[add(a,mul(v,r)),add(a,mul(v,-r)),add(a,mul(d,r*2.7)),add(a,add(mul(out,r*4.2),mul(d,-r*1.9)))];mesh(piece,p,[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);}
  // Une foliole véritable : contour crénelé, pointe effilée, nervure bombée,
  // deux faces fermées, légèrement vrillées. Le LOD garde les trois folioles.
  function limbe(piece,a,d,l,w,roulis,loin,asym){
    d=unit(d);const [u0,v0]=frame(d),u=add(mul(u0,-Math.cos(roulis)),mul(v0,-Math.sin(roulis))),v=cross(d,u);
    const point=(t,s,h)=>add(a,add(mul(d,l*t),add(mul(u,w*s),mul(v,l*h))));
    const p=[point(0,0,0)];
    const bord=loin?[[.44,.5,.006]]:[[.22,.37,.007],[.38,.49,-.008],[.47,.36,.006],[.70,.47,-.008]];
    for(const [t,s,h] of bord)p.push(point(t,s*(1+asym),h));
    p.push(point(1,0,-.045));
    for(let i=bord.length-1;i>=0;i--){const [t,s,h]=bord[i];p.push(point(t+(loin?0:.026*asym),-s*(1-asym),h-.022*asym));}
    const n=p.length; // 20 ou 8 triangles, pli fin à la marge.
    p.push(point(.46,.018,.062),point(.46,.018,.042));
    const f=[];for(let i=0;i<n;i++)f.push([n,i,(i+1)%n]);for(let i=0;i<n;i++)f.push([n+1,(i+1)%n,i]);
    mesh(piece,p,f,n);
  }
  function boule(piece,c,r){const p=[[r,0,0],[-r,0,0],[0,r,0],[0,-r,0],[0,0,r],[0,0,-r]].map(v=>add(c,v));
    mesh(piece,p,[[2,0,4],[2,4,1],[2,1,5],[2,5,0],[3,4,0],[3,1,4],[3,5,1],[3,0,5]]);}
  B.poste[NOM]={placement:{recul:[.45,2.1],pas:1.55,souplesse:.52,rayon:1.0,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const saison=Object.hasOwn(tons,o.saison)?o.saison:'automne',vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[],map=Object.create(null),palette={cannes:[26,[.083,.048,.025]],jeunes:[7,[.075,.086,.029]],epines:[26,[.148,.088,.045]],
        mure:[17,[.018,.009,.021]],mureClaire:[17,[.036,.017,.041]],rouge:[17,[.23,.035,.025]],petale:[27,[.66,.47,.48]],coeur:[27,[.36,.25,.055]]};
      tons[saison].forEach((c,i)=>palette['feuille'+i]=[27,c]);
      const piece=k=>{if(!map[k]){const [mat,couleur]=palette[k];map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(map[k]);}return map[k];};
      const R=(a,b)=>rng(g^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      const angles=[.18,1.30,2.83,3.54,4.87,5.55],hauts=[.37,.60,.29,.45,.65,.27],portees=[.52,.60,.49,.42,.54,.67];
      for(let i=0;i<6;i++){
        const r=R(0,i),az=angles[i]+.37*(r()-.5),d=[Math.cos(az),0,Math.sin(az)],s=[-d[2],0,d[0]];
        const h=hauts[i]*(.85+.28*r()),l=portees[i]*(.86+.25*r()),rad=.0048+.0045*r(),ond=.08*(r()-.5);
        const racine=[.28*(r()-.5),0,.33*(r()-.5)];
        const courbe=t=>add(racine,add(mul(d,l*Math.pow(t,1.06)),add(mul(s,ond*Math.sin(t*5)+(.035+.045*(i%3))*t*t),[.095*vent*t*t,h*Math.sin(Math.PI*.94*t)+.036*t,.04*vent*t*t])));
        const tangent=t=>unit(sub(courbe(Math.min(1,t+.009)),courbe(Math.max(0,t-.009))));
        const canne=piece(i===1||i===4?'jeunes':'cannes'),steps=loin?2:6,pts=[],rs=[];
        for(let j=0;j<=steps;j++){const t=j/steps;pts.push(courbe(t));rs.push(rad*(1-.80*t));}
        tube(canne,pts,rs,loin?3:5,s);
        for(let j=0;j<(loin?(i%2===0?1:0):5);j++){
          const q=R(1+i,j),t=loin?.48:.16+j*.166+.07*q(),w=tangent(t),[u,v]=frame(w),a=q()*TAU;
          const dehors=add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),rr=rad*(1-.8*t);
          epine(piece('epines'),add(courbe(t),mul(dehors,rr*.83)),w,dehors,rr*.80);
        }
        // Groupes trifoliés alternés ; la répartition des couleurs suit les
        // jeunes pousses et l'insolation, pas une répétition angulaire exacte.
        for(let j=0;j<5;j++){
          const q=R(10+i,j),t=.19+j*.185+.075*(q()-.5),p=courbe(t),sgn=(i+j)%2?1:-1;
          const ray=unit(add(mul(s,sgn*(.68+.38*q())),add(mul(d,.23+.43*q()),[0,-.18+.59*q(),0])));
          const centre=add(p,mul(ray,.032+.062*q()));
          const teinte=Math.min(3,Math.floor(q()*3.25+(i===2?.35:0)));
          const garder=(j!==0||i===0||i===2||i===5)&&(!loin||j===1||(j===3&&i!==2&&i!==5))&&(saison!=='hiver'||(j===1&&i%2===0));
          if(garder){
            if(!loin)tube(canne,[p,centre],[.0023,.0012],3);
            else {const w=unit(sub(centre,p)),[u,v]=frame(w),r=.0021,ps=[centre];for(let j=0;j<3;j++){const a=j*TAU/3;ps.push(add(p,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}mesh(canne,ps,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);}
            for(let k=0;k<3;k++){
              const side=k===0?0:k===1?1:-1,lat=[-ray[2],0,ray[0]];
              const v=unit(add(mul(ray,k===0?1:.53+.15*q()),add(mul(lat,side*(.70+.20*q())),[0,(q()-.5)*1.48,0])));
              const len=(.125+.067*q())*(k===0?1:.63+.20*q()),large=len*(.58+.18*q());
              const tilt=(q()-.5)*2.65,asym=(q()-.5)*.23;
              limbe(piece('feuille'+Math.min(3,teinte+(k===2&&q()>.76?1:0))),centre,v,len,large,tilt,loin,asym);
            }
          }
        }
        // Quelques grappes décentrées, petites et non sphériques. Les mûres
        // rougissent en été ; en automne, quelques fruits tardifs subsistent.
        if(i===1||i===3||i===4){const q=R(30,i),p=courbe(.91),c=add(p,add(mul(s,(i===3?-1:1)*(loin?.006:.040)),[0,loin?-.006:-.024,0]));
          if(saison==='ete'||saison==='automne'){
            if(!loin)tube(canne,[p,c],[.0016,.001],3);
            const nom=saison==='ete'&&i!==4||saison==='automne'&&i===3?'rouge':'mure';
            if(loin){boule(piece(nom),c,.012);}else{
              for(let k=0;k<7;k++){const a=k*2.39996323+q()*.25,y=(k/6-.5)*.018,rr=.0065*(.84+.24*q());
                const pos=add(c,[Math.cos(a)*.008,y,Math.sin(a)*.008]);boule(piece(nom==='mure'&&k%3===0?'mureClaire':nom),pos,rr);}
            }
          }else if(saison==='printemps'){
            if(loin){boule(piece('petale'),c,.015);}else{for(let k=0;k<5;k++){const a=k*TAU/5+.13*q(),v=[Math.cos(a),.22,Math.sin(a)];limbe(piece('petale'),c,v,.019,.016,0,true,.08);}
              boule(piece('coeur'),add(c,[0,.004,0]),.005);}
          }
        }
      }
      // Largeur nominale 1,40 m, profondeur bornée à 1,35 m ; on garde
      // la base à y=0 et on transforme aussi les normales (inverse transposée).
      let min=Infinity,max=-Infinity,xmin=Infinity,xmax=-Infinity;
      for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++){min=Math.min(min,t[k][2]);max=Math.max(max,t[k][2]);xmin=Math.min(xmin,t[k][0]);xmax=Math.max(xmax,t[k][0]);}
      const sc=1.4/(max-min),sx=Math.min(sc,1.35/(xmax-xmin)),cz=(min+max)/2,cx=(xmin+xmax)/2;
      const vus=new Set();for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++){
        const v=t[k];if(!vus.has(v)){vus.add(v);v[0]=(v[0]-cx)*sx;v[2]=(v[2]-cz)*sc;}
        t[k+3]=unit([t[k+3][0]/sx,t[k+3][1],t[k+3][2]/sc]);
      }
      // Le redimensionnement anisotrope peut rabattre une normale de pli.
      for(const p of pieces)for(const t of p.tri){const f=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
        for(let k=3;k<6;k++)if(dot(f,t[k])<=1e-6)t[k]=f.slice();}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
