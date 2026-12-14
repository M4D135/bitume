(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Faisceau moteur, mètres, x avant, y haut, z droite. Deux mètres de
  // ligne médiane, mesurés le long de la courbe et non entre les prises.
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const clamp = t => Math.max(0,Math.min(1,t));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 194;
  }
  function rng(s) {
    return () => { s=(s+0x6d2b79f5)>>>0; let x=Math.imul(s^(s>>>15),s|1);
      x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; };
  }
  function frame(w) {
    const u=unit(cross(Math.abs(w[1])<.95?[0,1,0]:[0,0,1],w));
    return [u,cross(w,u)];
  }
  const radial = (u,v,a) => add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
  const tangent = (f,t) => unit(sub(f(clamp(t+.0001)),f(clamp(t-.0001))));
  const sample = (f,n) => Array.from({length:n},(_,i)=>f(i/(n-1)));
  // Tube fermé, repères continus par transport du premier axe, sans
  // normales de bouchon mélangées aux flancs. Les losanges alternés
  // du tressage modulent le rayon et l'orientation des normales.
  function tube(p,centres,n,rayon,tresse=0,phase=0) {
    const rings=[], normals=[], axes=[];
    let u;
    for(let k=0;k<centres.length;k++) {
      const w=unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      u=u?unit(sub(u,mul(w,dot(w,u)))):frame(w)[0];
      const v=cross(w,u), row=[], dirs=[];
      axes.push(w);
      for(let j=0;j<n;j++) {
        const a=TAU*(j+(tresse && k%2?.5:0))/n;
        const d=radial(u,v,a);
        const relief=tresse ? tresse*(Math.cos(Math.PI*(j+k))*0.65+0.35*Math.sin(3*a+phase+k*.9)):0;
        row.push(add(centres[k],mul(d,rayon(k)+relief)));
        const autour=radial(u,v,a+Math.PI/2);
        const alternance=Math.cos(Math.PI*(j+k));
        dirs.push(tresse?unit(add(d,add(mul(autour,.26*alternance),mul(w,.29*Math.sin(2*a+k*1.6+phase))))):d);
      }
      rings.push(row); normals.push(dirs);
    }
    const last=rings.length-1;
    const tri=(a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
    for(let k=0;k<last;k++) for(let j=0;j<n;j++) {
      const q=(j+1)%n, A=rings[k], C=rings[k+1], N=normals[k], M=normals[k+1];
      if(tresse && k%2) {
        tri(A[j],A[q],C[q],N[j],N[q],M[q]); tri(A[j],C[q],C[j],N[j],M[q],M[j]);
      } else {
        tri(A[j],A[q],C[j],N[j],N[q],M[j]); tri(A[q],C[q],C[j],N[q],M[q],M[j]);
      }
    }
    for(let j=1;j<n-1;j++) {
      const a=mul(axes[0],-1), b=axes[last];
      tri(rings[0][0],rings[0][j+1],rings[0][j],a,a,a);
      tri(rings[last][0],rings[last][j],rings[last][j+1],b,b,b);
    }
  }
  function manchon(p,c,w,n,largeur,r,epaulement) {
    const d=largeur/2, z=epaulement?[-d,-d*.7,d*.7,d]:[-d,d];
    tube(p,z.map(x=>add(c,mul(w,x))),n,i=>r*(epaulement&&(i===0||i===z.length-1)?.88:1));
  }
  // Tête de collier rectangulaire, axe local longitudinal au faisceau.
  function bloc(p,c,w,u,long,haut,larg) {
    const v=cross(w,u), pts=[];
    for(const a of [-1,1]) for(const b of [-1,1]) for(const d of [-1,1])
      pts.push(add(c,add(mul(w,a*long/2),add(mul(u,b*haut/2),mul(v,d*larg/2)))));
    const faces=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
    for(let f of faces) {
      let [a,b,d,e]=f.map(i=>pts[i]); let n=unit(cross(sub(b,a),sub(d,a)));
      if(dot(n,sub(a,c))<0) { [b,e]=[e,b]; n=mul(n,-1); }
      p.tri.push([a,b,d,n,n,n],[a,d,e,n,n,n]);
    }
  }
  function bezier(a,b,c,d,t) {
    const s=1-t;
    return add(add(mul(a,s*s*s),mul(b,3*s*s*t)),add(mul(c,3*s*t*t),mul(d,t*t*t)));
  }
  B.poste['faisceau-cables'] = {
    placement:{recul:[0,0],pas:2.4,souplesse:0,rayon:1.15,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const tir=rng(seed(o.graine)), phase=TAU*tir(), amplit=.11+.035*tir();
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-faisceau-cables-'+nom,tri:[],mat,couleur,groupe:'faisceau-cables'};pieces.push(p);return p;};
      const brut=t=>[2*(t-.5),.09+.035*Math.sin(TAU*t+.2)+.014*Math.sin(2*TAU*t+phase),amplit*Math.sin(TAU*t)+.035*Math.sin(2*TAU*t+phase)];
      const brutPoints=sample(brut,257);
      let longueur=0; for(let i=1;i<brutPoints.length;i++) longueur+=Math.hypot(...sub(brutPoints[i],brutPoints[i-1]));
      const courbe=t=>mul(brut(t),2/longueur), ligne=sample(courbe,loin?6:32);
      // Toutes les pièces restent attachées au LOD réellement affiché.
      const trajet=t=>{const x=clamp(t)*(ligne.length-1), i=Math.min(Math.floor(x),ligne.length-2);return mix(ligne[i],ligne[i+1],x-i);};
      const gaine=piece('gaine-tressee',29.125,[.019,.018,.016]);
      tube(gaine,ligne,loin?5:10,()=>.015,loin?0:.0010,phase);
      const der=piece('derivations-capteurs',7.375,[.018,.019,.019]);
      const prises=piece('connecteurs',7.375,[.035,.035,.032]);
      const bagues=piece('colliers-serres',7.375,[.010,.011,.012]);
      const term=piece('thermoretractable',7.25,[.012,.013,.013]);
      const gras=loin?null:piece('film-gras',17,[.019,.016,.013]);
      const tetes=loin?null:piece('verrous-colliers',7.375,[.024,.025,.023]);
      const fil0=loin?null:piece('fibres-tresse-a',29.125,[.032,.030,.027]);
      const fil1=loin?null:piece('fibres-tresse-b',29.125,[.021,.020,.019]);
      // Passées croisées en relief aux zones de manipulation. Les extrémités
      // des fibres rentrent dans la gaine ; aucune carte transparente.
      if(!loin) for(const t of [.266,.273,.674,.681]) {
        const c=trajet(t), w=tangent(trajet,t), [u,v]=frame(w);
        for(const sens of [-1,1]) for(let j=0;j<4;j++) {
          const a=TAU*j/4+phase*.18+(sens>0?.19:0), d=radial(u,v,a);
          const h=.0065+.001*tir(), angle=.60, e=.0011;
          const pc=add(c,mul(d,.01545+(sens>0?.00040:0)));
          const deb=add(c,add(mul(w,-h),mul(radial(u,v,a-sens*angle),.0145)));
          const fin=add(c,add(mul(w,h),mul(radial(u,v,a+sens*angle),.0145)));
          const lat=unit(cross(d,unit(sub(fin,deb))));
          const pts=[deb,fin,add(pc,mul(d,e)),add(pc,mul(lat,.0016)),add(pc,mul(d,-.0012)),add(pc,mul(lat,-.0016))];
          const p=sens>0?fil1:fil0;
          for(let k=0;k<4;k++) for(const end of [0,1]) {
            let b=pts[2+k], q=pts[2+(k+1)%4], a=pts[end], n=unit(cross(sub(b,a),sub(q,a)));
            if(dot(n,sub(a,pc))<0){[b,q]=[q,b];n=mul(n,-1);}
            p.tri.push([a,b,q,n,n,n]);
          }
        }
      }
      // Les trois dérivations partent tangentiellement de la gaine et
      // divergent vers des capteurs distincts. Prises moulées sans marquage.
      [ .23,.51,.77 ].forEach((t,i)=>{
        const a=trajet(t), w=tangent(trajet,t), s=i===1?-1:1, k=.9+.2*tir();
        const d=add(a,[.20*k,(i===1?.06:-.04)*k,s*(.18+i*.033)*k]);
        const b=add(a,add(mul(w,.07),[0,.008,s*.012]));
        const c=add(d,[-.025,.012,-s*.065]);
        const f=t=>bezier(a,b,c,d,t), v=unit(sub(d,c)), r=.0062-i*.0005;
        tube(der,sample(f,loin?3:6),loin?4:8,()=>r,loin?0:.00025,phase+i);
        manchon(prises,add(d,mul(v,.011)),v,loin?4:6,.030,.0115, !loin);
        if(!loin) {
          manchon(term,f(.84),tangent(f,.84),8,.017,r+.0013,false);
          manchon(term,f(.19),tangent(f,.19),4,.023,r+.0020,false);
          const u=frame(v)[1]; bloc(tetes,add(add(d,mul(v,.012)),mul(u,.0105)),v,u,.017,.005,.008);
        }
      });
      // Colliers nylon fins, têtes saillantes, compression de la gaine.
      (loin?[.34,.82]:[.12,.34,.56,.82]).forEach((t,i)=>{
        const c=trajet(t), w=tangent(trajet,t), u=frame(w)[1];
        manchon(bagues,c,w,loin?5:8,.0065,loin?.018:.0165,false);
        if(!loin) bloc(tetes,add(c,mul(u,.018)),w,u,.010,.007,.010);
      });
      // Renfort de sortie aux extrémités, pas de câbles nus.
      for(const t of [0,1]) manchon(term,trajet(t),tangent(trajet,t),loin?5:8,.032,loin?.018:.0165,!loin);
      // Pellicule huileuse irrégulière sur trois secteurs exposés : volumes
      // très minces à l'extérieur de la gaine et non bandes peintes flottantes.
      if(gras) for(const t of [.29,.63,.91]) {
        const c=trajet(t), w=tangent(trajet,t), [u,v]=frame(w), a=1.1+.65*tir();
        const d=radial(u,v,a), mid=add(c,mul(d,.0147));
        const l=.025+.012*tir(), b=.28+.12*tir(), side=unit(cross(w,d));
        const points=[add(mid,mul(d,.0010)),add(mid,mul(d,-.0027))];
        for(let j=0;j<8;j++) {
          const h=j*TAU/8, r=.83+.17*tir(), az=b*Math.sin(h)*r;
          points.push(add(c,add(mul(w,l*Math.cos(h)*r),mul(radial(d,side,az),.0138))));
        }
        for(let j=0;j<8;j++) {
          const a=points[2+j], b=points[2+(j+1)%8];
          for(const k of [0,1]) {let p=a,q=b;let n=unit(cross(sub(p,points[k]),sub(q,points[k])));
            if(dot(n,d)*(k===0?1:-1)<0){[p,q]=[q,p];n=mul(n,-1);}
            gras.tri.push([points[k],p,q,n,n,n]);}
        }
      }
      // Repose sur y=0 sans toucher les normales, ni déplacer deux fois
      // les sommets partagés par les triangles.
      const sommets=new Set();let bas=Infinity;
      for(const p of pieces) for(const t of p.tri) for(let j=0;j<3;j++){sommets.add(t[j]);bas=Math.min(bas,t[j][1]);}
      for(const p of sommets) p[1]-=bas;
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
