(function(B){'use strict';B.poste=B.poste||{};
  // x avant, y haut, z droite. Les couleurs sont lineaires.
  const NOM='flaque-creux-a', TAU=2*Math.PI;
  const palette={
    enrobe:[7,[.075,.062,.055]], humide:[7,[.052,.045,.040]],
    eau:[16,[.036,.043,.046]], silex:[23,[.13,.119,.105]],
    gris:[23,[.083,.081,.075]], sombre:[23,[.052,.048,.045]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 295;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Faces orientees explicitement. Les groupes de lissage sont independants
  // aux ruptures de pente (dessous, parois, surface libre de l'eau).
  function mesh(piece,points,faces){
    const normals=points.map(()=>[0,0,0]);
    const nf=faces.map(([i,j,k])=>unit(cross(sub(points[j],points[i]),sub(points[k],points[i]))));
    faces.forEach((f,i)=>f.forEach(v=>{for(let a=0;a<3;a++)normals[v][a]+=nf[i][a];}));
    faces.forEach((f,i)=>{
      const ns=f.map(v=>{const n=unit(normals[v]);return dot(n,nf[i])>1e-6?n:nf[i];});
      piece.tri.push([...f.map(v=>points[v]),...ns]);
    });
  }
  function ring(piece,inner,outer){
    const n=inner.length,f=[];
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,n+j,n+i],[i,j,n+j]);}
    mesh(piece,inner.concat(outer),f);
  }
  function topFan(piece,rim,center,up){
    const n=rim.length,f=[];
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push(up?[n,j,i]:[n,i,j]);}
    mesh(piece,rim.concat([center]),f);
  }
  function wall(piece,top,bottom,inward){
    const n=top.length,f=[];
    for(let i=0;i<n;i++){const j=(i+1)%n;
      if(inward)f.push([i,n+i,n+j],[i,n+j,j]);else f.push([i,j,n+j],[i,n+j,n+i]);
    }
    mesh(piece,top.concat(bottom),f);
  }
  const lower=(r,y)=>r.map(p=>[p[0],y,p[2]]);
  function stone(piece,x,z,y,size,az,r,n){
    const p=[[x,y-size*.31,z],[x+size*.09,y+size*.37,z-size*.08]],f=[];
    for(let k=0;k<n;k++){
      const a=az+k*TAU/n,rr=size*(.35+.15*r());
      p.push([x+rr*Math.cos(a),y+size*(r()-.5)*.24,z+rr*.74*Math.sin(a)]);
    }
    for(let k=0;k<n;k++){const i=2+k,j=2+(k+1)%n;f.push([0,i,j],[1,j,i]);}
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,.65],pas:7.5,souplesse:0,rayon:1.10,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const r=rng(s), detail=rng(s^0x9e3779b9), n=loin?12:48, pieces=[], map=Object.create(null);
      function piece(k){if(!map[k]){const [mat,couleur]=palette[k];map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(map[k]);}return map[k];}
      // Contour commun aux LOD : lobes de basse frequence et petites echancrures.
      const phase=r()*TAU, p2=r()*TAU, p3=r()*TAU;
      function forme(a){
        const l=1+.095*Math.sin(3*a+phase)+.055*Math.cos(5*a+p2)+.023*Math.sin(11*a+p3);
        return [.8*Math.cos(a)*l,.40*Math.sin(a)*l+.035*Math.sin(2*a+phase)];
      }
      // Calibrage sur un contour dense, identique pour les deux niveaux.
      let lo=Infinity,hi=-Infinity,alo=0,ahi=0;
      for(let i=0;i<256;i++){const a=i*TAU/256,x=forme(a)[0];if(x<lo){lo=x;alo=a;}if(x>hi){hi=x;ahi=a;}}
      const sx=1.6/(hi-lo),cx=(hi+lo)/2, eauY=.012;
      const bord=[],mouille=[],sec=[],dehors=[],fond=[];
      const angles=Array.from({length:n},(_,i)=>i*TAU/n);
      for(const a of [alo,ahi])angles[Math.round(a*n/TAU)%n]=a;
      angles.sort((a,b)=>a-b);
      for(const a of angles){
        const q=forme(a), x=(q[0]-cx)*sx,z=q[1];
        const langue=.5+.28*Math.sin(6*a+p3)+.22*Math.cos(9*a+p2);
        bord.push([x,eauY,z]);
        mouille.push([x*(1.018+.082*langue),.017+.0025*Math.sin(7*a+p2),z*(1.035+.165*langue)]);
        sec.push([x*(1.105+.14*langue),.021+.003*Math.sin(5*a+phase),z*(1.205+.22*langue)]);
        dehors.push([x*1.28,0,z*1.55]);
        fond.push([x*.80,.003,z*.78]);
      }
      // Le volume d'enrobe est partitionne en un anneau sec et un disque humide.
      // Les faces internes sont sous la surface, a hauteur distincte du plan d'eau.
      const dry=piece('enrobe'), wet=piece('humide'), water=piece('eau');
      const base=-.018, outerBottom=lower(dehors,base), secBottom=lower(sec,base);
      ring(dry,sec,dehors); wall(dry,dehors,outerBottom,false);
      wall(dry,sec,secBottom,true); ring(dry,outerBottom,secBottom); // orientation inverse du dessus
      ring(wet,mouille,sec);ring(wet,bord,mouille);ring(wet,fond,bord);
      topFan(wet,fond,[0,.001,0],true);wall(wet,sec,secBottom,false);topFan(wet,secBottom,[0,base,0],false);
      // Un plan d'eau distinct, parfaitement horizontal, bord immerge.
      topFan(water,bord,[0,eauY,0],true);
      const waterBottom=lower(bord,.007);
      wall(water,bord,waterBottom,false);topFan(water,waterBottom,[0,.007,0],false);
      // Echantillonnage barycentrique de la rive reellement triangulee :
      // les grains restent ancres meme sur les longues faces du LOD 1.
      function pointRive(inner,outer,u,t){
        const i=Math.floor(u)%n,j=(i+1)%n,f=u-Math.floor(u);
        const verts=f>=t?[inner[i],inner[j],outer[j]]:[inner[i],outer[j],outer[i]];
        const poids=f>=t?[1-f,f-t,t]:[1-t,f,t-f];
        return verts[0].map((_,a)=>verts.reduce((sum,v,k)=>sum+v[a]*poids[k],0));
      }
      const count=loin?6:84;
      for(let i=0;i<count;i++){
        const u=n*(i+detail()*.85)/count;
        const dedans=i%7===0, dehorsSec=i%6===1;
        const point=dedans?pointRive(fond,bord,u,.95+.045*detail()):dehorsSec?
          pointRive(sec,dehors,u,.12+.70*detail()):pointRive(bord,mouille,u,.06+.91*detail());
        const size=.010+.007*detail();
        stone(piece(['silex','gris','sombre'][i%3]),point[0],point[2],point[1]+size*.15,size,detail()*TAU,detail,loin?3:5);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
