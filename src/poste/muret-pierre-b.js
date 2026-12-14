(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'muret-pierre-b';
  // Calcaire/grès patiné : valeurs linéaires, pas de mortier ni de texture.
  const PALETTE = [
    [.180,.149,.112], [.102,.096,.083], [.219,.196,.158],
    [.135,.146,.138], [.167,.141,.107], [.090,.080,.067],
    [.245,.227,.195], [.126,.116,.099], [.054,.047,.040]
  ];
  const ASSISES = [0,.195,.367,.548,.720,.878];
  // Joints de lits différents, irréguliers et non alignés. x = axe routier.
  const COUPES = [
    [-1.5,-1.13,-.61,-.29,.35,.72,1.14,1.5],
    [-1.5,-1.31,-.86,-.38,.05,.51,1.00,1.5],
    [-1.5,-1.02,-.48,.18,.65,1.25,1.5],
    [-1.5,-1.29,-.81,-.18,.08,.47,.91,1.32,1.5],
    [-1.5,-1.10,-.62,-.37,.23,.70,1.08,1.5]
  ];
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const mix = (a,b,t) => a+(b-a)*t;
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 46;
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
  // Volumes fermés : les arêtes conservent leurs coordonnées, le lissage
  // pondéré par l'angle est retenu sur les éclats, sans arrondir les arêtes vives.
  function mesh(piece,p,f) {
    const n=p.map(()=>[0,0,0]), faces=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,i)=>t.forEach((k,j)=>{
      const a=sub(p[t[(j+1)%3]],p[k]), b=sub(p[t[(j+2)%3]],p[k]);
      const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
      n[k]=add(n[k],mul(faces[i],angle));
    }));
    const ns=n.map(a=>Math.hypot(...a)>1e-10?unit(a):null);
    f.forEach((t,i)=>{
      const d=faces[i];
      const normals=t.map(k=>ns[k]?unit(add(mul(ns[k],.70),mul(d,.30+Math.max(0,-dot(ns[k],d))))):d.slice());
      piece.tri.push([...t.map(k=>p[k]),...normals]);
    });
  }
  function solid(piece,r,lo,hi,z0,z1,bottom,top,loin,ext0,ext1,crest,demiRaccord,cale) {
    const w=hi-lo,d=z1-z0,cz=(z0+z1)/2;
    // Octogone aux coins cassés inégaux : blocs stratifiés, non galets elliptiques.
    const k=Array.from({length:8},(_,i)=>(i===0||i===1||i===4||i===5)? .035+.16*r()**2 : .10+.18*r());
    const complexe=!cale&&r()<.72;
    const outline=loin?[[0,0],[1,0],[1,1],[0,1]]:[
      [ext0?0:k[0],0],[ext1?1:1-k[1],0],[1,k[2]],
      [1,1-k[3]],[ext1?1:1-k[4],1],[ext0?0:k[5],1],[0,1-k[6]],[0,k[7]]
    ];
    // Fractures sur les grands parements, au lieu de bandes horizontales identiques.
    if(complexe&&!loin) {
      outline.splice(1,0,[.32+.36*r(),-.035+.075*r()]);
      outline.splice(6,0,[.32+.36*r(),1.035-.075*r()]);
    }
    const p=[], f=[], m=outline.length;
    const details=cale?[0,.40+.20*r(),1]:complexe?[0,.18+.14*r(),.66+.16*r(),1]:[0,.14+.12*r(),.43+.13*r(),.74+.12*r(),1];
    const levels=loin?[0,1]:details;
    const bx=.025+.06*r(), bz=.04+.09*r();
    const slope0=(r()-.5)*.038,slope1=(r()-.5)*.048;
    const pente0=(r()-.5)*.044,pente1=(r()-.5)*.065;
    const tilt=(r()-.5)*.17, twist=(r()-.5)*.070;
    const profil=outline.map(()=>[(r()-.5)*.11,(r()-.5)*.13,(r()-.5)*.030]);
    for (let j=0;j<levels.length;j++) {
      const t=levels[j], rim=(j===0||j===levels.length-1);
      for(let i=0;i<m;i++) {
        const [u,v]=outline[i];
        const end=(ext0&&u===0)||(ext1&&u===1);
        const relief=profil[i];
        const ux=.018+.964*(.5+(u-.5)*(rim&&!loin?1-bx:1));
        const x=end?mix(lo,hi,u):lo+w*(ux+Math.min(ux,1-ux)*(relief[0]+(r()-.5)*.09+tilt*(t-.5)));
        const z=end?(v-.5)*2*demiRaccord:cz+(v-.5)*d*(rim?1-bz:1)+d*(relief[1]+(r()-.5)*.065)+twist*(u-.5)*(t-.5);
        const a=bottom(x),b=top(x),h=b-a;
        const low=a===0?0:a+clamp(slope0*(v-.5)+pente0*(u-.5)+relief[2]*.35,-h*.18,h*.18);
        const high=b+clamp(slope1*(v-.5)+pente1*(u-.5)-relief[2]*.35,-h*.18,h*.18);
        let y=mix(low,high,t);
        if(!rim)y+=(r()-.5)*Math.min(.017,h*.10);
        if (end) y=mix(a,b,t);
        if (crest&&t===1&&i===1&&!end) y=.9;
        p.push([clamp(x,lo,hi),clamp(y,0,.9),z]);
      }
    }
    for(let j=0;j<levels.length-1;j++) for(let i=0;i<m;i++) {
      const a=j*m+i,b=j*m+(i+1)%m,c=b+m,d=a+m;
      if((j+i)%2) f.push([a,d,b],[b,d,c]); else f.push([a,d,c],[a,c,b]);
    }
    const last=(levels.length-1)*m;
    if(loin) {
      f.push([0,1,2],[0,2,3],[last,last+2,last+1],[last,last+3,last+2]);
    } else {
      for (const [offset,sens] of [[0,1],[last,-1]]) {
        const c=p.length;
        const mid=mul(p.slice(offset,offset+m).reduce(add,[0,0,0]),1/m);
        // Relief de quelques millimètres sur la face de lit.
        mid[1]=clamp(mid[1]+(sens<0?.003:0),0,.9);
        p.push(mid);
        for(let i=0;i<m;i++) {
          const a=offset+i,b=offset+(i+1)%m;
          f.push(sens===1?[c,a,b]:[c,b,a]);
        }
      }
    }
    mesh(piece,p,f);
  }
  function coeur(piece) {
    const p=[[-1.5,0,-.153],[1.5,0,-.153],[1.5,0,.153],[-1.5,0,.153],
      [-1.5,.825,-.112],[1.5,.825,-.112],[1.5,.825,.112],[-1.5,.825,.112]];
    const f=[[0,1,2],[0,2,3],[4,6,5],[4,7,6]];
    for(let i=0;i<4;i++){const j=(i+1)%4;f.push([i,i+4,j+4],[i,j+4,j]);}
    mesh(piece,p,f);
  }
  B.poste[NOM] = {
    placement:{recul:[.70,2.4],pas:3,souplesse:0,rayon:1.57,raccord:3},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const pieces=[], cache=[];
      function piece(i) {
        if(!cache[i]) {cache[i]={nom:'poste-'+NOM+'-'+(i===8?'coeur':'pierre-'+i),tri:[],mat:23,couleur:PALETTE[i].slice(),groupe:NOM};pieces.push(cache[i]);}
        return cache[i];
      }
      const tirage=(a,b)=>rng(s^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      const phases=ASSISES.map((_,i)=>tirage(91,i)()*Math.PI*2);
      const lit=(j,x)=>{
        if(!j)return 0;
        const t=(x+1.5)/3;
        return ASSISES[j]+Math.sin(Math.PI*t)*(.028*Math.sin(10*t+phases[j])+.017*Math.sin(21*t+phases[j]*.7));
      };
      coeur(piece(8));
      let prev=[];
      COUPES.forEach((c,j)=>{
        const rr=tirage(40,j), cuts=c.map((x,i)=>i===0||i===c.length-1?x:x+(rr()-.5)*.076);
        for(let i=1;i<cuts.length-1;i++) for(const p of prev) {
          if(Math.abs(cuts[i]-p)<.055) cuts[i]=clamp(p+(cuts[i]<p?-.063:.063),cuts[i-1]+.12,c[i+1]-.12);
        }
        prev=cuts.slice(1,-1);
        for(let i=0;i<cuts.length-1;i++) {
          const r=tirage(j,i), end0=i===0,end1=i===cuts.length-2;
          const lo=cuts[i]+(end0?0:.002+.004*r()), hi=cuts[i+1]-(end1?0:.002+.004*r());
          const demi=.235-.015*j+(r()-.5)*.052;
          const decal=(r()-.5)*.060;
          const z0=-demi+decal,z1=demi+decal+(r()-.5)*.035;
          const col=Math.floor(r()*8);
          const bottom=x=>j?lit(j,x)+.002:0;
          const top=x=>j===4?Math.min(.894,lit(j+1,x)) :lit(j+1,x)-.002;
          solid(piece(col),r,lo,hi,z0,z1,bottom,top,loin,end0,end1,j===4&&i===3,.235-.015*j);
        }
        // Petites pierres de calage coincées dans les joints, pas de mortier.
        if(j<4) for(let k=0;k< (loin?(j<3?1:0):(j%2?2:3));k++) {
          const r=tirage(63+j,k), i=1+Math.floor((k+.5)*(cuts.length-2)/(loin?1:(j%2?2:3)));
          const x=cuts[i], y=lit(j+1,x)-.018, w=.075+.055*r(), h=.034+.021*r();
          const z=(k%2===0?1:-1)*(.180-.010*j), d=.10+.025*r();
          solid(piece(1+Math.floor(r()*5)),r,x-w/2,x+w/2,z-d/2,z+d/2,()=>y-h/2,()=>y+h/2,loin,false,false,false,0,true);
        }
      });
      // Deux blocs éboulés au pied, au sol, sans socle ni débris flottants.
      [[-.87,.43,.25,.18,.10],[.82,.47,.35,.23,.14]].forEach(([x,z,w,d,h],i)=>{
        const r=tirage(73,i), cx=x+(r()-.5)*.08,cz=z+(r()-.5)*.055;
        const hauteur=h*(.86+.14*r());
        solid(piece(i?2:5),r,cx-w/2,cx+w/2,cz-d/2,cz+d/2,()=>0,x=>hauteur*(.86+.28*(x-cx)/w),loin,false,false,false);
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
