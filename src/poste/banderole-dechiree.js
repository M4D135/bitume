(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const lerp = (a,b,t) => a+(b-a)*t;
  const mix = (a,b,t) => a.map((v,i) => lerp(v,b[i],t));
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  function seed(g) {
    if (Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 10;
    let h=2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Normales lissées par surface, arêtes franches aux bouchons et aux déchirures.
  function surface(piece,p,f,lisse=true) {
    const n=p.map(()=>[0,0,0]), fn=[];
    for (const [a,b,c] of f) {
      const v=cross(sub(p[b],p[a]),sub(p[c],p[a]));
      fn.push(unit(v));
      for (const i of [a,b,c]) n[i]=add(n[i],v);
    }
    for (let j=0;j<f.length;j++) {
      const ids=f[j], face=fn[j];
      const normals=ids.map(i=>{
        const v=n[i], l=Math.hypot(...v);
        if (!lisse||l<1e-14) return face;
        const w=mul(v,1/l);
        return dot(w,face)>0.08?w:face;
      });
      piece.tri.push([...ids.map(i=>p[i]),...normals]);
    }
  }
  // Anneaux perpendiculaires au trajet ; base des poteaux strictement au sol.
  function tube(piece,centres,rayons,n,baseSol=false) {
    const p=[],f=[],bas=[],haut=[],m=centres.length-1;
    for (let j=0;j<=m;j++) {
      const d=unit(sub(centres[Math.min(m,j+1)],centres[Math.max(0,j-1)]));
      const w=j===0&&baseSol?[0,1,0]:d;
      const u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w)),v=cross(w,u);
      for (let i=0;i<n;i++) {
        const a=TAU*i/n;
        p.push(add(centres[j],mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),rayons[j])));
      }
    }
    for (let j=0;j<m;j++) for(let i=0;i<n;i++) {
      const a=j*n+i,b=j*n+(i+1)%n;
      f.push([a,b,b+n],[a,b+n,a+n]);
    }
    p.push(centres[0],centres[m]);
    for(let i=0;i<n;i++) {
      bas.push([p.length-2,(i+1)%n,i]);
      haut.push([p.length-1,m*n+i,m*n+(i+1)%n]);
    }
    surface(piece,p,f); surface(piece,p,bas,false); surface(piece,p,haut,false);
  }
  // Toile mince fermée : recto et verso distincts, bord de rupture réel.
  function toile(piece,point,n,m) {
    const p=[],f=[],bord=[],L=(n+1)*(m+1),i=(u,v)=>v*(n+1)+u;
    for(const cote of [-1,1]) for(let v=0;v<=m;v++) for(let u=0;u<=n;u++) {
      const a=point(u/n,v/m); p.push(add(a,[0,0,cote*.0013]));
    }
    for(let v=0;v<m;v++) for(let u=0;u<n;u++) {
      const a=i(u,v),b=a+1,c=i(u,v+1),d=c+1;
      f.push([a,b,d],[a,d,c],[a+L,d+L,b+L],[a+L,c+L,d+L]);
    }
    const ar=[];
    for(let u=0;u<n;u++) ar.push([i(u,0),i(u+1,0)],[i(u+1,m),i(u,m)]);
    for(let v=0;v<m;v++) ar.push([i(n,v),i(n,v+1)],[i(0,v+1),i(0,v)]);
    for(const [a,b] of ar) bord.push([b,a,a+L],[b,a+L,b+L]);
    surface(piece,p,f); surface(piece,p,bord,false);
  }
  function profil(values,u) {
    const x=u*(values.length-1),j=Math.min(values.length-2,Math.floor(x));
    return lerp(values[j],values[j+1],x-j);
  }
  B.poste['banderole-dechiree'] = {
    placement: { recul:[1.4,4.0],pas:18,souplesse:.86,rayon:2.9,raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const loin=o.niveau===1, r=rng(seed(o.graine));
      const vent=Number.isFinite(o.vent)?clamp(o.vent,0,1):.55;
      const phase=Number.isFinite(o.phase)?o.phase%TAU:0;
      const p=[],piece=(nom,mat,couleur)=>{
        const a={nom:'poste-banderole-dechiree-'+nom,tri:[],mat,couleur,groupe:'banderole-dechiree'};p.push(a);return a;
      };
      const acier=piece('poteaux',1.125,[.25,.25,.23]);
      const cable=piece('cable',7,[.047,.041,.032]);
      const tissu=piece('toile',29.125,[.40,.085,.044]);
      const biais=r()*.12;
      const pieds=[[-2.50,0,0],[2.50,0,.06]];
      const sommets=[[-2.29,2.43,.17+biais],[2.08,2.23,.34+biais]];
      for(let j=0;j<2;j++) {
        const a=pieds[j],b=sommets[j],c=mix(a,b,.72); c[0]+=(j?1:-1)*(j?.10:.035);
        const chemin=loin?[a,c,b]:[a,mix(a,c,.22),c,b];
        tube(acier,chemin,chemin.map(()=>.047),loin?5:10,true);
      }
      const haut=u=>{
        const a=mix(sommets[0],sommets[1],u),s=4*u*(1-u);
        a[1]-=.17*s; a[2]+=.11*s; return a;
      };
      // Deux attaches en corde enroulées autour des têtes de poteau.
      if(!loin) for(let j=0;j<2;j++) {
        const a=sommets[j], c=Array.from({length:9},(_,i)=>{
          const t=i/8,az=t*TAU*1.6+j;
          return add(a,[.052*Math.cos(az),-.025+.04*t,.052*Math.sin(az)]);
        });
        tube(cable,c,c.map(()=>.0075),4);
      }
      const segments=loin?5:20;
      const corde=Array.from({length:segments+1},(_,i)=>haut(i/segments));
      tube(cable,corde,corde.map(()=>.0105),loin?4:6);
      const formes=[
        [.014,.43,[.94,.96,.95,.92,.96,.94,.93,.78,.85,.39,.62,.56,.14,.26,.13]],
        [.65,.986,[.11,.18,.44,.28,.52,.76,.62,.69,.66,.72,.69,.72,.73,.75,.73]],
        [.455,.493,[.53,.81,.39,.21]],
        [.545,.590,[.19,.40,.65,.42]],
        [.609,.634,[.38,.22,.11,.08]]
      ];
      const ourlet=loin?null:piece('ourlets',29.125,[.28,.054,.027]);
      const douilles=loin?null:piece('douilles',1.125,[.14,.135,.112]);
      const fibres=loin?null:piece('fibres-arrachees',29.125,[.52,.15,.077]);
      if(douilles) for(let j=0;j<2;j++) {
        const a=pieds[j],b=mix(a,sommets[j],.09);
        tube(douilles,[a,b],[.063,.059],10,true);
      }
      for(let k=0;k<(loin?4:formes.length);k++) {
        const [debut,fin,brut]=formes[k],ruban=k>=2;
        const profondeurs=brut.map(x=>x*(.96+.08*r())), p0=r()*TAU;
        const n=loin?(ruban?1:5):(ruban?3:14),m=loin?2:(ruban?7:6);
        const point=(u,v)=>{
          const q=lerp(debut,fin,u),a=haut(q),d=v*profil(profondeurs,u);
          const agitation=(.10+.47*vent)*Math.sin(phase+p0+q*31-v*6.2);
          a[0]+=(ruban?.075:.025)*d*Math.sin(phase+p0);
          a[1]-=d*(1-.38*vent);
          a[2]+=.006+d*(.86*vent+agitation*(ruban?.65:.40))+(.024+.038*vent)*v*Math.sin(q*50-v*5+phase);
          a[2]+=.018*d*Math.sin(q*85+p0-3*v);
          return a;
        };
        toile(tissu,point,n,m);
        if(fibres&&k<4) {
          // Six fils de trame arrachés, ancrés à de vrais sommets de rupture.
          const indices=k===0?[9,12]:k===1?[2,5]:[1];
          for(const j of indices) {
            const a=point(j/n,1), l=.071+.016*Math.sin(p0+j), angle=phase+p0+j;
            const b=add(a,[.018*Math.sin(angle),-l*(1-.38*vent),l*(.72*vent+.15*Math.cos(angle))]);
            const c=add(mix(a,b,.55),[.008*Math.cos(angle),0,.012*Math.sin(angle)]);
            tube(fibres,[a,c,b],[.003,.0019,.00065],3);
          }
        }
        if(ourlet&&!ruban) {
          const bord=Array.from({length:n+1},(_,i)=>point(i/n,0));
          tube(ourlet,bord,bord.map(()=>.014),4);
        }
      }
      return p;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
