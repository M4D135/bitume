(function(B){'use strict';B.poste=B.poste||{};
  const NOM='sapin-miniature-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Quatre pigments persistants : aucun sapin caduc en hiver. Jeunes pousses
  // plus fraîches au printemps, pointes bronze en automne, aiguilles ternies en hiver.
  const PALETTE={
    printemps:[[.024,.039,.010],[.045,.071,.016],[.077,.104,.022],[.135,.166,.035]],
    ete:[[.022,.031,.007],[.036,.052,.010],[.065,.080,.016],[.100,.120,.025]],
    automne:[[.022,.031,.007],[.046,.055,.012],[.082,.083,.019],[.150,.096,.016]],
    hiver:[[.019,.027,.009],[.034,.044,.013],[.057,.065,.022],[.095,.087,.027]]
  };
  // Volumes fermés avec orientation par volume signé ; interpolation des
  // normales sur chaque rameau, sans lisser à travers les intersections.
  function mesh(piece,p,f){
    const origin=p[0];let vol=0;
    for(const [a,b,c] of f)vol+=dot(sub(p[a],origin),cross(sub(p[b],origin),sub(p[c],origin)));
    if(vol<0)f=f.map(([a,b,c])=>[a,c,b]);
    const normals=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        normals[i]=add(normals[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return n;
    });
    const smooth=normals.map(unit);
    f.forEach((t,i)=>{
      const n=faces[i];
      // Aux pointes très aiguës, garder la normale dans l'hémisphère de la face.
      const ns=t.map(j=>{const s=smooth[j],d=dot(s,n);return d>.08?s:unit(add(s,mul(n,.12-d)));});
      piece.tri.push([...t.map(j=>p[j]),...ns]);
    });
  }
  const radial=(a)=>[Math.cos(a),0,Math.sin(a)];
  const side=(a)=>[-Math.sin(a),0,Math.cos(a)];
  const up=[0,1,0];
  // Rameau fuselé : les quatre sommets de section donnent une véritable
  // épaisseur, tandis que les bouquets latéraux prolongent sa courbure.
  function branch(piece,root,a,L,drop,w,h,r){
    const d=radial(a),s=side(a),tip=add(root,add(mul(d,L),add(mul(s,L*.09*(r()-.5)),mul(up,-drop))));
    const c=add(root,add(mul(d,L*.43),mul(up,h*.18)));
    const p=[root,tip,add(c,mul(s,w)),add(c,mul(up,h)),add(c,mul(s,-w)),add(c,mul(up,-h*.70))],f=[];
    for(let i=0;i<4;i++){const j=(i+1)%4;f.push([0,2+i,2+j],[1,2+j,2+i]);}
    mesh(piece,p,f);
  }
  // Bouquet latéral, petit fuseau de six faces. La pointe est plus basse
  // que son attache, sans cartes alpha ni triangles isolés.
  function sprig(piece,root,a,L,drop,w,h,r){
    const d=radial(a),s=side(a),mid=add(root,add(mul(d,L*.44),mul(up,h*.18)));
    const tip=add(root,add(mul(d,L),mul(up,-drop)));
    mesh(piece,[root,tip,add(mid,mul(up,h)),add(mid,add(mul(s,w),mul(up,-h*.5))),add(mid,add(mul(s,-w),mul(up,-h*.5)))],[[0,2,3],[0,3,4],[0,4,2],[1,3,2],[1,4,3],[1,2,4]]);
  }
  function trunk(piece,axis,low){
    const n=low?3:6,p=[],f=[];
    for(let k=0;k<2;k++)for(let i=0;i<n;i++){
      const a=i*TAU/n,r=k?.007:.030*(1+.07*Math.cos(3*a));p.push(add(axis(k?1.12:0),mul(radial(a),r)));
    }
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j],[i,n+j,n+i]);}
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);
    mesh(piece,p,f);
  }
  function leader(piece,axis,low,phase){
    const n=low?4:6,p=[axis(.970)],f=[];
    for(let i=0;i<n;i++)p.push(add(axis(1.075),mul(radial(phase+i*TAU/n),.035)));
    p.push(axis(1.2));
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([0,1+i,1+j],[n+1,1+j,1+i]);}
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[.55,3.8],pas:.95,souplesse:.20,rayon:.48,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},low=o.niveau===1,r=rng(seed(o.graine));
      const pal=Object.hasOwn(PALETTE,o.saison)?PALETTE[o.saison]:PALETTE.automne;
      const pieces=[],by=Object.create(null);
      function piece(name,mat,couleur){if(!by[name]){by[name]={nom:'poste-'+NOM+'-'+name,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[name]);}return by[name];}
      const phase=r()*TAU,lean=.018*(r()-.35),dir=radial(phase);
      const axis=y=>add([0,y,0],mul(dir,lean*(y/1.2)**2));
      const foliage=i=>piece('aiguilles-'+i,27,pal[i]);
      trunk(piece('tronc',26,[.050,.036,.026]),axis,low);
      const heights=[.270,.399,.528,.657,.786,.904,1.010];
      const lengths=[.378,.351,.310,.266,.221,.173,.123];
      const counts=[7,7,6,6,5,5,4];
      for(let k=0;k<7;k++){
        const n=counts[k],start=phase+k*2.39996323+.20*(r()-.5);
        if(low){
          const L=lengths[k],y=heights[k],p=[axis(y+L*.30),axis(y-L*.21)],f=[];
          for(let i=0;i<8;i++){
            const a=start+i*TAU/8+.15*(r()-.5),l=L*(i%2?.61+.10*r():.92+.15*r());
            p.push(add(axis(y-L*(i%2?.05:.20)),mul(radial(a),l)));
          }
          for(let i=0;i<8;i++){const j=(i+1)%8;f.push([0,2+i,2+j],[1,2+j,2+i]);}
          mesh(foliage(k%3===0?2:1),p,f);
          if(k<3){const a=start+TAU*.28;sprig(foliage(k===0?3:2),axis(y),a,L*.97,L*.29,L*.13,L*.10,r);}
          continue;
        }
        // Coeur étroit et sombre : masque le vide autour du fût, sans
        // transformer les rameaux retombants en un empilement de cônes.
        const y0=heights[k],rad=lengths[k]*.31,core=[axis(y0-.065),axis(y0+.083)],cf=[];
        for(let i=0;i<4;i++)core.push(add(axis(y0),mul(radial(start+i*TAU/4),rad)));
        for(let i=0;i<4;i++){const j=(i+1)%4;cf.push([0,2+i,2+j],[1,2+j,2+i]);}
        mesh(foliage(0),core,cf);
        for(let i=0;i<n;i++){
          const a=start+i*TAU/n+.24*(r()-.5),L=lengths[k]*(.86+.25*r());
          const y=heights[k]+.036*(r()-.5),root=axis(y);
          const drop=L*(.16+.13*r()),w=L*(.22+.05*r()),h=L*(.15+.04*r());
          const shade=(i+2*k)%5===0?0:((i+k)%3===0?2:1);
          branch(foliage(shade),root,a,L,drop,w,h,r);
          // Deux bouquets alternés par rameau, avec pousses de longueur
          // légèrement variable selon la saison. Les attaches sont enfouies.
          const pousse=o.saison==='printemps'?1.04:o.saison==='hiver'?.94:1;
          for(let j=0;j<2;j++){
            const sign=(i+k+j)%2?1:-1,t=[.29,.50][j];
            const attach=add(root,add(mul(radial(a),L*t),mul(up,-drop*t*.35)));
            sprig(foliage((i+k+j)%6===0?3:((i+j)%3===0?1:2)),attach,a+sign*(.62+.23*r()),L*([.70,.52][j])*(.92+.13*r())*pousse,drop*(.64-.10*j),w*(.73-.11*j),h*(.69-.12*j),r);
          }
        }
      }
      leader(foliage(2),axis,low,phase);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
