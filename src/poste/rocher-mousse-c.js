(function(B){'use strict';
  B.poste=B.poste||{};
  // Bloc de grès altéré, coupe enterrée à y=0. x avant, z droite, mètres.
  const NOM='rocher-mousse-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 470;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Pondération angulaire, indépendante de la diagonale. Aux lèvres rentrantes
  // une normale de face protège les rares plis dont la moyenne serait inversée.
  function mesh(piece,p,f,convexe=false){
    const acc=p.map(()=>[0,0,0]);
    const inverse=convexe&&f.reduce((s,[a,b,c])=>s+dot(p[a],cross(p[b],p[c])),0)<0;
    const fs=f.map(src=>{const t=src.slice();let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(inverse){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}
      n=unit(n);
      for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);acc[i]=add(acc[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}
      return {t,n};});
    const normals=acc.map(a=>Math.hypot(...a)>1e-14?unit(a):[0,1,0]);
    for(const {t,n} of fs)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>dot(normals[i],n)>.07?normals[i]:n)]);
    return normals;
  }
  // Anneaux ordonnés de la semelle vers la calotte. Le sens est cohérent
  // même dans une vraie fissure concave : pas de retournement radial naïf.
  function shell(n,k){const f=[],top=n*k,bottom=top+1;
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([bottom,i,j]);
      for(let r=0;r<k-1;r++){const a=r*n+i,b=r*n+j;f.push([a,a+n,b+n],[a,b+n,b]);}
      f.push([top,(k-1)*n+j,(k-1)*n+i]);}
    return f;
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const r=alea(s^0x9e3779b9), phase=r()*TAU, tour=.38*(r()-.5), pieces=[];
    const piece=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
    const roche=piece('gres',23,[.126,.115,.101]);
    const faille=piece('fissures',23,[.054,.045,.036]);
    const n=loin?12:40;
    // La section large au ras du sol suggère la moitié du bloc invisible.
    const profils=loin?[[.92,0],[1,.12],[.91,.34],[.69,.55],[.29,.625]]:
      [[.92,0],[1,.095],[.98,.20],[.93,.32],[.83,.43],[.70,.52],[.54,.575],[.35,.612],[.15,.632]];
    const k=profils.length,p=[];
    const gauss=(a,b,w)=>Math.exp(-Math.pow(Math.atan2(Math.sin(a-b),Math.cos(a-b))/w,2));
    for(let j=0;j<k;j++)for(let i=0;i<n;i++){
      const a=i*TAU/n,[ray,h]=profils[j],t=h/.66;
      const b=a+tour+.17*Math.sin(t*7+phase)+.065*Math.sin(a*3+phase+t*4);
      const c=Math.cos(b),z=Math.sin(b),ex=.68;
      const contour=1+.12*Math.sin(3*a+phase)+.065*Math.cos(5*a-phase)+.043*Math.sin(7*a+4*t)+.020*Math.sin(13*a-12*t+phase)+.023*Math.cos(9*a+18*t);
      const creux=(.052*gauss(a,0,.115)*Math.sin(Math.PI*t)*1.15+.032*gauss(a,TAU/4,.14)*Math.max(0,Math.sin((t-.18)*4)))*Math.min(1,t*5);
      const rad=ray*contour-creux;
      const y=j===0?0:h+Math.sin(Math.PI*t)*(.038*Math.sin(2*a+phase)+.025*Math.cos(5*a+2*t)+.016*Math.sin(11*a-6*t+phase)+.008*Math.cos(15*a+13*t))-.50*creux;
      p.push([.66*rad*Math.sign(c)*Math.pow(Math.abs(c),ex)-.115*t+.035*Math.sin(t*7),y,.46*rad*Math.sign(z)*Math.pow(Math.abs(z),ex)+.035*t]);
    }
    p.push([-.115+.035*Math.sin(7),.642,.035],[0,0,0]);
    const xmin=Math.min(...p.map(a=>a[0])),xmax=Math.max(...p.map(a=>a[0]));
    const xc=(xmin+xmax)/2,scale=1.4/(xmax-xmin);
    for(const v of p)v[0]=(v[0]-xc)*scale;
    const f=shell(n,k),normals=mesh(roche,p,f);
    // Sillons en V réellement enfoncés ; un fil sombre dans leur fond,
    // à peine émergent, et non une peinture épaisse à la surface du rocher.
    for(const i of [0,n/4])for(let j=i===0?1:Math.ceil(k/3);j<k-1;j++){
      const a=j*n+i,b=a+n;
      const largeur=(loin?.028:.038)*(.40+.60*Math.sin(Math.PI*(j-.3)/k));
      const q=[];
      for(const id of [a,b]){
        const row=Math.floor(id/n)*n,idx=id%n;
        for(const d of [-1,1])q.push(add(mix(p[id],p[row+(idx+d+n)%n],largeur),mul(normals[id],.0012)));
        q.push(add(p[id],mul(normals[id],-.0035)));
      }
      mesh(faille,q,[[0,1,2],[3,5,4],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]],true);
    }
    // Projection exacte sur les triangles supérieurs du bloc : les plaques
    // de mousse suivent les bosses, ne flottent pas et ne bouchent pas le pied.
    const surf=f.map(t=>t.map(i=>p[i])).filter(([a,b,c])=>cross(sub(b,a),sub(c,a))[1]>1e-10);
    function hauteur(x,z){let y=-Infinity;
      for(const [a,b,c] of surf){const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],d=ux*vz-uz*vx;
        const u=((x-a[0])*vz-(z-a[2])*vx)/d,v=(ux*(z-a[2])-uz*(x-a[0]))/d;
        if(u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9)y=Math.max(y,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));}
      return y;
    }
    function surface(x,z,cx,cz){let y=hauteur(x,z);for(let i=0;i<8&&!Number.isFinite(y);i++){x=.75*x+.25*cx;z=.75*z+.25*cz;y=hauteur(x,z);}return [x,Number.isFinite(y)?y:hauteur(cx,cz),z];}
    // Tapis issu des triangles réels du rocher, sans approximation de la surface.
    // La peau possède un envers et des flancs sur toutes les arêtes libres.
    const points=p.slice();
    const champ=([x,y,z])=>Math.min((y-.28)*5,1.08-Math.pow((x+.09)/.51,2)-Math.pow((z+.035)/.35,2)+.18*Math.sin(x*23+z*13+phase)+.15*Math.cos(z*29-x*17+phase));
    const scores=p.map(champ);
    function bord(tris){const m=new Map();for(const t of tris)for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],key=Math.min(a,b)+','+Math.max(a,b);if(m.has(key))m.delete(key);else m.set(key,[a,b]);}return m;}
    // Découpe de l'isovaleur sur les arêtes, partagée entre faces voisines :
    // contour arrondi et irrégulier plutôt que dents longues d'un triangle entier.
    function decouper(seuil){points.length=p.length;const cache=new Map(),lots=[[],[]];
      const coupe=(a,b)=>{const key=Math.min(a,b)+','+Math.max(a,b);if(!cache.has(key)){
        const t=Math.max(.002,Math.min(.998,(seuil-scores[a])/(scores[b]-scores[a])));
        cache.set(key,points.length);points.push(mix(p[a],p[b],t));}return cache.get(key);};
      for(const t of f){const [a,b,c]=t;if(cross(sub(p[b],p[a]),sub(p[c],p[a]))[1]<=1e-10)continue;
        const poly=[];for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],dedans=scores[a]>seuil;
          if(dedans)poly.push(a);if(dedans!==(scores[b]>seuil))poly.push(coupe(a,b));}
        if(poly.length<3)continue;
        const [x,y,z]=mul(t.map(i=>p[i]).reduce(add,[0,0,0]),1/3);
        const clair=!loin&&Math.sin(x*15+z*9+phase)+.65*Math.cos(z*19-x*8)> .65;
        for(let i=1;i<poly.length-1;i++)lots[clair?1:0].push([poly[0],poly[i],poly[i+1]]);
      }return lots;}
    const cout=lots=>lots.reduce((s,t)=>s+2*(t.length+bord(t).size),0);
    const limite=loin?128:1040;
    let seuil=-.12,lots=decouper(seuil);
    while(cout(lots)>limite){seuil+=.045;lots=decouper(seuil);}
    const tapis=lots.flat();
    const epaisseur=([x,y,z])=>.010+.003*Math.sin(53*x+31*z+phase)*Math.cos(29*x-47*z)+.002*Math.sin(73*z+17*x);
    function peau(mat,tris){const q=[],faces=[],coins=tris.map(()=>[]),incidents=new Map(),edges=new Map();
      // Une jonction par un seul sommet ne doit pas souder deux volumes.
      // Sépare les éventails de faces par leur voisin commun (arête partagée).
      tris.forEach((t,i)=>t.forEach((v,j)=>{if(!incidents.has(v))incidents.set(v,[]);incidents.get(v).push([i,j]);}));
      for(const [v,rest] of incidents){let fan=0;while(rest.length){const groupe=[rest.pop()],voisins=new Set();
        for(let i=0;i<groupe.length;i++){const [ti,j]=groupe[i],t=tris[ti];voisins.add(t[(j+1)%3]);voisins.add(t[(j+2)%3]);
          for(let k=rest.length-1;k>=0;k--){const [u,l]=rest[k],tt=tris[u];if(voisins.has(tt[(l+1)%3])||voisins.has(tt[(l+2)%3]))groupe.push(rest.splice(k,1)[0]);}}
        const id=q.length;q.push(add(points[v],[0,epaisseur(points[v]),0]),add(points[v],[0,-.007-fan*.00023,0]));fan++;
        for(const [ti,j] of groupe)coins[ti][j]=id;
      }}
      for(const [a,b,c] of coins){faces.push([a,b,c],[a+1,c+1,b+1]);
        for(const [u,v] of [[a,b],[b,c],[c,a]]){const key=Math.min(u,v)+','+Math.max(u,v);if(edges.has(key))edges.delete(key);else edges.set(key,[u,v]);}}
      for(const [a,b] of edges.values())faces.push([b,a,a+1],[b,a+1,b+1]);
      mesh(mat,q,faces);
    }
    // Micro-touffes irrégulières, volume fermé, enfoncées dans les plaques.
    function touffe(mat,x,z,rx,rz,h,N,base){
      const y=hauteur(x,z);if(!Number.isFinite(y)||y<.025)return;
      const q=[],a=r()*TAU;
      for(let i=0;i<N;i++){
        const b=a+i*TAU/N,pt=surface(x+rx*Math.cos(b),z+rz*Math.sin(b),x,z);
        pt[1]+=base+.003+.004*r();q.push(pt);
      }
      q.push([x+.12*rx*Math.cos(a),y+base+h,z+.12*rz*Math.sin(a)],[x,y+base-.012,z]);
      mesh(mat,q,shell(N,1));
    }
    const verts={printemps:[[.032,.053,.012],[.049,.074,.019],[.112,.135,.037]],ete:[[.038,.043,.012],[.055,.061,.018],[.115,.115,.035]],automne:[[.025,.038,.010],[.039,.054,.014],[.090,.104,.029]],hiver:[[.025,.033,.012],[.037,.044,.017],[.077,.083,.031]]}[saison];
    const mousse=verts.map((c,i)=>piece('mousse-'+i,27,c));
    peau(mousse[0],lots[0]);
    if(lots[1].length)peau(mousse[1],lots[1]);
    const nb=loin?8:Math.min(110,Math.floor((2600-roche.tri.length-faille.tri.length-mousse[0].tri.length-mousse[1].tri.length-144)/10));
    // Répartition stratifiée sur le tapis, micro-relief plus dense au LOD 0.
    for(let i=0;i<nb&&tapis.length;i++){
      const t=tapis[Math.floor((i+.3+.4*r())*tapis.length/nb)],a=points[t[0]],b=points[t[1]],c=points[t[2]];
      const u=.18+.48*r(),v=(1-u)*(.22+.56*r()),pt=add(a,add(mul(sub(b,a),u),mul(sub(c,a),v)));
      touffe(mousse[1+i%2],pt[0],pt[2],.008+.012*r(),.006+.010*r(),.008+.010*r(),loin?4:5,.006);
    }
    if(!loin){
      const patine=[piece('eclats-clairs',23,[.151,.139,.118]),piece('eclats-bruns',23,[.105,.093,.076])];
      // Grains bas irréguliers : les touches de teinte font partie de la géométrie.
      for(let i=0;i<18;i++){
        const a=i*2.39996323+.35*r(),rad=.76+.13*r(),x=.62*rad*Math.cos(a),z=.40*rad*Math.sin(a);
        touffe(patine[i%2],x,z,.017+.012*r(),.010+.011*r(),.001+.0015*r(),4,-.002);
      }
    }
    return pieces.filter(p=>p.tri.length);
  }
  B.poste[NOM]={placement:{recul:[.8,4.5],pas:8,souplesse:0,rayon:.83,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
