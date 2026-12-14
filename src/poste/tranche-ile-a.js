(function(B){'use strict';B.poste=B.poste||{};
  // Tranche de diorama : x longitudinal, sol sous le socle, z transversal.
  const NOM='tranche-ile-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Une surface lissée par angles. Aux plis francs, les surfaces ont des
  // sommets distincts (mêmes coordonnées), notamment aux bouts de raccord.
  function surface(piece,p,f){
    const ns=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}return n;});
    const nn=ns.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(nn[j],faces[i])>1e-5?nn[j]:faces[i])]));
  }
  function bande(piece,a,b,reverse){const p=[],f=[];for(let i=0;i<a.length;i++)p.push(a[i],b[i]);
    for(let i=0;i<a.length-1;i++){const j=2*i;const u=[j,j+2,j+3],v=[j,j+3,j+1];f.push(reverse?u.reverse():u,reverse?v.reverse():v);}surface(piece,p,f);}
  function dalle(piece,bas,haut){
    // Chaque lit est un volume fermé. Rangs transversaux : gauche, milieu, droite.
    for(let j=0;j<haut[0].length-1;j++){
      bande(piece,haut.map(r=>r[j]),haut.map(r=>r[j+1]),true);
      bande(piece,bas.map(r=>r[j]),bas.map(r=>r[j+1]),false);
    }
    bande(piece,bas.map(r=>r[0]),haut.map(r=>r[0]),true);
    bande(piece,bas.map(r=>r[r.length-1]),haut.map(r=>r[r.length-1]),false);
    for(const k of [0,bas.length-1]){
      const p=[...bas[k],...haut[k]],f=[],m=bas[k].length;
      for(let j=0;j<m-1;j++)f.push([j,j+1,m+j+1],[j,m+j+1,m+j]);
      surface(piece,p,k===0?f:f.map(t=>t.reverse()));
    }
  }
  // Éclats anguleux, façonnés en coin (pas de sphères posées sur la roche).
  function eclat(piece,x,y,z,rx,ry,rz,s,r){
    const p=[[x-rx,y,z],[x+rx,y+.09*ry,z],[x-(.12+.26*r())*rx,y-ry,z],[x+(.12+.26*r())*rx,y+ry,z],
      [x-.13*rx,y+.17*ry,z+s*rz],[x+.08*rx,y-.16*ry,z-s*rz*.50]];
    const f=[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[0,5,2],[2,5,1],[1,5,3],[3,5,0]];
    surface(piece,p,s>0?f:f.map(t=>t.reverse()));
  }
  // Racine conique ramifiée, repère fixe autour de la direction descendante.
  function racine(piece,points,rayon,sides){
    const p=[],f=[];
    for(let k=0;k<points.length;k++){
      const w=unit(sub(points[Math.min(k+1,points.length-1)],points[Math.max(0,k-1)]));
      const u=unit(cross(w,[0,0,1])),v=cross(w,u),rr=rayon*(1-.83*k/(points.length-1));
      for(let j=0;j<sides;j++){const a=j*TAU/sides;p.push(add(points[k],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));}
    }
    for(let k=0;k<points.length-1;k++)for(let j=0;j<sides;j++){
      const a=k*sides+j,b=k*sides+(j+1)%sides,c=b+sides,d=a+sides;f.push([a,b,c],[a,c,d]);}
    for(let j=1;j<sides-1;j++){const k=(points.length-1)*sides;f.push([0,j+1,j],[k,k+j,k+j+1]);}
    surface(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:5,souplesse:0,rayon:2.8,raccord:5},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),r=rng(g),phase=TAU*r();
    const pieces=[];
    function piece(n,mat,couleur){const p={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;}
    // Les extrémités sont rigoureusement invariantes : x=±2,5, même section,
    // même y et z pour toutes graines et les deux LOD. L'enveloppe évite les
    // marches à la jonction et annule également la pente de détail aux bouts.
    const profils=[ // y, demi-largeur, amplitude de relief
      [0,1.08,0],[.13,1.20,.025],[.30,1.21,.076],[.45,1.23,.082],
      [.61,1.24,.058],[.70,1.25,0],[.752,1.245,0],[.766,1.20,0],[.83,1.20,.035]
    ];
    const n=loin?3:22;
    function rang(k,t){const [y,z,amp]=profils[k],env=t===0||t===1?0:Math.sin(Math.PI*t)**2;
      const wave=env*(.60*Math.sin(TAU*t*1.35+phase+k*.40)+.26*Math.sin(TAU*t*3.1-phase*.65+k*.55)+.14*Math.sin(TAU*t*7.2+k));
      const x=-2.5+5*t,dy=amp*wave;
      const dz=k>0&&k<5?env*.045*(.75*Math.sin(TAU*t*3+phase+k*.76)+.25*Math.sin(TAU*t*8.2-phase)):0;
      const yMid=y+(k===8?.047:0)+dy*.38;
      return [[x,y+dy,-z-dz],[x,yMid,0],[x,y+dy*.82,z+dz*.73]];}
    const rangs=profils.map((_,k)=>Array.from({length:n+1},(_,i)=>rang(k,i/n)));
    const palette=[['socle',23,[.037,.031,.026]],['schiste-sombre',23,[.078,.070,.062]],
      ['schiste-gris',23,[.125,.115,.098]],['roche-ocre',23,[.159,.105,.061]],
      ['terre',18.125,[.074,.047,.026]],['lisere-bronze',1.125,[.135,.083,.045]],
      ['chanfrein',1.25,[.32,.19,.085]],['humus',18.125,[.045,.039,.020]]];
    // Les deux profils métalliques sont droits, sans subdivisions inutiles.
    for(let k=0;k<palette.length;k++){
      if(k===5||k===6){dalle(piece(...palette[k]),[rangs[k][0],rangs[k][n]],[rangs[k+1][0],rangs[k+1][n]]);continue;}
      if(k===7){const etendre=(r,t,dessus)=>[r[0],mul(add(r[0],r[1]),.5),r[1],mul(add(r[1],r[2]),.5),r[2]].map((p,j)=>{
        if(dessus&&j>0&&j<4){p=p.slice();p[1]+=(t===0||t===1?0:Math.sin(Math.PI*t)**2)*(.033*Math.sin(TAU*t*4.4+j*1.6+phase)+.021*Math.sin(TAU*t*8.2-j));}return p;});
        dalle(piece(...palette[k]),rangs[k].map((r,i)=>etendre(r,i/n,false)),rangs[k+1].map((r,i)=>etendre(r,i/n,true)));continue;}
      dalle(piece(...palette[k]),rangs[k],rangs[k+1]);
    }
    const sol=pieces[7], saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    sol.couleur=({printemps:[.067,.080,.028],ete:[.079,.070,.025],automne:[.071,.058,.024],hiver:[.065,.053,.041]})[saison];
    const roche=piece('eclats-gris',23,[.116,.107,.095]),ocre=piece('eclats-ocre',23,[.166,.103,.057]);
    for(const s of [-1,1])for(let i=0;i<(loin?3:18);i++){
      const t=.075+.85*(i+.18+.64*r())/(loin?3:18),k=1+Math.floor(r()*3),a=rang(k,t)[s<0?0:2],b=rang(k+1,t)[s<0?0:2];
      eclat(i%3===0?ocre:roche,a[0],a[1]+(b[1]-a[1])*.52,a[2]*.45+b[2]*.55,.09+.12*r(),.023+.038*r(),.020+.047*r(),s,r);
    }
    const bois=piece('racines',26,[.083,.049,.026]),fines=piece('radicelles',26,[.134,.085,.044]);
    for(const s of [-1,1])for(let i=0;i<(loin?2:9);i++){
      const t=.09+.82*(i+.18+.56*r())/(loin?2:9),a=rang(5,t)[s<0?0:2],b=rang(3,t)[s<0?0:2],dx=(r()-.5)*.24;
      const p=[[a[0],a[1]-.015,a[2]-s*.006],[a[0]+dx*.36,a[1]-.105,a[2]+s*.020],
        [a[0]+dx*.75,b[1]+.045,b[2]+s*.026],[a[0]+dx,b[1]-.018,b[2]+s*.012]];
      const rad=.008+.007*r();racine(bois,loin?[p[0],p[3]]:p,rad,loin?3:5);
      if(!loin){const q=p[1],v=p[2];racine(fines,[q,[q[0]+(i%2?.055:-.055),q[1]-.061,q[2]+s*.008],[v[0]+(i%2?.13:-.13),v[1]-.008,v[2]]],rad*.43,3);}
    }
    // Mottes d'humus / litière irrégulière, enfoncées dans le plateau.
    if(!loin){
      const mousse=piece('mottes-olive',18.125,mul(sol.couleur,.71)),litiere=piece('litiere',18.125,mul(sol.couleur,1.30));
      const hauteur=(x,z)=>{const a=rang(8,(x+2.5)/5),p=a[z<0?0:2];return a[1][1]+(p[1]-a[1][1])*Math.abs(z)/Math.abs(p[2]);};
      for(let i=0;i<32;i++){
        const x=-2.16+4.32*r(),z=-.96+1.92*r(),rx=.085+.15*r(),rz=.065+.135*r(),y=hauteur(x,z),p=[[x,y-.073,z],[x+.013,y+.025+.045*r(),z-.01]],f=[];
        for(let j=0;j<5;j++){const a=j*TAU/5,rr=.70+.30*r(),xx=x+rx*Math.cos(a)*rr,zz=z+rz*Math.sin(a)*rr;p.push([xx,hauteur(xx,zz)-.016,zz]);}
        for(let j=0;j<5;j++){const a=2+j,b=2+(j+1)%5;f.push([0,a,b],[1,b,a]);}surface(i%3?mousse:litiere,p,f);
      }
    }
    // Le LOD1 conserve les racines principales.
    if(loin)pieces.splice(pieces.indexOf(fines),1);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
