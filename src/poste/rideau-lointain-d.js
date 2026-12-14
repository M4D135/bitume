(function(B){'use strict';B.poste=B.poste||{};
  // Lisière parallèle à la route, x longitudinal, z profondeur. Volumes
  // de canopée disjoints et imbriqués, sans carte, pour la lecture à 80 m.
  const NOM='rideau-lointain-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const seed=g=>{if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 559;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;};
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Trois valeurs par profondeur : ombre olive, feuille sèche, lumière diffuse.
  const saisons={automne:[[.022,.031,.007],[.115,.077,.016],[.31,.172,.028]],
    printemps:[[.024,.047,.012],[.074,.133,.026],[.235,.328,.065]],
    ete:[[.018,.034,.007],[.039,.078,.013],[.111,.174,.031]],
    hiver:[[.030,.025,.018],[.075,.046,.023],[.13,.084,.037]]};
  // Surface fermée. Moyenne pondérée par angle, repli local aux plis aigus.
  function mesh(piece,p,f){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length), ns=p.map(()=>[0,0,0]);
    const vol=f.reduce((v,[a,b,d])=>v+dot(sub(p[a],c),cross(sub(p[b],c),sub(p[d],c))),0);
    const faces=f.map(t=>{let [a,b,d]=t;if(vol<0)[b,d]=[d,b];const n=cross(sub(p[b],p[a]),sub(p[d],p[a]));
      const ids=[a,b,d],u=unit(n);
      ids.forEach((k,i)=>{const v=sub(p[ids[(i+1)%3]],p[k]),w=sub(p[ids[(i+2)%3]],p[k]);ns[k]=add(ns[k],mul(u,Math.atan2(Math.hypot(...cross(v,w)),dot(v,w))));});return [ids,u];});
    const normals=ns.map(unit);for(const [ids,n] of faces)piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(normals[i],n)>.04?normals[i]:n)]);
  }
  // Anneaux horizontaux pour les troncs à pied posé au sol. Rayons décroissants.
  function tube(piece,centres,rayons,n,phase){const p=[],f=[];
    const w=unit(sub(centres[centres.length-1],centres[0]));
    const u=Math.abs(w[1])>.83?[1,0,0]:unit(cross(w,[0,1,0]));
    const v=Math.abs(w[1])>.83?[0,0,1]:cross(w,u);
    centres.forEach((c,j)=>{for(let i=0;i<n;i++){const a=phase+i*TAU/n;p.push(add(c,add(mul(u,rayons[j]*Math.cos(a)),mul(v,rayons[j]*Math.sin(a)))));}});
    for(let j=0;j<centres.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const last=(centres.length-1)*n;for(let i=1;i<n-1;i++)f.push([0,i+1,i],[last,last+i,last+i+1]);mesh(piece,p,f);
  }
  // Fût triangulaire effilé du LOD : quatre faces, sol horizontal.
  function futLoin(piece,a,b,rayon,phase){const p=[b];for(let j=0;j<3;j++){const t=phase+j*TAU/3;p.push(add(a,[rayon*Math.cos(t),0,rayon*Math.sin(t)]));}mesh(piece,p,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);}
  // Lobe irrégulier à deux anneaux aux épaules arrondies ; LOD à un seul.
  function lobe(piece,c,rx,ry,rz,n,r,phase,detail){const p=[],f=[];
    const off=(r()-.5)*.24;p.push(add(c,[rx*off,-ry*.89,rz*.08]),add(c,[-rx*off,ry,-rz*.12]));
    const rings=detail?2:1;
    for(let j=0;j<rings;j++)for(let i=0;i<n;i++){
      const a=phase+i*TAU/n,rr=(detail?(j===0?.76:.85):1)*(.83+.17*r());
      const y=detail?(j===0?-.53:.65):0;
      p.push(add(c,[rx*rr*Math.cos(a)+rx*off*y,ry*(y+(r()-.5)*.23),rz*rr*Math.sin(a)]));
    }
    for(let i=0;i<n;i++){const a=2+i,b=2+(i+1)%n;f.push([0,b,a],[1,a+(rings-1)*n,b+(rings-1)*n]);if(detail)f.push([a,b,b+n],[a,b+n,a+n]);}mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[74,88],pas:30,souplesse:.16,rayon:16,raccord:30},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(saisons,o.saison)?o.saison:'automne', hiver=saison==='hiver';
    const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], index=Object.create(null);
    function piece(k,mat,couleur){if(!index[k]){index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];}
    // La brume de profondeur est seulement une légère remontée des valeurs sombres.
    const bois=[ [.041,.029,.021],[.055,.041,.030],[.074,.058,.044] ];
    const ecorce=[.086,.066,.049];
    const feu=(plan,k)=>piece('houppier-'+plan+'-'+k,27,saisons[saison][k].map((v,i)=>v*(1-.07*plan)+plan*[.009,.008,.006][i]));
    for(let plan=0;plan<3;plan++)for(let i=0;i<9;i++){
      const r=rng(s^Math.imul(plan+1,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const jitter=r()-.5;const x=i===0?-13.9+jitter*.35:i===8?13.9+jitter*.35:-13.30+i*(26.60/8)+jitter*1.75+(plan-1)*(.35+1.05*Math.sin(i*Math.PI/8));
      const z=(plan-1)*3.05+(r()-.5)*1.12;
      const h=plan===2&&i===5?14:9.1+plan*.76+r()*(3.25-plan*.17);
      const largeur=1.76+.74*r(), r0=.105+.105*r(), az=r()*TAU;
      const penche=(r()-.5)*1.45, dz=(r()-.5)*.64;
      const pied=[x,0,z], coude=[x+penche*.3,h*.48,z+dz*.22], sommet=[x+penche+vent*.16,h*(hiver?1:.88),z+dz];
      const tronc=piece('tronc-'+plan,26,bois[plan]);
      if(loin)futLoin(tronc,pied,sommet,r0,az);else tube(tronc,[pied,coude,sommet],[r0,.72*r0,.024],4,az);
      if(!loin||hiver){for(let j=0;j<(loin?1:(hiver||i%3===0?2:1));j++){
        const a=az+j*2.7,b=mix(coude,sommet,.08+j*.45), t=add(b,[Math.cos(a)*largeur*.76,h*(.12+j*.027),Math.sin(a)*largeur*.72]);
        t[0]=clamp(t[0],-14.96,14.96);
        if(hiver||!loin)tube(j===1&&i%3===0?piece('bois-sec',26,ecorce):tronc,[b,t],[r0*.43,.012],3,a);
      }}
      if(hiver){if(!loin)for(let j=0;j<5;j++){
        const a=az+j*2.399, b=mix(coude,sommet,.25+j*.13), t=add(b,[Math.cos(a)*largeur*(.75+.17*r()),.55+.6*r(),Math.sin(a)*largeur*.7]);
        t[0]=clamp(t[0],-14.96,14.96);tube(tronc,[b,t],[r0*.24,.006],3,a);
      }continue;}
      // Même implantation des fûts pour les deux LOD. Les arbres se recouvrent
      // latéralement, mais conservent des interstices verticaux et en profondeur.
      const cx=clamp(sommet[0],-13.35,13.35);
      if(loin){const py=h*(plan===2?.62:.70);lobe(feu(plan,(i+plan)%3===0?1:0),[cx,py,sommet[2]],Math.min(15-Math.abs(cx),largeur),h-py,1.67,i%3===0?4:3,r,az,true);continue;}
      const crown=[cx,h*.77,sommet[2]];
      // Deux noyaux ombrés, jamais une seule enveloppe par arbre.
      for(let j=0;j<2;j++){
        const a=az+j*2.399, px=clamp(cx+Math.cos(a)*largeur*.22,-13.6,13.6),pz=crown[2]+Math.sin(a)*largeur*.24;
        const ry=h*(j===0?.19:.19+.045*r());
        const y=j===0?h-ry:h*(plan===2?.49+.09*r():.63+.06*r());
        const rx=Math.min(15-Math.abs(px),largeur*(.68+.17*r()));
        lobe(feu(plan,(i+j+plan)%4===0?1:0),[px,y,pz],rx,ry,largeur*(.65+.13*r()),5,r,a,true);
      }
      // Couronnes morcelées en sept bouquets imbriqués. Le feuillage roux
      // persiste en périphérie ; l'intérieur reste vert olive et brun.
      for(let j=0;j<7;j++){
        const a=az+j*2.399+.3*r(),t=.37+.33*r();
        const px=clamp(cx+Math.cos(a)*largeur*t,-14.2,14.2),pz=crown[2]+Math.sin(a)*largeur*t;
        const ry=h*(.048+.048*r());
        const py=j===6?h*(plan===2?.34+.12*r():.49+.12*r()):clamp(h*(.60+.30*r()),ry,h-ry-.025);
        const rx=Math.min(15-Math.abs(px),largeur*(.37+.30*r()));
        const k=j===0&&i%2===0?2:(j%3===0||(i+j)%5===0?1:0);
        lobe(feu(plan,k),[px,py,pz],rx,ry,largeur*(.37+.23*r()),4,r,a,false);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
