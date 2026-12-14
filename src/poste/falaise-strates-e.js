(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='falaise-strates-e', TAU=2*Math.PI;
  const palette=[
    ['socle',[.117,.111,.103]], ['schiste',[.161,.161,.152]],
    ['oxyde',[.181,.144,.103]], ['calcaire',[.201,.196,.181]],
    ['joint',[.133,.128,.116]], ['crete',[.170,.168,.158]],
    ['eboulis-sombre',[.104,.097,.083]], ['eboulis-clair',[.238,.226,.199]]
  ];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par sommet et groupe de plis : un plan de rupture reste net,
  // mais les faibles ondulations de la même surface sont interpolées.
  function mesh(piece,p,f){
    const adjacent=p.map(()=>[]), normals=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,i)=>t.forEach((v,j)=>{
      const a=sub(p[t[(j+1)%3]],p[v]),b=sub(p[t[(j+2)%3]],p[v]);
      adjacent[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((t,i)=>{
      const n=normals[i], ns=t.map(v=>{
        const s=[0,0,0];for(const [j,w] of adjacent[v])if(dot(n,normals[j])>.70)for(let k=0;k<3;k++)s[k]+=w*normals[j][k];
        return unit(s);
      });
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],...ns]);
    });
  }
  // Anneaux parcourus dans le sens x+ vers z+ ; caps et flancs orientés.
  function anneaux(piece,rings,crete){
    const n=rings[0].length,p=rings.flat(),f=[];
    const centre=r=>r.reduce((s,a)=>s.map((v,i)=>v+a[i]/n),[0,0,0]);
    const bas=p.push(centre(rings[0]))-1,haut=p.push(centre(rings[rings.length-1]))-1;
    if(crete)p[haut][1]=2;
    const fin=(rings.length-1)*n, cr=crete&&n===24;
    if(cr){
      // Crête fracturée : un petit anneau irrégulier plutôt qu'un cône.
      const debut=p.length;
      for(let i=0;i<12;i++){
        const a=p[fin+2*i],b=p[haut],t=.37+.12*Math.sin(i*2.7);
        p.push([b[0]+(a[0]-b[0])*t,Math.min(1.995,.66*a[1]+.34*2+.055*Math.sin(i*3.1)),b[2]+(a[2]-b[2])*t]);
      }
      for(let i=0;i<12;i++){
        const j=(i+1)%12,a=fin+2*i,b=a+1,c=fin+2*j,u=debut+i,v=debut+j;
        f.push([a,u,b],[b,u,v],[b,v,c],[haut,v,u]);
      }
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;f.push([bas,i,j]);if(!cr)f.push([haut,fin+j,fin+i]);
      for(let k=0;k<rings.length-1;k++){
        const a=k*n+i,b=k*n+j,c=a+n,d=b+n;
        if((i+k)%2)f.push([a,c,b],[b,c,d]);else f.push([a,c,d],[a,d,b]);
      }
    }
    mesh(piece,p,f);
  }
  function pierre(piece,r,cx,cz,y,rx,rz,h,n,angle){
    const p=[[cx,y,cz],[cx+rx*(r()-.5)*.8,y+h,cz+rz*(r()-.5)*.65]],f=[];
    for(let i=0;i<n;i++){
      const a=angle+i*TAU/n,rr=.78+.22*r();
      p.push([cx+rx*Math.cos(a)*rr,y+h*(.19+.23*r()),cz+rz*Math.sin(a)*rr]);
    }
    for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;f.push([0,j,k],[1,k,j]);}
    mesh(piece,p,f);
  }
  function bloc(piece,r,cx,cz,y,rx,rz,h,n,angle){
    const a=[],b=[];
    for(let i=0;i<n;i++){
      const t=angle+i*TAU/n, rr=.78+.22*r(), x=rx*Math.cos(t)*rr,z=rz*Math.sin(t)*rr;
      a.push([cx+x,y,cz+z]);
      b.push([cx+x*(.62+.23*r())+.10*rx,y+h*(.68+.32*r()),cz+z*(.66+.21*r())+.12*rz]);
    }
    anneaux(piece,[a,b]);
  }
  B.poste[NOM]={
    placement:{recul:[1.35,3.8],pas:4.7,souplesse:0,rayon:2.35,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const pieces=[],par=[];
      const part=i=>par[i]||(par[i]={nom:'poste-'+NOM+'-'+palette[i][0],tri:[],mat:23,couleur:palette[i][1].slice(),groupe:NOM},pieces.push(par[i]),par[i]);
      const tir=(i,j=0)=>rng(s^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
      const n=loin?8:24;
      // Même charpente pour les deux LOD : les huit axes principaux sont fixes.
      const profil=[];
      for(let i=0;i<24;i++){
        const r=tir(0,i),a=i*TAU/24,c=Math.cos(a),d=Math.sin(a);
        const x=2*c*(i===0||i===12?1:.91+.08*r());
        const z=.82*d*(.68+.26*r()+.10*Math.sin(i*2.8))+.08*c;
        profil.push({x,z,haut:1.58+.22*r()+.22*c+.12*Math.sin(a*3+.4),ond:.17*(r()-.5),fiss:.38*(r()-.5)});
      }
      const hmax=Math.max(...profil.map(p=>p.haut));
      const joints=[0,.20,.38,.48,.68,.77,1];
      function section(t,grain,relief){
        const out=[];
        for(let i=0;i<n;i++){
          const k=i*(loin?3:1), p=profil[k], r=tir(10+grain,k);
          const retrait=1-.26*t;
          const variation=relief*(.15+.85*r())+p.fiss*Math.sin(t*3+k*.68)+.10*Math.sin(k*2.83+t*1.9);
          const x=t===0&&(k===0||k===12)?p.x:p.x*(retrait+variation*.18)+.12*t+.065*Math.sin(t*9+k*.7)*Math.sin(Math.PI*t);
          const z=p.z*(retrait+variation)+.11*t;
          const y=1.89*p.haut/hmax*(t+(.82*p.x/2+p.ond)*t*(1-t));
          out.push([Math.max(-2,Math.min(2,x)),y,z]);
        }
        return out;
      }
      const bords=joints.map((t,i)=>section(t,50+i,0));
      for(let b=0;b<6;b++){
        const a=joints[b],c=joints[b+1],rings=[bords[b]];
        if(!loin){rings.push(section(a+(c-a)*.23,2*b,b%2?.025:.095),section(a+(c-a)*.76,2*b+1,b%2?-.035:-.07));}
        rings.push(bords[b+1]);anneaux(part(b),rings,b===5);
      }
      // Éboulis au pied, fragments couchés et anguleux ; gros éléments au LOD.
      for(let i=0;i<(loin?4:24);i++){
        const r=tir(40,i),x= i<4?[-1.42,-.50,.50,1.42][i]:-1.72+3.44*r();
        const c=Math.sqrt(Math.max(.12,1-(x/2.03)**2));
        const z0=(.72+.48*r())*c,rx=i<4?.22+.10*r():.055+.16*r(),rz=rx*(.60+.32*r());
        const z=Math.min(z0,1.22-rz)*(i>=20?1:-1);
        (loin||i>=10?pierre:bloc)(part(6+i%2),r,x,z,0,Math.min(rx,1.99-Math.abs(x)),rz,rx*(.45+.84*r()),loin||i<10?4:5,r()*TAU);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
