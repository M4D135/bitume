(function(B){'use strict';B.poste=B.poste||{};
  // Coupe de diorama : x longitudinal, y vertical, z transversal.
  const NOM='tranche-ile-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const palette={
    socle:[23,[.047,.048,.045]], ardoise:[23,[.108,.113,.108]],
    ocre:[23,[.161,.108,.065]], schiste:[23,[.129,.134,.125]],
    humus:[7,[.058,.040,.024]], bronze:[1.125,[.31,.188,.088]],
    racines:[26,[.083,.049,.026]], radicelles:[26,[.123,.074,.037]],
    eclats:[23,[.192,.190,.174]], sombre:[23,[.075,.078,.073]],
    litiere:[18.125,[.111,.077,.037]]
  };
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 423;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Anneaux en sens horaire vus depuis +x. Peaux continues, bouchons plans.
  // Le lissage est pondéré par angle, limité aux plis marqués, afin de conserver les cassures.
  function loft(p,rings,plis=false){
    const n=rings[0].length, m=rings.length, pts=rings.flat(), fs=[];
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;
      if((i+j)%2)fs.push([a,d,b],[d,c,b]);else fs.push([a,d,c],[a,c,b]);
    }
    const normals=pts.map(()=>[0,0,0]), faces=[];
    for(const f of fs){
      const v=f.map(i=>pts[i]), face=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));faces.push(face);
      for(let j=0;j<3;j++){
        const u=sub(v[(j+1)%3],v[j]),w=sub(v[(j+2)%3],v[j]);
        normals[f[j]]=add(normals[f[j]],mul(face,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
    }
    for(let i=0;i<fs.length;i++){
      const f=fs[i], face=faces[i];
      const ns=f.map(j=>{const a=normals[j],l=Math.hypot(...a),v=l>1e-12?mul(a,1/l):face;
        return dot(v,face)>(plis?.70:.12)?v:face;});
      p.tri.push([...f.map(j=>pts[j]),...ns]);
    }
    for(const k of [0,m-1]){
      const ring=rings[k], c=mul(ring.reduce(add,[0,0,0]),1/n);
      for(let j=0;j<n;j++){
        const a=ring[j],b=ring[(j+1)%n],v=k?[c,b,a]:[c,a,b];
        const face=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));
        p.tri.push([...v,face,face,face]);
      }
    }
  }
  // Les six horizons sont communs aux graines et aux LOD aux plans x=±2,5.
  // z droit et gauche dissymétriques : l'érosion resserre la base.
  const niveaux=[
    [0,0,0,-.55,.62],[.23,.20,.27,-.79,.74],
    [.48,.48,.43,-.92,.94],[.76,.75,.70,-1.03,1.08],
    [1.01,1.04,1.04,-1.15,1.17],[1.27,1.43,1.28,-1.18,1.21]
  ];
  function section(x,h,r){
    const t=(x+2.5)/5, enveloppe=(t===0||t===1)?0:Math.pow(Math.sin(Math.PI*t),.9);
    const etages=niveaux.map((p,i)=>{
      const v=h[i], q=(f,a)=>enveloppe*a*(.68*Math.sin(f*t+v[0])+.32*Math.sin((f*2.39+1)*t+v[1]));
      const ond=q(8+1.6*i,i===5?.10:.078), accident=enveloppe*(r()-.5)*.045;
      return [p[0]+(i?ond+q(14,.055)+accident:0),p[1]+(i?ond+q(11,i===5?.10:.03):0),p[2]+(i?ond+q(10,.055)-accident:0),
        p[3]+q(10,.15)+enveloppe*(r()-.5)*.07,p[4]+q(9,.16)+enveloppe*(r()-.5)*.07];
    });
    for(let i=1;i<etages.length;i++)for(let j=0;j<3;j++)etages[i][j]=Math.max(etages[i][j],etages[i-1][j]+.105);
    return etages;
  }
  function anneau(x,bas,haut,relief){
    const [bl,bc,br,zl,zr]=bas,[hl,hc,hr,wl,wr]=haut;
    return [[x,bc,0],[x,br,zr],[x,lerp(br,hr,.51),lerp(zr,wr,.51)+relief[0]],
      [x,hr,wr],[x,hc,0],[x,hl,wl],[x,lerp(bl,hl,.46),lerp(zl,wl,.46)-relief[1]],[x,bl,zl]];
  }
  // Le ruban suit le bord de terre ; profil chanfreiné, sans bouchon apparent
  // entre exemplaires adjacents. Une même section aux deux extrémités.
  function rail(x,s,sign){
    const y=s[5][sign===1?2:0]-.015, z=s[5][sign===1?4:3];
    const profil=[[-.064,-.015],[-.045,.014],[.014,.016],[.034,-.006],[.034,-.050],[-.014,-.066]];
    const ring=profil.map(([dz,dy])=>[x,y+dy,z+sign*dz]);
    // La section droite ci-dessus est horaire en (y,z) ; miroir à gauche.
    return sign===1?ring.slice().reverse():ring;
  }
  function tube(p,chemin,rayons,n){
    const rings=chemin.map((a,i)=>{
      const w=unit(sub(chemin[Math.min(i+1,chemin.length-1)],chemin[Math.max(0,i-1)]));
      const u=unit(cross(w,Math.abs(w[0])<.9?[1,0,0]:[0,0,1])),v=cross(u,w);
      return Array.from({length:n},(_,j)=>{const a0=TAU*j/n;return add(a,add(mul(u,rayons[i]*Math.cos(a0)),mul(v,rayons[i]*Math.sin(a0))));});
    });loft(p,rings);
  }
  function caillou(p,centre,rx,ry,rz,r,n){
    const angle=r()*TAU,rings=[];
    const angles=Array.from({length:n},(_,j)=>angle+TAU*(j+.26*(r()-.5))/n);
    for(let k=0;k<2;k++)rings.push(angles.map(a=>{
      const f=(k?.64:1)*(.78+.36*r());
      // Axe y : u=x, v=z, cross(u,v)=-y.
      return [centre[0]+rx*f*Math.cos(a)+(k?.15*rx:0),centre[1]+ry*(k?.56:-.44),centre[2]+rz*f*Math.sin(a)];
    }));loft(p,rings,true);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:5,souplesse:0,rayon:2.9,raccord:5},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1,g=seed(o.graine),pieces=[],parNom=Object.create(null);
      const piece=nom=>{if(!parNom[nom]){const [mat,couleur]=palette[nom];const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};parNom[nom]=p;pieces.push(p);}return parNom[nom];};
      const r=rng(g), h=niveaux.map(()=>[r()*TAU,r()*TAU]);
      const n=loin?3:19, xs=Array.from({length:n+1},(_,i)=>i===0?-2.5:i===n?2.5:-2.5+5*(i+.58*(r()-.5))/n);
      const secs=xs.map(x=>section(x,h,r));
      const noms=['socle','ardoise','ocre','schiste','humus'];
      const peau=noms.map((nom,k)=>xs.map((x,i)=>{
        const e=i===0||i===n?0:Math.sin(Math.PI*(x+2.5)/5);
        const ring=anneau(x,secs[i][k],secs[i][k+1],[e*(r()-.40)*(k===4?.12:.29),e*(r()-.40)*(k===4?.12:.29)]);
        if(k===4){
          const d=mix(ring[3],ring[4],.48),g=mix(ring[4],ring[5],.57);
          d[1]+=e*(.034*Math.sin(x*5+h[5][0])+.045*(r()-.5));
          g[1]+=e*(.043*Math.sin(x*4.1+h[5][1])+.055*(r()-.5));
          ring.splice(4,0,d);ring.splice(6,0,g);
        }
        return ring;
      }));
      peau.forEach((rings,k)=>loft(piece(noms[k]),rings,true));
      for(const sign of [-1,1])loft(piece('bronze'),xs.map((x,i)=>rail(x,secs[i],sign)));
      // Interpolation sur la peau elle-même, et non une boîte approximative.
      // Les racines suivent les ravines sans flotter devant la coupe.
      function profil(x,sign){
        let i=0;while(i<n-1&&x>xs[i+1])i++;
        const t=clamp((x-xs[i])/(xs[i+1]-xs[i]),0,1), indices=sign===1?[1,2,3]:[7,6,5];
        return peau.flatMap((rings,k)=>(sign===-1&&k===4?[9,8,7]:indices).slice(k?1:0).map(j=>mix(rings[i][j],rings[i+1][j],t)));
      }
      function bord(x,y,sign){const p=profil(x,sign);for(let i=1;i<p.length;i++)if(y<=p[i][1])return lerp(p[i-1][2],p[i][2],clamp((y-p[i-1][1])/(p[i][1]-p[i-1][1]),0,1));return p[p.length-1][2];}
      // Les racines sont rares, coudées et de calibres distincts ; aucune aux raccords.
      const nr=loin?3:12;
      for(let j=0;j<nr;j++){
        const a=rng(g^Math.imul(j+71,0x9e3779b1)),sign=j%2?1:-1,x=-2.03+4.06*(Math.floor(j/2)+.18+.64*a())/Math.ceil(nr/2),
          points=loin?2:5, y0=1.12+.10*a(), chute=.17+.52*a(), dx=(a()-.5)*.88,
          diam=.014+.022*a();
        const chemin=Array.from({length:points},(_,i)=>{
          const t=i/(points-1), xx=clamp(x+t*dx+Math.sin(t*(3.7+2.6*a()))*.12*(a()-.25),-2.31,2.31),y=y0-chute*t;
          return [xx,y,bord(xx,y,sign)+sign*(diam*(.69-.35*t)+.010*Math.sin(Math.PI*t))];
        });
        const rayons=chemin.map((_,i)=>diam*lerp(1,.15,i/(points-1)));
        tube(piece('racines'),chemin,rayons,loin?3:5);
        if(!loin&&j%3!==1){
          const p=chemin[2],x2=clamp(p[0]+(a()-.5)*.39,-2.36,2.36),y2=p[1]-.1-.14*a(),fin=[x2,y2,bord(x2,y2,sign)+sign*.004];
          const mi=mix(p,fin,.45);mi[2]=bord(mi[0],mi[1],sign)+sign*.009;
          tube(piece('radicelles'),[p,mi,fin],[diam*.42,diam*.24,.0018],4);
        }
      }
      // Écailles pierreuses en partie noyées dans les couches, tailles et
      // orientations indépendantes ; pas de réseau de rochers identiques.
      const nb=loin?1:16;
      for(let j=0;j<nb;j++){
        const a=rng(g^Math.imul(j+171,0x85ebca6b)),sign=a()<.5?-1:1,x=-2.13+4.26*a(),y=.27+.70*a(),rx=.075+.15*a(),ry=.035+.09*a(),rz=.035+.065*a();
        caillou(piece(j%3?'eclats':'sombre'),[x,y,bord(x,y,sign)-sign*.022],rx,ry,rz,a,loin?3:5);
      }
      // Terre granuleuse : petites inclusions irrégulières à la surface, pas de végétation.
      if(!loin)for(let j=0;j<13;j++){
        const a=rng(g^Math.imul(j+301,0xc2b2ae35)),x=-2.1+4.2*a(),z=(a()-.5)*1.62;
        let i=0;while(i<n-1&&x>xs[i+1])i++;
        const t=(x-xs[i])/(xs[i+1]-xs[i]), haut=peau[4], p=[7,6,5,4,3].map(j=>mix(haut[i][j],haut[i+1][j],t));
        let k=0;while(k<p.length-2&&z>p[k+1][2])k++;
        const y=lerp(p[k][1],p[k+1][1],clamp((z-p[k][2])/(p[k+1][2]-p[k][2]),0,1));
        caillou(piece('litiere'),[x,y,z],.032+.088*a(),.012+.022*a(),.024+.072*a(),a,4);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
