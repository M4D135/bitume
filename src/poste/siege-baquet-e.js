(function(B){'use strict';B.poste=B.poste||{};
  const NOM='siege-baquet-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  // Profil médian, de la cuisse vers la tête : x, y, demi-largeur, aile, normale x/y, arche.
  const R=[
    [.315,.077,.192,.023,0,1,0], [.257,.053,.224,.082,.08,1,0],
    [.120,.029,.252,.132,.10,1,0], [-.020,.013,.260,.150,.18,1,0],
    [-.135,.045,.253,.148,.49,.87,0], [-.223,.108,.231,.130,.78,.62,0],
    [-.277,.202,.210,.101,.93,.36,0], [-.320,.356,.226,.139,.96,.28,0],
    [-.355,.520,.267,.120,.97,.24,0], [-.380,.610,.285,.063,.97,.24,0],
    [-.402,.695,.270,.033,.96,.28,.006], [-.426,.790,.223,.026,.96,.28,.025],
    [-.440,.845,.157,.021,.96,.28,.056]
  ];
  function profil(t){const i=Math.min(R.length-2,Math.floor(t));return mix(R[i],R[i+1],t-i);}
  function normal(t){const r=profil(t);return unit([r[4],r[5],0]);}
  function point(t,z){const r=profil(t),a=Math.abs(z),v=r[3]*Math.pow(a,3.2),n=normal(t);
    // Les extrémités des lumières sont chanfreinées sur le maillage proche.
    const bordSlot=(t===9||t===10), zz=bordSlot&&a===.60?Math.sign(z)*.56:bordSlot&&a===.18?Math.sign(z)*.22:z;
    return [r[0]+v*n[0],r[1]+v*n[1]-r[6]*a*a,r[2]*zz];}
  function hash(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  // Normales par angle, séparées uniquement aux replis très aigus.
  function mesh(piece,p,f){const sums=p.map(()=>[0,0,0]), faces=[];
    for(const ids of f){const [a,b,c]=ids.map(i=>p[i]),n=unit(cross(sub(b,a),sub(c,a)));faces.push(n);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        sums[i]=add(sums[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=sums.map(v=>Math.hypot(...v)>1e-10?unit(v):[0,1,0]);
    f.forEach((ids,k)=>piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(smooth[i],faces[k])>.07?smooth[i]:faces[k])]));
  }
  // Double peau fermée. Les cellules omises créent des ouvertures traversantes ;
  // les chants sont construits depuis les arêtes libres, sans obturer les trous.
  function slab(piece,ts,zs,front,back,skip){const p=[],f=[],edges=new Map(),l=zs.length,N=ts.length*l;
    for(const fn of [front,back])for(const t of ts)for(const z of zs)p.push(fn(t,z));
    function edge(a,b){const k=Math.min(a,b)+','+Math.max(a,b);if(edges.has(k))edges.delete(k);else edges.set(k,[a,b]);}
    for(let i=0;i<ts.length-1;i++)for(let j=0;j<l-1;j++){
      if(skip&&skip(ts[i],ts[i+1],zs[j],zs[j+1]))continue;
      const a=i*l+j,b=a+l,c=b+1,d=a+1;
      f.push([a,b,c],[a,c,d],[a+N,c+N,b+N],[a+N,d+N,c+N]);
      edge(a,b);edge(b,c);edge(c,d);edge(d,a);
    }
    for(const [a,b] of edges.values())f.push([b,a,a+N],[b,a+N,b+N]);
    mesh(piece,p,f);
    const next=new Map(edges.values()),loops=[];
    while(next.size){const start=next.keys().next().value,loop=[];let i=start;
      do{loop.push({p:mix(p[i],p[i+N],.5),n:normal(ts[Math.floor(i/l)])});const j=next.get(i);next.delete(i);i=j;}while(i!==start);
      loops.push(loop);}
    return loops;
  }
  // Jonc en carbone roulé, y compris les quatre chants des passages de sangle.
  function roll(piece,loop,r,sides){const p=[],f=[],len=loop.length;
    for(let i=0;i<len;i++){const a=loop[i],d=unit(sub(loop[(i+1)%len].p,loop[(i+len-1)%len].p));
      const v=unit(cross(d,a.n)),u=cross(v,d);
      for(let j=0;j<sides;j++){const w=j*TAU/sides;p.push(add(a.p,add(mul(u,r*Math.cos(w)),mul(v,r*Math.sin(w)))));}}
    for(let i=0;i<len;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=((i+1)%len)*sides+(j+1)%sides,d=((i+1)%len)*sides+j;f.push([a,b,c],[a,c,d]);}
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.9,souplesse:0,rayon:.58,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const h=Math.imul(hash(o.graine)^0x85ebca6b,0x9e3779b1)>>>0;
      const teinte=1+(((h>>>16)&255)/255-.5)*.09, tension=.98+((h&255)/255)*.04;
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.map(x=>x*teinte),groupe:NOM};pieces.push(p);return p;}
      const coque=piece('coque-carbone',7.125,[.019,.021,.024]);
      const ts=loin?[0,3,6,9,10,12]:[0,1,2,3,4,5,6,7,8,9,9.14,9.86,10,11,11.55,12],zs=loin?[-1,-.60,-.18,0,.18,.60,1]:[-1,-.83,-.60,-.18,0,.18,.60,.83,1];
      const loops=slab(coque,ts,zs,point,(t,z)=>sub(point(t,z),mul(normal(t),.012)),(a,b,c,d)=>a>=9&&b<=10&&((c===-.60&&d===-.18)||(c===.18&&d===.60)));
      if(!loin){const bord=piece('joncs-roules',7.125,[.026,.028,.031]);
        for(const loop of loops)roll(bord,loop,loop.length>12?.009:.0055,5);}
      // Interpolation dans la triangulation réelle de la coque : pas de traversée au LOD.
      function surface(t,z){let i=0,j=0;while(i<ts.length-2&&t>ts[i+1])i++;while(j<zs.length-2&&z>zs[j+1])j++;
        const u=(t-ts[i])/(ts[i+1]-ts[i]),v=(z-zs[j])/(zs[j+1]-zs[j]),a=point(ts[i],zs[j]),c=point(ts[i+1],zs[j+1]);
        return u>=v?add(mul(a,1-u),add(mul(point(ts[i+1],zs[j]),u-v),mul(c,v))):add(mul(a,1-v),add(mul(point(ts[i],zs[j+1]),v-u),mul(c,u)));}
      // Les creux de capitonnage sont de vrais retraits du cuir, non des traits peints.
      function pad(p,rows,cols,epaisseur){const z0=cols[0],z1=cols[cols.length-1],a=rows[0][0],b=rows[rows.length-1][0];
        const ts=rows.map(r=>r[0]),weight=new Map(rows);
        const peau=(t,z,d)=>{const w=weight.get(t),u=(z-z0)/(z1-z0),v=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.63);
          const pli=Math.min(.10,(b-a)*.15)*Math.pow(Math.abs(2*u-1),3);
          const t2=loin?t:t===a?t+pli:t===b?t-pli:t;
          const z2=loin?z:(z0+z1)/2+(z-(z0+z1)/2)*(.91+.09*w);
          return add(surface(t2,z2),mul(normal(t2),d ? .009+epaisseur*tension*w*v : .004));};
        slab(p,ts,cols,(t,z)=>peau(t,z,true),(t,z)=>peau(t,z,false),null);
      }
      const cuir=piece('cuir-capitonne',28,[.039,.035,.032]);
      const c=loin?[-.60,0,.60]:[-.62,-.51,-.26,0,.26,.51,.62];
      if(loin){
        pad(cuir,[[.25,.25],[3,1],[5.9,.25]],c,.045);
        pad(cuir,[[6.03,.20],[7.55,1],[8.86,.20]],c,.046);
      }else{
        // Trois coussins indépendants par assise : le fond sombre paraît entre les bourrelets.
        pad(cuir,[[.38,.13],[1,1],[1.55,.8],[1.96,.13]],c,.044);
        pad(cuir,[[2.04,.13],[2.55,1],[3,.86],[3.55,.13]],c,.044);
        pad(cuir,[[3.63,.13],[4,.8],[4.62,1],[5,.77],[5.65,.13]],c,.044);
        for(const [a,b] of [[5.9,6.95],[7.02,7.88],[7.95,8.86]])
          pad(cuir,[[a,.13],[(a+b)/2,1],[b,.13]],c,.043);
      }
      pad(cuir,loin?[[10.25,.65],[11.9,.65]]:[[10.25,.16],[10.55,.8],[11.12,1],[11.6,.8],[11.9,.16]],c,.027);
      const flanc=piece('cuir-renforts',28,[.032,.028,.026]);
      for(const s of [-1,1]){const cols=(loin?[.62,.94]:[.60,.72,.83,.94]).map(v=>s*v).sort((a,b)=>a-b);
        // Le LOD garde un sommet central par flanc, en réduisant les stations.
        const colsL=loin?(s<0?[-.94,-.78,-.62]:[.62,.78,.94]):cols;
        pad(flanc,loin?[[.35,.22],[3,1],[6,.8],[8.65,.22]]:[[.95,.12],[1.4,.70],[2,1],[3,1],[4,.87],[5,.74],[6,.66],[7,.86],[8,.70],[8.65,.12]],colsL,.034);}
      // Pied de coque à y=0, identique pour les deux niveaux.
      let min=Infinity;for(const p of pieces)for(const tr of p.tri)for(let k=0;k<3;k++)min=Math.min(min,tr[k][1]);
      const seen=new Set();for(const p of pieces)for(const tr of p.tri)for(let k=0;k<3;k++){const v=tr[k];if(!seen.has(v)){seen.add(v);v[1]-=min;}}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
