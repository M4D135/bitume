(function(B){'use strict';B.poste=B.poste||{};
  // Six éléments de béton peint, pente vers z négatif (côté chaussée).
  // Le lit de pose atteint exactement les deux plans de raccord x = ±2.
  const NOM='vibreur-droit-a';
  const palette={
    terre:[7,[.078,.052,.034]], rouge:[18.125,[.34,.048,.028]],
    rougePale:[18.125,[.37,.060,.036]], blanc:[18.125,[.62,.55,.44]],
    blancPatine:[18.125,[.55,.48,.38]], beton:[23,[.29,.245,.19]],
    grain:[23,[.43,.38,.30]], gomme:[7.25,[.092,.075,.061]],
    poussiere:[18.125,[.21,.17,.12]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d);};
  const mix=(a,b,t)=>a+(b-a)*t;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle avec rupture aux chants vifs (béton, écailles).
  // Les indices sont orientés à la construction, pas d'inversion heuristique.
  function mesh(piece,p,f){
    const n=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    const adj=p.map(()=>[]);
    f.forEach((face,i)=>face.forEach((v,j)=>{
      const a=sub(p[face[(j+1)%3]],p[v]),b=sub(p[face[(j+2)%3]],p[v]);
      adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((face,i)=>{
      const ns=face.map(v=>{
        const s=[0,0,0];for(const [j,w] of adj[v])if(dot(n[i],n[j])>.70)for(let k=0;k<3;k++)s[k]+=n[j][k]*w;
        return unit(s);
      });
      piece.tri.push([...face.map(v=>p[v]),...ns]);
    });
  }
  // Sections orientées dans le plan yz, du dessous côté route vers l'extérieur.
  function extrusion(piece,sections){
    const p=sections.flat(),f=[],m=sections[0].length,k=sections.length;
    for(let i=0;i<k-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;
      f.push([a,d,c],[a,c,b]);
    }
    for(let j=1;j<m-1;j++)f.push([0,j,j+1],[(k-1)*m,(k-1)*m+j+1,(k-1)*m+j]);
    mesh(piece,p,f);
  }
  // Écailles plates et irrégulières, ancrées dans la face de béton.
  // Leur relief est submillimétrique, les formes ne sont pas des confettis ronds.
  function ecaille(piece,r,x,z,rx,rz,h,n,relief,fixe){
    const p=[],f=[],angle=fixe?0:(r()-.5)*.8;
    const ca=Math.cos(angle),sa=Math.sin(angle);
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n,rad=.68+.32*r();
      const u=rx*Math.cos(a)*rad,v=rz*Math.sin(a)*rad;
      const X=x+u*ca-v*sa,Z=z+u*sa+v*ca,Y=h(X,Z);
      p.push([X,Y-.00035,Z],[X,Y+relief,Z]);
    }
    // Le contour tourne de +x vers +z : la normale du dessus est -y
    // dans cet ordre. Inverser le dessus, conserver le dessous.
    for(let j=0;j<n;j++){
      const a=2*j,b=2*((j+1)%n);
      f.push([a,a+1,b+1],[a,b+1,b]);
    }
    for(let j=1;j<n-1;j++)f.push([0,2*j,2*j+2],[1,2*j+3,2*j+1]);
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:4,souplesse:0,rayon:Math.hypot(2,.45),raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const pieces=[],parNom=Object.create(null);
      const piece=nom=>{
        if(!parNom[nom]){const [mat,couleur]=palette[nom];const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};parNom[nom]=p;pieces.push(p);}
        return parNom[nom];
      };
      // Terre compactée continue, visible au fond des joints (sans plaque débordante).
      extrusion(piece('terre'),[-2,2].map(x=>[[x,0,-.45],[x,0,.45],[x,.009,.45],[x,.009,-.45]]));
      for(let i=0;i<6;i++){
        const r=rng(g^Math.imul(i+1,0x9e3779b1));
        const gauche=-2+i*4/6,droite=-2+(i+1)*4/6;
        const a=gauche+.007+.003*r(),b=droite-.007-.003*r();
        const long=b-a,amp=.014+.004*r();
        const t=loin?[0,.12,.76,1]:[0,.025,.10,.26,.45,.63,.77,.91,.975,1];
        const dents=t.map((u,j)=>{
          // Montée douce, sommet au dernier quart, descente courte mais basse.
          const rampe=u<.77?amp*u/.77:amp*(1-u)/.23;
          return rampe+(j===0||j===t.length-1?-.004:(r()-.5)*.0015);
        });
        const xs=t.map(u=>a+u*long);
        const sections=t.map((u,j)=>{
          const x=xs[j],d=dents[j];
          // Le chanfrein longe les deux bords ; pente principale 6,5 cm/84 cm.
          return [[x,.008,-.447],[x,.008,.447],[x,.080+d,.447],
            [x,.087+d,.420],[x,.022+d,-.420],[x,.015+d,-.447]];
        });
        const nom=i%2?(i===3?'blancPatine':'blanc'):(i===2?'rougePale':'rouge');
        extrusion(piece(nom),sections);
        const hauteur=(x,z)=>{
          let j=0;while(j<xs.length-2&&x>xs[j+1])j++;
          return .022+.065*(z+.420)/.840+mix(dents[j],dents[j+1],(x-xs[j])/(xs[j+1]-xs[j]));
        };
        // Abrasion prioritaire le long des trajectoires de roues et aux joints.
        const quantite=loin?2:27;
        for(let j=0;j<quantite;j++){
          const rr=rng(g^Math.imul(i+1,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
          const bord=j%5===0,trace=j%4===0&&!bord, abrasion=j%7===0&&!trace;
          let z=bord?(j%2?-.365:.365)+(rr()-.5)*.055:trace?-.235+(rr()-.5)*.13:(rr()-.5)*.69;
          const rx=loin?.026+.022*rr():trace?.030+.044*rr():abrasion?.025+.025*rr():.004+.018*rr();
          const rz=loin?.014+.010*rr():trace?.002+.005*rr():abrasion?.012+.016*rr():.003+.013*rr();
          const marge=Math.hypot(rx,rz)+.001;
          z=Math.max(-.419+marge,Math.min(.419-marge,z));
          const candidats=[];
          for(let k=0;k<xs.length-1;k++)if(xs[k+1]-xs[k]>2*marge)candidats.push(k);
          if(!candidats.length)continue;
          const k=bord?(j%2?candidats[0]:candidats[candidats.length-1]):candidats[Math.floor(rr()*candidats.length)];
          const x=mix(xs[k]+marge,xs[k+1]-marge,rr());
          const teinte=trace?'gomme':j%7===0?'poussiere':(i%2||j%3===0)?'grain':'beton';
          ecaille(piece(teinte),rr,x,z,rx,rz,hauteur,loin?3:5,.00035+.00045*rr());
        }
      }
      // Terre tassée et irrégulière au fond des cinq joints intérieurs.
      // Relief très bas, discontinu ; les joints de raccord restent symétriques.
      for(let i=1;i<6;i++){
        const r=rng(g^Math.imul(i,0x27d4eb2d));
        for(let j=0;j<(loin?1:2);j++){
          const x=-2+i*4/6,z=(j? .20:-.20)+(r()-.5)*.15;
          ecaille(piece('poussiere'),r,x,z,.004+.001*r(),.05+.075*r(),()=>.009,loin?3:5,.0015+.0015*r(),true);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
