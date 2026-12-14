(function(B){'use strict';B.poste=B.poste||{};
  const NOM='vibreur-droit-d';
  // x longitudinal, z négatif côté piste. Teintes linéaires, béton patiné.
  const palette={terre:[7,[.087,.059,.038]],rouge:[17,[.36,.041,.027]],rougePale:[17,[.32,.048,.033]],blanc:[17,[.59,.53,.45]],blancPale:[17,[.53,.47,.40]],beton:[23,[.29,.25,.20]],granulat:[23,[.40,.36,.30]],poussiere:[18.125,[.19,.15,.105]],gomme:[7,[.115,.093,.076]],terreClaire:[23,[.15,.105,.069]],rougeUse:[18.125,[.25,.049,.034]],blancUse:[18.125,[.43,.37,.30]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function rng(g){let s=46;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Lissage local pondéré par l'angle, sans arrondir les arêtes franches.
  function mesh(piece,p,f){
    const n=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    const voisins=p.map(()=>[]);
    f.forEach((face,i)=>face.forEach((v,j)=>{const a=sub(p[face[(j+1)%3]],p[v]),b=sub(p[face[(j+2)%3]],p[v]);voisins[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    f.forEach((face,i)=>piece.tri.push([...face.map(v=>p[v]),...face.map(v=>{const s=[0,0,0];for(const [k,w] of voisins[v])if(dot(n[k],n[i])>.72)for(let a=0;a<3;a++)s[a]+=n[k][a]*w;return unit(s);})]));
  }
  // Sections successives (anneaux orientés +x). Capots fermés, pas de faces dégénérées.
  function sweep(piece,rings){const p=rings.flat(),n=rings[0].length,f=[];
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;f.push([a,b,a+n],[b,b+n,a+n]);}
    for(let j=1;j<n-1;j++){f.push([0,j+1,j]);const a=p.length-n;f.push([a,a+j,a+j+1]);}mesh(piece,p,f);
  }
  // Plaquettes affleurantes: volume mince, contour irrégulier, pas de texture.
  function plaque(piece,x,z,rx,rz,angle,n,h,ep,r){const p=[],f=[],ca=Math.cos(angle),sa=Math.sin(angle);const bord=[];
    for(let i=0;i<n;i++){const a=i*2*Math.PI/n,k=.73+.27*r(),u=rx*k*Math.cos(a),v=rz*k*Math.sin(a),xx=x+ca*u-sa*v,zz=z+sa*u+ca*v;bord.push([xx,zz]);}
    // Vu du dessus, ordre x-z positif => normale -y; le dessus est inversé.
    for(const [xx,zz] of bord)p.push([xx,h(xx,zz)-.0007,zz]);
    for(const [xx,zz] of bord)p.push([xx,h(xx,zz)+ep,zz]);
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,j+n,k],[k,j+n,k+n]);}
    for(let j=1;j<n-1;j++)f.push([0,j,j+1],[n,n+j+1,n+j]);mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:0,rayon:Math.hypot(2,.45),raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],parNom=Object.create(null);
    function piece(k){if(!parNom[k]){const [mat,couleur]=palette[k];parNom[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[k]);}return parNom[k];}
    // Semelle de terre continue, 4,00 m exacts. Demi-joint à chaque extrémité.
    const sol=x=>[[x,0,-.45],[x,.007,-.45],[x,.007,.45],[x,0,.45]];
    sweep(piece('terre'),[sol(-2),sol(2)]);
    for(let i=0;i<6;i++){
      const a=-2+i*4/6+.010,b=-2+(i+1)*4/6-.010,dx=b-a;
      const k=i%2?(i===3?'blancPale':'blanc'):(i===2?'rougePale':'rouge');
      // Dent basse asymétrique: montée progressive et court talon arrondi.
      const t=loin?[0,.035,.83,.965,1]:[0,.025,.13,.36,.61,.83,.965,1];
      const d=t.map((u,j)=>u===0||u===1?-.005:u<.83?.024*u/.83:.024*(1-(u-.83)*.55/.17)+(j===t.length-2?-.004:0));
      function dent(x){const u=Math.max(0,Math.min(1,(x-a)/dx));let j=0;while(j<t.length-2&&u>t[j+1])j++;return d[j]+(d[j+1]-d[j])*(u-t[j])/(t[j+1]-t[j]);}
      const haut=(x,z)=>.027+.064*(z+.435)/.87+dent(x)+(loin?0:.0025*(1-Math.abs(z)/.435));
      const rings=t.map((u,j)=>{const x=a+dx*u,end=j===0||j===t.length-1;
        const e0=(end?.006:.001)+r()*(loin?.002:.008)+(!loin&&j===2+i%4?.012+.006*r():0),e1=(end?.006:.001)+r()*(loin?.002:.007),z0=-.45+e0,z1=.45-e1,l=z0+.013+r()*.005,h=z1-.013-r()*.005;
        return [[x,.006,z0],[x,haut(x,l)-.010,z0],[x,haut(x,l),l],...(loin?[]:[[x,haut(x,0),0]]),[x,haut(x,h),h],[x,haut(x,h)-.015,z1],[x,.006,z1]];
      });
      sweep(piece(k),rings);
      if(loin){
        // Silhouette et patine principale lisibles à distance.
        for(let j=0;j<2;j++){const x=a+dx*(.22+.48*j),z=-.28+.17*r();plaque(piece(j?'poussiere':'beton'),x,z,.045+.02*r(),.02, .25*(r()-.5),4,haut,.00045,r);}
      }else{
        // Écailles de peinture irrégulières et rares, proches des arêtes sollicitées.
        for(let j=0;j<6;j++){const x=a+.062+(dx-.124)*r(),z=j<4?-.385+.065*r():.32+.061*r();plaque(piece(j%3?'beton':'granulat'),x,z,.018+.032*r(),.009+.014*r(),.45*(r()-.5),5,haut,.00065,r);}
        // Pores du béton, petites reprises minérales; plus nombreux que les gros éclats.
        for(let j=0;j<18;j++){const x=a+.035+(dx-.07)*r(),z=-.37+.74*r(),sz=.004+.008*r();plaque(piece(j%4===0?'granulat':j%4===1?(i%2?'blancUse':'rougeUse'):'beton'),x,z,sz*(1+.8*r()),sz*.6,r()*3.14,4,haut,.00035,r);}
        // Voile de poussière et gomme usée dans les traces longitudinales.
        for(let j=0;j<6;j++){const x=a+.08+(dx-.16)*r(),z=-.31+.21*r(),sz=.025+.045*r();plaque(piece(j<4?(i%2?'blancUse':'rougeUse'):j===4?'poussiere':'gomme'),x,z,sz,.009+.017*r(),.16*(r()-.5),5,haut,.00045,r);}
        // Terre compactée dans le joint, sans dépasser du module ni de la dalle.
        if(i<5)for(let j=0;j<6;j++){const x=b+.010,z=-.38+j*.15+.025*(r()-.5);plaque(piece('terreClaire'),x,z,.004,.014+.012*r(),0,4,()=>.007,.0015+.001*r(),r);}
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
