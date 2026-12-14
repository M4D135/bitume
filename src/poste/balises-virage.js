(function(B){'use strict';B.poste=B.poste||{};
  // Balises réfléchissantes sans inscription, face vers -x, flèches vers +z.
  const NOM='balises-virage', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const norm=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 93;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  function face(p,a,b,c,na,nb,nc){const n=norm(a,b,c);p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d){face(p,a,b,c);face(p,a,c,d);}
  const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0);
  // Polygones en (largeur z, hauteur y), sens trigonométrique côté face.
  function arrondi(w,h,r,n){const p=[];for(let i=0;i<4;i++){const a=i*Math.PI/2;
    const u=(i===0||i===3?1:-1)*(w/2-r),v=(i<2?1:-1)*(h/2-r);
    for(let j=0;j<=n;j++){const t=a+j*Math.PI/(2*n);p.push([u+r*Math.cos(t),v+r*Math.sin(t)]);}}return p;}
  const round=v=>Math.round(v*1e12)/1e12;
  function clip(p,k,side){const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];
    const ia=(a[0]-k)*side>=0,ib=(b[0]-k)*side>=0;
    if(ia)out.push(a);if(ia!==ib){const t=(k-a[0])/(b[0]-a[0]);out.push([k,round(a[1]+(b[1]-a[1])*t)]);}}
    return out.filter((a,i)=>i===0||Math.hypot(...sub(a,out[i-1]))>1e-10).filter((a,i,q)=>i!==q.length-1||Math.hypot(...sub(a,q[0]))>1e-10);}
  function prism(p,polygon,f,b,map,crease,caps){let poly=polygon.slice();if(area(poly)<0)poly.reverse();
    // Les deux moitiés des grandes tôles partagent l'arête exacte du pli.
    const parts=crease!==null?[clip(poly,crease,-1),clip(poly,crease,1)].filter(q=>q.length>=3&&Math.abs(area(q))>1e-10):[poly];
    const at=(d,q)=>map(d,q[0],q[1]);
    for(const q of parts){const front=q.map(a=>at(f,a)),back=q.map(a=>at(b,a));
      const idx=caps||Array.from({length:q.length-2},(_,i)=>[0,i+1,i+2]);
      for(const [i,j,k] of idx){face(p,front[i],front[j],front[k]);face(p,back[k],back[j],back[i]);}
      for(let i=0;i<q.length;i++){const j=(i+1)%q.length;
        if(parts.length===2&&q[i][0]===crease&&q[j][0]===crease)continue;
        quad(p,front[j],front[i],back[i],back[j]);}}
  }
  // Tube vertical fermé, anneaux continus; normales radiales sur les cylindres.
  function tube(p,centres,rx,rz,n,lisse){const rings=centres.map(c=>Array.from({length:n},(_,i)=>{
    const a=TAU*(i+.5)/n;return [c[0]+rx*Math.cos(a),c[1],c[2]+rz*Math.sin(a)];}));
    const rad=i=>{const a=TAU*(i+.5)/n;return unit([Math.cos(a)/rx,0,Math.sin(a)/rz]);};
    const last=rings.length-1;
    for(let j=1;j<n-1;j++){face(p,rings[0][0],rings[0][j],rings[0][j+1]);face(p,rings[last][0],rings[last][j+1],rings[last][j]);}
    for(let k=0;k<last;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=rings[k][j],b=rings[k][i],c=rings[k+1][i],d=rings[k+1][j];
      if(lisse){face(p,a,b,c,rad(j),rad(i),rad(i));face(p,a,c,d,rad(j),rad(i),rad(j));}else quad(p,a,b,c,d);}
  }
  const rectangle=(u,v,w,h)=>[[u-w/2,v-h/2],[u+w/2,v-h/2],[u+w/2,v+h/2],[u-w/2,v+h/2]];
  function fleche(p,u,w,h,s,map){const pts=[[-.5,-.5],[-.12,-.5],[.5,0],[-.12,.5],[-.5,.5],[.12,0]].map(a=>[u+s*w*a[0],h*a[1]]);
    // Deux parallélogrammes concaves ensemble; indices adaptés au miroir.
    const caps=[[0,1,2],[0,2,5],[5,2,3],[5,3,4]];
    if(area(pts)<0){pts.reverse();for(const t of caps){for(let i=0;i<3;i++)t[i]=5-t[i];[t[1],t[2]]=[t[2],t[1]];}}
    prism(p,pts,-.0138,-.0125,map,null,caps);}
  B.poste[NOM]={placement:{recul:[.65,1.8],pas:18,souplesse:0,rayon:1.04,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),r=rng(g),loin=o.niveau===1;
      const choix=['propre','sale','tordu'],v=choix.includes(o.variante)?choix.indexOf(o.variante):Number.isInteger(o.variante)&&o.variante>=0&&o.variante<3?o.variante:g%3;
      const sale=v!==0,tordu=v===2,s=o.sens===-1?-1:1,large=v===1?1.32:1.76,h=.62,y=1.28;
      const pli=tordu?.275:null,angle=(r()-.5)*.032,rotation=tordu?-.105:0;
      const map=(d,u,v)=>[d+angle*u+(tordu?.53*Math.max(0,u-pli)+.075*v:0),y+v+rotation*u,u];
      const pieces=[],p=(nom,mat,couleur)=>{let a=pieces.find(q=>q.nom==='poste-'+NOM+'-'+nom);if(!a){a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);}return a;};
      const zinc=p('galvanise',1.125,sale?[.26,.28,.27]:[.43,.46,.47]);
      const cadre=p('tole',1.125,[.42,.44,.44]);
      const blanc=p('blanc',17,sale?[.70,.69,.62]:[.89,.88,.84]);
      const rouge=p('rouge',17,sale?[.49,.029,.018]:[.68,.025,.018]);
      const n=loin?1:3;
      prism(cadre,arrondi(large,h,.036,n),-.010,.024,map,pli);
      prism(blanc,arrondi(large-.012,h-.012,.030,n),-.013,-.0098,map,pli);
      const centres=v===1?[-.315,.315]:[-.55,0,.55];
      for(const u of centres)fleche(rouge,u,v===1?.49:.43,.53,s,map);
      // Les deux poteaux restent au sol; le droit plie sous l'effort du choc.
      for(const signe of [-1,1]){const u=signe*large*.32;
        const bas=[.075,0,u],fin=map(.072,u,.25);
        const mil=tordu&&signe===1?[.085,.63,u-.055]:null;
        const entree=map(.072,u,-.35);
        tube(zinc,mil?[bas,mil,entree,fin]:[bas,fin],.035,.035,loin?4:8,!loin);
        if(!loin){const local=(d,a,b)=>map(d,u+a,b);for(const v of [-.205,.205]){
          prism(zinc,rectangle(0,v,.12,.075),.024,.088,local,null);
          const bolt=p('visserie',1.25,[.32,.34,.35]);
          for(const j of [-1,1]){const x=j*.039;const pol=Array.from({length:6},(_,k)=>[x+.009*Math.cos(k*TAU/6),v+.009*Math.sin(k*TAU/6)]);
            prism(bolt,pol,.088,.096,local,null);
            const facePol=pol.map(a=>[a[0],a[1]]);prism(bolt,facePol,-.018,-.0135,local,null);}}
          const cap=p('bouchons',7.375,[.058,.061,.059]);
          tube(cap,[fin,[fin[0],fin[1]+.014,fin[2]]],.037,.037,8,true);
        }
      }
      if(!loin){const rails=p('raidisseurs',1.125,[.31,.33,.32]);
        for(const v of [-.225,.225])prism(rails,rectangle(0,v,large-.15,.032),.024,.044,map,pli);
        // Fleurage du zinc au dos, petites plages mates plutôt que gros aplats.
        const zincPatine=p('patine-zinc',1.125,sale?[.29,.31,.30]:[.39,.41,.42]);
        const rDos=rng(g^0xc59a31b7);for(let i=0;i<10;i++){
          const u=(rDos()-.5)*(large-.24),v=(rDos()-.5)*.34,a=.009+.027*rDos(),b=.004+.013*rDos();
          if(pli!==null&&Math.abs(u-pli)<a+.002)continue;
          prism(zincPatine,[[u-a,v-b],[u+a,v-b*.4],[u+a*.2,v+b]],.0238+i*.000001,.0248+i*.000001,map,null);}
      }
      // Projections de poussière et boue, géométrie très mince, sans texture.
      if(sale){const compte=loin?3:78;
        for(let i=0;i<compte;i++){const u=(r()-.5)*(large-.16),v=-.260+.38*Math.pow(r(),3.4);
          const fin=!loin&&i>=42,a=fin?.0015+.007*r():.003+(loin?.018:.024)*Math.pow(r(),1.7),b=a*(.20+.75*r());
          // Éviter la cassure : même plan que le film réfléchissant.
          if(pli!==null&&Math.abs(u-pli)<a+.002)continue;
          const teinte=i%4===0?p('boue',18.125,[.19,.135,.091]):p('poussiere',18.125,[.37,.30,.21]);
          const m=loin||fin?3:5,poly=Array.from({length:m},(_,j)=>{const t=j*TAU/m,rr=.75+.25*r();return [u+a*rr*Math.cos(t),v+b*rr*Math.sin(t)];});
          prism(teinte,poly,-.0155-i*.000001,-.0141-i*.000001,map,null);
        }
        if(!loin){const coulure=p('poussiere',18.125,[.37,.30,.21]);for(let i=0;i<5;i++){
          const u=(r()-.5)*(large-.22),v=-.13+.19*r(),h=.025+.045*r(),a=.002+.003*r();
          if(pli!==null&&Math.abs(u-pli)<.012)continue;
          prism(coulure,[[u-a,v],[u+a,v+.005],[u+a*.25,v-h]],-.0158-i*.000001,-.0142-i*.000001,map,null);}
          const usure=p('eclats',7,[.22,.21,.19]);for(let i=0;i<19;i++){const u=(r()-.5)*(large-.20),v=(i%2?1:-1)*(.277+.008*r());
          if(pli!==null&&Math.abs(u-pli)<.025)continue;
          const a=.006+.010*r();prism(usure,[[u-a,v],[u+a,v-.003],[u+a*.4,v+.004]],-.0146-i*.000001,-.0132-i*.000001,map,null);}}
      }
      if(tordu&&!loin){const rayures=p('eclats',7,[.22,.21,.19]);
        for(let i=0;i<3;i++){const u=pli-.025-.018*i,v=.03-.066*i;
          prism(rayures,[[u-.034,v-.023],[u+.015,v+.012],[u-.030,v-.025]],-.0162-i*.000001,-.0148-i*.000001,map,null);}
        const rouille=p('oxydation',18.125,[.16,.065,.028]);for(let i=0;i<12;i++){
        const u=(r()-.5)*.065+pli+.045,v=(r()-.5)*.46,a=.002+.007*r();
        if(Math.abs(u-pli)<a)continue;prism(rouille,[[u-a,v],[u+a,v-.007],[u+a*.3,v+.009]],-.016-i*.000001,-.0145-i*.000001,map,null);}}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
