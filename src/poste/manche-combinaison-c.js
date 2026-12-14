(function(B){'use strict';B.poste=B.poste||{};
  // Avant-bras longitudinal : coude -x, poignet +x, tissu sans main.
  const TAU=2*Math.PI, NOM='manche-combinaison-c';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;
  }
  function mesh(piece,p,f){
    const sums=p.map(()=>[0,0,0]);
    const ns=f.map(tr=>{
      const n=unit(cross(sub(p[tr[1]],p[tr[0]]),sub(p[tr[2]],p[tr[0]])));
      for(let j=0;j<3;j++){
        const i=tr[j],u=sub(p[tr[(j+1)%3]],p[i]),v=sub(p[tr[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)sums[i][k]+=w*n[k];
      }return n;
    });
    const smooth=sums.map(unit);
    f.forEach((tr,i)=>piece.tri.push([...tr.map(j=>p[j]),...tr.map(j=>dot(smooth[j],ns[i])>.06?smooth[j]:ns[i])]));
  }
  // Section y/z parcourue dans le sens trigonométrique, axe x croissant.
  function tubes(piece,rings,ferme){
    const p=rings.flat(),n=rings[0].length,m=rings.length,f=[];
    for(let i=0;i<(ferme?m:m-1);i++)for(let j=0;j<n;j++){
      const a=i*n+j,c=i*n+(j+1)%n,b=((i+1)%m)*n+j,d=((i+1)%m)*n+(j+1)%n;
      f.push([a,c,d],[a,d,b]);
    }
    if(!ferme){
      for(const i of [0,m-1]){
        const r=rings[i],c=p.length;p.push([0,1,2].map(k=>r.reduce((s,v)=>s+v[k],0)/n));
        for(let j=0;j<n;j++){
          const a=i*n+j,b=i*n+(j+1)%n;f.push(i===0?[c,b,a]:[c,a,b]);
        }
      }
    }
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.32,souplesse:0,rayon:.19,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      let s=seed(o.graine);
      const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
      const phase=rand()*TAU,phi=rand()*TAU;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const tissu=piece('tissu',29.125,[.69,.58,.45]);
      const rouge=piece('lisere',29.125,[.40,.028,.022]);
      const couture=piece('couture',29.125,[.48,.39,.30]);
      const gauss=(x,w)=>Math.exp(-((x/w)**2));
      const centre=t=>[.067+.011*Math.sin(Math.PI*t)-.005*t,.012*Math.sin(Math.PI*t)-.005*t];
      function rayon(t,a){
        // Deux familles de plis, obliques et non concentriques, aux extrémités.
        const c=Math.cos(a),e=Math.sin(a);
        let d=.0012*Math.sin(5*a+11*t+phi)+.0007*Math.cos(9*a-16*t+phase);
        const plis=[[.065,.033,.0060],[.15,.041,.0082],[.26,.051,.0039],[.76,.040,.0036],[.86,.033,.0068],[.95,.029,.0051]];
        for(const [u,w,h] of plis){
          const v=t-u-.038*Math.sin(a+phase+u*5)+.011*Math.sin(2*a-u*6);
          const force=.45+.55*Math.cos(a-u*3+phi)**2;
          d+=h*force*(gauss(v,w)-.64*gauss(v-w*.91,w*.72));
        }
        d+=.0023*Math.sin(3*a+phase+5*t)*Math.sin(Math.PI*t);
        // Tension longitudinale : trois sillons légèrement hélicoïdaux, effilés.
        for(const [az,h] of [[.23,.0021],[2.65,.0025],[4.12,.0019]]){
          const q=a-az-.20*Math.sin(4*t+phi)-.18*t;
          const delta=Math.atan2(Math.sin(q),Math.cos(q));
          d+=h*Math.sin(Math.PI*t)**2*(gauss(delta,.22)-.8*gauss(delta-.24,.19));
        }
        // Section légèrement aplatie sur la face interne, sans symétrie de révolution.
        const pincement=.0024*Math.sin(Math.PI*t)*Math.cos(2*a+.4);
        return [(.057-.019*t+d+pincement)*c,(.064-.023*t+d-pincement)*e];
      }
      function pos(t,a,off=0,x=-.158+.316*t){
        const c=centre(t),r=rayon(t,a);
        return [x,c[0]+r[0]+off*Math.cos(a),c[1]+r[1]+off*Math.sin(a)];
      }
      const ts=loin?[0,.045,.11,.19,.32,.5,.68,.80,.88,.95,1]:Array.from({length:37},(_,i)=>i/36);
      const n=loin?10:28;
      const ring=(t,off,x)=>Array.from({length:n},(_,j)=>pos(t,j*TAU/n,off,x));
      const corps=ts.map(t=>ring(t,0));
      // Lèvres roulées et intérieur réel. Les deux extrémités ne sont pas bouchées.
      corps.push(ring(1,-.002,.16),ring(1,-.004,.158));
      if(!loin)corps.push(ring(.95,-.010),ring(.5,-.013),ring(.05,-.010));
      else corps.push(ring(.5,-.016));
      corps.push(ring(0,-.004,-.158),ring(0,-.002,-.16));
      tubes(tissu,corps,true);
      // Profil en lentille : le bord du liseré pénètre légèrement le tissu.
      const profil=loin?[[-1,.0005],[0,.0013],[1,.0005],[0,-.0024]]:
        [[-1,.0002],[-.65,.0012],[.65,.0012],[1,.0002],[.65,-.0017],[-.65,-.0017]];
      function bande(p,angle,largeur,profil){
        const anneaux=ts.map(t=>{
          const a=angle+.045*Math.sin(5*t+phase);
          const w=largeur/(.054-.019*t);
          return profil.map(([k,r])=>pos(t,a+w*k,r));
        });
        tubes(p,anneaux,false);
      }
      bande(rouge,1.02,.0040,profil);
      bande(couture,-1.08,.0015,[[-1,-.0003],[0,.0011],[1,-.0003],[0,-.0018]]);
      if(!loin){
        // Points en fil beige, petits fuseaux fermés noyés au bord de la couture.
        const fil=piece('points',29.125,[.62,.49,.35]);
        for(let i=0;i<34;i++){
          const t=.027+i*.0286,a=-1.08+.045*Math.sin(5*t+phase)+.028;
          const p=[pos(t-.0045,a-.009,.001),pos(t+.0045,a+.009,.001)];
          for(let j=0;j<3;j++){
            const b=j*TAU/3;
            p.push(pos(t,a+.007*Math.cos(b),.001+.00045*Math.sin(b)));
          }
          const f=[];
          for(let j=0;j<3;j++){const k=2+j,l=2+(j+1)%3;f.push([0,l,k],[1,k,l]);}
          // L'ordre de la section (angle puis rayon) est horaire en y/z.
          mesh(fil,p,f.map(tr=>[tr[0],tr[2],tr[1]]));
        }
      }
      // L'ancrage conventionnel est le point le plus bas du vêtement.
      let bas=Infinity;const vus=new Set();
      for(const p of pieces)for(const tr of p.tri)for(let i=0;i<3;i++){bas=Math.min(bas,tr[i][1]);vus.add(tr[i]);}
      for(const v of vus)v[1]-=bas;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
