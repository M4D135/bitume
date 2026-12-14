(function(B){'use strict';B.poste=B.poste||{};
  const NOM='racines-pied-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 457;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Un volume fermé par composante. Normales pondérées par angle, replis
  // et coupes enterrées isolés pour ne pas aplatir les crêtes d'écorce.
  function mesh(piece,p,f){
    const origin=p[0];let vol=0;
    for(const [a,b,c] of f)vol+=dot(sub(p[a],origin),cross(sub(p[b],origin),sub(p[c],origin)));
    if(vol<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));fn.push(face);
      if(t[3])continue;
      for(let j=0;j<3;j++){const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),v=sub(p[t[(j+2)%3]],p[a]);
        n[a]=add(n[a],mul(face,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=n.map(v=>Math.hypot(...v)>1e-12?unit(v):null);
    f.forEach((t,i)=>{const face=fn[i], ns=t.slice(0,3).map(j=>!t[3]&&smooth[j]&&dot(smooth[j],face)>.015?smooth[j]:face);
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],...ns]);});
  }
  function sweep(piece,path,shape,rings,sides,phase){
    const p=[],f=[];
    for(let i=0;i<rings;i++){
      const t=i/(rings-1),c=path(t),d=unit(sub(path(Math.min(1,t+.002)),path(Math.max(0,t-.002))));
      const side=[-d[2],0,d[0]], [w,h]=shape(t);
      for(let j=0;j<sides;j++){
        const a=TAU*j/sides, relief=1+.20*Math.sin(5*a+phase+.7*t)+.075*Math.sin(9*a-2*t+phase);
        const lateral=w*Math.cos(a)*(1+.10*Math.sin(3*a+phase+5*t));
        const y=Math.max(0,h*(.42+.58*Math.sin(a))*relief);
        p.push([c[0]+side[0]*lateral,y,c[2]+side[2]*lateral]);
      }
    }
    for(let i=0;i<rings-1;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=(i+1)*sides+j,k=(j+1)%sides,c=(i+1)*sides+k,d=i*sides+k;
      f.push([a,b,c],[a,c,d]);}
    for(const end of [0,1]){const r=end?(rings-1)*sides:0,c=path(end),k=p.length;
      p.push([c[0],shape(end)[1]*.27,c[2]]);
      for(let j=0;j<sides;j++){const a=r+j,b=r+(j+1)%sides;f.push(end?[k,b,a,1]:[k,a,b,1]);}}
    mesh(piece,p,f);
  }
  // Petit collet bosselé, caché en grande partie par le tronc du jeu.
  function collar(piece,phase,far){
    const n=far?6:10, rings=far?2:3,p=[],f=[];
    for(let i=0;i<rings;i++){const t=i/(rings-1);
      for(let j=0;j<n;j++){const a=TAU*j/n,rr=(.215-.115*t)*(1+.12*Math.sin(3*a+phase)+.055*Math.cos(5*a-phase));
        p.push([rr*Math.cos(a)+.025*t,t*(.167+.019*Math.cos(2*a+phase)),rr*Math.sin(a)-.014*t]);}}
    for(let i=0;i<rings-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;f.push([a,d,c],[a,c,b]);}
    let k=p.length;p.push([0,0,0],[.025,.190,-.014]);
    for(let j=0;j<n;j++){const a=(rings-1)*n+j,b=(rings-1)*n+(j+1)%n;f.push([k,j,(j+1)%n,1],[k+1,b,a]);}
    mesh(piece,p,f);
  }
  // Feuille sèche pliée autour de la nervure, contour lobé et volume fin.
  function leaf(piece,x,z,a,len,w,fold,far){
    const outline=far?[[-.5,0],[0,-1],[.5,0],[.02,1]]:[[-.5,0],[-.34,-.53],[-.12,-1],[.24,-.56],[.5,0],[.23,.62],[-.11,.92],[-.31,.48]];
    const ca=Math.cos(a),sa=Math.sin(a),p=[],f=[];
    const pos=(u,v,y)=>[x+ca*u*len-sa*v*w,y,z+sa*u*len+ca*v*w];
    outline.forEach(([u,v],j)=>p.push(pos(u,v,.003+fold*(.25+.6*Math.abs(v))+.003*Math.sin(j*2.7+a))));
    const n=p.length;p.push(pos(-.045,0,.013+fold),pos(-.045,0,.001));
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([n,j,k],[n+1,k,j,1]);}
    mesh(piece,p,f);
  }
  const palettes={printemps:[[.102,.062,.032],[.158,.096,.041],[.088,.074,.032]],ete:[[.137,.083,.037],[.226,.143,.055],[.101,.075,.025]],automne:[[.17,.085,.029],[.25,.13,.033],[.108,.048,.021]],hiver:[[.105,.075,.047],[.158,.109,.064],[.077,.054,.032]]};
  B.poste[NOM]={placement:{recul:[.8,5],pas:2.1,souplesse:0,rayon:.8,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),far=o.niveau===1;
    const season=Object.hasOwn(palettes,o.saison)?o.saison:'automne',r=rng(g),phase=r()*TAU;
    const pieces=[],by=Object.create(null);
    function part(id,mat,color){if(!by[id]){by[id]={nom:'poste-'+NOM+'-'+id,tri:[],mat,couleur:color.slice(),groupe:NOM};pieces.push(by[id]);}return by[id];}
    const wood=[part('ecorce',26,[.050,.036,.026]),part('crevasses',26,[.039,.028,.020]),part('bois-terre',26,[.060,.043,.030])];
    const paths=[], angles=[0,.82,2.42,3.65,5.10], lengths=[.785,.51,.745,.57,.67];
    for(let i=0;i<5;i++){
      const a=phase+angles[i]+.23*(r()-.5),l=lengths[i]-.035*r(),bend=(r()-.5)*1.1,wiggle=(r()-.5)*.21;
      const w=(.066+.052*r())*(i===0?1.18:i===1?.76:1),h=.118+.055*r(),inner=.075+.035*r(),ph=r()*TAU;
      const path=t=>{const rr=inner+(l-inner)*t,aa=a+bend*t+wiggle*Math.sin(t*7);return [rr*Math.cos(aa),0,rr*Math.sin(aa)];};
      const shape=t=>{const taper=Math.pow(1-t,1.16),kn=1+.18*Math.sin(9*t+ph)*Math.sin(Math.PI*t)+.06*Math.sin(21*t+ph)*Math.sin(Math.PI*t);return [(.003+w*taper)*kn*(1+.14*Math.exp(-Math.pow((t-.42)/.10,2))),.0017+h*Math.pow(1-t,1.42)*kn];};
      paths.push({path,shape,a,bend});sweep(wood[i%3],path,shape,far?4:11,far?5:12,ph);
    }
    for(let i=0;i<3;i++){
      const parent=paths[[0,2,4][i]],t0=.29+.18*r(),base=parent.path(t0),a=parent.a+parent.bend*t0+(i===1?-1:1)*(.49+.43*r());
      const l=.25+.11*r(),bend=(r()-.5)*.85,w=.030+.018*r(),h=.049+.030*r(),ph=r()*TAU;
      const path=t=>{const rr=l*t,aa=a+bend*t;let x=base[0]+rr*Math.cos(aa),z=base[2]+rr*Math.sin(aa);const s=Math.min(1,.765/Math.hypot(x,z));return [x*s,0,z*s];};
      const shape=t=>[.002+w*Math.pow(1-t,1.15),.0014+h*Math.pow(1-t,1.5)];
      sweep(wood[(i+1)%3],path,shape,far?3:6,far?4:8,ph);
    }
    collar(wood[0],phase,far);
    // Les feuilles se coincent dans les sillons latéraux et entre les racines.
    const leaves=palettes[season].map((c,i)=>part('litiere-'+i,27,c));
    for(let i=0;i<30;i++){
      const q=paths[i%5],t=.14+.72*Math.pow(r(),1.45),b=q.path(t),d=unit(sub(q.path(Math.min(1,t+.005)),q.path(Math.max(0,t-.005))));
      const s=i%2?1:-1,off=q.shape(t)[0]+.010+.043*r();
      let x=b[0]-s*d[2]*off,z=b[2]+s*d[0]*off;
      const m=Math.min(1,.735/Math.hypot(x,z));x*=m;z*=m;
      const a=r()*TAU,len=.045+.037*r(),w=len*(.20+.13*r()),fold=.003+.009*r();
      if(!far||i%5===0)leaf(leaves[i%3],x,z,a,len,w,fold,far);
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
