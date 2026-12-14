(function(B){'use strict';B.poste=B.poste||{};
  const NOM='jante-sombre-c', TAU=2*Math.PI, H=.18;
  // Axe z (roue droite), centre y=.18 ; face visible +z et pose au sol y=0.
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const point=(r,a,z)=>[r*Math.cos(a),H+r*Math.sin(a),z];
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Normales par angle au sommet, indépendantes de la diagonale des quads.
  function mesh(p,V,F){
    const N=V.map(()=>[0,0,0]);
    for(const f of F){const [a,b,c]=f.map(i=>V[i]);const n=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=f[j],u=sub(V[f[(j+1)%3]],V[i]),v=sub(V[f[(j+2)%3]],V[i]);const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));for(let k=0;k<3;k++)N[i][k]+=n[k]*w;}}
    const smooth=N.map(unit);
    for(const f of F)p.tri.push([...f.map(i=>V[i]),...f.map(i=>smooth[i])]);
  }
  // Révolution fermée d'une section (r,z), parcourue de la face vers l'alésage.
  // Le voile laisse vraiment traverser le regard entre les dix branches.
  function tour(p,profil,n,phase=0,hex=false){
    const V=[],F=[],m=profil.length;
    for(const [r,z] of profil)for(let i=0;i<n;i++){
      if(hex&&n===12&&r>.020){const t=phase+Math.floor(i/2)*TAU/6, q=t+(i%2?1:-1)*TAU/6;
        V.push([r*(.88*Math.cos(t)+.12*Math.cos(q)),H+r*(.88*Math.sin(t)+.12*Math.sin(q)),z]);}
      else V.push(point(r,phase+(hex&&n===12?i/2-.25:i)*TAU/(hex&&n===12?6:n),z));
    }
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%m)*n+i,d=((k+1)%m)*n+(i+1)%n;
      F.push([a,b,c],[b,d,c]);}
    mesh(p,V,F);
  }
  // Tube profilé non circulaire. Le premier axe de section est tangentiel,
  // le second axial ; les transitions épaisses sont de vrais congés.
  function branche(p,a,s,sections,n){
    const V=[],F=[];
    for(const [r,z,w,h,delta] of sections){const t=a+s*delta;
      for(let i=0;i<n;i++){const u=(i+.5)*TAU/n;const c=Math.cos(u),d=Math.sin(u);
        const x=w*Math.sign(c)*Math.pow(Math.abs(c),.46),zz=h*Math.sign(d)*Math.pow(Math.abs(d),.46);
        V.push([r*Math.cos(t)-x*Math.sin(t),H+r*Math.sin(t)+x*Math.cos(t),z+zz]);}}
    const m=sections.length;
    for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;F.push([a,b,c],[b,d,c]);}
    for(let i=1;i<n-1;i++){F.push([0,i+1,i],[(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);}
    mesh(p,V,F);
  }
  // Même primitive pour la valve, orientée dans le plan radial/axial.
  function valve(p,a,sections,n){
    const V=[],F=[];
    for(const [r,z,w] of sections){for(let i=0;i<n;i++){const t=i*TAU/n;
      V.push([r*Math.cos(a)-w*Math.cos(t)*Math.sin(a),H+r*Math.sin(a)+w*Math.cos(t)*Math.cos(a),z+w*Math.sin(t)]);}}
    const m=sections.length;
    for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;F.push([a,b,c],[b,d,c]);}
    for(let i=1;i<n-1;i++)F.push([0,i+1,i],[(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);
    mesh(p,V,F);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.4,souplesse:0,rayon:.18,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),phase=(g%1009)/1009*.10;
    const pieces=[];
    const p=(n,mat,c)=>{const a={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:c,groupe:NOM};pieces.push(a);return a;};
    const bar=p('barillet',1.125,[.038,.041,.046]);
    const profil=loin?[[.18,.108],[.165,.115],[.158,.085],[.151,-.081],[.165,-.115],[.18,-.107],[.174,-.06],[.173,.070]]:
      [[.18,.106],[.179,.111],[.175,.115],[.167,.115],[.163,.111],[.161,.105],[.161,.090],[.158,.083],[.154,.072],[.151,.048],[.151,-.060],[.154,-.085],[.160,-.102],[.163,-.112],[.168,-.115],[.177,-.114],[.18,-.108],[.18,-.093],[.176,-.084],[.173,-.065],[.172,-.04],[.172,.052],[.175,.078],[.18,.088]];
    tour(bar,profil,loin?20:48);
    // Lèvre reprise au tour : une arête de quelques millimètres, pas de décalque.
    if(!loin)tour(p('levre-usinee',1.125,[.078,.083,.090]),[[.1755,.1137],[.175,.1165],[.1738,.117],[.1695,.1165],[.169,.1137]],48);
    const voile=p('dix-branches',1.125,[.032,.036,.041]);
    const sec=loin?[[.039,.014,.010,.009,.13],[.091,.028,.006,.010,.16],[.169,.070,.009,.010,.19]]:
      [[.035,.010,.011,.014,.10],[.044,.012,.011,.015,.115],[.054,.015,.0085,.013,.13],[.075,.019,.0065,.012,.145],[.100,.030,.0058,.011,.16],[.126,.049,.006,.010,.18],[.146,.065,.008,.012,.19],[.169,.071,.009,.012,.19]];
    for(let i=0;i<5;i++)for(const s of [-1,1])branche(voile,phase+i*TAU/5,s,sec,loin?6:8);
    const hub=p('moyeu',1.125,[.048,.052,.059]);
    tour(hub,loin?[[.045,.027],[.020,.027],[.020,-.039],[.045,-.039]]:[[.046,.018],[.044,.025],[.040,.031],[.025,.032],[.020,.027],[.018,.017],[.018,-.033],[.022,-.042],[.037,-.044],[.043,-.040],[.047,-.030],[.047,-.003]],loin?10:24);
    const ecrou=p('ecrou-central',1.125,[.31,.185,.045]);
    // Six pans, chanfreins et alésage central débouchant ; aucune inscription.
    tour(ecrou,loin?[[.027,.047],[.012,.049],[.012,.027],[.027,.027]]:[[.024,.052],[.014,.052],[.0115,.049],[.0115,.030],[.014,.027],[.023,.027],[.027,.032],[.027,.047]],loin?6:12,phase+.1,true);
    const v=p('valve',1.125,[.18,.19,.20]),a=phase+Math.PI/5;
    valve(v,a,loin?[[.137,.091,.003],[.159,.091,.005]]:[[.137,.091,.0025],[.139,.091,.0036],[.149,.091,.0036],[.151,.091,.005],[.157,.091,.005],[.163,.091,.004]],loin?4:8);
    const cap=p('bouchon-valve',7.375,[.018,.021,.024]);
    valve(cap,a,[[.131,.091,.0028],[.133,.091,.0036],[.139,.091,.0036]],loin?4:8);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
