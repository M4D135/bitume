(function(B){'use strict';B.poste=B.poste||{};
  const NOM='tranche-ile-d', TAU=2*Math.PI;
  const P={socle:[23,[.061,.050,.043]],schiste:[23,[.094,.093,.088]],ocre:[23,[.131,.102,.069]],
    gris:[23,[.108,.111,.105]],humus:[7,[.068,.047,.028]],terre:[7,[.073,.066,.034]],
    bronze:[1.125,[.260,.145,.076]],lisere:[1.25,[.49,.29,.135]],
    racines:[26,[.050,.036,.026]],fibres:[26,[.096,.064,.035]],
    eclats:[23,[.142,.133,.115]],poussiere:[23,[.093,.079,.062]],mousse:[27,[.038,.052,.016]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 609;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces orientées par construction. Normales pondérées par angle, avec plis
  // conservés aux strates et aux arêtes usinées, sans lisser entre objets.
  function mesh(p,V,F,seuil=.58){
    const adj=V.map(()=>[]), ns=F.map(f=>unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]]))));
    F.forEach((f,i)=>f.forEach((j,k)=>{const a=sub(V[f[(k+1)%3]],V[j]),b=sub(V[f[(k+2)%3]],V[j]);adj[j].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    F.forEach((f,i)=>{const n=ns[i];p.tri.push([...f.map(j=>V[j]),...f.map(j=>{
      const a=[0,0,0];for(const [k,w] of adj[j])if(dot(n,ns[k])>=seuil)for(let d=0;d<3;d++)a[d]+=ns[k][d]*w;
      return unit(a);
    })]);});
  }
  // Anneaux dans le plan yz, sens positif vu depuis +x. Bouchons en éventail
  // fermés; les sections aux deux extrémités sont strictement invariantes.
  function sweep(p,rings,seuil){
    const m=rings[0].length,V=rings.flat(),F=[];
    let area=0;for(let j=0;j<m;j++){const a=rings[0][j],b=rings[0][(j+1)%m];area+=a[1]*b[2]-a[2]*b[1];}
    if(area<0){for(const r of rings)r.reverse();V.splice(0,V.length,...rings.flat());}
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;
      if((i+j)%2)F.push([a,b,d],[b,c,d]);else F.push([a,b,c],[a,c,d]);
    }
    for(const fin of [0,rings.length-1]){
      const r=rings[fin],k=V.length;V.push([0,1,2].map(d=>r.reduce((s,v)=>s+v[d],0)/m));
      for(let j=0;j<m;j++){const a=fin*m+j,b=fin*m+(j+1)%m;F.push(fin?[k,a,b]:[k,b,a]);}
    }mesh(p,V,F,seuil);
  }
  function caillou(p,x,y,z,rx,ry,rz,r,n){
    const V=[[x,y-ry*.68,z],[x+.13*rx,y+ry,z-.12*rz]],F=[],angle=TAU*r();
    for(let j=0;j<n;j++){const a=angle+j*TAU/n,k=.73+.27*r();V.push([x+rx*k*Math.cos(a),y+ry*(r()-.5)*.4,z+rz*k*Math.sin(a)]);}
    for(let j=0;j<n;j++){const a=2+j,b=2+(j+1)%n;F.push([0,a,b],[1,b,a]);}
    // Le cycle xz croissant a une normale -y: base vers le bas.
    mesh(p,V,F,.72);
  }
  // Racine tubulaire effilée, section autour de la tangente locale.
  function racine(p,points,rayon,n){
    const V=[],F=[],m=points.length;
    for(let i=0;i<m;i++){
      const w=unit(sub(points[Math.min(m-1,i+1)],points[Math.max(0,i-1)]));
      const u=unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[1,0,0])),v=cross(w,u);
      const r=rayon*(1-.84*i/(m-1));
      for(let j=0;j<n;j++){const a=j*TAU/n;V.push(points[i].map((q,d)=>q+r*(u[d]*Math.cos(a)+v[d]*Math.sin(a))));}
    }
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;F.push([a,b,b+n],[a,b+n,a+n]);}
    for(let j=1;j<n-1;j++)F.push([0,j+1,j],[(m-1)*n,(m-1)*n+j,(m-1)*n+j+1]);
    mesh(p,V,F,.25);
  }
  B.poste[NOM]={placement:{recul:[0,.2],pas:5,souplesse:0,rayon:2.74,raccord:5},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const r=rng(g),pieces=[],par=Object.create(null),n=loin?3:18;
    const piece=k=>{if(!par[k]){const [mat,c]=P[k];let couleur=c.slice();
      if(k==='mousse'){if(o.saison==='printemps')couleur=[.043,.069,.021];else if(o.saison==='ete')couleur=[.035,.051,.014];else if(o.saison==='hiver')couleur=[.050,.047,.032];}
      par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur,groupe:NOM};pieces.push(par[k]);}return par[k];};
    // Socle aminci, lits obliques gris et ferrugineux, terre végétale en haut.
    // Tous les profils reprennent les mêmes coordonnées à x=±2,5 m, même entre LOD.
    const H=[0,.18,.43,.70,.99,1.16,1.30],W=[.40,.61,.76,.88,1.00,1.035,1.05];
    const phase=r()*TAU,phase2=r()*TAU;
    const profil=(x,k,s)=>{const t=(x+2.5)/5,e=t<=0||t>=1?0:Math.sin(Math.PI*t),
      ond=e*(.058*Math.sin(x*3.1+phase+k*.48+s*.62)+.025*Math.sin(x*10.8+phase2+k*.93));
      const y=H[k]+(k===0?0:ond*(k===6?.21:1)),w=W[k]+e*(.052*Math.sin(x*4.8+phase+k*.76+s)+.025*Math.sin(x*12.7+phase2+s));
      return [x,y,s*w];};
    const xs=Array.from({length:n+1},(_,i)=>-2.5+5*i/n);
    function bord(x,k){const a=profil(x,k,-1),b=profil(x,k,1);return [a,[x,(a[1]+b[1])*.5+(k===6?.055+(Math.abs(x)<2.5?.036*Math.sin(Math.PI*(x+2.5)/5)*Math.sin(x*5+phase):0):0),0],b];}
    ['socle','schiste','ocre','gris','humus','terre'].forEach((k,i)=>{
      sweep(piece(k),xs.map(x=>{
        const a=bord(x,i+1),b=bord(x,i);
        if(i===5){
          const t=(x+2.5)/5,e=t<=0||t>=1?0:Math.sin(Math.PI*t);
          const inter=(q,s)=>[x,(q[1]+a[1][1])*.5+e*(.025*Math.sin(x*13+phase+s*2)+.013*Math.sin(x*23+phase2)),q[2]*.5];
          return [a[0],inter(a[0],-1),a[1],inter(a[2],1),a[2],...b.reverse()];
        }
        const t=(x+2.5)/5,e=t<=0||t>=1?0:Math.sin(Math.PI*t);
        const pli=s=>{const j=s===1?2:0,haut=a[j],bas=b[j],d=e*(.019+.048*Math.sin(x*9.3+phase2+i*2.7+s)+.023*Math.sin(x*17+phase+i*1.6));
          return [x,haut[1]*.45+bas[1]*.55,(haut[2]*.45+bas[2]*.55)+s*d];};
        return [a[0],a[2],pli(1),b[2],b[0],pli(-1)];
      }),.48);
    });
    // Profilé brun satiné, lèvre polie étroite. Placé sous le sommet du sol.
    for(const s of [-1,1]){
      function rail(k,ya,yb,za,zb){sweep(piece(k),xs.map(x=>{
        const a=profil(x,6,s),y=a[1],z=a[2];return [[x,y+yb,z+s*za],[x,y+yb,z+s*zb],[x,y+ya,z+s*zb],[x,y+ya,z+s*za]];
      }),.89);}
      rail('bronze',-.105,-.027,-.016,.031);rail('lisere',-.027,-.009,-.010,.033);
    }
    // Echantillonne la surface triangulée plutôt que la courbe analytique :
    // les détails suivent la roche même aux résolutions éloignées.
    const surface=(x,k,s)=>{const u=(x+2.5)*n/5,j=Math.min(n-1,Math.max(0,Math.floor(u))),t=u-j;
      const a=profil(xs[j],k,s),b=profil(xs[j+1],k,s);return [x,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];};
    // Racines apparentes épousant la tranche; pointes et radicelles cassées.
    for(const s of [-1,1])for(let i=0;i<(loin?2:8);i++){
      const x=-2.25+4.5*(i+.22+.55*r())/(loin?2:8),dx=(r()-.5)*.27,haut=surface(x,5,s),bas=surface(x+dx*.5,3,s),milieu=surface(x+dx,4,s);
      const a=[x,haut[1]+.015,haut[2]+s*.010],b=[x+dx,milieu[1]+.02,milieu[2]+s*.035],c=[x+dx*.5,bas[1]+.025,bas[2]+s*.046];
      const rad=.017+.012*r();racine(piece('racines'),loin?[a,c]:[a,b,c],rad,loin?3:5);
      if(!loin){const d=[c[0]+(r()-.5)*.16,c[1]-.12,c[2]-s*.025];racine(piece('fibres'),[b,[c[0]+.065,c[1]+.06,c[2]+s*.013],d],rad*.48,4);}
    }
    // Eclats solidaires de la falaise, granulats dans la terre, poussière fine
    // près de la lèvre; aucun détail ne déborde dans la jonction suivante.
    for(const s of [-1,1])for(let i=0;i<(loin?2:19);i++){
      const x=-2.32+4.64*r(),k=1+Math.floor(r()*4),a=surface(x,k,s),rx=.050+.09*r();
      caillou(piece(i%3?'eclats':'poussiere'),x,a[1]+.012,a[2]+s*.009,rx,.022+.05*r(),.022+.033*r(),r,loin?3:5);
    }
    for(let i=0;i<(loin?2:22);i++){
      const x=-2.34+4.68*r(),s=r()<.5?-1:1,a=surface(x,6,s),z=a[2]*(.30+.60*r());
      const y=a[1]+.055*(1-Math.abs(z/a[2]))+.022;
      caillou(piece(i%3?'mousse':'poussiere'),x,y,z,.035+.065*r(),.015+.025*r(),.033+.049*r(),r,loin?3:5);
    }
    if(!loin)for(const s of [-1,1])for(let i=0;i<8;i++){
      const x=-2.36+4.72*r(),a=surface(x,6,s);
      caillou(piece('poussiere'),x,a[1]-.045,a[2]+s*.032,.009+.019*r(),.005+.008*r(),.004+.005*r(),r,3);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
