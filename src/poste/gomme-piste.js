(function(B){'use strict';
  B.poste=B.poste||{};
  // Dépôts de pneus hors trajectoire : x longitudinal, y vertical, z latéral.
  const TAU=2*Math.PI, NOM='gomme-piste';
  const palette=[ [.012,.012,.013], [.019,.019,.019], [.027,.026,.025],
    [.009,.009,.010], [.018,.017,.017], [.035,.034,.032], [.023,.023,.022] ];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 100;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque fragment est un volume fermé. Les anneaux partagent les normales
  // pondérées par angle, sauf au repli très aigu où la normale de face prime.
  function volume(piece,p,f){
    const acc=p.map(()=>[0,0,0]);
    const normals=f.map(t=>{
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const k=t[j],a=sub(p[t[(j+1)%3]],p[k]),b=sub(p[t[(j+2)%3]],p[k]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let l=0;l<3;l++)acc[k][l]+=n[l]*w;
      }return n;
    });
    const smooth=acc.map(unit);
    f.forEach((t,i)=>{const n=normals[i];piece.tri.push([...t.map(k=>p[k]),...t.map(k=>dot(smooth[k],n)>1e-5?smooth[k]:n)]);});
  }
  function fragment(piece,r,x,z,rx,rz,h,angle,n,simple,lambeau,bord=0){
    const ca=Math.cos(angle),sa=Math.sin(angle),p=[[x,0,z],[x+(r()-.5)*rx*.27,h,z+(r()-.5)*rz*.35]],f=[];
    for(let i=0;i<n;i++){
      const a=i*TAU/n, c=Math.cos(a),s=Math.sin(a);
      // Contour arraché, bourrelet irrégulier, parfois écrasé par le pneu.
      const k=bord&&(i===0||i===n/2)?1:.73+.27*r();
      const u=rx*c*k,v=rz*s*k*(lambeau?(.82+.18*c):1)+(lambeau?rx*.13*(c*c-.4):0);
      const y=h*(.20+.17*r()+(lambeau?.27*c*c:0)),dx=ca*u-sa*v,dz=sa*u+ca*v;
      p.push([x+dx,y,z+dz]);
      if(!simple){const q=.48+.20*r();p.push([x+dx*q,h*(.65+.18*r()+(lambeau?.12*c*c:0)),z+dz*q]);}
      else {r();r();} // Silhouette identique aux deux niveaux.
    }
    const step=simple?1:2;
    for(let i=0;i<n;i++){
      const a=2+i*step,b=2+((i+1)%n)*step;
      f.push([0,a,b]);
      if(simple)f.push([1,b,a]);
      else f.push([a,a+1,b+1],[a,b+1,b],[1,b+1,a+1]);
    }
    volume(piece,p,f);
  }
  const placement={recul:[-.65,-.20],pas:3,souplesse:0,rayon:1.55,raccord:0};
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},s=seed(o.graine),loin=o.niveau===1;
    const pieces=[],groupes=new Map();
    const piece=i=>{if(!groupes.has(i)){const p={nom:'poste-'+NOM+'-'+i,tri:[],mat:7.25,couleur:palette[i].slice(),groupe:NOM};groupes.set(i,p);pieces.push(p);}return groupes.get(i);};
    const tirage=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const phase=tirage(9,0)()*TAU;
    // Un cordon discontinu, avec des poches de débris et un côté diffus.
    const axe=x=>.065*Math.sin(5.1*x+phase)+.027*Math.sin(11*x-phase);
    function pos(r,i,f){
      const x=2.86*((i*.61803398875+f*.173+r()*.13)%1)-1.43;
      const w=.055+.035*(.5+.5*Math.sin(8*x+phase));
      const z=axe(x)+(r()+r()+r()-1.5)*w*1.6+(r()<.18?(.07+.08*r()):0);
      return [x,z];
    }
    for(let i=0;i<(loin?14:64);i++){
      const r=tirage(1,i),[x,z]=pos(r,i,1),gros=i>=14&&i<22,k=(gros?.011:.005)+.013*r()**2;
      fragment(piece(i%3),r,x,z,k,k*(.55+.43*r()),k*(.42+.38*r()),r()*TAU,gros?6:5,loin,false);
    }
    for(let i=0;i<(loin?6:20);i++){
      const r=tirage(2,i),[x,z]=pos(r,i,2),k=.025+.035*r()**1.5;
      fragment(piece(3+i%3),r,x,z,k,k*(.16+.25*r()),.003+.007*r(),(r()-.5)*1.5,7,loin,true);
    }
    if(!loin)for(let i=0;i<85;i++){
      const r=tirage(3,i),base=pos(tirage(1,i%23),i%23,1);
      const x=Math.max(-1.43,Math.min(1.43,base[0]+(r()-.5)*.24)),z=base[1]+(r()-.5)*.12,k=.003+.007*r()**2;
      fragment(piece(6),r,x,z,k,k*(.55+.4*r()),k*(.35+.4*r()),r()*TAU,4,true,false);
    }
    // Les deux extrémités garantissent 3 m sans créer une dalle de raccord.
    for(const bord of [-1,1]){
      const r=tirage(4,bord+1),x=bord*1.482;
      fragment(piece(1),r,x,axe(x),.018,.010,.009,0,6,loin,false,bord);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
