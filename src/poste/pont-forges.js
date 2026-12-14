(function(B){'use strict';B.poste=B.poste||{};
  // Pont roulant de forge : x suit la piste, z traverse la chaussée.
  // Rails de roulement à z=±9 ; quatre montants à z=±10.
  const palette={
    acier:[17,[.105,.125,.119]], fer:[7,[.056,.068,.064]],
    rouille:[18.125,[.153,.067,.028]], oxydes:[18.125,[.085,.039,.020]],
    rivets:[7,[.144,.124,.098]], pierre:[23,[.22,.205,.176]],
    jaune:[17,[.48,.295,.042]], noir:[7,[.025,.027,.025]],
    usure:[1.125,[.31,.30,.27]], graisse:[7,[.038,.033,.027]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 149;}
  // Prismes fermés, caps durs et fûts lissés pour les pièces cylindriques.
  function prism(p,a,b,section,ref,rings,smooth){
    const w=unit(sub(b,a)),u=unit(sub(ref,mul(w,dot(ref,w)))),v=cross(w,u);
    const n=section.length,pts=rings.map(([t,s])=>section.map(([x,y])=>add(add(a,mul(sub(b,a),t)),add(mul(u,x*s),mul(v,y*s)))));
    function tri(A,B,C,na,nb,nc){const f=unit(cross(sub(B,A),sub(C,A)));p.tri.push([A,B,C,na||f,nb||f,nc||f]);}
    for(let i=1;i<n-1;i++){tri(pts[0][0],pts[0][i+1],pts[0][i]);const e=pts[pts.length-1];tri(e[0],e[i],e[i+1]);}
    for(let k=0;k<pts.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,A=pts[k][i],B=pts[k][j],C=pts[k+1][j],D=pts[k+1][i];
      let ni,nj;if(smooth){const slope=(rings[k][1]-rings[k+1][1])*Math.hypot(...section[i])/((rings[k+1][0]-rings[k][0])*Math.hypot(...sub(b,a)));
        const rad=h=>unit(add(add(mul(u,section[h][0]),mul(v,section[h][1])),mul(w,slope*Math.hypot(...section[h]))));ni=rad(i);nj=rad(j);}
      tri(A,B,C,ni,nj,nj);tri(A,C,D,ni,nj,ni);
    }
  }
  const rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
  const bevel=(w,h,c)=>[[-w/2+c,-h/2],[w/2-c,-h/2],[w/2,-h/2+c],[w/2,h/2-c],[w/2-c,h/2],[-w/2+c,h/2],[-w/2,h/2-c],[-w/2,-h/2+c]];
  const circle=(r,n)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)]);
  B.poste['pont-forges']={
    // Pièce traversante centrée sur la piste, non raccordable, sans vent.
    placement:{recul:[0,0],pas:75,souplesse:0,rayon:11.5,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},lo=o.niveau===1,pieces=[],cache=Object.create(null);
      let s=seed(o.graine);const rnd=()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};
      const piece=k=>cache[k]||(pieces.push(cache[k]={nom:'poste-pont-forges-'+k,tri:[],mat:palette[k][0],couleur:palette[k][1].slice(),groupe:'pont-forges'}),cache[k]);
      const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],simple=[[0,1],[1,1]];
      function beam(k,a,b,w,h,ref,chan=0){prism(piece(k),a,b,chan&&!lo?bevel(w,h,Math.min(chan,w*.22,h*.22)):rect(w,h),ref,simple,false);}
      function box(k,x,y,z,dx,dy,dz,chan=0){beam(k,[x,y-dy/2,z],[x,y+dy/2,z],dx,dz,X,chan);}
      function cyl(k,a,b,r,n=10,head=false){const w=unit(sub(b,a));prism(piece(k),a,b,circle(r,lo?6:n),Math.abs(w[0])<.9?X:Y,head?[[0,1],[.48,1],[1,.55]]:simple,true);}
      function riv(a,n,r=.039){const b=add(a,mul(n,.027));cyl('rivets',a,b,r,6,true);}
      // Socles, semelles, profils en I et contreventements des deux portiques.
      for(const z of [-10,10]){
        for(const x of [-1.85,1.85]){
          box('pierre',x,.26,z,1.35,.52,1.55,.10);
          box('fer',x,.56,z,.94,.10,1.0,.025);
          if(lo)box('acier',x,4.52,z,.51,7.82,.54);
          else{
            box('acier',x,4.52,z,.49,7.82,.13,.012);
            for(const a of [-1,1])box('acier',x+a*.245,4.52,z,.095,7.82,.68,.012);
            for(const a of [-1,1])for(const b of [-1,1])cyl('rivets',[x+a*.36,.61,z+b*.36],[x+a*.36,.72,z+b*.36],.059,6);
            for(const y of [1.15,4.0,8.0]){
              box('fer',x,y,z,.61,.20,.71);
              for(const b of [-1,1])riv([x,y,z+b*.356],[0,0,b],.047);
            }
          }
        }
        // Le X dans le plan longitudinal laisse toute la piste libre.
        for(const a of [-1,1])beam('fer',[a*1.85,1.0,z],[-a*1.85,7.94,z],.18,.25,Z,.014);
        box('acier',0,8.18,z,4.3,.44,.68,.025);
        // Consoles portant les rails de la grue, en retrait de 1 m.
        const q=Math.sign(z);
        for(const x of [-1.85,1.85]){
          beam('fer',[x,7.14,z],[x,8.32,z-q],.23,.29,X,.02);
          box('acier',x,8.27,z-q*.48,.52,.33,1.35,.018);
        }
        box('fer',0,8.54,9*q,4.6,.38,.43,.018);
        box('usure',0,8.77,9*q,4.6,.10,.15,.009);
        if(!lo){
          for(const x of [-2.13,2.13])box('rouille',x,8.91,9*q,.19,.25,.32,.025);
          for(const a of [-1,1])for(const y of [1.02,7.88])box('rouille',a*1.85,y,z,.62,.21,.65);
        }
      }
      // Échelle de maintenance côté extérieur, sans empiéter sur le passage.
      for(const x of [-2.08,-1.62])box('fer',x,4.47,-10.54,.065,7.7,.075);
      for(let i=0;i<(lo?6:24);i++){
        const y=.86+i*(lo?1.24:.31);
        beam('usure',[-2.08,y,-10.54],[-1.62,y,-10.54],.035,.035,Y);
      }
      if(!lo)for(const y of [1.02,4.17,7.89])for(const x of [-2.08,-1.62])
        box('fer',x,y,-10.43,.055,.075,.22);
      // Deux poutres principales jumelles : semelles, âme, treillis ajouré.
      for(const x of [-1.15,1.15]){
        box('acier',x,9.12,0,.52,.22,18,.025);
        box('acier',x,10.43,0,.52,.22,18,.025);
        if(lo){
          for(const z of [-8.88,8.88])box('fer',x,9.775,z,.22,1.09,.19);
          for(let i=0;i<6;i++)beam('fer',[x,i%2?10.32:9.23,-9+i*3],[x,i%2?9.23:10.32,-6+i*3],.19,.25,X);
        }else{
          for(let i=0;i<=8;i++){
            const z=-8.88+i*2.22;
            box('fer',x,9.775,z,.22,1.09,.19,.013);
            for(const a of [-1,1])for(const y of [9.25,10.29]){
              box('oxydes',x+a*.14,y,z,.065,.33,.41);
              riv([x+a*.174,y,z],[a,0,0],.047);
            }
            if(i<8)beam('acier',[x,i%2?10.25:9.3,z],[x,i%2?9.3:10.25,z+2.22],.19,.25,X);
          }
        }
        // Rail du chariot sur la semelle supérieure.
        box('usure',x,10.59,0,.12,.10,18,.007);
        for(const z of [-9,9]){
          box('fer',x,9.105,z,.48,.19,.46,.018);
          if(lo)cyl('noir',[x,8.97,z-.13],[x,8.97,z+.13],.15,6);
          else{
            cyl('noir',[x,8.97,z-.13],[x,8.97,z+.13],.15,10);
            cyl('usure',[x,8.97,z-.15],[x,8.97,z+.15],.065,8);
          }
        }
      }
      for(const z of [-8.65,8.65])box('acier',0,9.19,z,2.85,.30,.28,.018);
      if(!lo)for(const z of [-6,-3,0,3,6]){
        box('fer',0,9.22,z,2.12,.17,.22,.01);
        beam('fer',[-1.02,9.28,z],[1.02,9.28,z+1.10],.09,.11,Y,.008);
      }
      // Chariot à treuil stationné hors du centre de la trajectoire.
      const tz=3.7+.6*rnd();
      for(const x of [-1.15,1.15])box('jaune',x,10.89,tz,.49,.42,1.66,.045);
      box('fer',0,11.02,tz,2.34,.27,1.37,.035);
      box('jaune',0,11.38,tz,1.27,.45,.82,.055);
      if(lo){box('noir',.72,11.35,tz,.47,.42,.48);}
      else{
        for(const x of [-1.15,1.15])for(const dz of [-.56,.56]){
          cyl('noir',[x-.24,10.80,tz+dz],[x+.24,10.80,tz+dz],.215,12);
          cyl('usure',[x-.27,10.80,tz+dz],[x+.27,10.80,tz+dz],.085,10);
        }
        cyl('graisse',[.63,11.39,tz],[1.22,11.39,tz],.245,14);
        for(let i=0;i<5;i++)cyl('fer',[.69+i*.095,11.39,tz],[.72+i*.095,11.39,tz],.266,12);
        cyl('usure',[-.56,11.40,tz-.40],[-.56,11.40,tz+.40],.235,12);
        for(const z of [tz-.44,tz+.44])cyl('fer',[-.56,11.40,z-.035],[-.56,11.40,z+.035],.285,12);
        // Traces d'usure verticales, à fleur des semelles de la structure.
        for(let i=0;i<10;i++){
          const x=(i%2?1:-1)*1.15,a=i%4<2?1:-1,z=-8.45+16.9*rnd();
          const w=.12+.48*rnd(),y=i%3?9.12:10.43;
          box(i%3?'oxydes':'rouille',x+a*.261,y,z,.004,.046+.10*rnd(),w);
        }
      }
      // Deux brins verticaux, moufle et crochet ouvert, à plus de 6 m du sol.
      for(const d of [-.15,.15]){
        const a=[0,10.88,tz+d],b=[0,7.47,tz+d];
        if(lo)beam('noir',a,b,.034,.034,X);else cyl('graisse',a,b,.022,8);
      }
      box('jaune',0,7.36,tz,.47,.31,.52,.055);
      if(!lo){for(const x of [-1,1])cyl('rivets',[x*.23,7.36,tz],[x*.265,7.36,tz],.105,10);}
      const h=[[0,7.25,tz],[0,6.99,tz],[0,6.75,tz-.14],[0,6.76,tz-.36],[0,6.91,tz-.48],[0,7.09,tz-.43]];
      // Crochet en un seul tube balayé : pas de bouchons aux changements de tangente.
      const n=lo?6:10, tube=piece('fer'), pts=[],norm=[],axes=[];
      for(let k=0;k<h.length;k++){
        const a=k?unit(sub(h[k],h[k-1])):unit(sub(h[1],h[0]));
        const b=k<h.length-1?unit(sub(h[k+1],h[k])):a;
        const w=unit(add(a,b)),v=cross(w,X),r=k===h.length-1?.051:.078;
        axes.push(w);norm.push(circle(1,n).map(([c,d])=>add(mul(X,c),mul(v,d))));
        pts.push(norm[k].map(q=>add(h[k],mul(q,r))));
      }
      for(let k=0;k<h.length-1;k++)for(let i=0;i<n;i++){
        const j=(i+1)%n; tube.tri.push([pts[k][i],pts[k][j],pts[k+1][j],norm[k][i],norm[k][j],norm[k+1][j]],
          [pts[k][i],pts[k+1][j],pts[k+1][i],norm[k][i],norm[k+1][j],norm[k+1][i]]);
      }
      const e=h.length-1,ns=mul(axes[0],-1),ne=axes[e];
      for(let i=1;i<n-1;i++)tube.tri.push([pts[0][0],pts[0][i+1],pts[0][i],ns,ns,ns],
        [pts[e][0],pts[e][i],pts[e][i+1],ne,ne,ne]);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
