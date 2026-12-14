(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='enrobe-relief-d', TAU=2*Math.PI;
  const PALETTE={
    liant:[7,[.075,.062,.055]], use:[7,[.074,.061,.054]], poussiere:[7,[.077,.064,.057]],
    fissure:[7,[.031,.025,.021]], levre:[7,[.059,.048,.041]],
    basalte:[23,[.067,.060,.055]], silex:[23,[.115,.102,.090]],
    calcaire:[23,[.130,.116,.099]], gris:[23,[.097,.089,.082]],
    ocre:[23,[.114,.088,.064]], sombre:[23,[.046,.041,.038]]
  };
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return n>0?a.map(v=>v/n):[0,1,0];};
  const add=(a,b)=>{for(let i=0;i<3;i++)a[i]+=b[i];};
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 570;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Deux fissures intégrées au maillage : largeur millimétrique, fond et lèvres.
  // Aucun décalque, aucun triangle coplanaire sur la chaussée.
  B.poste[NOM]={placement:{recul:[0,0],pas:2,souplesse:0,rayon:Math.SQRT2,raccord:2},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const pieces=[], index=Object.create(null);
    function piece(k){if(!index[k]){const [mat,couleur]=PALETTE[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];}
    function tri(k,a,b,c,na,nb,nc){piece(k).tri.push([a,b,c,na,nb,nc]);}
    const r=rng(s^0x6ea2c193), phase=Array.from({length:6},()=>TAU*r());
    const n=loin?9:26, parts=loin?[2,3,2]:[4,4,4];
    const points=[], rows=[], faces=[], scan=[];
    function sol(x,z){
      const bord=smooth(Math.min(1-Math.abs(x),1-Math.abs(z))/.15);
      const creux1=Math.exp(-((x+.48)**2/.095+(z-.28)**2/.17));
      const creux2=Math.exp(-((x-.51)**2/.07+(z+.44)**2/.12));
      return .010+bord*(.00085*Math.sin(13*x+5*z+phase[0])+.00065*Math.sin(19*z-7*x+phase[1])+.00062*Math.sin(31*x+23*z+phase[2])-.0024*creux1-.0017*creux2);
    }
    function fracture(z,i){
      const a=i===0?-.79:-.24,b=i===0?.62:.87;
      const f=smooth((z-a)/.19)*smooth((b-z)/.20);
      const x=(i===0?-.37:.38)+(i===0?.23:-.31)*z+.053*Math.sin(8*z+phase[i+3])+.020*Math.sin(23*z+phase[i+1])+.007*Math.sin(49*z+phase[i+2]);
      const w=.00085+f*(.0007+.00155*(.5+.5*Math.sin(29*z+phase[i])));
      return {x,w,f,d:f*(.00145+.0012*(.5+.5*Math.sin(15*z+phase[i+2])))};
    }
    function point(x,y,z){points.push([x,y,z]);return points.length-1;}
    for(let j=0;j<=n;j++){
      const z=-1+2*j/n, fs=[fracture(z,0),fracture(z,1)], row=[];
      let left=-1;
      for(let k=0;k<3;k++){
        const f=fs[k], right=f?f.x-f.w:1;
        for(let l=0;l<=parts[k];l++){
          if(k&&l===0)continue; // la lèvre droite précédente est déjà présente
          let t=l/parts[k];
          if(l>0&&l<parts[k]&&j>0&&j<n)t+=.52*(r()-.5)/parts[k];
          const x=left+(right-left)*t;
          row.push(point(x,sol(x,z),z));
        }
        if(f){row.push(point(f.x,sol(f.x,z)-f.d,z));row.push(point(f.x+f.w,sol(f.x+f.w,z),z));left=f.x+f.w;}
      }
      rows.push(row);
    }
    const m=rows[0].length-1, c1=parts[0],c2=c1+2+parts[1];
    function face(k,a,b,c,j){const f={k,ids:[a,b,c],normal:unit(cross(sub(points[b],points[a]),sub(points[c],points[a])))};faces.push(f);scan[j].push(f);}
    for(let j=0;j<n;j++){
      scan[j]=[];
      const z=-1+2*(j+.5)/n;
      for(let i=0;i<m;i++){
        const a=rows[j][i],b=rows[j][i+1],c=rows[j+1][i+1],d=rows[j+1][i];
        const x=(points[a][0]+points[c][0])*.5;
        const f=i===c1||i===c1+1?0:i===c2||i===c2+1?1:-1;
        const grain=Math.sin(6*x+phase[0])*Math.sin(5*z+phase[3])+.31*Math.sin(17*x+12*z+phase[5]);
        let k=grain>.62?'poussiere':grain<-.47?'use':'liant';
        if(j===0||j===n-1||i===0||i===m-1)k='liant';
        if(f>=0&&fracture(z,f).f>.10)k=i===(f===0?c1:c2)?'fissure':'levre';
        if((i+j)%2){face(k,a,d,b,j);face(k,b,d,c,j);}else{face(k,a,d,c,j);face(k,a,c,b,j);}
      }
    }
    // Normales par angle, séparées au pli des fissures ; bords strictement plans.
    const normals=points.map(()=>[[0,0,0],[0,0,0]]);
    const pli=k=>k==='fissure'||k==='levre'?1:0;
    for(const f of faces)for(let k=0;k<3;k++){
      const id=f.ids[k],a=points[id],u=sub(points[f.ids[(k+1)%3]],a),v=sub(points[f.ids[(k+2)%3]],a);
      const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
      add(normals[id][pli(f.k)],f.normal.map(q=>q*angle));
    }
    for(const f of faces){const p=f.ids.map(id=>points[id]);const ns=f.ids.map(id=>{
      const [x,,z]=points[id];if(Math.abs(x)>1-1e-10||Math.abs(z)>1-1e-10)return [0,1,0];
      const v=unit(normals[id][pli(f.k)]);return dot(v,f.normal)>.035?v:f.normal.slice();
    });tri(f.k,...p,...ns);}
    // Enveloppe fermée : même périmètre à y=10 mm pour toutes les graines/LOD.
    const contour=[...rows[0],...rows.slice(1).map(a=>a[m]),...rows[n].slice(0,m).reverse(),...rows.slice(1,n).reverse().map(a=>a[0])];
    const down=[0,-1,0], centre=[0,0,0];
    for(let i=0;i<contour.length;i++){
      const a=points[contour[i]],b=points[contour[(i+1)%contour.length]],c=[a[0],0,a[2]],d=[b[0],0,b[2]];
      const v=unit(cross(sub(b,a),sub(c,a)));
      tri('liant',a,b,c,v,v,v);tri('liant',b,d,c,v,v,v);
      tri('liant',centre,c,d,down,down,down);
    }
    // Interpolation exacte de la surface triangulée (pas de pierres flottantes).
    function hauteur(x,z){
      const j=clamp(Math.floor((z+1)*n/2),0,n-1);
      for(const f of scan[j]){const [a,b,c]=f.ids.map(id=>points[id]);
        const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
        const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det;
        const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det;
        if(u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9)return u*a[1]+v*b[1]+(1-u-v)*c[1];
      }return sol(x,z);
    }
    const mineraux=['basalte','gris','basalte','silex','gris','ocre','sombre','calcaire','basalte','silex'];
    for(let i=0;i<864;i++){
      if(loin&&i%10!==Math.floor(rng(s^Math.imul(Math.floor(i/10)+1,0x24bdf673))()*10))continue;
      const q=rng(s^Math.imul(i+1,0x9e3779b1));
      let x=-.985+1.97*((i%32)+q())/32,z=-.985+1.97*(Math.floor(i/32)+q())/27;
      for(let k=0;k<2;k++){const f=fracture(z,k);if(f.f>.03&&Math.abs(x-f.x)<.012)x=f.x+(x<f.x?-.013:.013);}
      const diameter=.008+.006*q(), bipyramide=!loin&&i%9===0,
        demi=!bipyramide&&q()<.58, sides=bipyramide||demi?4:3, az=TAU*q(), h=.0010+.0015*q();
      const ring=[];for(let k=0;k<sides;k++){
        const a=az+TAU*(k+.34*(q()-.5))/sides,l=.66+.34*q();ring.push([Math.cos(a)*l,Math.sin(a)*l]);
      }
      let max=0;for(const a of ring)for(const b of ring)max=Math.max(max,Math.hypot(a[0]-b[0],a[1]-b[1]));
      const tetra=!bipyramide;
      const p=ring.map(([a,b])=>{const xx=x+a*diameter/max,zz=z+b*diameter/max;return [xx,hauteur(xx,zz)+(tetra?.00035+.0013*q():.0001+.00035*q()),zz];});
      const tx=x+diameter*.16*(q()-.5),tz=z+diameter*.16*(q()-.5), top=[tx,hauteur(tx,tz)+h,tz], bottom=[x,hauteur(x,z)-.002,z];
      const k=mineraux[Math.floor(q()*mineraux.length)];
      if(demi){
        // Silex arasé : le plan de la chaussée coupe le volume, comme un granulat compacté.
        p[0][1]=hauteur(p[0][0],p[0][2])-.0025; p[1][1]=hauteur(p[1][0],p[1][2])-.00035; p[2][1]+=.0006; p[3][1]+=.0004;
        // Écarter une éventuelle configuration presque coplanaire.
        if(Math.abs(dot(sub(p[3],p[0]),cross(sub(p[1],p[0]),sub(p[2],p[0]))))<1e-8)p[0][1]-=.0014;
        const centre=p.reduce((a,b)=>a.map((v,j)=>v+b[j]/4),[0,0,0]);
        for(const ids of [[0,1,2],[0,2,3],[0,3,1],[1,3,2]]){
          let [a,b,c]=ids.map(j=>p[j]);let n=unit(cross(sub(b,a),sub(c,a)));
          if(dot(n,sub(a,centre))<0){[b,c]=[c,b];n=n.map(v=>-v);}
          tri(k,a,b,c,n,n,n);
        }
        continue;
      }
      if(tetra){
        const nt=unit(cross(sub(p[2],p[0]),sub(p[1],p[0])));
        tri(k,p[0],p[2],p[1],nt,nt,nt);
      }
      for(const [tip,haut] of (tetra?[[bottom,false]]:[[top,true],[bottom,false]])){
        const fs=[];for(let a=0;a<sides;a++){const b=(a+1)%sides;const ids=haut?[tip,p[b],p[a]]:[tip,p[a],p[b]];fs.push(unit(cross(sub(ids[1],ids[0]),sub(ids[2],ids[0]))));}
        const nt=unit(fs.reduce((v,n)=>{add(v,n);return v;},[0,0,0]));
        const nr=p.map((_,a)=>unit(fs[a].map((v,j)=>v+fs[(a+sides-1)%sides][j])));
        for(let a=0;a<sides;a++){
          const b=(a+1)%sides,ids=haut?[tip,p[b],p[a]]:[tip,p[a],p[b]],ns=haut?[nt,nr[b],nr[a]]:[nt,nr[a],nr[b]];
          tri(k,...ids,...ns.map(v=>dot(v,fs[a])>.035?v:fs[a]));
        }
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
