(function(B){'use strict';B.poste=B.poste||{};
  const NOM='tranche-ile-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>a+(b-a)*t;
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 516;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Balayage fermé : section orientée +x, flancs lissés, coupes planes.
  // Les normales de coupe ne contaminent pas les flancs raccordables.
  function sweep(p,rings,capAxis){
    const n=rings[0].length, v=rings.flat(), f=[], ns=v.map(()=>[0,0,0]);
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;
      f.push([a,b,d],[b,c,d]);
    }
    const normal=t=>unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));
    for(const t of f){const fn=normal(t);for(let j=0;j<3;j++){
      const k=t[j],a=sub(v[t[(j+1)%3]],v[k]),b=sub(v[t[(j+2)%3]],v[k]);
      ns[k]=add(ns[k],mul(fn,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
    }}
    if(capAxis)for(const i of [0,rings.length-1])for(let j=0;j<n;j++){
      const r=rings[i],a=unit(sub(r[j],r[(j+n-1)%n])),b=unit(sub(r[(j+1)%n],r[j]));
      ns[i*n+j]=unit(cross(add(a,b),[1,0,0]));
    }
    for(const t of f){const fn=normal(t);const normals=t.map(k=>{const a=unit(ns[k]);return dot(a,fn)>.06?a:unit(add(a,mul(fn,.85-dot(a,fn))));});
      p.tri.push([...t.map(k=>v[k]),...normals]);}
    for(const i of [0,rings.length-1])for(let j=1;j<n-1;j++){
      const t=i?[i*n,i*n+j,i*n+j+1]:[0,j+1,j],fn=normal(t);p.tri.push([...t.map(k=>v[k]),fn,fn,fn]);
    }
  }
  // Radicelles cylindriques à section ronde et rayons décroissants.
  function root(p,points,radii,n){const rings=[];for(let i=0;i<points.length;i++){
    const w=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)]));
    const u=unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[1,0,0])),v=cross(w,u);
    rings.push(Array.from({length:n},(_,j)=>add(points[i],mul(add(mul(u,Math.cos(j*TAU/n)),mul(v,Math.sin(j*TAU/n))),radii[i]))));
  }sweep(p,rings,false);}
  B.poste[NOM]={placement:{recul:[0,0],pas:5,souplesse:0,rayon:2.73,raccord:5},
    creer(options){const o=options&&typeof options==='object'?options:{},lo=o.niveau===1,g=seed(o.graine),r=rng(g),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,mat,couleur,tri:[],groupe:NOM};pieces.push(p);return p;};
      const soil=piece('terre-humifere',18.125,[.061,.048,.026]);
      const ochre=piece('argile-ocre',23,[.139,.083,.045]);
      const slate=piece('schiste-gris',23,[.112,.119,.122]);
      const limestone=piece('strate-calcaire',23,[.176,.154,.118]);
      const bed=piece('roche-sombre',23,[.062,.062,.060]);
      const metal=piece('lisere-bronze',1.125,[.39,.222,.102]);
      const roots=piece('racines',26,[.082,.047,.021]);
      const chips=piece('eclats-mineraux',23,[.234,.199,.151]);
      const n=lo?3:22, phases=Array.from({length:9},()=>r()*TAU);
      const depths=[0,.16,.29,.49,.70,.96], widths=[1,.98,.94,.85,.70,.45];
      const env=t=>t<=0||t>=1?0:Math.sin(Math.PI*t)**2;
      // Les limites de couches sont communes ; les profils se resserrent en profondeur.
      function horizon(k,t){return depths[k]+(k===0?0:env(t)*(.043*Math.sin(t*TAU*1.35+phases[k])+.019*Math.sin(t*TAU*3.1+phases[k+2])));}
      function width(k,t,s){return widths[k]+env(t)*(k===0?0:.071*Math.sin(t*TAU*2.15+phases[k]+s*.8)+.037*Math.sin(t*TAU*6.2+phases[k+1]+s));}
      function section(k,t){const x=-2.5+5*t,a=horizon(k,t),b=horizon(k+1,t),h=b-a;
        const l=width(k,t,-1),rr=width(k,t,1),lb=width(k+1,t,-1),rb=width(k+1,t,1);
        const cr=Math.min(k===0?.033:.080,Math.max(.007,.022+env(t)*(.022+.034*Math.sin(t*TAU*8+phases[k]))));
        const cl=Math.min(k===0?.033:.090,Math.max(.007,cr+env(t)*.024*Math.sin(t*TAU*5.7+phases[k+2])));
        return [[x,-a,-l],[x,-a,rr],[x,-a-h*.18,mix(rr,rb,.18)+cr],[x,-a-h*.77,mix(rr,rb,.77)+cr*.8],
          [x,-b,rb],[x,-b,-lb],[x,-a-h*.77,-mix(l,lb,.77)-cl*.8],[x,-a-h*.18,-mix(l,lb,.18)-cl]];
      }
      const ts=Array.from({length:n+1},(_,i)=>i/n);
      for(const [k,p] of [soil,ochre,slate,limestone,bed].entries())sweep(p,ts.map(t=>{
        const q=section(k,t);if(k!==0)return q;
        const x=q[0][0],e=env(t),u=[x,-e*(.012+.019*Math.sin(t*TAU*4+phases[1])**2),-.36],v=[x,-e*(.009+.021*Math.sin(t*TAU*3+phases[3])**2),.34];
        return [...q.slice(5),q[0],u,v,...q.slice(1,5)];
      }),true);
      // Liseré de métal usiné, sans émission : étroit biseau captant la lumière rasante.
      for(const s of [-1,1])sweep(metal,ts.map(t=>{
        const x=-2.5+5*t,z=1.045+.004*env(t)*Math.sin(t*TAU*3+phases[0]);
        const a=[[x,-.008,z-.073],[x,-.008,z+.015],[x,-.020,z+.036],[x,-.061,z+.036],[x,-.075,z+.010],[x,-.075,z-.073]];
        return s===1?a:a.map(p=>[p[0],p[1],-p[2]]).reverse();
      }),true);
      // Surface extérieure réelle d'une strate à la profondeur d, interpolée sur le LOD.
      function edge(t,d,s){const a=Math.min(n-1,Math.floor(t*n)),f=t*n-a;
        const profile=k=>section(k,a/n).map((p,j)=>p.map((v,i)=>mix(v,section(k,(a+1)/n)[j][i],f)));
        for(let k=0;k<5;k++){const q=profile(k);if(d<=-q[4][1]||k===4){const ids=s>0?[1,2,3,4]:[0,7,6,5];for(let j=0;j<3;j++){const u=q[ids[j]],v=q[ids[j+1]];if(d<=-v[1]||j===2)return mix(u[2],v[2],Math.max(0,Math.min(1,(d+u[1])/(u[1]-v[1]))));}}}return s*.45;
      }
      for(const s of [-1,1])for(let i=0;i<(lo?2:7);i++){
        const t=(i+1)/(lo?3:8)+.065*(r()-.5),h=.18+.39*r(),drift=(r()-.5)*.14;
        const point=(u,branch=0)=>{const x=Math.max(.035,Math.min(.965,t+drift*u+.014*Math.sin(u*4+i)*u+branch*u)),d=.096+h*u;
          return [-2.5+5*x,-d,edge(x,d,s)+s*(.012*(1-u)-.003)];};
        const us=lo?[0,.6,1]:[0,.25,.5,.75,1];
        root(roots,us.map(u=>point(u)),us.map(u=>mix(.023,.003,u)),lo?3:5);
        if(!lo&&i%2===0){const u=.43,b=(r()<.5?-1:1)*.025;
          root(roots,[point(u),point(.65,b),point(.87,b)], [.012,.008,.002],4);}
      }
      // Petites écailles de schiste en saillie, ancrées dans la face et non collées au plan.
      for(const s of [-1,1])for(let i=0;i<(lo?1:13);i++){
        const t=.07+.86*r(),d=.21+.59*r(),x=-2.5+5*t,z=edge(t,d,s),w=.025+.105*r(),h=.016+.045*r();
        const v=[[x-w,-d,z-s*.025],[x+w,-d+.012,z-s*.025],[x,-d+h,z+s*.009],[x+.009,-d-h,z+s*.006],
          [x-w*.31,-d+h*.23,z+s*.041],[x+w*.48,-d-h*.17,z+s*.025]],centre=mul(v.reduce(add,[0,0,0]),1/6);
        for(let f of [[0,1,2],[0,3,1],[0,2,4],[0,4,3],[1,5,2],[1,3,5],[2,5,4],[3,4,5]]){let fn=unit(cross(sub(v[f[1]],v[f[0]]),sub(v[f[2]],v[f[0]])));
          if(dot(fn,sub(v[f[0]],centre))<0){f=[f[0],f[2],f[1]];fn=mul(fn,-1);}chips.tri.push([...f.map(j=>v[j]),fn,fn,fn]);}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
