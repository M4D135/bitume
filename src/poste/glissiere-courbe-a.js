(function(B){'use strict';B.poste=B.poste||{};
  // Arc de 4 m mesure sur l'axe de cintrage. Route a gauche (-z).
  const NOM='glissiere-courbe-a', R=25, L=.085;
  const profil0=[[-.155,.026],[-.148,.015],[-.135,.011],[-.116,-.014],[-.094,-.039],[-.075,-.047],[-.052,-.034],[-.023,-.003],[0,.014],[.023,-.003],[.052,-.034],[.075,-.047],[.094,-.039],[.116,-.014],[.135,.011],[.148,.015],[.155,.026]];
  const profil1=[profil0[0],profil0[2],profil0[5],profil0[8],profil0[11],profil0[14],profil0[16]];
  const couleur={haut:[.34,.29,.25],bas:[.317,.277,.244],haut2:[.327,.285,.253],bas2:[.305,.265,.235],poteaux:[.27,.248,.225],entretoises:[.235,.218,.204],rondelles:[.39,.355,.318],tetes:[.29,.274,.251],ecrous:[.25,.236,.214]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const clamp=x=>Math.max(0,Math.min(1,x));
  const doux=x=>{x=clamp(x);return x*x*(3-2*x);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function alea(g){return()=>{g=(g+0x6d2b79f5)>>>0;let t=Math.imul(g^(g>>>15),1|g);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function arc(s,y,z){const a=s/R;return[(R-z)*Math.sin(a),y,R-(R-z)*Math.cos(a)];}
  // Faces orientees explicitement : le profil W est concave, un test par
  // rapport au barycentre retournerait a tort les creux. Groupes de lissage
  // distincts pour les deux peaux, les chants et les bouchons.
  function mesh(piece,p,f){
    const sums=new Map(), normals=[];
    for(const [a,b,c,g] of f){const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));normals.push(n);
      if(g===undefined)continue;
      for(const [i,j,k] of [[a,b,c],[b,c,a],[c,a,b]]){const u=sub(p[j],p[i]),v=sub(p[k],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),key=i+':'+g;
        let t=sums.get(key);if(!t){t=[0,0,0];sums.set(key,t);}for(let d=0;d<3;d++)t[d]+=n[d]*w;
      }
    }
    for(let i=0;i<f.length;i++){const [a,b,c,g]=f[i],n=normals[i];
      const ns=[a,b,c].map(k=>{if(g===undefined)return n;const v=unit(sums.get(k+':'+g));return dot(v,n)>1e-6?v:n;});
      piece.tri.push([p[a],p[b],p[c],...ns]);
    }
  }
  function quad(f,a,b,c,d,g){f.push([a,b,c,g],[a,c,d,g]);}
  function lap(s,aval){return aval?.0045*doux((.36-s)/(.36-L)):-.0045*doux((s+.36)/(.36-L));}
  function dent(s,y,phase){const env=Math.max(0,1-s*s/4);return env*(.0028*Math.sin(2.4*s+phase)*Math.cos(14*y+.6*phase)+.0016*Math.sin(5.1*s-phase+11*y));}
  function baseZ(s,y,z,aval,phase){return z+lap(s,aval)+dent(s,y,phase);}
  function rail(piece,ys,aval,loin,phase){
    const pr=loin?profil1:profil0, m=pr.length, k=2*m;
    const stations=loin?(aval?[-L,1,2]:[-2,-1,L]):(aval?[-L,0,L,.36,.67,1,1.33,1.67,2]:[-2,-1.67,-1.33,-1,-.67,-.36,-L,0,L]);
    const p=[],f=[];
    for(const s of stations){for(const [y,z] of pr)p.push(arc(s,ys+y,baseZ(s,y,z,aval,phase)));
      for(let j=m-1;j>=0;j--){const [y,z]=pr[j];p.push(arc(s,ys+y,baseZ(s,y,z,aval,phase)+.0035));}}
    for(let i=0;i<stations.length-1;i++)for(let j=0;j<k;j++){const h=(j+1)%k,a=i*k+j,b=i*k+h;
      const g=loin?'pli'+j:j<m-1?'face':j===m-1?'haut':j<k-1?'dos':'bas';quad(f,a,b,b+k,a+k,g);}
    const e=(stations.length-1)*k;
    for(let j=0;j<m-1;j++){const a=j,b=j+1,c=k-2-j,d=k-1-j;
      quad(f,a,d,c,b);quad(f,e+a,e+b,e+c,e+d);}
    mesh(piece,p,f);
  }
  // Profil H ferme d'une seule piece ; triangulation des deux sections
  // concaves par oreilles, sans faces interieures entre ame et semelles.
  function section(poly){const ids=poly.map((_,i)=>i),f=[];
    const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    while(ids.length>3){let trouve=false;
      for(let i=0;i<ids.length;i++){const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];
        if(cr(poly[a],poly[b],poly[c])<=1e-12)continue;
        if(ids.some(j=>j!==a&&j!==b&&j!==c&&cr(poly[a],poly[b],poly[j])>=-1e-12&&cr(poly[b],poly[c],poly[j])>=-1e-12&&cr(poly[c],poly[a],poly[j])>=-1e-12))continue;
        f.push([a,b,c]);ids.splice(i,1);trouve=true;break;
      }if(!trouve)throw Error('section non triangulable');
    }f.push(ids);return f;
  }
  function extrusion(piece,s,z,poly,y0,y1){const p=[],f=[],m=poly.length;
    for(const y of [y0,y1])for(const [x,w] of poly)p.push(arc(s+x,y,z+w));
    for(let i=0;i<m;i++){const j=(i+1)%m;quad(f,i,i+m,j+m,j);}
    for(const [a,b,c] of section(poly))f.push([a,b,c],[a+m,c+m,b+m]);
    mesh(piece,p,f);
  }
  function poteau(piece,s){const a=.056,b=.056,t=.009,w=.005;
    extrusion(piece,s,.19,[[-a,-b],[a,-b],[a,-b+t],[w,-b+t],[w,b-t],[a,b-t],[a,b],[-a,b],[-a,b-t],[-w,b-t],[-w,-b+t],[-a,-b+t]],0,.908);
  }
  function entretoise(piece,s,y,z){extrusion(piece,s,0,[[-.044,z],[.044,z],[.044,.145],[-.044,.145]],y-.051,y+.051);}
  // Fixations en relief, axe radial. Les rondelles ont un chant lisse,
  // les têtes hexagonales des pans distincts et un petit chanfrein.
  function vis(piece,s,y,z,rings,n,phase,rond){const p=[],f=[];
    for(const [dz,r] of rings)for(let j=0;j<n;j++){const a=phase+2*Math.PI*j/n;p.push(arc(s+r*Math.cos(a),y+r*Math.sin(a),z+dz));}
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const h=(j+1)%n,a=i*n+j,b=i*n+h;quad(f,a,b,b+n,a+n,rond?'chant':'pan'+j);}
    const e=(rings.length-1)*n;
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[e,e+j,e+j+1]);mesh(piece,p,f);
  }
  function simple(piece,s,y,z){const r=.015,p=[arc(s-r,y-r,z+.008),arc(s+r,y-r,z+.008),arc(s,y+r,z+.008),arc(s,y,z-.020)];mesh(piece,p,[[0,1,2],[1,0,3],[2,1,3],[0,2,3]]);}
  B.poste[NOM]={placement:{recul:[.35,1.2],pas:4,souplesse:0,rayon:2.08,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(seed(o.graine));
    const pieces=[],p={};
    const piece=k=>{if(!p[k]){p[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat:k==='tetes'||k==='ecrous'?1.25:1.125,couleur:couleur[k].slice(),groupe:NOM};pieces.push(p[k]);}return p[k];};
    const phases=[r()*Math.PI*2,r()*Math.PI*2],ys=[.465,.805];
    for(let i=0;i<2;i++){const k=i?'haut':'bas';rail(piece(k),ys[i],false,loin,phases[i]);rail(piece(k+'2'),ys[i],true,loin,phases[i]);}
    for(const s of [-1,1]){poteau(piece('poteaux'),s);for(let i=0;i<2;i++)entretoise(piece('entretoises'),s,ys[i],baseZ(s,0,.014,s>0,phases[i])+.0045);}
    function boulon(s,y,railY,aval,z,phase,jonction){const front=baseZ(s,y-railY,z,aval,phase);
      if(loin){simple(piece('tetes'),s,y,front);return;}
      vis(piece('rondelles'),s,y,front,[[-.004,.016],[.003,.016]],jonction?8:6,0,true);
      vis(piece('tetes'),s,y,front,[[-.014,.0095],[-.010,.0125],[-.003,.0125]],6,.18,false);
      if(jonction)vis(piece('ecrous'),s,y,front,[[.012,.013],[.022,.013]],6,.18,false);
      else vis(piece('ecrous'),s,y,.246,[[-.001,.013],[.010,.013]],6,.18,false);
    }
    for(let i=0;i<2;i++){const y=ys[i],phase=phases[i];
      if(loin){boulon(-.045,y-.075,y,false,-.047,phase,true);boulon(.045,y+.075,y,false,-.047,phase,true);}
      else for(const s of [-.045,.045])for(const d of [-.075,.075])boulon(s,y+d,y,false,-.047,phase,true);
      for(const s of [-1,1])boulon(s,y,y,s>0,.014,phase,false);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
