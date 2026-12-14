(function(B){'use strict';B.poste=B.poste||{};
  // Main gauche au volant, cuir souple vintage. Axe de la jante : Y,
  // axe local x=z=0, rayon 13 mm. Le pilote regarde vers +X.
  const NOM='gant-gauche-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), clamp=t=>Math.max(0,Math.min(1,t));
  const gauss=(x,s)=>Math.exp(-((x/s)**2));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 405;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Interpolation cubique des sections dessinées à la main (centre et rayons).
  function spline(a,t){const q=clamp(t)*(a.length-1),i=Math.min(a.length-2,Math.floor(q)),u=q-i;
    const p=a[Math.max(0,i-1)],b=a[i],c=a[i+1],d=a[Math.min(a.length-1,i+2)];
    return b.map((v,k)=>.5*((2*v)+(-p[k]+c[k])*u+(2*p[k]-5*v+4*c[k]-d[k])*u*u+(-p[k]+3*v-3*c[k]+d[k])*u*u*u));}
  // Une peau continue par volume, enroulement explicite (pas de test au
  // centroïde, incorrect pour une phalange recourbée). Normales pondérées.
  function mesh(piece,pts,faces){const normals=pts.map(()=>[0,0,0]);
    const ns=faces.map(f=>{const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],n=cross(sub(b,a),sub(c,a)),u=unit(n);
      for(let j=0;j<3;j++){const k=f[j],v=sub(pts[f[(j+1)%3]],pts[k]),w=sub(pts[f[(j+2)%3]],pts[k]);
        normals[k]=add(normals[k],mul(u,Math.atan2(Math.hypot(...cross(v,w)),dot(v,w))));}return u;});
    const smooth=normals.map(unit);faces.forEach((f,i)=>piece.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(smooth[j],ns[i])>1e-7?smooth[j]:ns[i])]));}
  function surface(section,reference,wrinkle){return(t,a,extra=0)=>{const s=section(t),c=s.slice(0,3);
    const tangent=unit(sub(section(clamp(t+.0001)).slice(0,3),section(clamp(t-.0001)).slice(0,3)));
    const ref=reference(t,c),u=unit(sub(ref,mul(tangent,dot(ref,tangent)))),v=cross(tangent,u);
    const w=wrinkle(t,a)+extra;return add(c,add(mul(u,(s[3]+w)*Math.cos(a)),mul(v,(s[4]+w)*Math.sin(a))));};}
  function tube(piece,section,surf,n,m,start=0,end=1){const p=[],f=[];
    for(let i=0;i<=n;i++)for(let j=0;j<m;j++)p.push(surf(start+(end-start)*i/n,TAU*j/m));
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;f.push([a,b,c],[a,c,d]);}
    const a=p.length;p.push(section(start).slice(0,3),section(end).slice(0,3));
    for(let j=0;j<m;j++){const k=(j+1)%m;f.push([a,k,j],[a+1,n*m+j,n*m+k]);}mesh(piece,p,f);}
  // Surpiqûre en relief continu, géométrie très fine, sans motif estampé.
  function cord(piece,path,r,n,m){const section=t=>[...path(t),r*(.72+.28*Math.sin(Math.PI*t)),r*(.72+.28*Math.sin(Math.PI*t))];
    // La tangente de chaque couture suit une direction dominante.
    const mid=unit(sub(path(.75),path(.25))),ref=Math.abs(mid[0])<.7?[1,0,0]:[0,1,0];
    const s=surface(section,()=>ref,()=>0);tube(piece,section,s,n,m);}
  B.poste[NOM]={placement:{recul:[0,0],pas:.18,souplesse:0,rayon:.13,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[],p=(nom,mat,couleur)=>{const item={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(item);return item;};
      const cuir=p('dos-et-poignet',28,[.50,.36,.24]),doigts=p('phalanges',28,[.46,.325,.215]);
      const pouce=p('pouce',28,[.49,.348,.227]),rouge=p('bande-rouge',28,[.37,.032,.025]);
      const couture=p('coutures',28,[.29,.194,.115]);
      const phase=r()*TAU,d=(r()-.5)*.002;
      // Poignet en diagonale, paume bombée, quatre bosses métacarpiennes.
      const palm=[[-.070,.006,-.047,.015,.029],[-.061,.022,-.043,.017,.031],[-.052,.041,-.038,.018,.032],[-.041,.062,-.035,.019,.032],[-.033,.085,-.032,.018,.030],[-.028,.105,-.027,.017,.025],[-.025,.123,-.023,.013,.017],[-.025,.132,-.023,.003,.004]];
      const palmS=t=>{const s=spline(palm,t);s[2]+=d*Math.sin(Math.PI*t);return s;};
      const fold=(t,a)=>{const envelope=Math.sin(Math.PI*t),rear=.58-.42*Math.cos(a);
        let v=.00048*Math.sin(3*a+phase+5*t)+.00031*Math.sin(7*a-8*t+phase);
        for(const [x,w,h] of [[.23,.047,.0031],[.35,.036,.00265],[.44,.031,.0019]]){
          const q=t-x-.022*Math.sin(a+phase+x*8);v+=rear*h*(gauss(q,w)-.76*gauss(q-w*.9,w*.65));}
        v+=.0018*rear*gauss(t-.73,.13)*Math.sin(16*t+3*a+phase);
        v+=.0032*gauss(t-.62,.18)*gauss(a-3.85,.56);return v*envelope;};
      const palmP=surface(palmS,()=>[1,0,0],fold);
      tube(cuir,palmS,palmP,loin?1:3,loin?10:24,0,.045);
      tube(cuir,palmS,palmP,loin?7:27,loin?10:24,.20,1);
      // Bande de cuir rouge à la base, même drapé, sections jointives.
      const band=(t,a)=>palmP(t,a,.0006*Math.sin(Math.PI*(t-.045)/.155));
      tube(rouge,palmS,band,loin?2:5,loin?10:24,.045,.20);
      // Les quatre phalanges entourent une jante de 26 mm, chacune possède
      // sa propre courbure, sa largeur et ses plis de flexion.
      const data=[[.116,.0102,.0116,2.48,-2.16],[.096,.0115,.0118,2.65,-2.26],[.074,.0113,.0111,2.55,-2.35],[.055,.0092,.0094,2.32,-2.45]];
      for(let k=0;k<data.length;k++){
        const [y,largeur,epais,fin,debut]=data[k],jitter=(r()-.5)*.0024,ph=r()*TAU;
        const sec=t=>{const angle=debut+(fin-debut)*t;
          const taper=t>.83?Math.max(.15,Math.sqrt(Math.max(0,1-((t-.83)/.176)**2))):1;
          const radius=.013+epais+.0012*Math.sin(Math.PI*t)+.0009*Math.sin(angle*2+ph);
          return [radius*Math.cos(angle),y+jitter+.0038*Math.sin(angle+.5*k)+.002*t*(k-1.5),radius*Math.sin(angle),epais*taper*(.95+.05*Math.sin(t*7+ph)),largeur*taper*(.94+.06*Math.sin(t*5+ph))];};
        const wr=(t,a)=>{let v=.00035*Math.sin(3*a+ph+6*t);for(const x of [.30+.015*k,.58-.021*k,.73+.007*k]){
          const q=t-x-.015*Math.sin(a+ph);v+=.00165*(.7+.3*Math.cos(a))*(gauss(q,.036)-.75*gauss(q-.032,.027));}return v*Math.sin(Math.PI*t);};
        const skin=surface(sec,(t,c)=>[c[0],0,c[2]],wr);
        tube(doigts,sec,skin,loin?7:22,loin?8:17);
        if(!loin)cord(couture,t=>skin(.13+.74*t,-1.27+.11*Math.sin(t*7+ph),.00026),.00039,13,4);
      }
      // Pouce opposable, couché par-dessus l'index, et non cinquième doigt parallèle.
      const th=[[-.047,.067,-.029,.006,.007],[-.047,.084,-.012,.010,.013],[-.040,.099,.003,.013,.013],[-.033,.111,.014,.012,.011],[-.024,.114,.025,.0095,.009],[-.014,.109,.032,.008,.007],[-.009,.105,.032,.002,.003]];
      const thS=t=>{const s=spline(th,t);s[1]+=d*Math.sin(t*Math.PI);return s;};
      const thW=(t,a)=>Math.sin(Math.PI*t)*(.00035*Math.sin(4*a+phase)+.00185*(gauss(t-.48-.018*Math.sin(a),.055)-.78*gauss(t-.54,.038))+.00085*gauss(t-.7,.04)*Math.cos(a));
      const thP=surface(thS,()=>[-1,0,0],thW);
      tube(pouce,thS,thP,loin?8:20,loin?10:18);
      // Piqûre dorsale légèrement courbe, séparant le panneau du pouce.
      cord(couture,t=>palmP(.17+.67*t,2.66+.22*Math.sin(t*3.1)+.14*t,.00042),.00055,loin?6:24,loin?4:5);
      if(!loin){cord(couture,t=>palmP(.19+.60*t,3.98+.16*Math.sin(5*t+phase),.0004),.00048,19,5);
        cord(couture,t=>thP(.12+.73*t,0.80+.19*Math.sin(t*5+phase),.00032),.00045,19,5);
        cord(couture,t=>palmP(.047+.004*Math.sin(5*t+phase),2.02+2.32*t,.00045),.00036,15,4);}
      // Convention poste : le minimum vertical est exactement au sol.
      let min=Infinity;const seen=new Set();for(const piece of pieces)for(const tri of piece.tri)for(let k=0;k<3;k++)seen.add(tri[k]);
      for(const v of seen)min=Math.min(min,v[1]);for(const v of seen)v[1]-=min;
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
