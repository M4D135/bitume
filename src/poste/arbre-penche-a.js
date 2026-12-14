(function(B){'use strict';B.poste=B.poste||{};
  // Feuillu de bord de route : x longitudinal, +z vers la chaussée.
  // Bois continu en sections effilées ; bouquets disjoints, sans cartes ni sphères.
  const NOM='arbre-penche-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const frame=d=>{const u=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0]));return [u,cross(d,u)];};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 266;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales interpolées sur les flancs ; aux arêtes de bouchon, pli net.
  function tube(p,centres,rayons,n,phase){
    const pts=[], ns=[], faces=[]; let precedent;
    for(let k=0;k<centres.length;k++){
      const d=unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      const u=precedent?unit(sub(precedent,mul(d,dot(precedent,d)))):frame(d)[0], v=cross(d,u);
      precedent=u;
      for(let j=0;j<n;j++){
        const a=phase+j*TAU/n, radial=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const r=rayons[k]*(1+.075*Math.cos(a*3+phase)+.045*Math.sin(a*5+phase));
        pts.push(add(centres[k],mul(radial,r)));ns.push([0,0,0]);
      }
    }
    for(let k=0;k<centres.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      faces.push([a,b,c],[a,c,d]);
    }
    for(const f of faces){const normal=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(const i of f)ns[i]=add(ns[i],normal);}
    for(const f of faces){const normal=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      p.tri.push([...f.map(i=>pts[i]),...f.map(i=>{const n=unit(ns[i]);return dot(n,normal)>.001?n:normal;})]);}
    const last=pts.length-n;
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      for(const f of [[centres[0],pts[k],pts[j]],[centres[centres.length-1],pts[last+j],pts[last+k]]]){
        const normal=unit(cross(sub(f[1],f[0]),sub(f[2],f[0])));p.tri.push([...f,normal,normal,normal]);}
    }
  }
  // Limbe fermé : profil lancéolé à six bords en LOD0, nervure bombée.
  // LOD1 conserve le pli, LOD2 un petit volume orienté, jamais une carte.
  function feuille(p,c,d,roll,l,w,lod){
    const [a,b]=frame(d), u=add(mul(a,Math.cos(roll)),mul(b,Math.sin(roll))), v=cross(d,u);
    const point=(x,y,z)=>add(c,add(mul(d,x*l),add(mul(u,y*w),mul(v,z*l))));
    const pts=lod===0?[point(-.48,0,0),point(-.18,.88,.015),point(.17,.79,-.025),point(.52,0,-.075),point(.14,-.82,-.018),point(-.21,-.94,.008)]:
      [point(-.46,0,0),point(0,1,0),point(.54,0,-.075),point(0,-1,0)];
    const n=pts.length;pts.push(point(0,0,.09),point(0,0,-.035));
    let fs=lod===2?[[0,1,n],[1,2,n],[2,0,n],[0,2,1]]:[];
    if(lod!==2)for(let i=0;i<n;i++){const j=(i+1)%n;fs.push([i,j,n],[j,i,n+1]);}
    const centre=lod===2?mul([0,1,2,n].map(i=>pts[i]).reduce(add),.25):c;
    for(let f of fs){let normal=cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]));
      if(dot(normal,sub(pts[f[0]],centre))<0){f=[f[0],f[2],f[1]];normal=mul(normal,-1);}normal=unit(normal);
      const normals=f.map(i=>i===n&&lod!==2&&dot(normal,v)>0?v:i===n+1&&dot(normal,v)<0?mul(v,-1):normal);
      p.tri.push([...f.map(i=>pts[i]),...normals]);}
  }
  const palettes={automne:[[.150,.096,.016],[.38,.22,.031],[.62,.36,.06],[.022,.031,.007]],
    printemps:[[.08,.16,.025],[.18,.27,.045],[.29,.37,.075],[.038,.085,.014]],
    ete:[[.055,.105,.014],[.12,.19,.024],[.23,.29,.041],[.025,.055,.009]],
    hiver:[[.105,.056,.017],[.18,.085,.022],[.25,.13,.033],[.04,.028,.012]]};
  // Embranchements relevés depuis le fût ; asymétrie prononcée vers +z.
  const axes=[
    [[-.10,3.1,.60],[-.65,5.25,2.1],[-1.40,6.65,4.0],[-1.65,5.32,5.55],.19],
    [[.03,4.5,1.15],[.95,6.65,2.75],[2.05,7.15,4.55],[2.55,5.35,5.88],.18],
    [[.13,5.8,1.85],[-1.65,7.6,2.75],[-3.15,8.35,3.2],[-3.80,7.65,3.8],.145],
    [[.26,6.85,2.55],[1.7,8.1,2.65],[3.1,8.8,2.5],[3.8,8.0,2.9],.13],
    [[.29,7.65,3.0],[-.8,9.0,4.1],[-1.4,9.25,5.5],[-1.65,8.4,6.25],.12],
    [[.38,8.3,3.35],[1.4,9.55,4.3],[1.8,9.9,5.5],[1.9,9.35,6.0],.10],
    [[.40,8.9,3.65],[-1.2,10.05,2.9],[-2.2,10.55,2.05],[-2.6,10.1,1.65],.09],
    [[.43,9.5,3.95],[1.2,10.65,3.2],[2.05,11.0,2.65],[2.55,10.65,2.45],.075],
    [[.43,10.25,4.25],[.0,11.15,4.95],[-.6,11.48,5.45],[-.85,11.35,5.7],.055]
  ];
  const tronc=[[0,0,0],[-.03,.65,.07],[-.15,1.9,.27],[-.10,3.1,.60],[.03,4.5,1.15],[.13,5.8,1.85],[.26,6.85,2.55],[.29,7.65,3],[.38,8.3,3.35],[.40,8.9,3.65],[.43,9.5,3.95],[.43,10.25,4.25],[.36,11.12,4.65],[.27,11.72,4.88]];
  const rr=[.39,.31,.265,.235,.205,.17,.145,.12,.102,.087,.07,.055,.034,.010];
  B.poste[NOM]={placement:{recul:[1.8,3.6],pas:9.5,souplesse:.52,rayon:8.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, lod=o.niveau===2?2:o.niveau===1?1:0;
    const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
    const g=seed(o.graine), tir=(i)=>rng(g^Math.imul(i+1,0x9e3779b1));
    const r=tir(0), pieces=[], p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]};pieces.push(a);return a;};
    const bois=p('tronc',26,[.050,.036,.026]), branche=p('charpente',26,[.042,.030,.021]);
    const rameau=lod<2?p('rameaux',26,[.065,.047,.029]):branche;
    const feuilles=palettes[saison].map((c,i)=>p('feuilles-'+i,27,c));
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const sx=(r()-.5)*.11, sz=.96+.08*r(), phase=r()*TAU;
    const transform=a=>[a[0]+sx*a[1]+vent*.09*(a[1]/12)**2,a[1],a[2]*sz];
    const chemin=a=>a.map(transform);
    const tn=lod===0?14:lod===1?8:5;
    const courbe=(piece,centres,rayons,n,a)=>{
      if(lod!==0){tube(piece,centres,rayons,n,a);return;}
      const c=[centres[0]], rr=[rayons[0]];
      for(let k=0;k<centres.length-1;k++)for(const t of [.22,.78]){c.push(mix(centres[k],centres[k+1],t));rr.push(rayons[k]+(rayons[k+1]-rayons[k])*t);}
      c.push(centres[centres.length-1]);rr.push(rayons[rayons.length-1]);
      tube(piece,c,rr,n,a);
    };
    // Le premier anneau reste horizontal exactement sur y=0.
    const base=chemin(tronc);base[1][0]=base[0][0];base[1][2]=base[0][2];
    const keep=lod===2?[0,2,3,5,7,10,13]:lod===1?[0,1,3,5,7,9,11,13]:tronc.map((_,i)=>i);
    if(lod===2){base[2][0]=0;base[2][2]=0;}
    courbe(bois,keep.map(i=>base[i]),keep.map(i=>rr[i]),tn,phase);
    if(lod<2)for(let j=0;j<(lod===0?6:3);j++){
      const a=phase+j*TAU/(lod===0?6:3), d=[Math.cos(a),0,Math.sin(a)];
      tube(bois,[[d[0]*.15,.42,d[2]*.15],[d[0]*.37,.19,d[2]*.37],[d[0]*.70,.07,d[2]*.70]], [.11,.085,.018],lod===0?6:4,a);}
    const bouquets=[];
    axes.forEach((axe,i)=>{
      const a=tir(20+i), [p0,p1,p2,p3,rad]=axe, jitter=[(a()-.5)*.28,(a()-.5)*.22,(a()-.5)*.30];
      const q=[p0,add(p1,mul(jitter,.45)),add(p2,jitter),add(p3,jitter)];
      if(lod===2&&i%2===1&&i!==1)return;
      courbe(branche,chemin(lod===2?[q[0],q[2],q[3]]:q),lod===2?[rad,.038,.009]:[rad,rad*.66,rad*.32,.009],lod===0?8:lod===1?5:3,phase+i*.42);
      const d=unit(sub(q[3],q[2]));bouquets.push({c:q[3],d,i,k:0});
      if(lod===2){bouquets.push({c:q[2],d,i,k:1});return;}
      if(lod===0){
        const stem=mix(q[1],q[2],.70), sd=unit(sub(q[2],q[1]));
        bouquets.push({c:stem,d:sd,i,k:10});
        const side=unit(cross(sd,[0,1,0]));
        for(const sign of [-1,1]){
          const tip=add(q[3],add(mul(side,sign*.40),[0,-.27,.09]));
          tip[1]=Math.max(5.02,tip[1]);
          tube(rameau,chemin([mix(q[2],q[3],.90),tip]),[.008,.002],3,phase);
        }
      }
      for(let k=0;k<4;k++){
        const s=k%2?-1:1, t=.36+.14*k;
        const at=t<.5?mix(q[1],q[2],t*2):mix(q[2],q[3],(t-.5)*2);
        const dir=unit(sub(q[3],q[1])), side=unit(cross(dir,[0,1,0]));
        const middle=add(at,add(mul(side,s*(.42+.32*a())),add(mul(dir,.32),[0,.25+.35*a(),0])));
        const end=add(middle,add(mul(side,s*(.28+.32*a())),add(mul(dir,.42+.25*a()),[0,-.16-.24*a(),0])));
        // Aucun bout sous 5 m ni au-dessus de la cime.
        end[1]=Math.max(5.35,Math.min(11.62,end[1]));
        middle[1]=Math.max(5.5,Math.min(11.65,middle[1]));
        if(lod===0||k%2===0)tube(rameau,chemin([at,middle,end]),[rad*.23,.018,.004],lod===0?5:3,phase+k);
        bouquets.push({c:end,d:unit(sub(end,middle)),i,k:1+k});
        if(lod===0){const f=mix(middle,end,.54), tip=add(f,add(mul(side,-s*.35),[.12,-.22,.11]));tip[1]=Math.max(5.36,tip[1]);
          tube(rameau,chemin([f,tip]),[.010,.003],4,phase);bouquets.push({c:tip,d:unit(sub(tip,f)),i,k:5+k});}
      }
    });
    bouquets.push({c:[.27,11.70,4.88],d:[0,1,0],i:10,k:0});
    // Chaque bouquet est un éventail irrégulier à partir de son rameau :
    // les feuilles rayonnent vers l'extérieur avec des inclinaisons distinctes.
    for(const {c,d,i,k} of bouquets){
      const a=tir(200+i*13+k), [u,v]=frame(unit(d)), count=lod===0?9:lod===1?5:5;
      for(let j=0;j<count;j++){
        const angle=j*2.39996323+a()*.55, rad=Math.sqrt((j+.4)/count), span=lod===0?.55:lod===1?.72:.90;
        const out=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle)));
        let ctr=add(c,add(mul(out,span*rad),mul(d,(a()-.30)*span)));
        ctr[1]=Math.max(lod===2?5.48:5.20,Math.min(lod===2?11.60:11.77,ctr[1]));
        const orient=unit(add(out,add(mul(d,.36+.45*a()),[0,-.23,0])));
        const l=(lod===0?.35:lod===1?.43:.78)*( .70+.56*a()), w=l*(.25+.13*a());
        const teinte=a(), roll=a()*TAU;
        if(saison==='hiver'&&(j%11!==0||k%3!==0))continue;
        if(saison==='printemps'&&j%5===0)continue;
        // Or chaud au bord, olive dans les insertions internes.
        const col=teinte<.12?3:teinte<.37?0:teinte<.73?1:2;
        feuille(feuilles[col],transform(ctr),orient,roll,l,w,lod);
      }
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
