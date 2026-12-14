(function(B){'use strict';B.poste=B.poste||{};
  // Mur de montagne : parement de moellons, fruit de 8 %, revers enterré.
  const NOM='mur-soutenement', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const face=y=>-.46+.08*y;
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 105;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Maillage fermé orienté ; normales pondérées, plis conservés aux arêtes fortes.
  function mesh(p,V,F,convexe=true){
    const c=mul(V.reduce(add,[0,0,0]),1/V.length), adj=V.map(()=>[]);
    const faces=F.map(f=>{let [a,b,d]=f;let n=cross(sub(V[b],V[a]),sub(V[d],V[a]));
      if(convexe&&dot(n,sub(V[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}
      const ids=[a,b,d],u=unit(n);
      ids.forEach((id,j)=>{let x=sub(V[ids[(j+1)%3]],V[id]),y=sub(V[ids[(j+2)%3]],V[id]);adj[id].push([u,Math.atan2(Math.hypot(...cross(x,y)),dot(x,y))]);});
      return {ids,u};});
    for(const {ids,u} of faces){const ns=ids.map(i=>unit(adj[i].reduce((s,[n,w])=>dot(u,n)>.46?add(s,mul(n,w)):s,[0,0,0])));p.tri.push([...ids.map(i=>V[i]),...ns]);}
  }
  function prism(p,front,back){const n=front.length,V=front.concat(back),F=[];
    for(let i=1;i<n-1;i++)F.push([0,i,i+1],[n,n+i+1,n+i]);
    for(let i=0;i<n;i++){let j=(i+1)%n;F.push([i,j,n+j],[i,n+j,n+i]);}mesh(p,V,F);}
  function box(p,x0,x1,y0,y1,z0,z1){const q=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];prism(p,q.map(([x,y])=>[x,y,z0(y)]),q.map(([x,y])=>[x,y,z1(y)]));}
  function oct(x0,x1,y0,y1,c){return [[x0+c,y0],[x1-c,y0],[x1,y0+c],[x1,y1-c],[x1-c,y1],[x0+c,y1],[x0,y1-c],[x0,y0+c]];}
  function stone(p,x0,x1,y0,y1,r,loin){
    const d=.008+.012*r(),z=y=>face(y)-d;
    if(loin){box(p,x0,x1,y0,y1,z,y=>face(y)+.165);return;}
    const c=.018+.044*r(),outer=oct(x0,x1,y0,y1,c),b=.012+.014*r();
    const inner=oct(x0+b,x1-b,y0+b,y1-b,Math.max(.012,c-b*.5));
    const V=inner.map(([x,y])=>[x,y,z(y)+.009*r()]).concat(outer.map(([x,y])=>[x,y,z(y)+.032]),outer.map(([x,y])=>[x,y,face(y)+.165]));
    const cx=(x0+x1)/2+(r()-.5)*.12,cy=(y0+y1)/2+(r()-.5)*.07;V.push([cx,cy,z(cy)-.008]);
    const F=[];for(let i=0;i<8;i++)F.push([24,i,(i+1)%8]);for(let i=1;i<7;i++)F.push([16,16+i+1,16+i]);
    for(let k=0;k<2;k++)for(let i=0;i<8;i++){const j=(i+1)%8,a=k*8+i,b=k*8+j;F.push([a,b,b+8],[a,b+8,a+8]);}
    mesh(p,V,F);
  }
  // Barbacane octogonale : trou géométrique de 15 cm de profondeur, pas un disque noir en façade.
  function drain(p,fond,x0,x1,y0,y1,loin){
    const n=loin?4:8, cx=(x0+x1)/2,cy=(y0+y1)/2, w=(x1-x0)/2,h=(y1-y0)/2;
    const outer=loin?[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]:oct(x0,x1,y0,y1,.028),inner=[];for(let i=0;i<n;i++){let a=TAU*(i+.5)/n-Math.PI*.75-(loin?Math.PI*.25:0);inner.push([cx+.098*Math.cos(a),cy+.085*Math.sin(a)]);}
    const V=outer.map(([x,y])=>[x,y,face(y)-.012]).concat(inner.map(([x,y])=>[x,y,face(y)-.012]),outer.map(([x,y])=>[x,y,face(y)+.15]),inner.map(([x,y])=>[x,y,face(y)+.15]));
    const F=[];for(let i=0;i<n;i++){let j=(i+1)%n;F.push([i,n+i,n+j],[i,n+j,j],[2*n+i,2*n+j,3*n+j],[2*n+i,3*n+j,3*n+i],[i,j,2*n+j],[i,2*n+j,2*n+i],[n+i,3*n+i,3*n+j],[n+i,3*n+j,n+j]);}mesh(p,V,F,false);
    const contour=inner.map(([x,y])=>[cx+(x-cx)*.98,cy+(y-cy)*.98]);prism(fond,contour.map(([x,y])=>[x,y,face(y)+.137]),contour.map(([x,y])=>[x,y,face(y)+.149]));
    return [cx,cy];
  }
  // Lentille minérale fermée très mince, plaquée au parement (pas de texture).
  function tache(p,x,y,rx,ry,z,r,n){const q=[];for(let i=0;i<n;i++){const a=TAU*i/n,k=.72+.28*r();q.push([x+rx*k*Math.cos(a),y+ry*k*Math.sin(a)]);}prism(p,q.map(([a,b])=>[a,b,z(b)-.003]),q.map(([a,b])=>[a,b,z(b)+.006]));}
  function leaf(p,a,b,w,r){const d=unit(sub(b,a)),u=unit(cross(d,[0,0,1])),m=mul(add(a,b),.5),v=unit(cross(d,u));
    const V=[a,b,add(m,mul(u,w)),add(m,mul(u,-w)),add(m,mul(v,.008+r()*.004))];mesh(p,V,[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[0,3,2],[2,3,1]]);}
  B.poste[NOM]={placement:{recul:[.8,4],pas:6,souplesse:0,rayon:3.1,raccord:6},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),r=rng(g),pieces=[],par={};
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const palette={mortier:[23,[.116,.108,.094]],pierre0:[23,[.238,.229,.202]],pierre1:[23,[.208,.207,.185]],pierre2:[23,[.27,.255,.221]],pierre3:[23,[.177,.179,.159]],chaperon:[23,[.235,.227,.202]],ombre:[7,[.027,.031,.029]],humide:[23,[.098,.105,.093]],lichen:[23,[.32,.32,.247]],mousse:[27,[.081,.108,.043]],feuille:[27,({printemps:[.106,.198,.045],ete:[.065,.128,.03],automne:[.16,.124,.041],hiver:[.055,.084,.025]})[saison]],rameau:[26,[.083,.062,.037]]};
    const piece=k=>{if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];};
    box(piece('mortier'),-3,3,0,2.85,y=>face(y)+.145,()=>.66);
    const cap=[[2.85,-.30],[2.85,.72],[2.975,.72],[3,.695],[3,-.275],[2.975,-.30]];prism(piece('chaperon'),cap.map(([y,z])=>[-3,y,z]),cap.map(([y,z])=>[3,y,z]));
    const drains=[],blocs=[];
    const rangs=loin?5:7, hauteurs=[0,.35,.85];for(let j=3;j<=rangs;j++)hauteurs.push(.85+2*(j-2)/(rangs-2));
    for(let j=0;j<rangs;j++){
      const y0=hauteurs[j]+.009,y1=hauteurs[j+1]-.009;
      // Les trois évacuations sont sur le premier rang, identiques aux deux LOD.
      let cuts;if(j===1)cuts=[-3,-2.48,-1.48,-.50,.50,1.48,2.48,3];else{const n=loin?3:9;cuts=[-3];for(let i=1;i<n;i++)cuts.push(-3+6*i/n+(r()-.5)*(loin?.16:.46));cuts.push(3);}
      for(let i=0;i<cuts.length-1;i++){
        const x0=cuts[i]+.009,x1=cuts[i+1]-.009,k='pierre'+Math.floor(r()*4),p=piece(k);
        if(j===1&&i%2===1){const [x,y]=drain(p,piece('ombre'),x0,x1,y0,y1,loin);drains.push([x,y]);}
        else{stone(p,x0,x1,y0,y1,r,loin);blocs.push([x0,x1,y0,y1]);}
      }
    }
    // Coulures sous les trois exutoires. Leurs contours irréguliers restent sous le trou.
    for(const [x,y] of drains){const n=loin?1:2;for(let i=0;i<n;i++){
      const top=y-.083-i*(y-.095)/n,bas=Math.max(.012,top-(y-.095)/n-.017),cy=(top+bas)/2;
      tache(piece('humide'),x+(r()-.5)*.045,cy,.033+.028*r(),Math.min(cy-.003,(top-bas)*.58),b=>face(b)-.031,r,loin?4:8);
    }if(!loin)tache(piece('humide'),x+.045,.19,.018,.13,b=>face(b)-.032,r,5);}
    // Lichens sur les moellons, mousses près du sol et du couronnement.
    let lichens=0,mousses=0;if(!loin)for(let i=0;i<blocs.length;i++){const [x0,x1,y0,y1]=blocs[i];if(r()<.73&&lichens++<44){const x=x0+(x1-x0)*(.26+.48*r()),y=y0+(y1-y0)*(.27+.46*r());tache(piece('lichen'),x,y,.025+.046*r(),.014+.023*r(),b=>face(b)-.033,r,5);if(i%3===0)tache(piece('lichen'),x+.055,y+.024,.017+.02*r(),.012+.014*r(),b=>face(b)-.033,r,4);}
      if((y0<.05||y1>2.75||r()<.14)&&i%2===0&&mousses++<14){const x=x0+(x1-x0)*(.24+.52*r()),y=y0+.045;tache(piece('mousse'),x,y,.055+.05*r(),.025+.015*r(),b=>face(b)-.034,r,5);}}
    if(!loin)for(let i=1;i<7;i++){const x=-3+i*6/7+(r()-.5)*.10;tache(piece('humide'),x,2.906,.013+.008*r(),.040,()=>-.302,r,4);}
    // Lierre pendant en petites colonies, racines ligneuses et feuilles orientées vers la lumière.
    const colonies=loin?3:8,feuilles=loin?3:(saison==='hiver'?7:14);
    for(let i=0;i<colonies;i++){const x=-2.50+(5.00*i/(colonies-1))+(r()-.5)*.32,haut=i%3!==1,y=haut?2.82:.06,L=haut?.27+.52*r():.20+.25*r(),sens=haut?-1:1;
      for(let j=0;j<feuilles;j++){const t=(j+.6)/feuilles,yy=y+sens*L*t,xx=x+Math.sin(5*t+i)*.15*t,zz=face(yy)-.058-.025*r();
        const s=j%2?1:-1,largeur=.025+.022*r(),a=[xx,yy,zz],b=[xx+s*(.045+.085*r()),yy+(r()-.35)*.12,zz-.025-.012*r()];leaf(piece('feuille'),a,b,largeur,r);
        if(!loin&&j%3===0){const u=[xx-.008,yy-.045,zz+.015],v=[xx+.007,yy+.055,zz+.015];leaf(piece('rameau'),u,v,.003,r);}
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
