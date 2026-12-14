(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'muret-pierre-a';
  // Schiste et grès patinés, couleurs linéaires, montage à sec sans mortier.
  const PALETTE = [
    [.143,.127,.106], [.188,.173,.147], [.102,.099,.085],
    [.211,.187,.153], [.128,.116,.099], [.165,.165,.151],
    [.093,.084,.071], [.125,.106,.085], [.177,.151,.117]
  ];
  const NOMS = ['gris-chaud','gres-clair','schiste','ocre','patine','gris-froid','cales','tombee-ombre','tombee-claire'];
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => {const l=Math.hypot(...a);return l>1e-14?mul(a,1/l):[0,1,0];};
  const mix = (a,b,t) => a+(b-a)*t;
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function rng(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Chaque moellon est un volume fermé. Normales pondérées par angle, puis
  // resserrées vers la face : le grès garde ses plans de clivage et ses éclats.
  function mesh(piece,p,f) {
    const ns=p.map(()=>[0,0,0]);
    const faces=f.map(([a,b,c])=>{
      const t=[a,c,b],n=unit(cross(sub(p[c],p[a]),sub(p[b],p[a])));
      for(let j=0;j<3;j++) {
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
      return [t,n];
    });
    const smooth=ns.map(unit);
    for(const [t,n] of faces) {
      const normals=t.map(i=>{
        const d=dot(n,smooth[i]),l=d<.15?.36:.58;
        return unit(add(mul(n,1-l),mul(smooth[i],l)));
      });
      piece.tri.push([...t.map(i=>p[i]),...normals]);
    }
  }
  // Empilement de sections polygonales irrégulières. Les deux LOD utilisent
  // la même implantation. Les joints extrêmes sont invariants entre graines.
  function pierre(piece,o,loin) {
    const {a,b,bas,haut,demi,axe,r,gauche,droite,sol,tomb,angle,relief}=o;
    const centre=(a+b)/2, rayon=(b-a)/2;
    const coins=loin?[[-1,-1],[1,-1],[1,1],[-1,1]]:[
      [-1,-.68],[-.73,-1],[0,-1],[.69,-1],[1,-.68],
      [1,.68],[.72,1],[0,1],[-.72,1],[-1,.68]
    ];
    const n=coins.length, niveaux=loin?[0,1]:relief?[0,.14,.47,.81,1]:[0,.16,.77,1];
    const profils=loin?[.97,.96]:relief?[.93,.98,1,.985,.94]:[.93,.995,.99,.94];
    const irr=coins.map(()=>[r()-.5,r()-.5,r()-.5,r()-.5]);
    const p=[],f=[];
    const clivage=.77+.46*r();
    for(let k=0;k<niveaux.length;k++) for(let i=0;i<n;i++) {
      const [u,v]=coins[i], [jx,jz,jy,jr]=irr[i];
      const seam=(gauche&&u===-1)||(droite&&u===1);
      const t=niveaux[k]+(!seam&&k>0&&k<niveaux.length-1?.12*irr[i][3]:0);
      const profil=profils[k];
      const ux=Math.abs(u)===1||u===0?u:u*clivage;
      const vz=Math.abs(v)===1?v:v*(1.9-clivage);
      let x=seam?(u<0?a:b):centre+rayon*(ux*profil+.15*jx+.055*jr*Math.sin(k*1.7));
      x=Math.max(a,Math.min(b,x));
      const y0=bas(x),y1=haut(x);
      let y=mix(y0,y1,t);
      if(!seam && !(sol&&k===0)) {
        const h=y1-y0;
        y+=h*(.19*jy+.035*jr*Math.sin(k*2.1));
        if(k>0&&k<niveaux.length-1)y=Math.max(y0+.035*h,Math.min(y1-.035*h,y));
        else y=Math.max(y0-.008,Math.min(y1+.008,y));
      }
      if(sol&&k===0)y=0;
      y=Math.max(0,Math.min(.9,y));
      const half=demi(y);
      let z=seam?Math.sign(v)*.84*half:axe+half*(vz*profil+.23*jz+.14*jr*Math.cos(k*1.8));
      if(tomb) {
        const dx=x-centre,dz=z-axe;
        x=centre+dx*Math.cos(angle)-dz*Math.sin(angle);
        z=axe+dx*Math.sin(angle)+dz*Math.cos(angle);
      }
      p.push([x,y,z]);
    }
    const last=(niveaux.length-1)*n;
    if(loin) {
      for(let j=1;j<n-1;j++)f.push([0,j+1,j],[last,last+j,last+j+1]);
    } else {
      const c0=p.length,c1=c0+1;
      p.push(mul(p.slice(0,n).reduce(add,[0,0,0]),1/n),mul(p.slice(last,last+n).reduce(add,[0,0,0]),1/n));
      for(let j=0;j<n;j++)f.push([c0,(j+1)%n,j],[c1,last+j,last+(j+1)%n]);
    }
    for(let k=0;k<niveaux.length-1;k++)for(let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      if((i+k)%2)f.push([a,b,d],[b,c,d]);else f.push([a,b,c],[a,c,d]);
    }
    mesh(piece,p,f);
  }
  B.poste[NOM] = {
    placement:{recul:[1.1,2.4],pas:3,souplesse:0,rayon:1.62,raccord:3},
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const g=seed(o.graine),loin=o.niveau===1,pieces=[],cache=[];
      const r=(fam,i)=>rng(g^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      function piece(i) {
        if(!cache[i]) {
          cache[i]={nom:'poste-'+NOM+'-'+NOMS[i],tri:[],mat:23,couleur:PALETTE[i].slice(),groupe:NOM};
          pieces.push(cache[i]);
        }
        return cache[i];
      }
      const hauteurs=[0,.202,.361,.557,.724,.9],quantites=[7,6,8,7,6];
      const phases=hauteurs.map((_,j)=>r(1,j)()*Math.PI*2);
      function lit(j,x) {
        if(j===0)return 0;
        const t=(x+1.5)/3, env=Math.sin(Math.PI*t);
        if(j===5)return .9-.045*env*(.59+.41*Math.sin(10*x+phases[j]));
        return hauteurs[j]+env*(.036*Math.sin(4.5*x+phases[j])+.014*Math.sin(11*x+phases[j]*.7));
      }
      const demi=y=>.265-.073*y/.9;
      const joints=[];
      for(let row=0;row<5;row++) {
        const n=quantites[row],q=r(2,row),poids=Array.from({length:n},()=>.48+1.04*q());
        if(row%2) {poids[0]*=.62;poids[n-1]*=1.2;}
        const somme=poids.reduce((a,b)=>a+b,0);
        let debut=-1.5;
        for(let i=0;i<n;i++) {
          const fin=i===n-1?1.5:debut+3*poids[i]/somme;
          const s=r(3,row*10+i),gauche=i===0,droite=i===n-1;
          const a=debut+(gauche?0:.002+.004*s()),b=fin-(droite?0:.002+.004*s());
          const gap=.003+.003*s();
          const seam=x=>Math.abs(x)>1.499999;
          const bas=x=>lit(row,x)+(row===0?0:seam(x)?.004:gap);
          const haut=x=>lit(row+1,x)-(row===4?0:seam(x)?.004:gap);
          const teinte=Math.floor(s()*6),axe=(s()-.5)*.032;
          pierre(piece(teinte),{a,b,bas,haut,demi,axe,r:s,gauche,droite,sol:row===0,relief:!gauche&&!droite&&(row+i)%2===0},loin);
          if(!droite&&row<4&&(i===1||i===3||i===n-2))joints.push([fin,row+1]);
          debut=fin;
        }
      }
      // Deux moellons détachés au pied, vus côté route (z négatif).
      for(let i=0;i<2;i++) {
        const s=r(4,i),x=i? .79:-.84,z=i?-.49:-.49;
        const l=i?.31:.38,h=i?.105:.135;
        pierre(piece(7+i),{a:x-l/2,b:x+l/2,bas:()=>0,haut:()=>h,demi:()=>i?.10:.112,
          axe:z,r:s,sol:true,tomb:true,angle:(i?-.34:.41)+(s()-.5)*.16},loin);
      }
      // Petites pierres de calage dans les joints de parement, sans mortier.
      if(!loin)for(let i=0;i<joints.length;i++) {
        const [x,j]=joints[i],s=r(5,i),y=lit(j,x)-.013,z=demi(y)-.037;
        const l=.055+.04*s(),h=.026+.024*s();
        pierre(piece(6),{a:x-l/2,b:x+l/2,bas:()=>y-h/2,haut:()=>y+h/2,
          demi:()=>.037,axe:-z,r:s},true);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
