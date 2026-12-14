(function(B){'use strict';
  B.poste=B.poste||{};
  // Retro droit, x avant, y haut, z droite. Le verre regarde vers -x.
  const NOM='retro-ovale-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 396;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Maillage ferme, normales par angle : ni coutures de longitude, ni biais de diagonale.
  function mesh(piece,p,f){
    const o=p[0];let volume=0;
    for(const [a,b,c] of f)volume+=dot(sub(p[a],o),cross(sub(p[b],o),sub(p[c],o)));
    if(volume<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],face=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(face,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const ns=n.map(unit);
    for(const t of f)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>ns[i])]);
  }
  function loft(piece,rings,start,end,closed=false){
    const n=rings[0].length,k=rings.length,p=rings.flat(),f=[];
    for(let i=0;i<(closed?k:k-1);i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=((i+1)%k)*n+j,d=((i+1)%k)*n+(j+1)%n;
      if((i+j)%2)f.push([a,b,c],[b,d,c]);else f.push([a,b,d],[a,d,c]);
    }
    if(!closed){const a=p.push(start)-1,b=p.push(end)-1;for(let j=0;j<n;j++){
      f.push([a,(j+1)%n,j],[(k-1)*n+j,(k-1)*n+(j+1)%n,b]);
    }}
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.32,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},r=rng(seed(o.graine)),loin=o.niveau===1;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const n=loin?16:48, phase=TAU*r(), phase2=TAU*r(), yaw=.075+.025*(r()-.5), roll=.022+.023*(r()-.5);
      const cy=Math.cos(yaw),sy=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll);
      // Ovale legerement carre, levre plus pleine sur le haut. Ondulations sous le mm.
      // Un profil partage garde la vitre, le joint et le sertissage exactement concentriques.
      const puissance=2.65+.15*(r()-.5), amplitude=.009+.004*r();
      const local=(x,y,z)=>[x*cy-z*cr*sy+y*sr*sy+.012,.154+y*cr+z*sr,.205+x*sy+z*cr*cy-y*sr*cy];
      function point(x,s,t){
        const c=Math.cos(t),v=Math.sin(t),q=Math.pow(Math.pow(Math.abs(c),puissance)+Math.pow(Math.abs(v),puissance),-1/puissance);
        const w=1+amplitude*(.55*Math.sin(3*t+phase)+.27*Math.sin(5*t+phase2)+.18*Math.cos(2*t+.7));
        const y=.065*s*q*v*w, z=.100*s*q*c*w;
        return local(x+s*s*(.0011*Math.sin(t+.3)+.00065*Math.sin(2*t+phase)),y,z);
      }
      const anneaux=(profile)=>profile.map(([x,s])=>Array.from({length:n},(_,i)=>point(x,s,TAU*i/n)));
      const coque=piece('coque-chromee',1.25,[.57,.55,.52]);
      // Coque emboutie : nez bombe, retour roule, puis cavite interieure fermee.
      const profil=loin?[[.037,.65],[.015,.94],[-.006,1],[-.018,.97],[-.014,.93],[.021,.72]]:
        [[.048,.18],[.045,.36],[.040,.55],[.033,.72],[.023,.86],[.013,.95],[.003,.99],[-.006,1],[-.014,.998],[-.018,.979],[-.019,.953],[-.016,.932],[-.010,.921],[.002,.90],[.020,.74],[.034,.45],[.039,.20]];
      loft(coque,anneaux(profil.map(([x,s])=>[x>0?.80*x:x,s])),local(.0392,0,0),local(.032,0,0));
      const joint=piece('joint-serti',7.25,[.019,.020,.023]);
      const pj=loin?[[-.009,.924],[-.013,.917],[-.017,.931],[-.012,.946]]:
        [[-.008,.921],[-.013,.916],[-.0165,.925],[-.016,.938],[-.010,.946]];
      loft(joint,anneaux(pj),null,null,true);
      const verre=piece('miroir',1.25,[.68,.70,.72]);
      const pv=loin?[[-.009,.91],[-.013,.913],[-.0145,.62]]:
        [[-.009,.45],[-.009,.87],[-.010,.914],[-.0125,.914],[-.0140,.88],[-.0151,.45]];
      loft(verre,anneaux(pv),local(-.009,0,0),local(-.0155,0,0));
      // Pied metallique plat sur le support, sans traverser le plan y=0.
      const m=loin?8:16, base=piece('semelle',1.125,[.32,.30,.28]);
      const bprofil=loin?[[0,1],[.007,.82]]:[[0,.87],[.0014,1],[.0058,1],[.008,.78]];
      const bp=bprofil.map(([y,s])=>Array.from({length:m},(_,i)=>{const t=TAU*i/m;return [.012+.027*s*Math.cos(t),y,.004+.019*s*Math.sin(t)];}));
      loft(base,bp,[.012,0,.004],[.012,.008,.004]);
      // Bras laque profile : corde dans le sens de marche, section amincie au milieu.
      const bras=piece('bras-laque',16,[.42,.022,.016]);
      const a=[.012,.010,.004],b=[.022,.105,.132],d=unit(sub(b,a));
      const u=unit(sub([1,0,0],mul(d,d[0]))),v=cross(d,u);
      const courbe=.005+.003*(r()-.5);
      const axe=t=>add(add(a,mul(sub(b,a),t)),[courbe*Math.sin(Math.PI*t),.004*Math.sin(Math.PI*t),-.003*Math.sin(Math.PI*t)]);
      const ba=loin?[[0,.016,.011],[.50,.012,.007],[1,.013,.010]]:
        [[0,.013,.009],[.025,.016,.011],[.08,.0155,.0105],[.19,.014,.009],[.34,.0125,.008],[.51,.012,.007],[.68,.011,.007],[.84,.011,.008],[.95,.014,.010],[1,.012,.009]];
      const br=ba.map(([t,rx,ry])=>Array.from({length:m},(_,i)=>{
        const angle=TAU*i/m,c=Math.cos(angle),s=Math.sin(angle);
        return add(axe(t),add(mul(u,rx*c),mul(v,ry*s*(1+.18*c))));
      }));
      loft(bras,br,axe(0),axe(1));
      // Court raccord serti de la tige dans la coque, pas de motif decoratif.
      if(!loin){
        const col=piece('rotule-sertie',1.125,[.38,.36,.33]);
        const cp=[[.895,.0115,.0085],[.915,.014,.0105],[.955,.015,.011],[.98,.0125,.0095]];
        const rr=cp.map(([t,rx,ry])=>Array.from({length:m},(_,i)=>{
          const angle=TAU*i/m;return add(axe(t),add(mul(u,rx*Math.cos(angle)),mul(v,ry*Math.sin(angle))));
        }));
        loft(col,rr,axe(.895),axe(.98));
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
