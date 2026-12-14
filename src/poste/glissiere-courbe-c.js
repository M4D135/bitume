(function(B){'use strict';
  B.poste=B.poste||{};
  // Arc de 4 m au rayon 25 m, côté route -z, progression +x.
  const R=25, NOM='glissiere-courbe-c';
  const palette={acier:[1.125,[.34,.29,.25]],recouvrement:[1.125,[.328,.280,.243]],
    poteaux:[1.125,[.245,.23,.21]],entretoises:[1.125,[.29,.265,.235]],
    rondelles:[1.125,[.235,.218,.195]],boulons:[1.125,[.37,.33,.29]],
    usure:[1.125,[.265,.235,.21]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 475;}
  function rnd(g){let s=seed(g);return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function arc(s,y,z){const a=s/R;return [(R-z)*Math.sin(a),y,R-(R-z)*Math.cos(a)];}
  // Orientation globale du volume (les plis du W sont concaves). Normales
  // pondérées par angle, séparées aux arêtes de tôle et aux faces de boulons.
  function mesh(piece,p,f){let volume=0;const o=p[0];
    for(const [a,b,c] of f)volume+=dot(sub(p[a],o),cross(sub(p[b],o),sub(p[c],o)));
    if(volume<0)f=f.map(([a,b,c])=>[a,c,b]);
    const adj=p.map(()=>[]), ns=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    f.forEach((face,i)=>face.forEach((v,j)=>{const a=sub(p[face[(j+1)%3]],p[v]),b=sub(p[face[(j+2)%3]],p[v]);adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    f.forEach((face,i)=>{const n=ns[i];const normals=face.map(v=>{const a=[0,0,0];for(const [j,w] of adj[v])if(dot(n,ns[j])>.45)for(let k=0;k<3;k++)a[k]+=ns[j][k]*w;return unit(a);});piece.tri.push([...face.map(v=>p[v]),...normals]);});
  }
  function sweep(piece,rings,caps){const n=rings[0].length,p=rings.flat(),f=[];
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const e=(rings.length-1)*n;
    for(const [a,b,c] of caps)f.push([a,c,b],[e+a,e+b,e+c]);
    mesh(piece,p,f);
  }
  const fan=n=>Array.from({length:n-2},(_,i)=>[0,i+1,i+2]);
  function box(piece,s,y,z,l,h,d,bevel){const a=l/2,b=d/2,k=Math.min(bevel,a*.45,b*.45);
    const q=k?[[ -a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]:[[-a,-b],[a,-b],[a,b],[-a,b]];
    sweep(piece,[y,y+h].map(v=>q.map(([x,w])=>arc(s+x,v,z+w))),fan(q.length));
  }
  function head(piece,s,y,z,r,h,n,angle,bevel){const rings=[];
    const profile=bevel?[[0,r],[h*.70,r],[h,r*.78]]:[[0,r],[h,r]];
    for(const [d,rr] of profile)rings.push(Array.from({length:n},(_,i)=>{const a=angle+i*2*Math.PI/n;return arc(s+rr*Math.cos(a),y+rr*Math.sin(a),z-d);}));
    sweep(piece,rings,fan(n));
  }
  // Profil de tôle double onde : lèvres rabattues, deux crêtes larges,
  // gorge centrale et dos à 4,5 mm. Les bosses s'éteignent aux raccords.
  const fin=[[-.155,-.024],[-.145,-.032],[-.130,-.038],[-.108,-.065],[-.080,-.092],[-.057,-.094],[-.035,-.068],[-.014,-.027],[0,-.018],[.014,-.027],[.035,-.068],[.057,-.094],[.080,-.092],[.108,-.065],[.130,-.038],[.145,-.032],[.155,-.024]];
  const loinProfil=[fin[0],fin[4],fin[6],fin[8],fin[10],fin[12],fin[16]];
  function rail(piece,y,s0,s1,offset,loin,phase){const profile=loin?loinProfil:fin,m=profile.length,caps=[],rings=[];
    const k=loin?0:1;
    for(let j=0;j<m-1;j++)caps.push([j,j+1,2*m-2+k-j],[j,2*m-2+k-j,2*m-1+k-j]);
    if(!loin)caps.push([m-1,m,m+1],[0,2*m,2*m+1]);
    const stations=s0< -1?(loin?[-2,-.10,.10]:[-2,-1.70,-1.35,-1,-.65,-.35,-.10,.10]):(loin?[-.10,.10,2]:[-.10,.10,.35,.65,1,1.35,1.70,2]);
    for(const s of stations){const t=(s-s0)/(s1-s0);
      const decalage=offset*Math.min(1,Math.max(0,(s+.38)/.28));
      const bosse=Math.sin(Math.PI*t)**2*Math.min(1,Math.max(0,(Math.abs(s)-.12)/.35))*(Math.sin(s*5+phase)*.0045+Math.sin(s*12+phase)*.002);
      const front=profile.map(([v,z])=>arc(s,y+v,z+decalage+bosse*(.5+.5*Math.cos(v*17+phase))));
      const back=profile.slice().reverse().map(([v,z])=>arc(s,y+v,z+decalage+.0045+bosse*(.5+.5*Math.cos(v*17+phase))));
      // Bourrelet du bord laminé : une vraie arête arrondie de 1,5 mm,
      // non une ligne peinte. Les deux lèvres gardent leur épaisseur.
      if(loin)rings.push(front.concat(back));
      else{
        const lip=(a,b,dy)=>a.map((v,k)=>(v+b[k])*.5+(k===1?dy:0));
        rings.push(front.concat([lip(front[m-1],back[0],.0015)],back,[lip(front[0],back[m-1],-.0015)]));
      }
    }sweep(piece,rings,caps);
    // Point exact sur les deux triangles du flanc (pas sur un arc idéal).
    return (s,v,d)=>{let i=0,j=0;
      while(i<stations.length-2&&s>stations[i+1])i++;
      while(j<m-2&&v>profile[j+1][0])j++;
      const t=(s-stations[i])/(stations[i+1]-stations[i]),u=(v-profile[j][0])/(profile[j+1][0]-profile[j][0]);
      const a=rings[i][j],b=rings[i][j+1],c=rings[i+1][j+1],e=rings[i+1][j];
      const p=a.map((x,k)=>u>=t?x*(1-u)+b[k]*(u-t)+c[k]*t:x*(1-t)+c[k]*u+e[k]*(t-u));
      p[0]-=d*Math.sin(s/R);p[2]+=d*Math.cos(s/R);return p;
    };
  }
  function marque(piece,surface,s,v,l,w){
    const p=[[s-l/2,v],[s-l*.12,v-w],[s+l/2,v+w*.2],[s+l*.16,v+w]].map(([x,y])=>surface(x,y,.0009));
    p.push(surface(s,v,-.0017),surface(s,v,.002));
    const f=[];for(let i=0;i<4;i++){const j=(i+1)%4;f.push([i,j,4],[j,i,5]);}mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[.45,.85],pas:4,souplesse:0,rayon:2.08,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rnd(o.graine),pieces=[],par={};
    const piece=k=>{if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];};
    const phase=r()*6.28318530718;
    for(const y of [.365,.73]){
      // Tôle amont par-dessus la tôle aval : le bord libre regarde +x.
      const amont=rail(piece('acier'),y,-2,.10,-.007,loin,phase+y);
      const aval=rail(piece('recouvrement'),y,-.10,2,0,loin,phase+1.3+y);
      if(!loin)for(const [sens,surface] of [[-1,amont],[1,aval]])for(let i=0;i<5;i++){
        const s=sens*(.26+(i+r()*.70)*.30),v=(i%2?1:-1)*(.071+r()*.011);
        marque(piece('usure'),surface,s,v,.035+r()*.055,.002+r()*.002);
      }
      if(!loin){for(const s of [-.060,.060])for(const v of [-.080,.080]){
        const p=amont(s,v,0),z=R-Math.hypot(p[0],R-p[2])+.002;
        head(piece('rondelles'),s,y+v,z,.017,.004,8,0,false);
        head(piece('boulons'),s,y+v,z-.004,.012,.007,6,r()*.5,true);
      }}else head(piece('boulons'),0,y,-.024,.016,.009,4,r()*.5,false);
      for(const s of [-1,1]){
        box(piece('entretoises'),s,y-.060,.075,.20,.12,.185,loin?0:.007);
        if(!loin){const p=(s<0?amont:aval)(s,0,0),z=R-Math.hypot(p[0],R-p[2])+.001;head(piece('rondelles'),s,y,z,.020,.004,8,0,false);head(piece('boulons'),s,y,z-.004,.013,.008,6,r()*.5,true);}
      }
    }
    // Profil H : deux semelles, une âme, pas constant de 2 m.
    for(const s of [-1,1]){
      box(piece('poteaux'),s,0,.165,.128,.84,.021,loin?0:.003);
      box(piece('poteaux'),s,0,.277,.128,.84,.021,loin?0:.003);
      box(piece('poteaux'),s,0,.221,.025,.84,.091,loin?0:.003);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
