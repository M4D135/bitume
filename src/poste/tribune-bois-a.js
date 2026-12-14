(function(B){'use strict';B.poste=B.poste||{};
  const NOM='tribune-bois-a', TAU=2*Math.PI;
  const palettes={
    ossature:[26,[.125,.102,.077]],
    planche0:[26,[.214,.185,.151]], planche1:[26,[.169,.145,.12]],
    planche2:[26,[.266,.231,.185]],
    bout:[26,[.102,.084,.063]], acier:[7,[.16,.145,.12]],
    zinc:[1.125,[.32,.29,.25]],
    toile:[29.125,[.64,.53,.39]], couture:[29.125,[.43,.345,.245]],
    veines:[26,[.135,.112,.087]], beton:[23,[.22,.205,.18]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Triangulation avec orientation sortante, pli net des faces de bois, lissage des chanfreins.
  function mesh(p,v,f,smooth=false,centre=null){
    const c=centre||mul(v.reduce(add,[0,0,0]),1/v.length), ns=v.map(()=>[0,0,0]);
    const fs=f.map(a=>{let [i,j,k]=a,n=cross(sub(v[j],v[i]),sub(v[k],v[i]));
      if(dot(n,sub(v[i],c))<0){[j,k]=[k,j];n=mul(n,-1);}n=unit(n);
      if(smooth)for(const l of [i,j,k])ns[l]=add(ns[l],n);
      return [i,j,k,n];});
    if(smooth)for(let i=0;i<ns.length;i++)ns[i]=unit(ns[i]);
    for(const [i,j,k,n] of fs)p.tri.push([v[i],v[j],v[k],smooth&&dot(n,ns[i])>1e-8?ns[i]:n,smooth&&dot(n,ns[j])>1e-8?ns[j]:n,smooth&&dot(n,ns[k])>1e-8?ns[k]:n]);
  }
  // Poutres à section rectangulaire (ou chanfreinée), axe longitudinal arbitraire.
  function prism(p,a,b,w,h,bevel=0,up=[0,1,0]){
    const d=unit(sub(b,a)), u=unit(cross(Math.abs(dot(d,up))>.98?[1,0,0]:up,d)), v=cross(d,u);
    const W=w/2,H=h/2,t=Math.min(bevel,W*.45,H*.45);
    const q=t?[[W-t,H],[-W+t,H],[-W,H-t],[-W,-H+t],[-W+t,-H],[W-t,-H],[W,-H+t],[W,H-t]]:[[W,H],[-W,H],[-W,-H],[W,-H]];
    const n=q.length, pts=[], faces=[];
    for(const e of [a,b])for(const [x,y] of q)pts.push(add(e,add(mul(u,x),mul(v,y))));
    for(let i=1;i<n-1;i++)faces.push([0,i,i+1],[n,n+i+1,n+i]);
    for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,n+j],[i,n+j,n+i]);}
    mesh(p,pts,faces,!!t);
  }
  function box(p,x,y,z,l,h,w,b=0){prism(p,[x-l/2,y,z],[x+l/2,y,z],w,h,b);}
  function cyl(p,a,b,r,n){const d=unit(sub(b,a)),u=unit(cross(Math.abs(d[1])>.9?[1,0,0]:[0,1,0],d)),v=cross(d,u),pts=[],f=[];
    for(const e of [a,b])for(let i=0;i<n;i++){const t=TAU*i/n;pts.push(add(e,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i+1,n+i]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}mesh(p,pts,f,true);
  }
  B.poste[NOM]={placement:{recul:[2.5,6],pas:14,souplesse:0,rayon:4.7,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, rand=rng(seed(o.graine));
    const pieces=[], map=Object.create(null);
    const p=k=>{if(!map[k]){const [mat,couleur]=palettes[k];map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(map[k]);}return map[k];};
    const timber=()=>p('planche'+Math.floor(rand()*3)), cadre=p('ossature'), metal=p('acier');
    const z0=-1.52, marche=.75, h0=.32, rise=.38;
    // Quatre rangées, assises à 0,40 m au-dessus des platelages. Le public regarde -z.
    for(let j=0;j<4;j++){
      const z=z0+j*marche, y=h0+j*rise;
      if(loin){box(timber(),0,y-.045,z,7.88,.09,.736);box(timber(),0,y+.39,z+.23,6.05,.075,.29);
        for(const x of [-2.75,2.75])box(cadre,x,y+.175,z+.24,.105,.35,.19);}
      else{
        for(let i=0;i<5;i++)box(timber(),0,y-.038,z-.294+i*.147,7.88,.076,.139,.002);
        for(let i=0;i<2;i++)box(timber(),0,y+.395,z+.155+i*.154,6.05,.065,.146,.004);
        // Fascia de marche et supports d'assise, avec jour entre bois et sol.
        box(p('bout'),0,y-.158,z-.36,7.9,.20,.028,.002);
        for(const x of [-2.85,-1.42,0,1.42,2.85])box(cadre,x,y+.165,z+.24,.105,.36,.19);
      }
    }
    // Bâti ajouré sur cinq portiques, contreventement croisé de charpente.
    const frames=loin?[-3.65,0,3.65]:[-3.65,-1.82,0,1.82,3.65];
    for(const x of frames){
      const postzs=[z0,z0+.75,z0+1.5,z0+2.25];
      for(const z of postzs){const j=Math.round((z-z0)/marche),y=h0+j*rise-.085;
        box(cadre,x,y/2,z,.135,y,.135);if(!loin)box(p('beton'),x,.055,z,.24,.11,.24);}
      prism(cadre,[x,.10,z0-.34],[x,h0+3*rise-.40,z0+2.60],.16,.17);
      if(!loin)prism(cadre,[x,.14,z0+.75],[x,h0+3*rise-.18,z0+2.25],.085,.09);
    }
    for(let j=0;j<4;j++)box(cadre,0,h0+j*rise-.135,z0+j*marche,7.70,.15,.13);
    if(!loin)for(let i=0;i<frames.length-1;i++)for(const s of [-1,1]){
      const x=frames[i],X=frames[i+1],z=z0+2.25;
      prism(cadre,[s===1?x:X,.12,z+.075],[s===1?X:x,1.25,z+.075],.075,.075);
    }
    // Un escalier à chaque bout, marches ouvertes alignées sur les quatre plateformes.
    for(const s of [-1,1]){
      const x=s*3.48;
      for(let j=0;j<4;j++){
        const y=h0+j*rise,z=z0+j*marche;
        box(p('bout'),x,y-.16,z-.50,.79,.07,.29,loin?0:.003);
        if(!loin)for(const k of [-1,1])box(cadre,x+k*.32,Math.max(.038,y-.25),z-.50,.075,Math.min(.075,2*(y-.16-.035)),.16);
      }
    }
    // Garde-corps arrière et latéraux, main courante suivant les gradins.
    const rear=z0+2.59, backY=h0+3*rise;
    for(const x of (loin?[-3.91,0,3.91]:[-3.91,-2,-.01,2,3.91]))box(cadre,x,backY+.49,rear,.10,.98,.10);
    for(const y of [backY+.43,backY+.98])box(p('bout'),0,y,rear,7.94,.085,.095);
    for(const s of [-1,1]){
      const x=s*3.91;
      for(const j of (loin?[0,3]:[0,1,2,3]))box(cadre,x,h0+j*rise+.48,z0+j*marche,.095,.96,.095);
      for(const y of [.43,.98])prism(p('bout'),[x,h0+y,z0-.30],[x,backY+y,rear],.095,.075);
    }
    // Auvent, pente de pluie vers l'arrière. Montants et liens de charpente visibles.
    const front=-1.95,back=1.65,roofZ=z=>3.37-.19*(z-front)/(back-front);
    const roofXs=loin?[-3.64,3.64]:[-3.64,-1.82,0,1.82,3.64];
    for(const x of roofXs){
      for(const z of [front+.15,back-.15]){
        if(z<0 && Math.abs(x)>.01 && Math.abs(x)<3)continue;
        const ht=roofZ(z)-.085;
        box(cadre,x,ht/2,z,.13,ht,.13);
        if(!loin){box(p('beton'),x,.055,z,.25,.11,.25);prism(cadre,[x,ht-.43,z],[x+(x>0?-.34:.34),ht-.045,z],.085,.085);}
      }
      prism(cadre,[x,roofZ(front)-.085,front],[x,roofZ(back)-.085,back],.115,.11);
    }
    for(const z of [front+.08,back-.08])prism(cadre,[-3.92,roofZ(z)-.085,z],[3.92,roofZ(z)-.085,z],.13,.14);
    // Toile fermée, courbure douce sous traction et très légère poche entre fermes.
    const nx=loin?8:24,nz=loin?2:8,verts=[],faces=[];
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const hauteur=(x,z)=>{const u=(x+4)/8,t=(z-front)/(back-front);
      return roofZ(z)+.095*Math.sin(Math.PI*t)-(.051+.018*vent)*Math.sin(Math.PI*t)*Math.sin(Math.PI*(u*4%1))**2;};
    const idx=(k,i,j)=>k*(nx+1)*(nz+1)+i*(nz+1)+j;
    for(let k=0;k<2;k++)for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=-4+8*i/nx,z=front+(back-front)*j/nz;verts.push([x,hauteur(x,z)-(k?.018:0),z]);}
    // Orientation explicite : une bâche courbe n'est pas nécessairement étoilée.
    const q=(a,b,c,d,flip)=>{if(flip)faces.push([a,c,b],[a,d,c]);else faces.push([a,b,c],[a,c,d]);};
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)for(let k=0;k<2;k++)q(idx(k,i,j),idx(k,i,j+1),idx(k,i+1,j+1),idx(k,i+1,j),k===1);
    for(let i=0;i<nx;i++){q(idx(0,i,0),idx(0,i+1,0),idx(1,i+1,0),idx(1,i,0),false);q(idx(0,i,nz),idx(0,i+1,nz),idx(1,i+1,nz),idx(1,i,nz),true);}
    for(let j=0;j<nz;j++){q(idx(0,0,j),idx(0,0,j+1),idx(1,0,j+1),idx(1,0,j),true);q(idx(0,nx,j),idx(0,nx,j+1),idx(1,nx,j+1),idx(1,nx,j),false);}
    const cloth=p('toile'), ns=verts.map(()=>[0,0,0]);
    for(const [a,b,c] of faces){const n=unit(cross(sub(verts[b],verts[a]),sub(verts[c],verts[a])));for(const i of [a,b,c])ns[i]=add(ns[i],n);}
    for(const [a,b,c] of faces){const n=unit(cross(sub(verts[b],verts[a]),sub(verts[c],verts[a])));const normal=i=>{const m=unit(ns[i]);return dot(m,n)>1e-8?m:n;};cloth.tri.push([verts[a],verts[b],verts[c],normal(a),normal(b),normal(c)]);}
    // Bord retourné de la toile : ourlet visible sur les deux égouts.
    for(const z of [front+.021,back-.021])box(p('couture'),0,hauteur(0,z)-.028,z,7.99,.052,.025);
    if(!loin){
      for(const z of [front+.012,back-.012])prism(p('couture'),[-3.98,hauteur(-3.98,z)+.002,z],[3.98,hauteur(3.98,z)+.002,z],.026,.018);
      for(const x of [-3.95,-2,0,2,3.95])for(let j=0;j<6;j++){
        const z=front+(back-front)*j/6,Z=front+(back-front)*(j+1)/6;
        prism(p('couture'),[x,hauteur(x,z)+.007,z],[x,hauteur(x,Z)+.007,Z],.019,.009);
      }
      // Têtes de boulon aux nœuds, veinage longitudinal discret par petites incrustations.
      for(const x of roofXs)for(const z of [front+.15,back-.15]){
        if(z<0 && Math.abs(x)>.01 && Math.abs(x)<3)continue;
        const y=roofZ(z)-.22;cyl(p('zinc'),[x-.072,y,z],[x-.089,y,z],.025,6);
        cyl(p('zinc'),[x+.072,y,z],[x+.089,y,z],.025,6);}
      for(let j=0;j<4;j++)for(let i=0;i<14;i++){
        const x=-2.78+5.56*rand(),l=.12+.34*rand(),z=z0+j*marche+.155+.05*(rand()-.5)+(i%2)*.154;
        box(p('veines'),x,h0+j*rise+.429,z,Math.min(l,2*(3.02-Math.abs(x))),.0017,.0025+.003*rand());
      }
    }
    // L'acier est utilisé pour les tirants du garde-corps, deux diagonales visibles.
    if(!loin)for(const s of [-1,1])prism(metal,[s*3.91,backY+.1,rear],[s*3.91,backY+.83,rear-.53],.024,.024);
    return pieces.filter(q=>q.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
