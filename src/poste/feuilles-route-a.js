(function(B){'use strict';B.poste=B.poste||{};
  // Feuilles mortes d'erable, dissociees, en metres. x avant, y haut, z droite.
  const NOM='feuilles-route-a', TAU=2*Math.PI;
  const RIM=[[0,0],[-.15,.055],[-.28,.14],[-.45,.23],[-.36,.31],[-.24,.35],[-.39,.48],[-.56,.64],[-.38,.63],[-.32,.70],[-.115,.50],[-.17,.77],[0,1],[.15,.76],[.115,.50],[.32,.69],[.37,.62],[.55,.65],[.40,.47],[.24,.35],[.36,.31],[.45,.23],[.28,.14],[.15,.055]];
  // Bord de piste : des petits groupes lâches et des espaces non couverts.
  const ANCRES=[[-1.43,-.46],[-1.21,-.37],[-1.28,.34],[-.83,-.50],[-.76,.10],[-.52,.23],[-.26,-.46],[.13,-.29],[.43,.46],[.58,-.48],[.83,-.43],[1.15,.28],[1.36,-.16],[1.48,.42]];
  const PALETTES={
    automne:[[.150,.096,.016],[.30,.158,.028],[.43,.249,.046],[.22,.083,.024],[.105,.050,.020],[.245,.139,.043]],
    hiver:[[.105,.064,.029],[.14,.083,.036],[.19,.108,.043],[.125,.055,.022],[.070,.039,.020],[.15,.102,.056]],
    printemps:[[.14,.092,.032],[.23,.135,.037],[.19,.16,.045],[.125,.077,.032],[.075,.060,.024],[.09,.106,.028]],
    ete:[[.22,.14,.035],[.28,.17,.041],[.30,.22,.047],[.15,.091,.032],[.105,.072,.026],[.115,.13,.033]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Les deux faces d'une feuille ont un bord commun, mais des normales propres :
  // aucune moyenne entre le dessus et le dessous de cette membrane mince.
  function faceLisse(p,faces,piece,vers){
    const n=p.map(()=>[0,0,0]);
    for(const f of faces){
      let c=cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]));
      if(c[1]*vers<0){[f[1],f[2]]=[f[2],f[1]];c=c.map(v=>-v);}
      c=unit(c);
      for(let j=0;j<3;j++){
        const i=f[j],a=sub(p[f[(j+1)%3]],p[i]),b=sub(p[f[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let k=0;k<3;k++)n[i][k]+=c[k]*angle;
      }
    }
    const ns=n.map(unit);
    for(const f of faces)piece.tri.push([...f.map(i=>p[i]),...f.map(i=>ns[i])]);
  }
  function limbe(piece,contour,hub,point,loin){
    // 24 dents/creux; un sommet supplementaire au pli du lobe central.
    const n=contour.length;
    for(const sens of [1,-1]){
      const p=contour.map(([u,v])=>point(u,v,0));
      p.push(point(hub[0],hub[1],sens*.00042));
      const milieu=new Map();
      if(!loin)for(const i of [12]){
        const [u,v]=contour[i];milieu.set(i,p.length);
        p.push(point((u+hub[0])*.5,(v+hub[1])*.5,sens*.00023));
      }
      const f=[];
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        if(milieu.has(i)){const m=milieu.get(i);f.push([n,m,j],[m,i,j]);}
        else if(milieu.has(j)){const m=milieu.get(j);f.push([n,i,m],[m,i,j]);}
        else f.push([n,i,j]);
      }
      faceLisse(p,f,piece,sens);
    }
  }
  // Section triangulaire effilee, fermee aux deux extremites (8 triangles).
  function petiole(piece,point,longueur,largeur,angle){
    const p=[];
    for(let k=0;k<2;k++)for(let j=0;j<3;j++){
      const a=angle+j*TAU/3,r=largeur*(k?.43:1);
      p.push(point(Math.cos(a)*r+(k?.035:0),k?-longueur:.012,.0015+Math.sin(a)*r*.10));
    }
    const f=[[0,1,2],[3,4,5]];
    for(let i=0;i<3;i++){const j=(i+1)%3;f.push([i,j,j+3],[i,j+3,i+3]);}
    volume(piece,p,f);
  }
  function volume(piece,p,f){
    const c=p.reduce((a,b)=>a.map((v,i)=>v+b[i]/p.length),[0,0,0]);
    for(const t of f){let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(dot(n,sub(p[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];n=n.map(v=>-v);}n=unit(n);
      piece.tri.push([...t.map(i=>p[i]),n.slice(),n.slice(),n.slice()]);}
  }
  // Nervure seche, en relief sur le pli central, de largeur inferieure au mm.
  function nervure(piece,point,hub,bout){
    const [u,v]=hub,m=[(u+bout[0])*.5,(v+bout[1])*.5];
    const p=[point(u-.005,v,.00045),point(u+.005,v,.00045),point(u,v,.00085),point(m[0],m[1],.00031)];
    volume(piece,p,[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);
  }
  B.poste[NOM]={
    placement:{recul:[-.95,-.75],pas:4.6,souplesse:0,rayon:1.75,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(PALETTES,o.saison)?o.saison:'automne';
      const palette=PALETTES[saison], pieces=[], index=new Map();
      function piece(i){if(!index.has(i)){
        const nom=i===6?'petioles':i>6?'nervures-'+(i-7):'limbes-'+i;
        const couleur=i===6?[.115,.058,.022]:i>6?palette[i-7].map(v=>Math.min(1,v*1.32+.008)):palette[i].slice();
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat:i===6?26:27,couleur,groupe:NOM};index.set(i,p);pieces.push(p);
      }return index.get(i);}
      for(let i=0;i<14;i++){
        const r=alea(g^Math.imul(i+1,0x9e3779b1));
        const x=ANCRES[i][0]+.07*(r()-.5),z=ANCRES[i][1]+.08*(r()-.5),a=TAU*r(),c=Math.cos(a),d=Math.sin(a);
        const s=.083+.031*r(), largeur=.82+.17*r(), asym=.21*(r()-.5), shear=.16*(r()-.5);
        const curl=.035+.165*r(), cote=.012+.088*r(), twist=.16*(r()-.5),phase=TAU*r();
        const stem=.15+.045*r(), radius=.008+.004*r(), spin=TAU*r();
        const hue=(i+Math.floor(6*r()))%6;
        const hub=[0,.31];
        const contour=RIM.map(([u,v],j)=>{
          const q=j===0||j===12?1:.91+.18*r();
          u=u*largeur*(u<0?1-asym:1+asym)*q;
          v=hub[1]+(v-hub[1])*q;
          return [u+shear*v,v];
        });
        hub[0]=shear*hub[1];
        function h(u,v){
          const w=u-shear*v;
          if(v<0)return s*(.012*(-v/stem)**2+.013*w);
          return s*(.018*Math.sin(Math.PI*v)+.024*Math.exp(-20*Math.abs(w))*Math.sin(Math.PI*v)+curl*Math.max(0,(v-.54)/.46)**2+cote*(Math.abs(w)/.56)**2+twist*w*(.3+v)+.032*Math.sin(10*v+phase)*Math.abs(w)/.56);
        }
        // Chaque feuille repose sur son point le plus bas. Petit jeu anti-z-fighting.
        const points=[...contour,hub,[(contour[0][0]+hub[0])*.5,(contour[0][1]+hub[1])*.5],[(contour[12][0]+hub[0])*.5,(contour[12][1]+hub[1])*.5]];
        const sol=Math.min(0,...points.map(([u,v])=>h(u,v)-.00042));
        function point(u,v,dy){return [x+s*(v*c-u*d),.0004+h(u,v)-sol+dy,z+s*(v*d+u*c)];}
        limbe(piece(hue),loin?(i%2?[0,3,7,12,17]:[0,7,12,17,21]).map(j=>contour[j]):contour,hub,point,loin);
        if(!loin){petiole(piece(6),point,stem,radius,spin);nervure(piece(7+hue),point,hub,contour[12]);}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
