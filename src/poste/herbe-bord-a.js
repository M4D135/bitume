(function(B){'use strict';B.poste=B.poste||{};
  const NOM='herbe-bord-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const saisons={
    printemps:[[.026,.055,.009],[.045,.085,.014],[.060,.111,.023],[.095,.139,.028],[.145,.175,.038],[.245,.222,.056]],
    ete:[[.024,.040,.007],[.042,.065,.010],[.073,.092,.017],[.131,.144,.029],[.235,.198,.056],[.320,.246,.080]],
    automne:[[.022,.031,.007],[.038,.052,.010],[.060,.082,.017],[.111,.108,.028],[.218,.162,.047],[.365,.266,.084]],
    hiver:[[.038,.035,.012],[.064,.052,.019],[.091,.074,.026],[.146,.111,.037],[.237,.178,.065],[.324,.257,.107]]
  };
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque brin est un limbe à section triangulaire : un pli longitudinal et
  // deux lèvres fines, pas une carte. Les normales suivent chaque bande du pli.
  function face(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  function cap(p,r,bas){const a=r[0],b=r[bas?2:1],c=r[bas?1:2],n=unit(cross(sub(b,a),sub(c,a)));face(p,a,b,c,n,n,n);}
  function limbe(p,q,anneaux,bout,joint){
    const n=anneaux.length;
    cap(p,anneaux[0],true);if(joint>0){cap(p,anneaux[joint],false);cap(q,anneaux[joint],true);}
    for(let k=0;k<3;k++){
      const l=(k+1)%3, bandes=[], normales=[];
      for(let j=0;j<n;j++){
        const a=anneaux[j][k],b=anneaux[j][l];
        if(j===n-1){const f=unit(cross(sub(b,a),sub(bout,a)));bandes.push([f,f]);}
        else{const c=anneaux[j+1][l],d=anneaux[j+1][k];bandes.push([unit(cross(sub(b,a),sub(c,a))),unit(cross(sub(c,a),sub(d,a)))]);}
      }
      for(let j=0;j<n;j++){
        const courant=unit(add(...bandes[j]));normales.push(j?unit(add(courant,unit(add(...bandes[j-1])))):courant);
      }
      for(let j=0;j<n;j++){
        const piece=j<joint?p:q,a=anneaux[j][k],b=anneaux[j][l],na=normales[j];
        // Le pli est dur, les changements de courbure le long du limbe sont lisses.
        const ok=(v,f)=>dot(v,f)>1e-5?v:f;
        if(j===n-1){const f=bandes[j][0];face(piece,a,b,bout,ok(na,f),ok(na,f),f);}
        else{const c=anneaux[j+1][l],d=anneaux[j+1][k],nb=normales[j+1],f=bandes[j][0],g=bandes[j][1];
          face(piece,a,b,c,ok(na,f),ok(na,f),ok(nb,f));face(piece,a,c,d,ok(na,g),ok(nb,g),ok(nb,g));}
      }
    }
  }
  B.poste[NOM]={placement:{recul:[.08,.65],pas:.36,souplesse:.86,rayon:.34,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const palette=Object.prototype.hasOwnProperty.call(saisons,o.saison)?saisons[o.saison]:saisons.automne;
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[], par=Object.create(null), noms=['vert-ombre','vert-olive','vert-clair','transition','paille-ombre','paille-lumiere'];
      const piece=i=>par[i]||(pieces.push(par[i]={nom:'poste-'+NOM+'-'+noms[i],tri:[],mat:27,couleur:palette[i].slice(),groupe:NOM}),par[i]);
      for(let i=0;i<90;i++){
        if(loin&&i%4!==0)continue;
        const r=rng(s^Math.imul(i+1,0x9e3779b1)), a=i*2.39996323+.9*(r()-.5), rho=Math.sqrt((i+.5)/90);
        const touffe=i%5, ca=touffe*2.39996323, ax=.055*rho*Math.cos(a)+.026*Math.cos(ca)+.012*(r()-.5), az=.046*rho*Math.sin(a)+.023*Math.sin(ca)+.012*(r()-.5);
        const angle=a+1.4*(r()-.5), dx=Math.cos(angle),dz=Math.sin(angle);
        const h=.065+.235*r()*(1-.20*rho), courbe=.032+.085*rho+.035*r(), retombe=.010+.043*rho*r();
        const largeur=.0015+.0027*r(), pli=.20+.26*r(), torsion=(r()-.5)*1.45, phase=r()*TAU;
        const baseTeinte=Math.floor(r()*3), hautTeinte=3+Math.floor(r()*3), seuil=.38+.31*r();
        const souff=(.030+.043*vent)*(.78+.36*r());
        function centre(t){return [ax+dx*courbe*t*(.37+.63*t)+souff*t*t*t,.003*t+h*Math.sin(t*1.20)/Math.sin(1.20)-retombe*t*t*t,az+dz*courbe*t*(.37+.63*t)+.008*Math.sin(phase+t*2)*t*t];}
        const ts=loin?[0,seuil]:[0,.21,seuil,.81], anneaux=ts.map(t=>{
          const c=centre(t), tang=t===0?[0,1,0]:unit(sub(centre(t+.001),centre(t-.001)));
          const azimut=angle+Math.PI/2+torsion*t, u0=[Math.cos(azimut),0,Math.sin(azimut)], u=unit(sub(u0,mul(tang,dot(u0,tang)))), v=cross(tang,u);
          const w=largeur*(loin?1.65:1)*(1-.65*t-.18*t*t), e=w*pli;
          return [add(c,add(mul(u,-w),mul(v,-e*.28))),add(c,add(mul(u,w),mul(v,-e*.28))),add(c,mul(v,e))];
        });
        limbe(piece(baseTeinte),piece(hautTeinte),anneaux,centre(1),loin?1:2);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
