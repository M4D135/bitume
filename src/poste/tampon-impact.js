(function(B){'use strict';
  B.poste=B.poste||{};
  // Absorbeur avant : largeur z 300 mm, hauteur y 100 mm ; x vers le choc.
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 219;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Orientation topologique explicite, y compris les faces internes de la coque.
  // Normales par angle de coin ; les plis francs ne traversent pas les arêtes.
  function mesh(p,v,f){
    const n=f.map(t=>unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]))));
    const inc=v.map(()=>[]);
    f.forEach((t,k)=>t.forEach((j,i)=>{
      const a=sub(v[t[(i+1)%3]],v[j]),b=sub(v[t[(i+2)%3]],v[j]);
      inc[j].push([k,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((t,k)=>p.tri.push(t.map(j=>v[j]).concat(t.map(j=>{
      const a=[0,0,0];for(const [q,w] of inc[j])if(dot(n[k],n[q])>.65)for(let i=0;i<3;i++)a[i]+=n[q][i]*w;
      return unit(a);
    }))));
  }
  function rings(p,r,closed=false){
    const n=r[0].length,v=r.flat(),f=[];
    for(let k=0;k<r.length-(closed?0:1);k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%r.length)*n+(i+1)%n,d=((k+1)%r.length)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    if(!closed)for(let i=1;i<n-1;i++){const j=(r.length-1)*n;f.push([0,i+1,i],[j,j+i,j+i+1]);}
    mesh(p,v,f);
  }
  // Profil convexe dans le plan yz, sens positif autour de x.
  function profil(x,bas,haut,w,b,pli=0,detail=false){
    const q=b?[[bas,-w+b],[bas+b,-w],[haut-b,-w],[haut,-w+b],[haut,w-b],[haut-b,w],[bas+b,w],[bas,w-b]]:
      [[bas,-w],[haut,-w],[haut,w],[bas,w]];
    if(detail){q.splice(4,0,[haut,-w*.31],[haut,w*.31]);q.push([bas,w*.31],[bas,-w*.31]);}
    return q.map(([y,z])=>{const impact=Math.max(0,1-Math.abs(z-.025)/.105);return [x-pli*impact*(.32+.68*y/.1),y+(detail?pli*.22*impact*(y<.05?1:-1):0),z];});
  }
  // Bandes pleines : 4 sommets par coupe, normale de la coupe vers +y.
  const impact=(y,z)=>Math.max(0,1-Math.abs(z-.025)/.105)*(.32+.68*y/.1);
  function eclat(p,rows,dx,pli){
    const pos=(y,z,face)=>[.040+dx-pli*impact(y,z)+Math.max(0,1-Math.abs(z)/.045)*.0022*Math.sin(y*71+dx*450)+(face?0:-.0026),y,z];
    rings(p,rows.map(([yl,zl,yr,zr])=>[pos(yl,zl,false),pos(yr,zr,false),pos(yr,zr,true),pos(yl,zl,true)]));
  }
  // Mousse moulée : face écrasée au droit du choc, volume fermé.
  function blocMousse(p,pli,loin){
    const ys=[.013,.087],zs=loin?[-.136,.025,.136]:[-.136,-.08,.025,.13,.136],v=[],f=[],n=zs.length;
    for(const devant of [false,true])for(const y of ys)for(const z of zs)v.push([devant?.033-pli*impact(y,z):-.037,y,z]);
    for(let i=0;i<n-1;i++){const a=i,b=i+n,c=b+1,d=a+1,j=2*n;f.push([a,c,b],[a,d,c],[a+j,b+j,c+j],[a+j,c+j,d+j]);}
    const bord=[0,n,...Array.from({length:n-1},(_,i)=>n+i+1),n-1,...Array.from({length:n-2},(_,i)=>n-2-i)];
    for(let i=0;i<bord.length;i++){const a=bord[i],b=bord[(i+1)%bord.length];f.push([a,b,b+2*n],[a,b+2*n,a+2*n]);}
    mesh(p,v,f);
    return (y,z)=>{let i=0;while(i<n-2&&z>zs[i+1])i++;const u=(y-ys[0])/(ys[1]-ys[0]),t=(z-zs[i])/(zs[i+1]-zs[i]),j=2*n+i;
      return t<=u?v[j][0]*(1-u)+v[j+n][0]*(u-t)+v[j+n+1][0]*t:v[j][0]*(1-t)+v[j+n+1][0]*u+v[j+1][0]*(t-u);};
  }
  function tetra(p,v){
    const f=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
    if(dot(cross(sub(v[1],v[0]),sub(v[2],v[0])),sub(v[3],v[0]))>0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    mesh(p,v,f);
  }
  function axe(p,x0,x1,y,z,r0,r1,n){
    rings(p,[x0,x1].map((x,k)=>Array.from({length:n},(_,i)=>{
      const a=2*Math.PI*i/n,r=k?r1:r0;return [x,y+r*Math.cos(a),z+r*Math.sin(a)];
    })));
  }
  B.poste['tampon-impact']={
    placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.16,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      // deformation=0 conserve une coque peu marquée ; 1 accentue le pli de choc.
      const d=typeof o.deformation==='number'&&Number.isFinite(o.deformation)?Math.max(0,Math.min(1,o.deformation)):.55;
      const pli=.004+.012*d+.002*r(), pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-tampon-impact-'+nom,tri:[],mat,couleur,groupe:'tampon-impact'};pieces.push(p);return p;};
      const alu=piece('coque',1.125,[.36,.375,.39]),mousse=piece('mousse',7.375,[.15,.137,.107]),carbone=piece('carbone',7.125,[.034,.037,.041]);
      const b=loin?0:.008;
      if(loin)rings(alu,[profil(-.047,0,.1,.15,b),profil(.035,0,.1,.15,b,pli),profil(.035,.009,.091,.14,b,pli),profil(-.047,.009,.091,.14,b)],true);
      else{
        const q=(x,y0,y1,w,k=0)=>profil(x,y0,y1,w,b,k,true);
        rings(alu,[q(-.047,.002,.098,.148),q(-.044,0,.1,.15),q(-.032,0,.1,.15),q(-.025,.007,.093,.142,pli*.18),q(-.015,.002,.098,.148,pli*.38),q(.006,.005,.095,.145,pli*.22),q(.027,.003,.097,.147,pli),q(.035,.006,.094,.144,pli),q(.035,.012,.088,.138,pli),q(.024,.012,.088,.138,pli),q(-.028,.014,.086,.136),q(-.044,.008,.092,.140),q(-.047,.008,.092,.140)],true);
        // Deux nervures intégrales peu saillantes, en retrait du gabarit.
        for(const z of [-.096,.104])rings(alu,[[-.024,.095,.006],[.004,.099,.004],[.025,.095,.005]].map(([x,y,w])=>[[x,.090,z-w],[x,y,z-w*.65],[x,y,z+w*.65],[x,.090,z+w]]));
      }
      const xMousse=blocMousse(mousse,pli,loin);
      const ys=loin?[.014,.050,.086]:[.014,.026,.041,.055,.070,.086];
      const c=ys.map((y,i)=>.010*Math.sin(i*2.7)+(r()-.5)*.008);
      const gap=loin?.003:.0028;
      const bord=y=>.133-(loin?0:Math.max(0,.022-Math.min(y,.1-y))*.7);
      const gauche=ys.map((y,i)=>[y,-bord(y),y,c[i]-gap]);
      const droite=ys.map((y,i)=>[y,c[i]+gap,y,bord(y)]);
      eclat(carbone,gauche,.001,pli);
      if(loin)eclat(carbone,droite,0,pli);
      else{
        eclat(carbone,droite.slice(0,4).map((a,i)=>i===3?[a[0]-.001,a[1],a[2]-.012,a[3]]:a),0,pli);
        eclat(carbone,droite.slice(3).map((a,i)=>i===0?[a[0]+.001,a[1],a[2]-.008,a[3]]:a),.0028,pli);
      }
      if(!loin){
        const boulons=piece('fixations',1.25,[.32,.34,.36]);
        for(const y of [.018,.082])for(const z of [-.127,.127])axe(boulons,-.051,-.046,y,z,.005,.005,6);
        for(const y of [.025,.075])for(const z of [-.112,.112]){const x=.040+(z<0?.001:y>.055?.0028:0)-pli*impact(y,z);axe(boulons,x-.0007,x+.0014,y,z,.0035,.0029,6);}
        // Petits éclats de stratifié attachés à la lèvre irrégulière.
        for(let i=0;i<4;i++){
          const j=i+1,t=.36+.2*r(),y=ys[j]+(ys[j+1]-ys[j])*t,z=c[j]+(c[j+1]-c[j])*t-gap;
          const x=.041-pli*impact(y,z)+Math.max(0,1-Math.abs(z)/.045)*.0022*Math.sin(y*71+.45);
          tetra(carbone,[[x-.001,y-.0014,z-.0005],[x+.0004,y+.0015,z-.0007],[x+.0012,y+.0003,z+.0028],[x-.0015,y+.0004,z+.0008]]);
        }
        const pores=piece('cellules',7,[.055,.052,.044]);
        for(let i=0;i<12;i++){
          const j=i%(ys.length-1),t=.15+.7*r(),y=ys[j]+(ys[j+1]-ys[j])*t,z=c[j]+(c[j+1]-c[j])*t+(r()-.5)*.002;
          const x=xMousse(y,z);
          axe(pores,x-.0006,x+.00025,y,z,.0007+.0005*r(),.0006,4);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
