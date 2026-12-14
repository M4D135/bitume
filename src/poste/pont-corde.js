(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, A=22, L=9;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={
    paille:[26,[.39,.26,.13]], miel:[26,[.32,.205,.09]],
    gris:[26,[.25,.215,.15]], olive:[26,[.24,.24,.12]],
    noeuds:[26,[.24,.15,.062]], poteaux:[26,[.29,.21,.103]],
    contrevent:[26,[.21,.15,.073]], porteurs:[29.125,[.105,.068,.035]],
    mains:[29.125,[.24,.16,.085]], suspentes:[29.125,[.16,.101,.051]],
    ligatures:[29.125,[.31,.215,.112]]
  };
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 141;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Balayage à section circulaire : anneaux orthogonaux à la tangente analytique.
  // Flanc lissé, bouchons plans, maillage fermé et orienté. Aucun raccord de
  // courbe approximé par une succession de cylindres disjoints.
  function tube(p,centres,tangentes,rayons,n){
    const rings=[],norms=[];
    for(let k=0;k<centres.length;k++){
      const w=unit(tangentes[k]), u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w)),v=cross(w,u);
      const r=rayons[k], ring=[],norm=[];
      for(let j=0;j<n;j++){const a=TAU*j/n, d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));ring.push(add(centres[k],mul(d,r)));norm.push(d);}
      rings.push(ring);norms.push(norm);
    }
    for(let k=1;k<rings.length;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n, a=rings[k-1],b=rings[k], c=norms[k-1],d=norms[k];
      p.tri.push([a[j],a[l],b[l],c[j],c[l],d[l]],[a[j],b[l],b[j],c[j],d[l],d[j]]);
    }
    const last=rings.length-1, n0=mul(unit(tangentes[0]),-1), n1=unit(tangentes[last]);
    for(let j=1;j<n-1;j++)p.tri.push([rings[0][0],rings[0][j+1],rings[0][j],n0,n0,n0], [rings[last][0],rings[last][j],rings[last][j+1],n1,n1,n1]);
  }
  function barre(p,a,b,r,n,r2=r){const d=sub(b,a);tube(p,[a,b],[d,d],[r,r2],n);}
  // Le vent incline le plan de la chaînette autour de la corde des ancrages.
  // a*cosh(x/a) demeure une chaînette exacte, y compris dans le plan incliné.
  B.poste['pont-corde']={placement:{recul:[12,26],pas:42,souplesse:.52,rayon:9.25,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, r=rng(seed(o.graine));
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const theta=-.22*vent, ct=Math.cos(theta),st=Math.sin(theta);
      const pieces=[], by=Object.create(null);
      function piece(n){if(!by[n]){const [mat,couleur]=palette[n];by[n]={nom:'poste-pont-corde-'+n,mat,couleur:couleur.slice(),groupe:'pont-corde',tri:[]};pieces.push(by[n]);}return by[n];}
      function courbe(x,y,z){const d=A*(Math.cosh(x/A)-Math.cosh(L/A));return [x,y+d*ct,z+d*st];}
      function tangent(x){const d=Math.sinh(x/A);return [1,d*ct,d*st];}
      function corde(n,y,z,rad){const c=[],t=[],rs=[],s=loin?12:35;
        for(let i=0;i<=s;i++){const x=-L+2*L*i/s;c.push(courbe(x,y,z));t.push(tangent(x));rs.push(rad);}
        tube(piece(n),c,t,rs,loin?4:6);
      }
      for(const s of [-1,1]){
        corde('porteurs',2.24,s*.99,.043);
        corde('mains',3.47,s*1.07,.033);
      }
      // Les traverses de bambou reposent sur les porteurs. Le LOD simplifié
      // conserve les traverses jointives et leurs quatre nuances naturelles.
      const nb=loin?18:76, pas=18/nb, couleurs=['paille','miel','gris','olive'];
      for(let i=0;i<nb;i++){
        const x=-9+pas*(i+.5), p=courbe(x,2.38,0), f=unit(tangent(x));
        const brut=[.018*(r()-.5),.035*(r()-.5),1], axe=unit(sub(brut,mul(f,dot(brut,f))));
        const demi=1.04+.045*(r()-.5), rr=pas*(loin?.46:.47)*( .96+.04*r());
        const a=add(p,mul(axe,-demi)),b=add(p,mul(axe,demi)),teinte=couleurs[Math.floor(r()*4)];
        if(loin){
          // Section quadrangulaire aplatie : largeur conservée, épaisseur réelle.
          const u=f,v=unit(cross(axe,u));
          const h=.105, l=pas*(i===0||i===nb-1?.39:.485)*Math.hypot(...tangent(x)), pts=[];
          for(const q of [a,b])for(const [du,dv] of [[l,h],[-l,h],[-l,-h],[l,-h]])pts.push(add(q,add(mul(u,du),mul(v,dv))));
          const out=piece(teinte);
          for(const [i0,i1,i2,i3] of [[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[0,3,2,1],[4,5,6,7]]){
            const n=unit(cross(sub(pts[i1],pts[i0]),sub(pts[i2],pts[i0])));out.tri.push([pts[i0],pts[i1],pts[i2],n,n,n],[pts[i0],pts[i2],pts[i3],n,n,n]);
          }
        }else{
          barre(piece(teinte),a,b,rr,8,rr*(.96+.06*r()));
          // Nœuds de croissance sur la canne : renflements irréguliers.
          const t=(r()-.5)*1.25, c=add(p,mul(axe,t));
          if(i%2===0)barre(piece('noeuds'),add(c,mul(axe,-.018)),add(c,mul(axe,.018)),rr*1.065,8);
        }
      }
      // Quatre montants, extrémités fixes. Traverse sous le seuil et renforts.
      for(const e of [-1,1]){
        const x=e*8.85;
        for(const s of [-1,1]){
          const a=[x,0,s*1.08], b=[x,3.69,s*1.08];
          barre(piece('poteaux'),a,b,.14,loin?4:10,.115);
          if(!loin){
            for(const h of [2.24,3.47])barre(piece('ligatures'),[x,h-.055,s*1.08],[x,h+.055,s*1.08],.151,6);
            for(const h of [.48,1.14,1.79,2.43,3.09,3.51])barre(piece('noeuds'),[x,h-.021,s*1.08],[x,h+.021,s*1.08],.148-.006*h,8);
            barre(piece('contrevent'),[x-e*.85,1.88,s*1.08],[x,3.18,s*1.08],.073,6);
          }
        }
        barre(piece('contrevent'),[x,2.16,-1.13],[x,2.16,1.13],.092,loin?4:8);
      }
      // Suspentes : toutes leurs extrémités suivent exactement les porteurs
      // et les mains courantes, sans décrochage lorsque le vent est appliqué.
      const ns=loin?4:17;
      for(const s of [-1,1])for(let i=0;i<ns;i++){
        const x=-9+18*(i+1)/(ns+1), a=courbe(x,2.24,s*.99),b=courbe(x,3.47,s*1.07);
        barre(piece('suspentes'),a,b,loin?.031:.018,loin?4:5);
        if(!loin&&i%4===0){
          // Liens aux deux cordes, courts enroulements autour de leur axe.
          for(const [p,rad] of [[a,.053],[b,.043]]){
            const d=unit(tangent(x));barre(piece('ligatures'),add(p,mul(d,-.035)),add(p,mul(d,.035)),rad,6);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
