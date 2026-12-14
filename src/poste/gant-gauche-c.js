(function(B){'use strict';B.poste=B.poste||{};
  // Main gauche : prise verticale à neuf heures. Axe de jante parallèle à y,
  // x vers le nez, z vers le centre du volant. La jante n'est pas livrée.
  const NOM='gant-gauche-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const g=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rnd(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Interpolation C1 des profils ; les stations extrêmes restent exactes.
  function spline(rows,t){const p=Math.max(0,Math.min(1,t))*(rows.length-1),i=Math.min(rows.length-2,Math.floor(p)),s=p-i;
    const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(rows.length-1,i+2)];
    return b.map((v,j)=>.5*((2*v)+(-a[j]+c[j])*s+(2*a[j]-5*v+4*c[j]-d[j])*s*s+(-a[j]+3*v-3*c[j]+d[j])*s*s*s));}
  function mesh(piece,points,faces){const normals=points.map(()=>[0,0,0]);
    for(const f of faces){const a=points[f[0]],b=points[f[1]],c=points[f[2]],n=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const k=f[j],u=sub(points[f[(j+1)%3]],points[k]),v=sub(points[f[(j+2)%3]],points[k]);
        normals[k]=add(normals[k],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const ns=normals.map(unit);
    for(const f of faces){const a=points[f[0]],b=points[f[1]],c=points[f[2]],n=unit(cross(sub(b,a),sub(c,a)));
      piece.tri.push([...f.map(i=>points[i]),...f.map(i=>dot(ns[i],n)>1e-6?ns[i]:n)]);}}
  // Section elliptique dans un repère transporté le long du doigt. Les deux
  // bouchons restent fermés, même pour les coutures et les renforts.
  function sweep(piece,rows,steps,sides,axis,relief){const p=[],f=[],frames=[];
    for(let i=0;i<=steps;i++){const t=i/steps,q=spline(rows,t),c=q.slice(0,3);
      const w=unit(sub(spline(rows,Math.min(1,t+.0001)).slice(0,3),spline(rows,Math.max(0,t-.0001)).slice(0,3)));
      const u=unit(sub(axis,mul(w,dot(axis,w)))),v=cross(w,u);
      const at=a=>{const k=relief?relief(t,a):1;return add(c,add(mul(u,q[3]*Math.cos(a)*k),mul(v,q[4]*Math.sin(a)*k)));};
      frames.push({at,c,u,v,w});for(let j=0;j<sides;j++)p.push(at(j*TAU/sides));}
    for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=b+sides,d=a+sides;f.push([a,b,c],[a,c,d]);}
    const start=p.length,end=start+1;p.push(frames[0].c,frames[steps].c);
    for(let j=0;j<sides;j++){const k=(j+1)%sides;f.push([start,k,j],[end,steps*sides+j,steps*sides+k]);}
    mesh(piece,p,f);return frames;}
  function cord(piece,path,r,sides,axis){if(path.length<2)return;
    const rows=path.map((p,i)=>[...p,r*(i===0||i===path.length-1?.70:1),r*.78]);
    sweep(piece,rows,path.length-1,sides,axis);}
  function creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rnd(seed(o.graine)),phase=r()*TAU;
    const pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const dos=piece('dos-cuir',28,[.50,.36,.24]), doigts=piece('quatre-doigts',28,[.47,.33,.215]), pouce=piece('pouce',28,[.49,.35,.235]);
    const paume=piece('renfort-paume',28,[.37,.255,.16]), rouge=piece('bande-rouge',28,[.39,.035,.025]);
    const bord=piece('liseres-cuir',28,[.36,.24,.15]), fil=piece('fil-couture',29.125,[.62,.46,.31]);
    // Dos souple, métacarpiens modelés et fronces convergentes au poignet.
    const palm=[[-.0415,.020,-.0535,.0168,.0235],[-.0395,.026,-.051,.018,.025],[-.037,.033,-.049,.019,.027],[-.028,.051,-.041,.020,.030],[-.022,.071,-.033,.019,.030],[-.017,.087,-.027,.016,.026],[-.014,.098,-.024,.012,.020],[-.012,.104,-.022,.004,.008]];
    const fold=(t,a)=>{const back=Math.max(0,Math.cos(a));const f=t+.028*Math.sin(a*2+.6);const creases=(g(f,.14,.035)-.62*g(f,.20,.026)+.83*g(f,.27,.034)-.58*g(f,.33,.028)+.42*g(f,.40,.04));
      return 1+back*(.17*creases+.045*Math.sin(3*a+9*t+phase)*Math.sin(Math.PI*t))+.009*Math.sin(11*a+phase)*Math.sin(Math.PI*t)+.006*Math.sin(17*a+29*t+phase)*Math.sin(Math.PI*t);};
    const dorsal=sweep(dos,palm,loin?7:26,loin?10:24,[-1,0,0],fold);
    // Manchette : bande de cuir rouge en volume, légèrement recouvrante.
    sweep(rouge,[[-.044,.004,-.057,.016,.023],[-.0435,.009,-.056,.0175,.024],[-.0425,.015,-.055,.018,.025],[-.0408,.0225,-.0526,.0195,.0268]],loin?2:6,loin?10:22,[-1,0,0],(t,a)=>1+.018*Math.sin(3*a+4*t+phase));
    // Quatre doigts individuels, longueurs et fermeture non uniformes. Le rayon
    // intérieur de la prise est de 13 mm autour de l'axe de la jante.
    const fingerFrames=[];
    for(let k=0;k<4;k++){const y=.093-k*.0175,scale=[1,.98,.92,.82][k],end=[3.77,3.98,3.94,3.78][k];
      const rows=[];for(let j=0;j<=10;j++){const t=j/10,a=-.58+(end+.58)*t,rr=.013+.0085*scale+.00035*Math.sin(a*2+phase);
        const tip=j===10?.24:j===9?.78:1;
        rows.push([rr*Math.sin(a),y-.0035*Math.sin(Math.PI*t)-.003*t,-rr*Math.cos(a),(.0107-.0008*t)*scale*tip,(.0085-.0007*t)*scale*tip]);}
      const crease=(t,a)=>{const ext=Math.max(0,-Math.sin(a));const f=g(t,.35,.032)-.72*g(t,.40,.024)+.84*g(t,.65,.034)-.62*g(t,.70,.025);
        return 1+(.15*ext+.025)*f+.012*Math.sin(5*a+11*t+k+phase)*Math.sin(Math.PI*t);};
      fingerFrames.push(sweep(doigts,rows,loin?7:22,loin?8:14,[0,1,0],crease));}
    // Pouce opposé : base large côté externe, articulation puis pulpe rabattue
    // sur les doigts à l'intérieur du volant, visible depuis le pilote.
    const thumb=[[-.022,.052,-.049,.009,.009],[-.029,.061,-.040,.015,.013],[-.036,.081,-.017,.011,.010],[-.034,.087,-.001,.010,.009],[-.027,.084,.013,.009,.009],[-.020,.079,.023,.007,.007],[-.016,.075,.025,.0025,.003]];
    const th=sweep(pouce,thumb,loin?7:20,loin?8:14,[0,1,0],(t,a)=>1+(.15*g(t,.53,.049)-.10*g(t,.59,.036)+.085*g(t,.65,.040))*Math.sin(a)**2+.010*Math.sin(7*a+17*t+phase)*Math.sin(Math.PI*t));
    // Renfort de paume, souple et plus sombre, sur le bord en contact.
    sweep(paume,[[.001,.034,-.037,.004,.007],[.004,.047,-.034,.005,.009],[.005,.064,-.032,.006,.010],[.004,.081,-.029,.005,.008],[.000,.094,-.025,.002,.004]],loin?4:12,loin?6:10,[0,0,1]);
    // Coutures courbes, incrustées dans le cuir. Le LOD conserve les deux lignes
    // de force et supprime les points individuels plutôt que la silhouette.
    function seam(frames,angle,from,to,stitches){const path=[];for(let i=from;i<=to;i++){
      const t=i/(frames.length-1),a=angle+.13*Math.sin(t*5+phase*.2);const f=frames[i],q=f.at(a);path.push(add(q,mul(unit(sub(q,f.c)),.00025)));}
      cord(bord,path,.00072,loin?3:4,[0,0,1]);
      if(!loin&&stitches)for(let i=1;i<path.length-1;i+=2){const a=path[i],b=mix(a,path[i+1],.57);const f=frames[from+i];const off=mul(unit(sub(a,f.c)),.00055);cord(fil,[add(a,off),add(b,off)],.00039,4,[0,0,1]);}}
    seam(dorsal,-.48,1,dorsal.length-2,true);
    seam(dorsal,.55,2,dorsal.length-3,true);
    seam(th,1.28,3,th.length-3,true);
    if(!loin){for(let k=0;k<4;k++){const f=fingerFrames[k];seam(f,-1.10,5,f.length-4,false);}
      // Court bourrelet au bord du poignet, interrompu côté paume.
      const f=dorsal[1],p=[];for(let i=0;i<=12;i++){const q=f.at(-1.4+2.8*i/12);p.push(add(q,mul(unit(sub(q,f.c)),.0006)));}cord(fil,p,.00055,5,[0,1,0]);}
    // Le niveau 1 garde les coutures principales, sans pièce vide.
    const sommets=new Set();let bas=Infinity;
    for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){sommets.add(t[i]);bas=Math.min(bas,t[i][1]);}
    for(const p of sommets)p[1]-=bas;
    return pieces.filter(p=>p.tri.length);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.16,souplesse:0,rayon:.115,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
