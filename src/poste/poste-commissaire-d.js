(function(B){'use strict';B.poste=B.poste||{};
  const NOM='poste-commissaire-d', PALETTE={
    bois:[26,[.144,.125,.103]], gris:[26,[.183,.168,.143]], clair:[26,[.222,.205,.174]],
    bout:[26,[.101,.081,.060]], fibre:[26,[.084,.071,.056]], usure:[26,[.249,.226,.183]],
    zinc:[17,[.182,.187,.178]], zincVieux:[17,[.140,.149,.143]], pli:[17,[.247,.245,.224]],
    rouille:[18.125,[.105,.050,.025]], fer:[1.125,[.125,.117,.102]],
    pierre:[23,[.133,.128,.113]], poussiere:[18.125,[.181,.147,.105]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  B.poste[NOM]={placement:{recul:[2.2,5.5],pas:75,souplesse:0,rayon:Math.SQRT2,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, hasard=rng(seed(o.graine));
      const pieces=[], table=Object.create(null);
      function piece(k){if(!table[k]){const [mat,couleur]=PALETTE[k];table[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[k]);}return table[k];}
      // Prisme convexe, bords adoucis sur les fibres longues, bouts à arêtes nettes.
      // u et v constituent la section ; le repère est orthonormé même en pente.
      function barre(k,a,b,large,epais,ref=[0,0,1],chanfrein=0){
        const w=unit(sub(b,a)),u=unit(sub(ref,mul(w,dot(ref,w)))),v=cross(w,u);
        const h=large/2,d=epais/2,c=Math.min(chanfrein,h*.25,d*.25);
        const ring=c>0?[[-h+c,-d],[h-c,-d],[h,-d+c],[h,d-c],[h-c,d],[-h+c,d],[-h,d-c],[-h,-d+c]]:[[-h,-d],[h,-d],[h,d],[-h,d]];
        const n=ring.length, p=ring.map(([x,y])=>add(a,add(mul(u,x),mul(v,y)))),q=p.map(x=>add(x,sub(b,a)));
        const tr=piece(k).tri, ns=ring.map(([x,y],i)=>{const j=(i+1)%n;return unit(add(mul(u,ring[j][1]-y),mul(v,x-ring[j][0])));});
        for(let i=0;i<n;i++){
          const j=(i+1)%n, normal=ns[i];
          // Seuls les petits chanfreins interpolent entre les grandes faces planes.
          const na=n===8&&i%2?unit(add(ns[(i+n-1)%n],normal)):normal;
          const nb=n===8&&i%2?unit(add(ns[j],normal)):normal;
          tr.push([p[i],p[j],q[j],na,nb,nb],[p[i],q[j],q[i],na,nb,na]);
        }
        for(let i=1;i<n-1;i++)tr.push([p[0],p[i+1],p[i],mul(w,-1),mul(w,-1),mul(w,-1)],[q[0],q[i],q[i+1],w,w,w]);
      }
      const Bx=(k,x0,x1,y0,y1,z0,z1,c=0)=>barre(k,[x0,(y0+y1)/2,(z0+z1)/2],[x1,(y0+y1)/2,(z0+z1)/2],z1-z0,y1-y0,[0,0,1],c);
      const By=(k,x,y0,y1,z,l,p,c=0)=>barre(k,[x,y0,z],[x,y1,z],l,p,[0,0,1],c);
      const Bz=(k,z0,z1,x0,x1,y0,y1,c=0)=>barre(k,[(x0+x1)/2,(y0+y1)/2,z0],[(x0+x1)/2,(y0+y1)/2,z1],x1-x0,y1-y0,[1,0,0],c);
      const ch=loin?0:.003, teinte=()=>['bois','gris','gris','clair'][Math.floor(hasard()*4)];
      const pente=x=>2.60-(x+1)*.13;
      // Les quatre appuis en béton, les solives et le contreventement restent au LOD1.
      for(const x of [-.84,.12])for(const z of [-.80,.80]){
        Bx('pierre',x-.09,x+.09,0,.085,z-.09,z+.09,ch);
        By('bois',x,.065,pente(x)-.105,z,.102,.102,ch);
      }
      for(const z of [-.76,.76]) Bx('bout',-.91,.24,.53,.655,z-.053,z+.053,ch);
      for(const x of [-.82,.14]) Bz('bout',-.88,.88,x-.05,x+.05,.53,.655,ch);
      if(!loin){
        for(const z of [-.80,.80])barre('bois',[-.84,.24,z],[.12,.54,z],.063,.075,[0,0,1],ch);
        Bz('bout',-.79,.79,-.88,-.80,.32,.40,ch);
        Bz('bout',-.88,.88,-.40,-.32,.56,.655,ch);
      }
      // Platelage. Les intervalles irréguliers font lire chaque planche, sans texture.
      if(loin) Bz(teinte(),-.89,.89,-.94,.25,.645,.72);
      else for(let j=0;j<12;j++){
        const z=-.89+j*1.78/12, g=.003+hasard()*.004;
        Bx(teinte(),-.94,.25,.646,.72,z+g,z+1.78/12-g,ch);
      }
      // Quatre marches à claire-voie et leurs deux limons, toutes dans l'enveloppe.
      for(const z of [-.35,.35]){
        barre('bout',[.24,.62,z],[.955,.055,z],.067,.135,[0,0,1],ch);
        Bx('pierre',.86,.995,0,.028,z-.055,z+.055,ch);
      }
      for(let j=0;j<4;j++){
        const x=.25+j*.1875, y=.72-j*.18;
        Bx(loin?'gris':teinte(),x+.004,x+.1875,y-.046,y,-.395,.395,ch);
        if(!loin) Bx('usure',x+.161,x+.181,y+.0003,y+.002,-.37,.37,.0004);
      }
      // Garde-corps à 0,95 m du sol de la plateforme : ouverture centrale côté piste.
      for(const z of [-.80,.80]){
        Bx('gris',-.86,.20,1.63,1.70,z-.043,z+.043,ch);
        Bx('bois',-.86,.20,1.10,1.15,z-.032,z+.032,ch);
        for(const x of (loin?[-.35]:[-.61,-.35,-.10]))By('bois',x,.72,1.65,z,.042,.044,ch);
      }
      for(const s of [-1,1]){
        const z=s*.44;By('bois',.17,.72,1.68,z,.068,.068,ch);
        Bz('gris',Math.min(z,s*.80),Math.max(z,s*.80),.13,.205,1.63,1.70,ch);
        Bz('bois',Math.min(z,s*.80),Math.max(z,s*.80),.145,.19,1.10,1.15,ch);
        // Main courante descendante, à hauteur des marches.
        barre('gris',[.20,1.65,z],[.93,1.10,z],.066,.062,[0,0,1],ch);
        By('bois',.92,.17,1.10,z,.066,.066,ch);
        if(!loin)By('bois',.57,.42,1.37,z,.046,.046,ch);
      }
      // Pare-vent arrière à lames verticales, ouverture au-dessus pour la lumière.
      if(loin)Bz(teinte(),-.75,.75,-.895,-.845,.73,1.84);
      else for(let i=0;i<13;i++){
        const z=-.75+i*1.5/13, haut=1.84+(hasard()-.5)*.021;
        Bz(teinte(),z+.0025,z+1.5/13-.0025,-.898,-.855,.73,haut,ch);
      }
      for(const y of [.80,1.79]) Bz('bout',-.79,.79,-.85,-.805,y,y+.056,ch);
      // Pannes et chevrons en sous-face, toit monopente vers la piste.
      for(const x of [-.84,.12])Bz('bois',-.91,.91,x-.042,x+.042,pente(x)-.145,pente(x)-.068,ch);
      if(!loin){
        for(const z of [-.66,0,.66])barre('bois',[-.97,pente(-.97)-.075,z],[.29,pente(.29)-.075,z],.055,.080,[0,0,1],ch);
        for(const z of [-.80,.80])barre('gris',[-.84,2.13,z],[-.54,pente(-.54)-.12,z],.052,.058,[0,0,1],ch);
      }
      // Surface inclinée : la ligne supérieure est à 2,600 m exactement.
      const toit=(k,z0,z1,dessous,epaisseur)=>{
        const p=[[-1,pente(-1)-dessous,z0],[.32,pente(.32)-dessous,z0],
          [.32,pente(.32)-dessous,z1],[-1,pente(-1)-dessous,z1]];
        p.push(...p.map(v=>add(v,[0,-epaisseur,0])));
        const t=piece(k).tri;
        for(const [a,b,c,d] of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){
          const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
          t.push([p[a],p[b],p[c],n,n,n],[p[a],p[c],p[d],n,n,n]);
        }
      };
      if(loin)toit('zinc',-1,1,0,.038);
      else{
        // Sous-face continue, recouvrement des joints debout et bords pliés.
        toit('zincVieux',-1,1,.028,.012);
        for(let i=0;i<10;i++){
          const z=-1+i*.2;
          toit(i%3===1?'zincVieux':'zinc',z+.004,z+.198,.017,.024);
          toit('pli',z,z+.012,0,.023);
        }
        toit('pli',.988,1,0,.028);
        for(const z of [-.978,.978])barre('bout',[-.97,pente(-.97)-.060,z],[.29,pente(.29)-.060,z],.038,.052,[0,0,1],ch);
      }
      // Vécu : veinures en minces éclats affleurants, vis/oxydation et poussière aux pieds.
      // Volumes indépendants fermés, jamais de triangles coplanaires avec le bois.
      if(!loin){
        for(let i=0;i<55;i++){
          const j=Math.floor(hasard()*13),z=-.75+(j+.15+hasard()*.70)*1.5/13;
          const y=.78+hasard()*.85,l=.06+hasard()*.18;
          By(i%7===0?'usure':'fibre',-.8993,y,y+l,z,.002,.0012);
        }
        for(let i=0;i<34;i++){
          const z=-.86+hasard()*1.72,x=-.88+hasard()*.80,l=.025+hasard()*.12;
          Bx(i%5?'fibre':'usure',x,Math.min(x+l,.20),.7204,.7213,z,z+.0015+hasard()*.0015);
        }
        for(const x of [-.84,.12])for(const z of [-.80,.80]){
          for(const y of [.60,1.66,2.14]){
            Bx('fer',x-.054,x-.051,y-.009,y+.009,z-.009,z+.009);
            if(y!==1.66)Bx('rouille',x-.0545,x-.0542,y-.027,y-.010,z-.003,z+.003);
          }
          Bx('poussiere',x-.066,x+.067,.086,.093,z-.066,z+.066);
        }
        // Fibres longitudinales sur les faces exposées des poteaux et du pare-vent.
        for(const x of [-.84,.12])for(const z of [-.80,.80])for(let i=0;i<4;i++){
          const y=.16+hasard()*1.91,l=.06+hasard()*.16;
          By(i===0?'usure':'fibre',x+.0518,y,Math.min(y+l,2.22),z+(hasard()-.5)*.069,.0024,.0012);
        }
        for(let i=0;i<8;i++){
          const j=Math.floor(hasard()*13),z=-.75+(j+.18+hasard()*.64)*1.5/13;
          const y=.79+hasard()*.78,l=.04+hasard()*.16;
          By(i%3?'fibre':'usure',-.8543,y,y+l,z,.0022,.0012);
        }
        // Têtes de fixation des marches, affleurantes et légèrement brunies.
        for(let j=0;j<4;j++)for(const z of [-.345,.345]){
          const x=.30+j*.1875,y=.72-j*.18;
          Bx('fer',x-.006,x+.006,y+.0008,y+.0025,z-.006,z+.006);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
