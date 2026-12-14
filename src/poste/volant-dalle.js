(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Volant de course, x vers le nez, face pilote vers -x, y haut, z droite.
  // Les couleurs sont linéaires. L'anneau porteur passe sous les manchons cuir.
  const TAU = 2 * Math.PI;
  const palette = {
    carbone: [7.125, [.032, .036, .040]],
    cuir: [28, [.019, .017, .015]],
    fil: [29.125, [.24, .20, .15]],
    alu: [1.125, [.35, .37, .39]],
    bezel: [7.375, [.016, .018, .020]],
    dalle: [17, [.016, .030, .039]],
    rouge: [17, [.63, .026, .016]],
    bleu: [17, [.018, .14, .48]],
    jaune: [17, [.74, .41, .027]],
    vert: [17, [.026, .32, .13]]
  };
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l=Math.hypot(...a); return a.map(v=>v/l); };
  const push = (p,a,b,c,na,nb,nc) => p.tri.push([a,b,c,na,nb,nc]);
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 197;
  }
  function rng(s) {
    return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  // Prismes convexes à chanfreins : normale de face pour les plans, normales
  // moyennées par anneau pour les flancs. Pas de partage entre volumes.
  function extrusion(p, contours, xs, smooth) {
    const n=contours[0].length, m=xs.length;
    const v=contours.map((r,k)=>r.map(([z,y])=>[xs[k],y,z]));
    const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
    const ns=v.map((r,k)=>r.map((a,i)=>{
      const prev=(i+n-1)%n,next=(i+1)%n;
      const edge=sub(r[next],r[prev]);
      const t=sub(v[Math.min(m-1,k+1)][i],v[Math.max(0,k-1)][i]);
      return unit(cross(t,edge));
    }));
    // Contours ordonnés de +z vers +y : normale de la boucle -x.
    for(let i=1;i<n-1;i++) {
      push(p,v[0][0],v[0][i],v[0][i+1],[-1,0,0],[-1,0,0],[-1,0,0]);
      push(p,v[m-1][0],v[m-1][i+1],v[m-1][i],[1,0,0],[1,0,0],[1,0,0]);
    }
    for(let k=0;k<m-1;k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n,a=v[k][i],b=v[k+1][i],c=v[k+1][j],d=v[k][j];
      const f=normal(a,b,c),g=normal(a,c,d);
      if(smooth) {
        push(p,a,b,c,ns[k][i],ns[k+1][i],ns[k+1][j]);
        push(p,a,c,d,ns[k][i],ns[k+1][j],ns[k][j]);
      } else {
        push(p,a,b,c,f,f,f); push(p,a,c,d,g,g,g);
      }
    }
  }
  function outline(w,h,y=0,z=0,c=0) {
    if(!c) return [[z+w,y+h],[z-w,y+h],[z-w,y-h],[z+w,y-h]];
    return [[z+w,y+h-c],[z+w-c,y+h],[z-w+c,y+h],[z-w,y+h-c],
      [z-w,y-h+c],[z-w+c,y-h],[z+w-c,y-h],[z+w,y-h+c]];
  }
  const scaled=(r,s,y,z)=>r.map(([a,b])=>[z+(a-z)*s,y+(b-y)*s]);
  function plaque(p,r,x0,x1,y,z,biseau) {
    if(!biseau) return extrusion(p,[r,r],[x0,x1],false);
    const q=scaled(r,.94,y,z);
    extrusion(p,[q,r,r],[x0,x0+biseau,x1],false);
  }
  function cylindre(p,z,y,x0,x1,r,n,phase,biseau,dents) {
    const ring=(radius,knurl)=>Array.from({length:n},(_,i)=>{
      const a=phase+i*TAU/n,rr=radius*(knurl&&i%2?.88:1);
      return [z+rr*Math.cos(a),y+rr*Math.sin(a)];
    });
    const a=ring(r,false),b=ring(r, dents),q=ring(r*.82,false);
    if(biseau) extrusion(p,[q,b,b],[x0,x0+biseau,x1],!dents);
    else extrusion(p,[a,a],[x0,x1],true);
  }
  // Trajectoire de rectangle arrondi, décrite dans le plan z/y.
  function coin(i,a) {
    return {y:.1+(i<2?.060:-.060)+.024*Math.sin(a),
      z:(i===0||i===3?.110:-.110)+.024*Math.cos(a), ny:Math.sin(a),nz:Math.cos(a)};
  }
  function anneau(p,path,n,closed,profile) {
    const v=[],ns=[];
    for(let k=0;k<path.length;k++) {
      const {y,z,ny,nz}=path[k], [rx,rr]=profile(k,path[k]);
      v.push([]); ns.push([]);
      for(let i=0;i<n;i++) {
        const a=i*TAU/n, c=Math.cos(a),s=Math.sin(a);
        v[k].push([rx*s,y+rr*c*ny,z+rr*c*nz]);
        ns[k].push(unit([s/rx,c*ny/rr,c*nz/rr]));
      }
    }
    const l=path.length;
    for(let k=0;k<(closed?l:l-1);k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n,h=(k+1)%l;
      push(p,v[k][i],v[k][j],v[h][j],ns[k][i],ns[k][j],ns[h][j]);
      push(p,v[k][i],v[h][j],v[h][i],ns[k][i],ns[h][j],ns[h][i]);
    }
    if(!closed) {
      const a=path[0],b=path[l-1],na=[0,-a.nz,a.ny],nb=[0,b.nz,-b.ny];
      for(let i=1;i<n-1;i++) {
        push(p,v[0][0],v[0][i+1],v[0][i],na,na,na);
        push(p,v[l-1][0],v[l-1][i],v[l-1][i+1],nb,nb,nb);
      }
    }
  }
  // Petits points de couture en relief, à six sommets, sans carte de texture.
  function point(p,x,y,z,sens) {
    const a=[x,y-.0019,z-sens*.0012], b=[x,y+.0019,z+sens*.0012];
    const r=.00052, q=[[x-r,y,z],[x,y-r,z+sens*r*1.75],[x+r,y,z],[x,y+r,z-sens*r*1.75]];
    for(let i=0;i<4;i++) for(const t of [a,b]) {
      let u=q[i],v=q[(i+1)%4],n=cross(sub(u,t),sub(v,t));
      if(dot(n,sub(t,[x,y,z]))<0) { [u,v]=[v,u]; n=n.map(a=>-a); }
      n=unit(n); push(p,t,u,v,n,n,n);
    }
  }
  B.poste['volant-dalle'] = {
    placement: { recul:[0,0], pas:.35, souplesse:0, rayon:.18, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const r=rng(seed(o.graine)), pieces=[], cache=Object.create(null);
      const piece=nom=>{
        if(!cache[nom]) { const [mat,couleur]=palette[nom];
          cache[nom]={nom:'poste-volant-dalle-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'volant-dalle'};
          pieces.push(cache[nom]); }
        return cache[nom];
      };
      const path=[],steps=loin?1:4;
      for(let k=0;k<4;k++) for(let j=0;j<=steps;j++) path.push(coin(k,(k+j/steps)*Math.PI/2));
      anneau(piece('carbone'),path,loin?4:8,true,(_k,p)=>[.011,.012+.004*Math.abs(p.ny)]);
      // Manchons cuir profilés, à peine plus épais aux paumes. Les extrémités
      // s'engagent dans la fibre et laissent les coins du cadre dégagés.
      for(const side of [-1,1]) {
        const grip=[];
        if(loin) { if(side>0) grip.push(coin(3,TAU),coin(0,0));
          else grip.push(coin(1,Math.PI),coin(2,Math.PI)); }
        else {
          const ks=side>0?[3,0]:[1,2],start=side>0?TAU:Math.PI;
          for(let j=0;j<4;j++) grip.push(coin(ks[0],start-Math.PI/4+j*Math.PI/12));
          for(let j=0;j<4;j++) grip.push(coin(ks[1],start+j*Math.PI/12));
        }
        anneau(piece('cuir'),grip,loin?4:10,false,(k)=>{
          const t=loin?1:Math.min(1,Math.sin(Math.PI*k/(grip.length-1))/Math.cos(Math.PI/(2*(grip.length-1))));
          return [.014+.009*t,.013+.003*t];
        });
        if(!loin) for(let j=0;j<10;j++) {
          const y=.051+j*.0108+(r()-.5)*.0004;
          point(piece('fil'),-.0231,y,side*.134,(j%2?1:-1)*side);
        }
      }
      // Dalle porte-commandes, large aux branches, pincée en haut et en bas.
      const face=[[.124,.126],[.092,.157],[-.092,.157],[-.124,.126],[-.124,.079],[-.072,.043],[.072,.043],[.124,.079]];
      plaque(piece('carbone'),face,-.014,.014,.1,0,loin?0:.003);
      // Écran dormant, sans inscription ; optique légèrement bleutée.
      plaque(piece('dalle'),outline(.045,.024,.123,0,loin?0:.004),-.019,-.013,.123,0,loin?0:.0015);
      cylindre(piece('alu'),0,.100,.012,.043,.027,loin?6:12,0,loin?0:.004,false);
      // Trois encodeurs et poussoirs : face pilote. La graine ne change que
      // l'orientation des crans et les très faibles irrégularités de couture.
      const molettes=[[-.043,.073,'rouge'],[0,.070,'bleu'],[.043,.073,'jaune']];
      for(const [z,y,c] of molettes) {
        const a=r()*TAU;
        if(!loin) cylindre(piece('bezel'),z,y,-.021,-.013,.012,6,0,0,false);
        cylindre(piece(c),z,y,-.031,-.018,.010,loin?4:12,a,loin?0:.0025,true);
        if(!loin) {
          // Index tactile sans chiffre : il tourne avec les crans de la molette.
          const marque=[[.002,.00065],[.0068,.00065],[.0068,-.00065],[.002,-.00065]]
            .reverse().map(([u,v])=>[z+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a)]);
          extrusion(piece('bezel'),[marque,marque],[-.0318,-.0308],false);
        }
      }
      for(const [z,y,c] of [[-.078,.127,'vert'],[.078,.127,'rouge'],[-.084,.096,'jaune'],[.084,.096,'bleu']]) {
        if(!loin) cylindre(piece('bezel'),z,y,-.019,-.013,.009,6,0,0,false);
        if(loin) {
          // Tétraèdre très bas, quatre faces fermées ; visible au LOD distant.
          const a=[-.022,y,z], b=[-.014,y-.005,z-.005],c0=[-.014,y+.005,z-.005],d=[-.014,y,z+.006];
          const vs=[a,b,c0,d],center=[-.016,y,z];
          for(const f of [[0,1,2],[0,2,3],[0,3,1],[1,3,2]]) {
            let [u,v,w]=f.map(i=>vs[i]),n=cross(sub(v,u),sub(w,u));
            if(dot(n,sub(u,center))<0) { [v,w]=[w,v]; n=n.map(t=>-t); }
            n=unit(n); push(piece(c),u,v,w,n,n,n);
          }
        } else cylindre(piece(c),z,y,-.024,-.016,.0065,8,0,.0015,false);
      }
      if(!loin) for(const [z,y] of [[-.107,.119],[.107,.119],[-.061,.053],[.061,.053]])
        cylindre(piece('alu'),z,y,-.017,-.012,.0032,6,r()*TAU,0,false);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
