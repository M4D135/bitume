(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='plancher-metallique', H=.003, L=.6, W=.4;
  const palette={
    tole:[1.125,[.155,.171,.179]],
    relief:[1.125,[.225,.244,.253]],
    poli:[1.25,[.29,.305,.31]],
    terni:[1.125,[.175,.183,.185]],
    encrasse:[1.125,[.10,.105,.103]],
    gomme:[7,[.039,.040,.037]],
    poussiere:[7,[.105,.100,.086]],
    frottement:[7,[.126,.128,.120]],
    huile:[17,[.045,.032,.020]],
    aureole:[7,[.083,.065,.044]],
    rayure:[1.125,[.27,.28,.282]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const croix=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  const haut=[0,1,0];
  function semence(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function hasard(g){let s=g>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function triangle(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na.slice(),nb.slice(),nc.slice()]);}
  function quad(p,a,b,c,d){const n=unit(croix(sub(b,a),sub(c,a)));triangle(p,a,b,c,n,n,n);triangle(p,a,c,d,n,n,n);}
  function plaque(p){
    const coins=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const bas=coins.map(([x,z])=>[x*L/2,0,z*W/2]);
    const flanc=coins.map(([x,z])=>[x*L/2,H-.0006,z*W/2]);
    const dessus=coins.map(([x,z])=>[x*(L/2-.0006),H,z*(W/2-.0006)]);
    quad(p,bas[0],bas[1],bas[2],bas[3]);quad(p,dessus[0],dessus[3],dessus[2],dessus[1]);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(p,bas[i],flanc[i],flanc[j],bas[j]);quad(p,flanc[i],dessus[i],dessus[j],flanc[j]);}
  }
  // Poinçon rhombique étiré, relief continu et normales interpolées.
  // La semelle est au niveau de la tôle : pas de fond caché redondant.
  function losange(p,x,z,angle,l,w){
    const c=Math.cos(angle),s=Math.sin(angle);
    const v=(u,t,y)=>[x+c*u-s*t,y,z+s*u+c*t];
    const q=[v(l,0,H),v(0,-w,H),v(-l,0,H),v(0,w,H)],m=v(0,0,H+.002);
    const f=q.map((a,i)=>unit(croix(sub(q[(i+1)%4],a),sub(m,a))));
    const n=q.map((_,i)=>unit(add(f[(i+3)%4],f[i])));
    for(let i=0;i<4;i++){const j=(i+1)%4;triangle(p,q[i],q[j],m,n[i],n[j],haut);}
  }
  function point(empreinte,u,v,y){const [x,z,a]=empreinte,c=Math.cos(a),s=Math.sin(a);return[x+c*u-s*v,y,z+s*u+c*v];}
  function local(empreinte,x,z){const [ox,oz,a]=empreinte,c=Math.cos(a),s=Math.sin(a);return[(x-ox)*c+(z-oz)*s,-(x-ox)*s+(z-oz)*c];}
  function bande(p,e,u,v,l,w,y){
    const a=point(e,u-l,v-w,y),b=point(e,u-l,v+w,y),c=point(e,u+l,v+w*.77,y),d=point(e,u+l,v-w*.84,y);
    quad(p,a,b,c,d);
  }
  function tache(p,x,z,rx,rz,y,rayons,angle=0){
    const c=[x,y,z],q=rayons.map((r,i)=>{const a=-i*2*Math.PI/rayons.length;return point([x,z,angle],rx*r*Math.cos(a),rz*r*Math.sin(a),y);});
    for(let i=0;i<q.length;i++)triangle(p,c,q[i],q[(i+1)%q.length],haut,haut,haut);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.6,souplesse:0,rayon:Math.hypot(.3,.2),raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const r=hasard(semence(o.graine)),pieces=[],index=Object.create(null);
      function piece(k){if(!index[k]){const [mat,couleur]=palette[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];}
      plaque(piece('tole'));
      const pieds=[[-.125,-.069,.18+(r()-.5)*.12],[.125,.065,-.20+(r()-.5)*.12]];
      const huiles=[[-.215,.135,.043,.027],[.012,-.145,.052,.022],[.224,-.075,.023,.032]];
      const nx=loin?10:40,nz=loin?7:26,dx=L/nx,dz=loin?W/nz:.015;
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
        const x=(i-(nx-1)/2)*dx,z=(j-(nz-1)/2)*dz,t=r();
        const marche=pieds.some(e=>{const [u,v]=local(e,x,z);return Math.abs(u)<.112&&Math.abs(v)<(u>0?.045:.031);});
        const gras=huiles.some(([a,b,rx,rz])=>((x-a)/rx)**2+((z-b)/rz)**2<1);
        const k=(marche||gras)&&t<.17?'encrasse':marche?(t<.33?'poli':t<.65?'terni':'relief'):(t<.14?'terni':t>.93?'poli':'relief');
        losange(piece(k),x,z,(i+j)%2?Math.PI*.75:Math.PI*.25,loin?.024:.0081,loin?.0075:.0031);
      }
      // Semelles fragmentées ; les bosses émergent des dépôts, comme après essuyage.
      for(const e of pieds){
        for(const [u,rx,rz] of [[-.067,.039,.037],[.060,.064,.045]]){
          const c=point(e,u,0,H+.000012);
          tache(piece('frottement'),c[0],c[2],rx,rz,c[1],Array.from({length:loin?6:10},()=>.68+.32*r()),e[2]);
        }
        for(let i=0;i<8;i++){
          const u=-.096+i*.027,w=i<3?.028:i===3?.020:.039-(i===7?.008:0);
          if(i===3)continue;
          for(const s of [-1,1]){
            const y=H+.000025,du=(r()-.5)*.004,dv=(r()-.5)*.004;
            bande(piece(i===2||i===7||r()<.21?'poussiere':'gomme'),e,u+du,s*w*.53+dv,.0075+r()*.003,w*(.31+.12*r()),y);
          }
        }
      }
      // L'huile a séché dans les creux : halo brun irrégulier, centre satiné.
      for(const [x,z,rx,rz] of huiles){
        const n=loin?8:12,rayons=Array.from({length:n},()=>.65+.35*r());
        tache(piece('aureole'),x,z,rx,rz,H+.000045,rayons);
        tache(piece('huile'),x,z,rx*.74,rz*.66,H+.000065,rayons);
        if(!loin)for(let j=0;j<2;j++){
          const a=r()*Math.PI*2,d=.94+.30*r(),cx=x+rx*d*Math.cos(a),cz=z+rz*d*Math.sin(a);
          tache(piece(j?'aureole':'huile'),cx,cz,.003+r()*.004,.002+r()*.003,H+.000070+j*.000002,Array.from({length:6},()=>.65+.35*r()));
        }
      }
      // Griffures fines et peu contrastées, jamais hors de la plaque.
      for(let i=0;i<(loin?10:38);i++){
        const x=(r()-.5)*.52,z=(r()-.5)*.34,a=(r()-.5)*.65;
        bande(piece('rayure'),[x,z,a],0,0,.004+r()*.013,.00015+r()*.00012,H+.000085);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
