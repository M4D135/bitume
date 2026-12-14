(function(B){'use strict';B.poste=B.poste||{};
  // Mât en aluminium, toile rouge ourlée, drisse textile et poulie.
  // x avant, y haut, z droite. Le tissu possède deux peaux et une tranche.
  const NOM='mat-drapeau-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 519;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Faces orientées explicitement. Les groupes de lissage séparent les chants
  // et les couvercles ; un pli de tissu ne mélange jamais les deux peaux.
  function mesh(piece,p,faces){
    const n=new Map(), calc=[];
    for(const [a,b,c,g] of faces){
      const ids=[a,b,c],f=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));calc.push(f);
      if(g===null)continue;
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const k=g+':'+i,w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        n.set(k,add(n.get(k)||[0,0,0],mul(f,w)));
      }
    }
    for(const [k,v] of n)n.set(k,unit(v));
    faces.forEach(([a,b,c,g],i)=>{
      const f=calc[i],ns=[a,b,c].map(j=>{const v=g===null?f:n.get(g+':'+j);return dot(v,f)>1e-6?v:f;});
      piece.tri.push([p[a],p[b],p[c],...ns]);
    });
  }
  // Tube fermé le long d'une ligne, sections circulaires et embouts plans.
  // Un même repère transverse évite le vrillage des anneaux de la drisse.
  function tube(piece,centres,rayons,n){
    const p=[],f=[],m=centres.length;
    const axe=unit(sub(centres[m-1],centres[0]));
    const ref=Math.abs(axe[0])<.85?[1,0,0]:[0,1,0];
    for(let i=0;i<m;i++){
      const w=unit(sub(centres[Math.min(m-1,i+1)],centres[Math.max(0,i-1)]));
      const u=unit(cross(ref,w)),v=cross(w,u),r=rayons[i];
      for(let j=0;j<n;j++){const a=j*TAU/n;p.push(add(centres[i],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}
    }
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;
      f.push([a,b,c,'flanc'],[a,c,d,'flanc']);
    }
    p.push(centres[0],centres[m-1]);
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([m*n,k,j,'bas'],[m*n+1,(m-1)*n+j,(m-1)*n+k,'haut']);}
    mesh(piece,p,f);
  }
  function vertical(piece,x,z,profil,n){tube(piece,profil.map(q=>[x,q[0],z]),profil.map(q=>q[1]),n);}
  B.poste[NOM]={
    placement:{recul:[2.2,5.0],pas:18,souplesse:.20,rayon:1.75,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const w=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,0,1):.72;
      const phase=r()*TAU,phase2=r()*TAU;
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const beton=piece('socle',23,[.22,.19,.16]);
      vertical(beton,0,0,loin?[[0,.20],[.085,.18]]:[[0,.195],[.012,.21],[.070,.21],[.085,.19]],loin?6:12);
      const metal=piece('mat',1.125,[.42,.39,.35]);
      vertical(metal,0,0,loin?[[.07,.062],[5.91,.039],[6,.018]]:[[.070,.064],[.12,.064],[.15,.058],[2.12,.052],[4.18,.045],[5.88,.038],[5.94,.043],[5.975,.031],[6,.010]],loin?6:12);
      const ferrure=piece('colliers',1.25,[.32,.29,.25]);
      if(!loin){
        vertical(ferrure,0,0,[[.085,.107],[.105,.112],[.128,.104]],10);
        for(let i=0;i<4;i++){const a=TAU*(i+.5)/4;vertical(ferrure,.081*Math.cos(a),.081*Math.sin(a),[[.101,.012],[.121,.012],[.125,.009]],5);}
        vertical(ferrure,0,0,[[5.73,.039],[5.745,.048],[5.785,.048],[5.80,.039]],8);
      }else{
        vertical(ferrure,0,0,[[.085,.105],[.125,.105]],4);
        tube(ferrure,[[0,5.82,.031],[0,5.83,.090]],[.024,.018],3);
      }
      // La poulie en tête est un disque visible entre deux joues, axe x.
      const poulie=piece('poulie',7.375,[.048,.052,.054]);
      tube(poulie,[[-.020,5.83,.090],[.020,5.83,.090]],[.035,.035],loin?6:10);
      if(!loin){
        for(const s of [-1,1])tube(ferrure,[[s*.019,5.83,.090],[s*.028,5.83,.090]],[.039,.037],8);
        tube(ferrure,[[-.030,5.83,.090],[.030,5.83,.090]],[.009,.009],8);
        tube(ferrure,[[0,5.82,.031],[0,5.83,.090]],[.024,.018],6);
        // Taquet à deux cornes, à hauteur de main.
        tube(ferrure,[[0,1.34,.040],[0,1.34,.087]],[.017,.014],8);
        tube(ferrure,[[0,1.24,.096],[0,1.34,.090],[0,1.44,.096]],[.008,.012,.008],8);
      }
      const corde=piece('drisse',29.125,[.49,.42,.31]);
      const trajet=[[0,1.36,.083],[0,5.83,.055],[0,5.855,.065],[0,5.865,.090],[0,5.855,.115],[0,5.83,.125],[0,4.87,.125],[0,1.36,.108]];
      // Les brins restent à l'extérieur du tube et contournent la gorge.
      if(loin){tube(corde,[[0,1.36,.083],[0,5.83,.055]],[.005,.005],4);tube(corde,[[0,5.82,.125],[0,4.87,.125],[0,1.36,.108]],[.005,.005,.005],4);}
      else{
        tube(corde,trajet.slice(0,5),[.005,.005,.005,.005,.005],5);
        tube(corde,trajet.slice(4).map((p,i)=>i===0?add(p,[.0007,-.0005,0]):p),[.005,.005,.005,.005],5);
      }
      const toile=piece('toile',29.125,[.40,.035,.026]);
      const ourlet=piece('ourlets',29.125,[.31,.023,.019]);
      const nu=loin?6:20,nv=loin?3:8;
      // Longueur nominale 1,50 m, hauteur 0,92 m. La tension s'évanouit
      // vers la chute ; deux ondes déphasées et des plis obliques s'y combinent.
      let portee=1.2;
      function tissu(u,v){
        const a=TAU*(1.55*u-.62*v)+phase,b=TAU*(3.25*u+.72*v)+phase2;
        const env=Math.sin(Math.PI*u*.68),amp=(.095+.045*w)*env;
        const ride=.023*Math.sin(16*u-9*v+phase)*Math.sin(Math.PI*u)*Math.exp(-5*u)*(Math.exp(-8*v)+Math.exp(-8*(1-v)));
        const x=amp*(Math.sin(a)+.23*Math.sin(b))+.065*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)+.045*u*v+ride;
        const y=5.79-.92*v-(.32-.235*w)*u*u+.065*env*Math.sin(a+.8)*(.35+v);
        const z=.125+portee*u-.028*u*v+.020*env*Math.cos(b);
        return [x,y,z];
      }
      // Ajustement du développé de la ligne médiane à 1,50 m, indépendant du LOD.
      let min=.10,max=1.55;
      for(let k=0;k<22;k++){
        portee=(min+max)/2;let d=0,a=tissu(0,.5);
        for(let i=1;i<=128;i++){const b=tissu(i/128,.5);d+=Math.hypot(...sub(b,a));a=b;}
        if(d>1.5)max=portee;else min=portee;
      }
      const p=[],f=[],stride=nu+1,count=stride*(nv+1),ep=.0018;
      for(const s of [1,-1])for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
        const u=i/nu,v=j/nv,du=sub(tissu(u+.0001,v),tissu(u-.0001,v)),dv=sub(tissu(u,v+.0001),tissu(u,v-.0001));
        p.push(add(tissu(u,v),mul(unit(cross(du,dv)),s*ep)));
      }
      for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
        const a=j*stride+i,b=a+1,c=b+stride,d=a+stride;
        f.push([a,b,c,'face'],[a,c,d,'face'],[a+count,c+count,b+count,'dos'],[a+count,d+count,c+count,'dos']);
      }
      function tranche(a,b){f.push([b,a,a+count,null],[b,a+count,b+count,null]);}
      for(let i=0;i<nu;i++){tranche(i,i+1);tranche(nv*stride+i+1,nv*stride+i);}
      for(let j=0;j<nv;j++){tranche((j+1)*stride,j*stride);tranche(j*stride+nu,(j+1)*stride+nu);}
      mesh(toile,p,f);
      // Bourrelets cousus : les deux côtés du tissu partagent le même relief.
      const hem=(pts,rad,n)=>tube(ourlet,pts,pts.map(()=>rad),n);
      const h=nu;
      for(const v of [0,1])hem(Array.from({length:h+1},(_,i)=>tissu(i/h,v)),.0085,loin?3:4);
      if(!loin)hem(Array.from({length:nv+1},(_,j)=>tissu(1,j/nv)),.0085,4);
      // Galon de guindant, plus épais, et deux petites manilles d'accrochage.
      if(!loin){
        hem([tissu(0,0),tissu(0,.5),tissu(0,1)],.010,6);
        for(const v of [0,1]){const a=tissu(0,v);tube(ferrure,[[0,a[1],.112],[0,a[1],.125],[0,a[1],.140]],[.006,.009,.006],6);}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
