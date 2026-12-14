(function(B){'use strict';
  B.poste=B.poste||{};
  // Téléphérique à deux voies stylisé années 70. Demi-portées de 24 m,
  // raccordables à tangente horizontale, sans texture ni inscription.
  const TAU=2*Math.PI, H=13.55, L=24, A=150, Z=1.85;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={beton:[23,[.29,.27,.24]],galva:[1.125,[.25,.28,.29]],
    traverses:[17,[.17,.23,.23]],mecanique:[7,[.047,.053,.054]],
    poulies:[1.125,[.35,.37,.35]],cables:[1.125,[.065,.071,.074]],
    ivoire:[16,[.74,.69,.55]],rouge:[17,[.51,.045,.023]],
    vitres:[16,[.025,.060,.075]],joints:[7.25,[.018,.021,.022]],
    alu:[1.125,[.49,.47,.42]],rouille:[18.125,[.21,.074,.032]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function random(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function face(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  // Balayage à sections circulaires : normales latérales analytiques, bouts
  // à arête franche. Une seule maille continue sur les deux demi-portées.
  function tube(p,centres,axes,r,n,angle=0,lisse=true){
    const rings=[], normals=[];
    for(let k=0;k<centres.length;k++){
      const w=axes[k], u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
      const rr=typeof r==='number'?r:r[k], ring=[], ns=[];
      for(let j=0;j<n;j++){const a=angle+j*TAU/n,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));ring.push(add(centres[k],mul(d,rr)));ns.push(d);}
      rings.push(ring);normals.push(ns);
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const m=(j+1)%n,a=rings[k],b=rings[k+1],u=normals[k],v=normals[k+1];
      if(lisse)quad(p,a[j],a[m],b[m],b[j],u[j],u[m],v[m],v[j]);else quad(p,a[j],a[m],b[m],b[j]);
    }
    const b=rings[rings.length-1],a=rings[0];
    for(let j=1;j<n-1;j++){face(p,a[0],a[j+1],a[j]);face(p,b[0],b[j],b[j+1]);}
  }
  function barre(p,a,b,r,n=4,angle=Math.PI/4,lisse=false){const w=unit(sub(b,a));tube(p,[a,b],[w,w],r,n,angle,lisse);}
  // Anneaux en x,z, sens positif autour de y. Les pans plats sont volontaires
  // (tôles pliées / vitrage plan), sans arrondir les arêtes des panneaux.
  function loft(p,x,z,profil,coin){
    const rings=profil.map(([y,hx,hz])=>{
      const c=Math.min(coin,hx*.49,hz*.49);
      const a=coin? [[-hx,-hz+c],[-hx,hz-c],[-hx+c,hz],[hx-c,hz],[hx,hz-c],[hx,-hz+c],[hx-c,-hz],[-hx+c,-hz]]:[[-hx,-hz],[-hx,hz],[hx,hz],[hx,-hz]];
      return a.map(([u,v])=>[x+u,y,z+v]);});
    const n=rings[0].length;
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){const a=rings[k],b=rings[k+1],m=(j+1)%n;quad(p,a[j],a[m],b[m],b[j]);}
    const a=rings[0],b=rings[rings.length-1];for(let j=1;j<n-1;j++){face(p,a[0],a[j+1],a[j]);face(p,b[0],b[j],b[j+1]);}
  }
  function box(p,x,y,z,dx,dy,dz){loft(p,x,z,[[y-dy/2,dx/2,dz/2],[y+dy/2,dx/2,dz/2]],0);}
  const cote=x=>H+A*(Math.cosh((Math.abs(x)-L)/A)-Math.cosh(L/A));
  const pente=x=>x===0?0:Math.sign(x)*Math.sinh((Math.abs(x)-L)/A);
  const pied=(y,i)=>{const d=.93-.48*(y-.30)/12.6;return [[-d,y,-d],[d,y,-d],[d,y,d],[-d,y,d]][i];};
  B.poste.remontee={placement:{recul:[12,32],pas:48,souplesse:0,rayon:24.2,raccord:48},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=random(o.graine),pieces=[],cache=Object.create(null);
      const p=nom=>{if(!cache[nom]){const [mat,couleur]=palette[nom];cache[nom]={nom:'poste-remontee-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'remontee'};pieces.push(cache[nom]);}return cache[nom];};
      const g=p('galva'),t=p('traverses'),m=p('mecanique'),bays=loin?3:6;
      // Quatre massifs à chanfrein, jambes convergentes et contreventements.
      for(let i=0;i<4;i++){
        const a=pied(.30,i),b=pied(12.9,i);
        if(loin)box(p('beton'),a[0],.15,a[2],.76,.30,.76);
        else loft(p('beton'),a[0],a[2],[[0,.40,.40],[.23,.40,.40],[.30,.33,.33]],.035);
        barre(g,a,b,.155,loin?3:8,Math.PI/8,!loin);
        if(!loin){box(g,a[0],.32,a[2],.41,.045,.41);
          for(const dx of [-.145,.145])for(const dz of [-.145,.145])barre(p('rouille'),[a[0]+dx,.30,a[2]+dz],[a[0]+dx,.375,a[2]+dz],.027,6,0,true);}
      }
      for(let k=0;k<bays;k++){
        const y=.38+12.44*k/bays,Y=.38+12.44*(k+1)/bays;
        for(let i=0;i<4;i++){
          const j=(i+1)%4,a=pied(y,i),b=pied(Y,j),c=pied(y,j),d=pied(Y,i);
          barre(t,a,b,.060,loin?3:4);barre(t,c,d,.060,loin?3:4);
          if(!loin||k===0||k===bays-1)barre(g,a,c,.067,loin?3:4);
        }
      }
      // Tête : deux longerons, consoles inclinées, chariots à galets.
      box(g,0,12.95,0,.60,.32,4.40);
      box(g,0,13.40,0,.25,.78,.28);
      box(g,0,13.89,0,.42,.22,1.12);
      for(const z of [-Z,Z]){
        barre(t,[0,11.75,Math.sign(z)*.51],[0,12.89,z],.095,loin?3:4);
        if(loin)box(m,0,13.02,z,1.50,.12,.27);
        else for(const dz of [-.17,.17])box(m,0,13.10,z+dz,2.20,.24,.065);
        for(const x of loin?[-.52,.52]:[-.84,-.28,.28,.84]){
          const y=cote(x)-.245;
          barre(p('poulies'),[x,y,z-.085],[x,y,z+.085],.205,loin?6:14,0,true);
          if(!loin){for(const s of [-1,1])barre(m,[x,y,z+s*.082],[x,y,z+s*.116],.229,14,0,true);
            barre(g,[x,y,z-.165],[x,y,z+.165],.067,10,0,true);}
        }
      }
      if(!loin){
        // Échelle en façade, passerelle perforée évoquée par ses lames et garde-corps.
        for(const z of [-.23,.23])barre(g,[1.13,.34,z],[.65,12.70,z],.027,6,0,true);
        for(let k=0;k<37;k++){const y=.5+k*.33,x=1.13-.48*(y-.34)/12.36;barre(g,[x,y,-.23],[x,y,.23],.020,5,0,true);}
        for(let i=0;i<15;i++)box(g,-.60+i*.086,12.59,0,.065,.045,2.55);
        for(const z of [-1.23,1.23]){for(const x of [-.65,.65])barre(g,[x,12.59,z],[x,13.48,z],.032,6,0,true);
          barre(g,[-.67,13.48,z],[.67,13.48,z],.035,6,0,true);}
      }
      // y=a cosh(u/a)+c, a=150 m, u=|x|-24. Le LOD ne change
      // que l'échantillonnage, jamais les centres ni les points de raccord.
      const n=loin?6:30;
      for(const z of [-Z,Z]){
        const centres=[],axes=[];
        for(let i=-n;i<=n;i++){const x=L*i/n;centres.push([x,cote(x),z]);axes.push(unit([1,pente(x),0]));}
        tube(p('cables'),centres,axes,.041,loin?3:8,0,true);
      }
      // Cabine octogonale emboutie, une suspension solidaire du câble.
      const x=8.7+(r()-.5)*1.5,z=Z,haut=cote(x),toit=haut-1.42,sol=toit-2.25;
      const R=p('rouge'),I=p('ivoire'),V=p('vitres'),J=p('joints'),Al=p('alu');
      loft(R,x,z,loin?[[sol,1.34,.73],[sol+.81,1.60,.91]]:[[sol,1.32,.72],[sol+.12,1.50,.84],[sol+.29,1.60,.91],[sol+.81,1.60,.91]],.25);
      loft(V,x,z,[[sol+.81,1.575,.885],[sol+1.93,1.575,.885]],.25);
      loft(I,x,z,loin?[[sol+1.93,1.60,.91],[toit,1.40,.75]]:[[sol+1.93,1.60,.91],[toit-.14,1.60,.91],[toit-.045,1.51,.84],[toit,1.38,.73]],.25);
      // Montants, joint de porte coulissante et marchepied.
      for(const s of [-1,1]){
        for(const dx of loin?[-1.21,0,1.21]:[-1.28,-.45,.45,1.28])box(I,x+dx,sol+1.37,z+s*.898,.066,1.14,.047);
        if(!loin){box(Al,x,sol+.79,z+s*.914,2.66,.038,.040);box(J,x+.45,sol+.43,z+s*.917,.016,.69,.017);
          box(Al,x+.30,sol+.66,z+s*.943,.19,.035,.038);}
        box(I,x+s*1.585,sol+1.37,z,.047,1.14,.075);
      }
      for(const s of [-1,1])for(const d of [-1,1])barre(I,[x+s*1.46,sol+.81,z+d*.78],[x+s*1.46,sol+1.93,z+d*.78],.048,loin?3:4);
      if(!loin){for(const s of [-1,1])box(J,x+s*1.37,sol+.26,z,.045,.085,1.13);
        box(Al,x,sol+.12,z+.96,1.48,.080,.22);
        for(let i=0;i<6;i++)box(m,x-.30+i*.12,toit+.027,z,.065,.054,.36);
      }
      barre(g,[x-.56,cote(x-.56)-.035,z],[x+.56,cote(x+.56)-.035,z],.092,loin?4:10,0,!loin);
      barre(g,[x,haut-.13,z],[x-.22,toit+.19,z],.095,loin?4:8,0,!loin);
      barre(g,[x-.22,toit+.19,z],[x+.30,toit+.19,z],.083,loin?3:8,0,!loin);
      for(const s of [-1,1])barre(g,[x-.22,toit+.19,z],[x+s*.70,toit-.035,z],s>0?.066:.063,loin?3:6,0,!loin);
      if(!loin)box(m,x,toit+.06,z,.83,.12,.43);
      return pieces.filter(p=>p.tri.length);
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
