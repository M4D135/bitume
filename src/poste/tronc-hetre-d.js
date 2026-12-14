(function(B){'use strict';B.poste=B.poste||{};
  // Hêtre de futaie : écorce fine, rides de croissance et anciennes insertions.
  // Le nord local est -z ; le sommet est une section de raccord, pas une souche.
  const NOM='tronc-hetre-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const gauss=x=>Math.exp(-x*x), angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 549;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  B.poste[NOM]={placement:{recul:[1.7,6],pas:7,souplesse:0,rayon:.43,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, r=rng(seed(o.graine));
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const phase=r()*TAU, phase2=r()*TAU, pieces=[], registre=Object.create(null);
    function piece(k,mat,couleur){if(!registre[k]){registre[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur,groupe:NOM};pieces.push(registre[k]);}return registre[k];}
    const peau=piece('ecorce',26,[.155,.145,.128]);
    const rides=Array.from({length:7},(_,i)=>({a:phase+i*2.399+r()*.4,y:.58+i*.59+(r()-.5)*.24,w:.62+r()*.63,h:.025+r()*.025,d:.008+r()*.009}));
    const yeux=Array.from({length:4},(_,i)=>({a:phase2+i*2.399,y:1.04+i*1.03+(r()-.5)*.27,w:.25+r()*.14,h:.037+r()*.023}));
    const cx=y=>.023*Math.sin(y*.55+phase)-.023*Math.sin(phase)+.008*y;
    const cz=y=>.023*Math.sin(y*.75+phase2)-.023*Math.sin(phase2)-.004*y;
    function rayon(a,y){
      const pied=Math.exp(-y*5.2), f=Math.cos(a*5+phase+.3*y), g=Math.cos(a*3+phase2-.14*y);
      let rad=.275-.035*y/5+.0091+.007*g+.004*f+.0018*Math.sin(a*13+y*3+phase);
      rad+=pied*(.035+.055*Math.pow(Math.max(0,f),2)+.018*g);
      rad+=.0023*Math.sin(a*8+y*11+phase2)*Math.sin(y*5.3+a*2);
      for(const q of rides){const u=angle(a-q.a),v=(y-q.y-.035*Math.sin(u*4)-.025*u)/q.h;
        rad+=q.d*gauss(u/q.w)*(gauss(v)-.7*gauss(v+1.5));}
      for(const q of yeux){const u=angle(a-q.a)/q.w,v=(y-q.y)/q.h,t=Math.hypot(u,v);
        rad+=.011*gauss((t-1.05)*3.1)-.007*gauss(t*1.3);}
      return rad;
    }
    function surface(a,y){const rad=rayon(a,y);return [cx(y)+rad*Math.cos(a),y,cz(y)+rad*Math.sin(a)];}
    const n=loin?12:24;
    // Les plis sont échantillonnés près de leur crête, pas seulement sur une grille régulière.
    let ys=loin?[0,.16,.38,.72,1.3,1.95,2.65,3.35,4.15,5]:[0,.045,.1,.19,.3,.44,.62,.85,1.12,1.45,1.8,2.15,2.5,2.85,3.2,3.55,3.9,4.25,4.6,4.83,5];
    if(!loin)ys=ys.concat(rides.flatMap(q=>[q.y-q.h*1.55,q.y])).sort((a,b)=>a-b).filter((y,i,a)=>i===0||y-a[i-1]>.005);
    const rings=ys.map(y=>Array.from({length:n},(_,i)=>surface(i*TAU/n,y)));
    const ns=rings.map(row=>row.map(()=>[0,0,0]));
    const faces=[];
    function face(k,i,l,j,m,h){const a=rings[k][i],b=rings[l][j],c=rings[m][h],v=cross(sub(b,a),sub(c,a));
      faces.push([[k,i],[l,j],[m,h]]);for(const [u,w] of [[k,i],[l,j],[m,h]])ns[u][w]=add(ns[u][w],v);}
    for(let k=0;k<ys.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;face(k,i,k+1,i,k+1,j);face(k,i,k+1,j,k,j);}
    for(let k=0;k<ys.length;k++)for(let i=0;i<n;i++)ns[k][i]=unit(ns[k][i]);
    for(const f of faces)peau.tri.push([...f.map(([k,i])=>rings[k][i]),...f.map(([k,i])=>ns[k][i])]);
    for(let i=0;i<n;i++){const j=(i+1)%n,top=ys.length-1,up=[0,1,0],down=[0,-1,0];
      peau.tri.push([[cx(0),0,cz(0)],rings[0][i],rings[0][j],down,down,down]);
      peau.tri.push([[cx(5),5,cz(5)],rings[top][j],rings[top][i],up,up,up]);}
    // Position et normale sur la triangulation réellement utilisée, y compris au LOD.
    function ancrage(a,y,d){a=(a%TAU+TAU)%TAU;y=clamp(y,.002,4.998);
      const x=a*n/TAU,i=Math.floor(x),j=(i+1)%n,u=x-i;
      let k=0;while(k<ys.length-2&&ys[k+1]<y)k++;const v=(y-ys[k])/(ys[k+1]-ys[k]);
      const interp=tab=>v>=u?add(add(mul(tab[k][i],1-v),mul(tab[k+1][i],v-u)),mul(tab[k+1][j],u)):
        add(add(mul(tab[k][i],1-u),mul(tab[k+1][j],v)),mul(tab[k][j],u-v));
      const p=interp(rings),norm=unit(interp(ns)),rad=[Math.cos(a),0,Math.sin(a)];return [add(p,mul(rad,d)),norm];}
    // Lentilles fermées très minces, aux bords irréguliers. Pas de cartes ni de texture.
    function tache(p,a,y,w,h,ep,nb,rot=0){const points=[],norms=[];const z=Math.max(.0014,ep*.35);
      for(let j=0;j<nb;j++){const t=TAU*j/nb,f=.77+.23*r(),u=Math.cos(t)*w*f,v=Math.sin(t)*h*f;
        const [p0,n0]=ancrage(a+u*Math.cos(rot)-v*Math.sin(rot)*3,y+u*Math.sin(rot)/3+v*Math.cos(rot),z);points.push(p0);norms.push(p.mat===27?unit(add(n0,[.4*(r()-.5),.75*(r()-.5),.4*(r()-.5)])):n0);}
      const [c,nc]=ancrage(a,y,z+ep),[b,nn]=ancrage(a,y,-ep*.85);
      for(let i=0;i<nb;i++){const j=(i+1)%nb, a0=points[i],a1=points[j];
        const f=cross(sub(a1,c),sub(a0,c)),g=cross(sub(a0,b),sub(a1,b));
        const faceN=unit(f),backN=unit(g);
        const safe=(n,v)=>dot(n,v)>.12?n:v;
        p.tri.push([c,a1,a0,safe(nc,faceN),safe(norms[j],faceN),safe(norms[i],faceN)]);
        p.tri.push([b,a0,a1,safe(mul(nn,-1),backN),safe(mul(norms[i],-1),backN),safe(mul(norms[j],-1),backN)]);}
    }
    const sombre=piece('cicatrices',26,[.082,.071,.061]), clair=piece('cicatrisation',26,[.140,.125,.108]);
    for(const q of yeux){tache(sombre,q.a,q.y,q.w,q.h,.002,loin?5:9,-.12);
      if(!loin)tache(clair,q.a+.006,q.y+.005,q.w*.66,q.h*.35,.0045,7,-.12);}
    const pli=piece('plis',26,[.113,.104,.091]);
    for(const q of (loin?rides.filter((_,i)=>i%3===0):rides))tache(pli,q.a,q.y-.022,q.w*.86,.019,.0022,loin?5:7,.045);
    if(!loin){const lichen=piece('lichen-gris',18.125,[.184,.176,.153]), patine=piece('patine',26,[.136,.126,.112]);
      for(let i=0;i<12;i++){const a=phase+i*2.399+(r()-.5)*.6,y=.22+4.42*r();tache(i%3===0?lichen:patine,a,y,.07+.11*r(),.035+.075*r(),.0016,5,.3*(r()-.5));}}
    const vert=saison==='printemps'?[.058,.084,.026]:saison==='ete'?[.054,.064,.023]:saison==='hiver'?[.032,.046,.023]:[.042,.057,.022];
    const mousse=piece('mousse-nord',27,vert), mousseCl=piece('mousse-pointes',27,vert.map((x,i)=>x*(i===1?1.45:1.37)));
    const m=loin?5:30;
    if(!loin){const transition=piece('mousse-patine',27,vert.map((x,i)=>.5*x+.5*[.155,.145,.128][i]));
      for(let i=0;i<5;i++){const a=-Math.PI/2+(i-2)*.35,y=.075+.055*r();tache(transition,a,y,.31+.11*r(),y*.84,.002,8,.04*(r()-.5));}}
    for(let i=0;i<m;i++){const a=-Math.PI/2+(r()-.5)*1.95,y=.04+.25*Math.pow(r(),2.4);tache(i%3?mousse:mousseCl,a,y,.08+.12*r(),Math.min(y*.75,.020+.035*r()),.003+.003*r(),loin?4:5,.16*(r()-.5));}
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
