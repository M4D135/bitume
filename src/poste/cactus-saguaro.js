(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, NOM='cactus-saguaro';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 143;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque composante est un volume fermé. Le balayage emploie des repères
  // transportés dans le plan de courbure et des normales pondérées par angle.
  // Une section [centre, rayon large, rayon fin] peut être côtelée ou aplatie.
  function tube(piece,sections,base,tip,n,ref,ribs=0,phase=0){
    const p=[],f=[],m=sections.length;
    for(let k=0;k<m;k++){
      const [c,rx,rz]=sections[k];
      const t=unit(sub(k===m-1?tip:sections[k+1][0],k===0?base:sections[k-1][0]));
      const u=unit(cross(t,ref)),v=cross(t,u);
      for(let j=0;j<n;j++){
        const a=TAU*j/n+phase;
        // Sillons longitudinaux, plus fins aux pointes. Les crêtes ne sont
        // pas des polygones collés : elles font partie de l'épiderme.
        const relief=ribs?1+.105*Math.cos(ribs*TAU*j/n)+.012*Math.cos(3*a+k*.31):1;
        p.push(add(c,add(mul(u,rx*relief*Math.cos(a)),mul(v,rz*relief*Math.sin(a)))));
      }
    }
    p.push(base,tip);
    for(let j=0;j<n;j++){
      const q=(j+1)%n;
      f.push([m*n,q,j], [m*n+1,(m-1)*n+j,(m-1)*n+q]);
      for(let k=0;k<m-1;k++){
        const a=k*n+j,b=k*n+q,c=(k+1)*n+j,d=(k+1)*n+q;
        f.push([a,b,c],[b,d,c]);
      }
    }
    const ns=p.map(()=>[0,0,0]);
    for(const face of f){
      const [a,b,c]=face.map(i=>p[i]),normal=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=face[j],u=sub(p[face[(j+1)%3]],p[i]),v=sub(p[face[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const smooth=ns.map(unit);
    for(const face of f){
      const [a,b,c]=face.map(i=>p[i]),normal=unit(cross(sub(b,a),sub(c,a)));
      // Un pli de fermeture ou un sillon concave peut demander une normale
      // séparée plutôt qu'une interpolation traversant la face.
      piece.tri.push([a,b,c,...face.map(i=>dot(smooth[i],normal)>1e-5?smooth[i]:normal)]);
    }
  }
  const palettes={
    printemps:[[.073,.143,.047],[.118,.204,.070],[.80,.57,.15]],
    ete:[[.077,.152,.043],[.102,.184,.053],[.46,.125,.043]],
    automne:[[.092,.166,.071],[.126,.196,.084],[.44,.038,.071]],
    hiver:[[.089,.125,.053],[.110,.145,.061],[.25,.072,.041]]
  };
  B.poste[NOM]={
    placement:{recul:[3.5,9],pas:8,souplesse:0,rayon:3.3,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const r=rng(seed(o.graine)),couleurs=palettes[saison];
      const pieces=['colonnes','raquettes','fruits'].map((nom,i)=>({nom:'poste-'+NOM+'-'+nom,tri:[],mat:27,couleur:couleurs[i].slice(),groupe:NOM}));
      const [col,pad,fruit]=pieces;
      const rotation=r()*TAU, penche=.045*(r()-.5), deplace=.09*(r()-.5);
      // Saguaro mature : fût de 6 m, base resserrée, côtes régulières,
      // épaules progressives, sommet arrondi et trois bras à hauteurs inégales.
      const racine=[-.62,0,-.17], centre=(y)=>add(racine,[penche*y,y,deplace*y*.25]);
      const profil=loin?[[.025,.30],[.65,.42],[4.70,.35],[5.62,.29],[5.94,.13]]:
        [[.025,.29],[.21,.36],[.66,.43],[1.55,.46],[2.65,.43],[3.75,.40],[4.75,.35],[5.58,.30],[5.83,.24],[5.965,.11]];
      tube(col,profil.map(([y,w])=>[centre(y),w,w*.93]),racine,centre(6),loin?8:48,[0,0,1],loin?0:12,rotation);
      const bras=[{a:.12,y:2.28,l:1.04,h:4.77},{a:2.76,y:2.95,l:1.22,h:5.48},{a:4.61,y:1.92,l:.91,h:3.92}];
      for(const b of bras){
        const a=b.a+rotation, d=[Math.cos(a),0,Math.sin(a)],ref=[-d[2],0,d[0]];
        const origin=centre(b.y),l=b.l*(.94+.12*r()),h=b.h+.18*(r()-.5);
        const at=(s,y)=>add(origin,add(mul(d,s*l),[0,y-b.y,0]));
        const stem=loin?[[.13,b.y,.23],[.73,b.y+.15,.25],[1,b.y+.66,.23],[1.02,h-.23,.17]]:
          [[.12,b.y,.22],[.41,b.y+.035,.29],[.65,b.y+.095,.29],[.84,b.y+.24,.275],[.97,b.y+.47,.255],[1,b.y+.81,.23],[1.02,h-.45,.21],[1.02,h-.18,.18],[1.02,h-.025,.067]];
        tube(col,stem.map(([s,y,w])=>[at(s,y),w,w*.91]),at(.03,b.y),at(1.02,h),loin?8:32,ref,loin?0:8,r()*.12);
      }
      // Cierges en bouquet plus minces, à l'écart de la silhouette principale.
      for(let j=0;j<3;j++){
        const a=rotation+j*2.35,root=[-1.72+.35*Math.cos(a),0,1.10+.35*Math.sin(a)],h=1.30+j*.66+.26*r(),w=.145+.035*r();
        const at=t=>add(root,[.10*t*Math.cos(a),t*h,.10*t*Math.sin(a)]);
        const s=loin?[[.03,.82],[.76,.97],[.96,.56]]:[[.02,.76],[.13,1],[.58,.97],[.86,.92],[.95,.68],[.988,.30]];
        tube(col,s.map(([t,k])=>[at(t),w*k,w*k]),root,at(1),loin?6:24,[0,0,1],loin?0:8,r()*TAU);
      }
      // Opuntia : raquettes obovales épaisses, axes divergents et ramifications
      // en étages. Leur plan varie entre rameaux, pas de panneaux croisés.
      const oRoot=[1.29,0,.49];
      const raquettes=[[-1,0,0,.57,.25,0],[-1,.32,-.35,.61,.25,1.1],[-1,-.38,.26,.56,.26,-.7],
        [0,.45,.12,.58,.23,.6],[0,-.30,-.31,.57,.23,1.8],[1,.47,-.28,.51,.21,1.6],[2,-.37,.35,.55,.23,-.5],
        [3,.25,.19,.44,.18,.4],[4,-.23,-.18,.48,.19,1.2],[5,.32,-.09,.43,.18,2.4],[6,-.29,.21,.45,.19,-1.1]];
      const bouts=[];
      for(let i=0;i<(loin?7:raquettes.length);i++){
        const [parent,dx,dz,h,w,az]=raquettes[i];
        const a=az+.36+.24*(r()-.5),direction=[Math.cos(a),0,Math.sin(a)];
        const base=parent<0?add(oRoot,[dx*.16,0,dz*.16]):add(bouts[parent],[0,-.045,0]);
        const fin=add(base,[dx*(.92+.16*r()),h*(.96+.08*r()),dz*(.92+.16*r())]);
        const at=t=>add(base,mul(sub(fin,base),t));
        const prof=loin?[[.31,.66],[.68,1]]:[[.13,.43],[.36,.85],[.62,1],[.83,.89],[.97,.45]];
        tube(pad,prof.map(([t,k])=>[at(t),w*k,w*k*.23]),base,fin,loin?6:12,direction,0,0);
        // Deux aréoles en léger relief par raquette, sans texture ni quatrième matière.
        if(!loin){
          const t=unit(sub(fin,base)),u=unit(cross(t,direction)),v=cross(t,u);
          for(let j=0;j<2;j++){
            const k=j?.83:.62,s=j?-1:1,normal=mul(v,s),c=add(at(k),mul(normal,w*.23*(j?.89:1)-.002));
            tube(pad,[[add(c,mul(normal,.004)),.011,.010]],c,add(c,mul(normal,.019)),3,t);
          }
        }
        bouts.push(fin);
      }
      // Figues pyriformes à couronne légèrement aplatie ; au printemps les
      // boutons portent une corolle côtelée, en hiver quelques fruits secs.
      const indices=loin?[3,5,6]:[3,4,5,6,7,8,9,10];
      const compte=saison==='hiver'?(loin?2:4):indices.length;
      for(let j=0;j<compte;j++){
        const i=indices[j],b=bouts[i],a=rotation+j*2.399+.3*r(),d=[Math.cos(a),0,Math.sin(a)];
        const base=add(b,[-.012*d[0],-.038,-.012*d[2]]),h=saison==='printemps'?.105:saison==='hiver'?.11:.14+.03*r(),w=saison==='printemps'?.062:.046+.009*r();
        const at=t=>add(base,[d[0]*.036*t,h*t,d[2]*.036*t]);
        const pr=loin?[[.59,1]]:saison==='printemps'?[[.18,.40],[.57,.74],[.97,1]]:[[.19,.56],[.58,1],[.88,.79]];
        tube(fruit,pr.map(([t,k])=>[at(t),w*k,w*k ]),base,at(!loin&&saison==='printemps'?.93:1),loin?5:12,[0,0,1],!loin&&saison==='printemps'?4:0,r()*.15);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
