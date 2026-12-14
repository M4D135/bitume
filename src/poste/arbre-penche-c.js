(function(B){'use strict';B.poste=B.poste||{};
  // Feuillu de bord de route : côté chaussée = -Z, x suit la route.
  // Bois en tubes fermés à relief radial, feuilles épaisses et bombées.
  const NOM='arbre-penche-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 452;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])>.92?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Lissage angulaire. Aux rares replis très aigus, on sépare la normale de coin.
  // Pas d'inversion basée sur le centre global (un tube courbe n'est pas convexe).
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    const fn=f.map(t=>{const [a,b,c]=t.map(i=>p[i]);const v=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),w=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return v;});
    const ns=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(ns[j],fn[i])>.015?ns[j]:unit(add(fn[i],mul(ns[j],.35))))]));
  }
  function tube(piece,path,radii,sides,phase,relief,sol=false){
    const p=[],f=[],first=path[0],last=path[path.length-1];let prev=null;
    for(let k=0;k<path.length;k++){
      const w=unit(sub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)]));
      // Transport parallèle : évite une rotation brutale des anneaux aux courbes.
      let u=prev?unit(sub(prev,mul(w,dot(prev,w)))):frame(w)[0];prev=u;const v=cross(w,u);
      for(let j=0;j<sides;j++){
        const a=j*TAU/sides+phase,rr=radii[k]*(1+relief*(.58*Math.cos(5*a+.6*k)+.42*Math.sin(3*a-.45*k)));
        const q=add(path[k],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));
        if(sol)q[1]=Math.max(0,q[1]);p.push(q);
      }
    }
    for(let k=0;k<path.length-1;k++)for(let j=0;j<sides;j++){
      const a=k*sides+j,b=k*sides+(j+1)%sides,c=a+sides,d=b+sides;
      f.push([a,b,c],[b,d,c]);
    }
    const a=p.length;p.push(first.slice(),last.slice());const end=(path.length-1)*sides;
    for(let j=0;j<sides;j++){const k=(j+1)%sides;f.push([a,k,j],[a+1,end+j,end+k]);}
    mesh(piece,p,f);
  }
  // Interpolation du milieu entre anneaux : courbure continue des axes ligneux.
  function courbe(path,radii){
    const p=[],r=[];for(let i=0;i<path.length-1;i++){
      const a=path[Math.max(0,i-1)],b=path[i],c=path[i+1],d=path[Math.min(path.length-1,i+2)];
      p.push(b,add(mix(b,c,.5),mul(sub(add(b,c),add(a,d)),.0625)));r.push(radii[i],(radii[i]+radii[i+1])*.5);
    }p.push(path[path.length-1]);r.push(radii[radii.length-1]);return [p,r];
  }
  // Le limbe est une lentille fermée : bords minces, nervure haute, revers creux.
  // En LOD0 six points de contour (épaules/lobes), en LOD1 quatre.
  function feuille(piece,c,d,long,larg,angle,lod){
    const [u0,v0]=frame(d),u=add(mul(u0,Math.cos(angle)),mul(v0,Math.sin(angle))),v=cross(d,u);
    const q=(a,b,h)=>add(c,add(mul(d,a*long),add(mul(u,b*larg),mul(v,h*long))));
    const p=lod===0?[q(-.52,0,-.025),q(-.23,-.88,0),q(.15,-.72,.018),q(.52,0,-.07),q(.10,1,.020),q(-.28,.72,0)]:
      [q(-.52,0,-.02),q(-.10,-1,0),q(.52,0,-.07),q(-.04,1,0)];
    // d/u/v forment un repère direct. Le contour est antihoraire vu de +v.
    const n=p.length;p.push(q(-.05,0,lod===2?.32:.048),q(-.03,0,lod===2?-.24:-.038));const f=[];
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([n,j,k],[n+1,k,j]);}
    // Les coordonnées d,u du contour ci-dessus tournent dans le sens positif.
    mesh(piece,p,f);
  }
  const palette={
    automne:[[.150,.096,.016],[.34,.19,.025],[.62,.36,.06],[.24,.105,.018],[.062,.081,.014]],
    printemps:[[.08,.15,.025],[.18,.28,.045],[.29,.40,.075],[.12,.21,.03],[.045,.085,.014]],
    ete:[[.036,.075,.011],[.067,.13,.021],[.115,.20,.035],[.049,.101,.015],[.022,.031,.007]],
    hiver:[]
  };
  // Chaque ligne : attache au fût, coude, ramification, pointe. Les deux
  // charpentières basses traversent le vide au-dessus de la chaussée.
  const axes=[
    [3,[.75,5.55,-2.8],[1.55,5.80,-4.75],[1.95,5.23,-6.10]],
    [4,[-.65,7.10,-3.35],[-1.95,6.65,-4.75],[-2.65,5.32,-5.75]],
    [4,[1.95,6.85,-1.7],[3.25,7.12,-2.45],[3.85,6.54,-3.50]],
    [4,[-.75,7.30,-.95],[-2.10,7.72,-.35],[-2.95,7.05,-.65]],
    [5,[1.45,8.35,-4.1],[2.25,8.54,-5.25],[2.70,7.84,-5.92]],
    [5,[-.65,8.65,-3.95],[-1.65,8.78,-5.10],[-2.50,8.18,-5.85]],
    [6,[1.55,9.60,-3.1],[2.55,10.05,-2.4],[2.85,9.55,-1.80]],
    [6,[-.75,9.90,-2.7],[-2.00,10.10,-2.15],[-2.45,9.40,-1.40]],
    [7,[.55,10.55,-4.4],[1.25,11.05,-5.2],[1.80,10.72,-5.55]],
    [7,[-.65,10.88,-4.25],[-1.50,11.35,-4.9],[-1.95,10.92,-5.35]],
    [8,[.12,11.48,-3.60],[.52,11.62,-2.95],[.94,11.28,-2.46]]
  ];
  B.poste[NOM]={placement:{recul:[2.8,4.2],pas:11.5,souplesse:.38,rayon:9.0,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===2?2:o.niveau===1?1:0;
    const saison=Object.hasOwn(palette,o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const rand=(a,b=0)=>rng(g^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
    const pieces=[],by=new Map();function piece(n,mat,c){if(!by.has(n)){const p={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:c.slice(),groupe:NOM};by.set(n,p);pieces.push(p);}return by.get(n);}
    const bois=piece('tronc',26,[.050,.036,.026]),ram=piece('ramures',26,[.067,.045,.029]);
    const r=rand(1),shift=(r()-.5)*.24;
    const trunk=[[0,0,0],[.04,1.3,-.17],[.15,2.7,-.65],[.28,4.2,-1.25],[.5,5.8,-2.05],[.6,7.3,-2.85],[.45,8.85,-3.38],[.22,10.15,-3.68],[.08,11.15,-3.75],[.03,11.94,-3.76]].map((p,i)=>add(p,[shift*i/9,0,0]));
    const radii=[.47,.34,.30,.255,.218,.173,.127,.087,.045,.008];
    const ids=lod===2?[0,2,4,6,8,9]:lod===1?[0,1,3,5,7,9]:trunk.map((_,i)=>i);
    const fust=lod===0?courbe(trunk,radii):[ids.map(i=>trunk[i]),ids.map(i=>radii[i])];
    tube(bois,...fust,[14,8,5][lod],r()*TAU,.20,true);
    // Empattement irrégulier, racines aériennes courtes qui se fondent au sol.
    for(let i=0;i<[6,3,0][lod];i++){
      const rr=rand(2,i),a=i*TAU/6+.5*rr(),d=[Math.cos(a),0,Math.sin(a)],len=.65+.5*rr();
      tube(bois,[[0,.20,0],add(mul(d,len*.48),[0,.13,0]),add(mul(d,len),[0,.024,0])],[.14,.095,.023],lod===0?7:4,rr()*TAU,.12,true);
    }
    const leafPieces=palette[saison].map((c,i)=>()=>piece('feuille-'+i,27,c));
    const taille=saison==='printemps'?.82:1;
    const fruit=saison==='printemps'?[.24,.27,.055]:saison==='ete'?[.12,.18,.035]:[.16,.079,.023];
    axes.forEach((axe,i)=>{
      const rr=rand(3,i),start=trunk[axe[0]],delta=[(rr()-.5)*.35+shift,0,(rr()-.5)*.30];
      const path=[start,...axe.slice(1).map((p,j)=>add(p,mul(delta,(j+1)/3)))];
      const rad=.16-(axe[0]-3)*.017;
      if(lod===2&&i%3===2&&i!==8)return;
      const idx=lod===2?[0,2,3]:[0,1,2,3];
      const ray=[rad,rad*.66,rad*.31,.009],charp=lod===0?courbe(path,ray):[idx.map(j=>path[j]),idx.map(j=>ray[j])];
      tube(ram,...charp,[8,5,3][lod],rr()*TAU,.13);
      // Cinq bouquets attachés à chaque charpentière, pas un volume sphérique.
      for(let j=0;j<5;j++){
        const t=rand(4,i*5+j),p=j===4?path[3]:mix(path[j===0?0:j<3?1:2],path[j===0?1:j<3?2:3],[.76,.29,.80,.52,1][j]);
        const outward=unit([p[0]-start[0],.10,p[2]-start[2]]),side=[-outward[2],0,outward[0]],sign=j%2===0?1:-1;
        const tip=add(p,add(mul(outward,.26+.36*t()),add(mul(side,sign*(.26+.35*t())),[0,i<2?-.28-.18*t():j>=3?-.20*t():.10+.22*t(),0])));
        if(i<2)tip[1]=Math.max(5.12,tip[1]);
        const center=add(tip,[.06*vent,0,.10*vent]);center[1]=Math.min(11.57,Math.max(i<2?5.20:5.8,center[1]));
        if(lod===0||lod===1&&j%2===0)tube(ram,[p,mix(p,tip,.55),tip],[.032,.019,.004],lod===0?5:3,t()*TAU,.08);
        if(!leafPieces.length||lod===2&&j%2===0)continue;
        // Fleurs discrètes au printemps, samares vertes puis sèches.
        if(lod===0&&j<2||lod===1&&j===0&&i<4){
          const fp=piece(saison==='printemps'?'fleurs':'samares',27,fruit),fr=rand(6,i*5+j);
          for(let m=0;m<(lod===0?2:1);m++){
            const base=add(tip,[.024*(m-.5),-.045-.025*m,.025*(fr()-.5)]),d=unit([.4*(fr()-.5),-1,.4*(fr()-.5)]);
            feuille(fp,base,d,saison==='printemps'?.042:.069,saison==='printemps'?.019:.013,fr()*TAU,1);
          }
        }
        const count=lod===2?(i===0?1:2):[15,4][lod];
        for(let k=0;k<count;k++){
          const q=rand(5,(i*5+j)*24+k),a=k*2.39996323+q()*.8,dist=Math.sqrt((k+.5)/count);
          const dir=unit(add(mul(outward,.48),add(mul(side,Math.cos(a)),[0,-.30+.68*Math.sin(a),0])));
          const pos=lod===2?add(center,add(mul(side,(k-.5)*.51),[0,(k-.5)*.25,0])):add(center,add(mul(outward,.69*dist*Math.sin(a)),add(mul(side,.83*dist*Math.cos(a)),[0,.66*dist*Math.sin(a)+.11*(q()-.5),0])));
          const len=([.42,.83,1.29][lod]*(.80+.45*q()))*taille;
          pos[1]=Math.min(11.89-len*.58,Math.max(4.98+len*.58,pos[1]));
          const teinte=q();const pick=teinte<.21?0:teinte<.53?1:teinte<.84?2:teinte<.94?3:4;
          feuille(leafPieces[pick](),pos,dir,len,len*([.39,.45,.49][lod]),q()*TAU+vent*.16,lod);
        }
      }
    });
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
