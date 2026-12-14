(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='fougere-rousse-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={
    automne:[[.052,.041,.018],[.045,.075,.017],[.075,.105,.023],[.145,.116,.026],[.215,.079,.023],[.325,.132,.031],[.125,.054,.018]],
    printemps:[[.055,.066,.023],[.074,.133,.029],[.112,.185,.040],[.143,.211,.049],[.159,.230,.061],[.188,.264,.076],[.094,.151,.032]],
    ete:[[.046,.050,.017],[.028,.065,.016],[.045,.102,.021],[.068,.128,.027],[.095,.148,.029],[.128,.169,.034],[.049,.083,.018]],
    hiver:[[.052,.031,.015],[.068,.046,.023],[.095,.058,.027],[.135,.069,.028],[.172,.078,.026],[.213,.108,.036],[.080,.039,.018]]
  };
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 273;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  // Surface fermée. Les deux peaux d'une foliole ont des normales distinctes
  // au bord fin, lissées à l'intérieur de chaque peau.
  function mesh(piece,p,faces,group){
    const sums=new Map(), normals=faces.map(f=>cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
    faces.forEach((f,i)=>f.forEach(j=>{const k=(group?group[i]:0)+':'+j;sums.set(k,add(sums.get(k)||[0,0,0],normals[i]));}));
    faces.forEach((f,i)=>{const n=unit(normals[i]);const ns=f.map(j=>{const s=sums.get((group?group[i]:0)+':'+j),l=Math.hypot(...s);const v=l>1e-18?mul(s,1/l):n;return dot(v,n)>1e-8?v:n;});piece.tri.push([...f.map(j=>p[j]),...ns]);});
  }
  function tetra(piece,p){
    const c=mul(p.reduce(add,[0,0,0]),.25);
    const f=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
    for(const a of f)if(dot(cross(sub(p[a[1]],p[a[0]]),sub(p[a[2]],p[a[0]])),sub(p[a[0]],c))<0)[a[1],a[2]]=[a[2],a[1]];
    mesh(piece,p,f);
  }
  // Dents opposées et décalées, limbe plissé autour de la nervure médiane.
  function pinna(piece,b,dir,normal,L,W,curl,kind,loin){
    const d=unit(dir), w=unit(cross(normal,d)), n=cross(d,w);
    const P=(t,s,z)=>add(b,add(mul(d,L*t),add(mul(w,W*s),mul(n,z-curl*t*t))));
    if(loin){tetra(piece,[P(0,0,0),P(1,0,0),P(.32,-1,.0018),P(.49,.85,-.0012)]);return;}
    const contour=kind===2?[[0,0],[.22,-.88],[.40,-.30],[.62,-.80],[1,0],[.67,.66],[.45,.29],[.25,1]]:
      kind===1?[[0,0],[.30,-1],[.52,-.30],[1,0],[.55,.37],[.32,.93]]:
      [[0,0],[.32,-1],[1,0],[.40,.86]];
    const p=contour.map(([t,s])=>P(t,s,-.10*W*Math.abs(s)+.05*W*s));
    const k=p.length; p.push(P(.43,0,.24*W),P(.43,0,-.045*W));
    const faces=[],group=[];
    for(let i=0;i<k;i++){let j=(i+1)%k;faces.push([k,i,j],[k+1,j,i]);group.push(0,1);}
    mesh(piece,p,faces,group);
  }
  function stem(piece,at,tangent,side,loin){
    const ring=(t,r,sol)=>{const c=at(t),u=side,v=sol?cross([0,1,0],u):unit(cross(tangent(t),u));
      return Array.from({length:3},(_,j)=>add(c,add(mul(u,r*Math.cos(j*TAU/3)),mul(v,r*Math.sin(j*TAU/3)))));};
    if(loin){const p=[at(0),...ring(.10,.0031,false),at(.20)],f=[];
      for(let j=0;j<3;j++){const k=(j+1)%3;f.push([0,1+k,1+j],[4,1+j,1+k]);}mesh(piece,p,f);return;}
    const ts=[0,.18,.38,.59,.79,1],p=[],f=[],group=[];
    for(const t of ts)p.push(...ring(t,.0039*(1-.82*t),t===0));
    f.push([0,2,1],[15,16,17]);group.push(1,2);
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){let a=3*i+j,b=3*i+(j+1)%3;f.push([a,b,b+3],[a,b+3,a+3]);group.push(0,0);}
    mesh(piece,p,f,group);
  }
  B.poste[NOM]={
    placement:{recul:[.25,2.4],pas:1.0,souplesse:.62,rayon:.76,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(palette,o.saison)?o.saison:'automne';
      const largeurSaison=saison==='hiver'?.75:saison==='printemps'?.88:1, pliSaison=saison==='hiver'?1.9:saison==='printemps'?.65:1;
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[], mats=[];const piece=i=>mats[i]||(mats[i]={nom:'poste-'+NOM+'-'+['rachis','coeur-ombre','coeur-vert','transition','roux','cuivre','brun'][i],tri:[],mat:i===0?26:27,couleur:palette[saison][i].slice(),groupe:NOM},pieces.push(mats[i]),mats[i]);
      const phase=rng(s^0x9e3779b9)()*TAU;
      // Dix frondes : sept périphériques, trois jeunes au coeur, sans symétrie radiale exacte.
      for(let i=0;i<10;i++){
        const r=rng(s^Math.imul(i+1,0x85ebca6b)),inner=i>=7;
        const a=phase+(inner?(i-7)*TAU/3+.7:i*TAU/7)+.42*(r()-.5);
        const u=[Math.cos(a),0,Math.sin(a)],v=[-u[2],0,u[0]];
        const R=inner?.18+.16*r():.44+.14*r(),H=inner?.68+.10*r():.37+.22*r();
        const droop=inner?.60+.09*r():.83+.105*r(), twist=.18*(r()-.5), sway=.09*(r()-.5);
        const root=mul(u,.015+.018*r());
        const curve=t=>add(root,add(mul(u,R*(.20*t+.80*t*t)),add(mul(v,sway*t*t),[.055*vent*t*t,H*(Math.sin(Math.PI*droop*t)+.10*t),0])));
        // Les pennes s'ancrent sur la ligne polygonale du rachis, jamais en suspension.
        const stations=[0,.18,.38,.59,.79,1],at=t=>{if(loin)return curve(t);let k=0;while(k<4&&t>stations[k+1])k++;const a=stations[k],b=stations[k+1];return add(curve(a),mul(sub(curve(b),curve(a)),(t-a)/(b-a)));};
        const tangent=t=>unit(add(mul(u,R*(.20+1.6*t)),add(mul(v,2*sway*t),[.11*vent*t,H*(Math.PI*droop*Math.cos(Math.PI*droop*t)+.10),0])));
        stem(piece(0),at,tangent,v,loin);
        if(loin){
          for(let k=0;k<3;k++){
            const t0=.20+.23*k,t1=t0+.23,t=(t0+t1)*.5,T=tangent(t);
            const C=unit(sub(v,mul(T,dot(v,T)))),N=unit(cross(C,T)),b=at(t);
            const w=(inner?.115:.153)*Math.sin(Math.PI*(t-.08)/.98)*largeurSaison;
            for(const sign of [-1,1]){
              const delta=sign>0?.013:0, b0=at(t0+delta),b1=at(t1-.008+delta);
              const wing=add(b,add(mul(C,sign*w),mul(T,.022+.012*sign)));
              const pli=add(mul(add(b0,b1),.5),add(mul(C,sign*w*.23),mul(N,.007)));
              tetra(piece(k===0?1+i%2:k===1?3:5),[b0,b1,wing,pli]);
            }
          }
          const T=tangent(.92),N=unit(cross(v,T));pinna(piece(5),at(.89),T,N,.077,.019,.005,0,true);
          continue;
        }
        const pairs=8;
        for(let k=0;k<pairs;k++)for(const sign of [-1,1]){
          const baseT=.155+k*.107;
          const t=baseT+(sign>0?.019:0)+.012*(r()-.5), T=tangent(t);
          const C=unit(sub(v,mul(T,dot(v,T)))), N=unit(cross(C,T));
          const env=Math.pow(Math.sin(Math.PI*(t-.08)/.98),.82)*(1-.29*t);
          const L=(inner?.139:.186)*env*(.90+.20*r()),W=L*(.183+.035*r())*largeurSaison;
          const sweep=.25+.32*t+.12*r();
          const D=add(mul(C,sign),add(mul(T,sweep),[0,-(.04+.09*t),0]));
          const normal=unit(add(N,mul(C,sign*(twist+.16*(r()-.5)))));
          const dry=t+(inner?-.16:.035)+.10*(r()-.5);
          let c=dry<.36?1+(i%2):dry<.57?3:dry<.75?4:5;
          if(dry>.82&&r()<.32)c=6;
          pinna(piece(c),at(t),D,normal,L,W,(.004+.005*t)*pliSaison,k===2?2:1,false);
        }
        const t=.92,T=tangent(t),N=unit(cross(v,T));pinna(piece(inner?4:5),at(t),T,N,.067,.009*largeurSaison,.006*pliSaison,0,false);
      }
      // Normalisation uniforme : hauteur nominale 80 cm, sans déformer les normales.
      let h=0;for(const p of pieces)for(const tr of p.tri)for(let j=0;j<3;j++)h=Math.max(h,tr[j][1]);
      const scale=.8/h,seen=new Set();
      for(const p of pieces)for(const tr of p.tri)for(let j=0;j<3;j++){const a=tr[j];if(!seen.has(a)){seen.add(a);for(let k=0;k<3;k++)a[k]*=scale;}}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
