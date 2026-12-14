(function(B){'use strict';B.poste=B.poste||{};
  // Rhododendron ferrugineux : coussin persistant, feuilles en rosettes.
  const TAU=2*Math.PI, Y=[0,1,0];
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 50;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(d){const u=unit(cross(Math.abs(d[1])<.95?Y:[1,0,0],d));return [u,cross(d,u)];}
  // Deux éventails orientés, volume fermé, normales pondérées par angle.
  function mesh(p,pts,n){const faces=[],norm=pts.map(()=>[0,0,0]);
    for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;faces.push([0,k,j],[1,j,k]);}
    for(const f of faces){const normal=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(let j=0;j<3;j++){const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);
        norm[i]=add(norm[i],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=norm.map(unit);
    for(const f of faces){const normal=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      p.tri.push([...f.map(i=>pts[i]),...f.map(i=>dot(smooth[i],normal)>1e-6?smooth[i]:normal)]);}}
  function lens(p,a,b,w,h,n,roll=0,belly=.47){const d=unit(sub(b,a)),[u,v]=frame(d),c=mix(a,b,belly),pts=[a,b];
    for(let i=0;i<n;i++){const t=TAU*i/n;const x=w*Math.cos(t),y=h*Math.sin(t);
      pts.push(add(c,add(mul(u,x*Math.cos(roll)-y*Math.sin(roll)),mul(v,x*Math.sin(roll)+y*Math.cos(roll)))));}
    mesh(p,pts,n);}
  // Limbe elliptique à nervure saillante, six points sur le pourtour.
  function leaf(p,a,b,w,roll){const d=unit(sub(b,a)),[u,v]=frame(d),c=mix(a,b,.48);
    const side=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),up=cross(d,side);
    const pts=[add(c,mul(up,-.0025)),add(c,mul(up,.009)),b,
      add(mix(a,b,.70),mul(side,w*.83)),add(mix(a,b,.29),mul(side,w)),a,
      add(mix(a,b,.29),mul(side,-w)),add(mix(a,b,.70),mul(side,-w*.83))];
    // Le pourtour est direct dans le repère (d, side, up).
    mesh(p,pts,6);}
  // Corolle en trompette, cinq lobes et cinq échancrures, revers fermé.
  function flower(p,c,d,r,phase){d=unit(d);const [u,v]=frame(d),pts=[add(c,mul(d,-.026)),add(c,mul(d,-.003))];
    for(let i=0;i<10;i++){const t=phase+i*TAU/10,s=i%2?.84:1;
      pts.push(add(c,add(mul(d,i%2?.007:.014),add(mul(u,r*s*Math.cos(t)),mul(v,r*s*Math.sin(t))))));}
    mesh(p,pts,10);}
  const palettes={
    printemps:[[.038,.080,.025],[.067,.123,.039],[.100,.158,.054]],
    ete:[[.028,.060,.019],[.049,.091,.028],[.075,.121,.038]],
    automne:[[.033,.056,.019],[.054,.080,.027],[.083,.104,.038]],
    hiver:[[.026,.041,.018],[.044,.065,.025],[.068,.086,.036]]};
  B.poste['rhododendron']={placement:{recul:[1.2,5],pas:3.2,souplesse:.20,rayon:1.6,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const fleuri=saison==='printemps'||saison==='ete',pieces=[],map=Object.create(null);
      const piece=(nom,mat,couleur)=>map[nom]||(pieces.push(map[nom]={nom:'poste-rhododendron-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'rhododendron'}),map[nom]);
      const feuilles=palettes[saison].map((c,i)=>piece('feuille'+i,27,c));
      const fond=piece('interieur',27,palettes[saison][0].map(v=>v*.60));
      const bois=piece('bois',26,[.078,.038,.020]);
      const roses=fleuri?[[.55,.064,.175],[.72,.133,.280],[.40,.036,.113]].map((c,i)=>piece('corolle'+i,27,c)):[];
      const fruit=saison==='automne'?piece('capsules',26,[.145,.066,.030]):null;
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      for(let i=0;i<32;i++){
        const r=rng(g^Math.imul(i+1,0x9e3779b1)),tier=i<14?0:i<25?1:2,j=i-(tier===0?0:tier===1?14:25),n=tier===0?14:tier===1?11:7;
        const a=TAU*j/n+tier*.78+(r()-.5)*.24,rad=[.91,.60,.25][tier]+(r()-.5)*.14;
        const h=[.24,.47,.69][tier]+(r()-.5)*.12;
        if(loin&&i%2)continue;
        const c=[rad*Math.cos(a)+vent*h*.055,h,rad*Math.sin(a)],root=[c[0]*.37,0,c[2]*.37];
        const woodTip=mix(root,c,.96);
        if((!loin&&i%2===0)||(loin&&i%8===0))lens(bois,root,woodTip,.014,.013,4,a,.31);
        // Des masses internes ombrées, plus petites que les rosettes visibles.
        if(loin){lens(fond,[c[0],Math.max(.035,c[1]-.30),c[2]],add(c,[0,.12,0]),.30,.26,3,a,.55);
          if(i%4===0){const t=TAU*i/32,lower=[.55*Math.cos(t),.27,.55*Math.sin(t)];
            lens(feuilles[i%3],add(lower,[0,-.18,0]),add(lower,[0,.21,0]),.33,.27,4,t,.48);}}
        else if(i%4===0){
          const angle=TAU*i/32+.28,rad=.58+.14*r(),lower=[rad*Math.cos(angle),.19+.075*r(),rad*Math.sin(angle)];
          lens(fond,add(lower,[0,-.08,0]),add(lower,[0,.24,0]),.21,.17,4,angle,.51);
          for(let j=0;j<7;j++){const az=angle+j*TAU/7+(r()-.5)*.24,base=add(lower,[.055*Math.cos(az),.025+.15*r(),.055*Math.sin(az)]);
            lens(feuilles[(i+j+1)%3],base,add(base,[.28*Math.cos(az),-.055+.10*r(),.28*Math.sin(az)]),.064,.009,4,(r()-.5)*.4,.46);}}
        const phase=r()*TAU;
        for(let k=0;k<(loin?0:6);k++){
          const az=phase+k*TAU/6+(r()-.5)*.4,rr=.035+.045*r(),base=add(c,[rr*Math.cos(az),-.035+.07*r(),rr*Math.sin(az)]);
          const length=.22+.09*r(),rise=-.060+.145*r();
          const tip=add(base,[length*Math.cos(az),rise,length*Math.sin(az)]);
          leaf(feuilles[(i+k)%3],base,tip,.046+.015*r(),(r()-.5)*.7);
        }
        if(loin){const az=a+(phase/TAU-.5)*.8;const b=add(c,[.16*Math.cos(az),.045,.16*Math.sin(az)]);
          lens(feuilles[i%3],add(c,[0,-.05,0]),b,.115,.045,4,.2,.46);}
        // Les corymbes terminaux laissent des plages vertes entre eux.
        if(fleuri&&(i%4===0||i%4===3&&i!==15&&i!==31)){
          for(let k=0;k<(loin?1:3);k++){
            const az=phase+k*TAU/3,rr=loin?0:.047+.018*r();
            const pos=add(c,[rr*Math.cos(az),.105+.029*r(),rr*Math.sin(az)]);
            if(loin)lens(roses[i%3],add(pos,[0,-.085,0]),add(pos,[0,.035,0]),.09,.075,4,0,.52);
            else flower(roses[(i+k)%3],pos,[.51*Math.cos(az),.82,.51*Math.sin(az)],.052+.013*r(),phase+k);
          }
        }else if(fruit&&i%3===0){const pos=add(c,[0,.085,0]);
          lens(fruit,pos,add(pos,[.013,.042,.008]),.012,.011,4,a);}
      }
      // Ajustement de l'encombrement : diamètre 2,5 m, sommet 1 m,
      // sans déformer les normales (recalcul inverse-transposé).
      const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
      for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)for(let d=0;d<3;d++){lo[d]=Math.min(lo[d],t[k][d]);hi[d]=Math.max(hi[d],t[k][d]);}
      const s=[2.5/(hi[0]-lo[0]),1/(hi[1]-lo[1]),2.5/(hi[2]-lo[2])],offset=[(hi[0]+lo[0])/2,lo[1],(hi[2]+lo[2])/2];
      // Plusieurs triangles référencent un même sommet : produire des copies.
      for(const p of pieces)for(const t of p.tri){for(let k=0;k<3;k++)t[k]=t[k].map((v,d)=>(v-offset[d])*s[d]);const f=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let k=3;k<6;k++){const n=unit(t[k].map((v,d)=>v/s[d]));t[k]=dot(f,n)>1e-6?n:f.slice();}}
      return pieces.filter(p=>p.tri.length);
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
