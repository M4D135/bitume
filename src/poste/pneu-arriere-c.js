(function(B){'use strict';B.poste=B.poste||{};
  const NOM='pneu-arriere-c', TAU=2*Math.PI, R=.34, L=.22;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 492;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Coupe (z, rayon) du talon gauche au sommet. Le premier renflement
  // est le bourrelet de jante, le second le flanc gonfle, sans sculpture.
  const demi=[[-.180,.180],[-.194,.185],[-.207,.194],[-.204,.207],
    [-.213,.220],[-.220,.250],[-.217,.282],[-.207,.302],[-.195,.323],
    [-.169,.333],[-.124,.337],[-.062,.3392]];
  function profil(loin){
    const h=loin?[0,2,4,5,7,9,11].map(i=>demi[i]):demi;
    return [...h,[0,R],...h.slice().reverse().map(([z,r])=>[-z,r]),
      ...(loin?[[0,.289]]:[[.139,.238],[0,.289],[-.139,.238]])];
  }
  function normales(p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const u=sub(p[t[(j+1)%3]],p[t[j]]),v=sub(p[t[(j+2)%3]],p[t[j]]);
        n[t[j]]=add(n[t[j]],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    return n.map(unit);
  }
  function verser(piece,p,n,f){for(const [a,b,c] of f)piece.tri.push([p[a],p[b],p[c],n[a],n[b],n[c]]);}
  // Lentille fermee, irreguliere, enfoncee dans la gomme. Les grains de
  // poussiere sont majoritairement sous les epaules et autour du talon.
  function grain(piece,c,n,long,larg,haut,az,rnd){
    const u0=unit(cross(Math.abs(n[2])>.85?[0,1,0]:[0,0,1],n)),v0=cross(n,u0);
    const u=add(mul(u0,Math.cos(az)),mul(v0,Math.sin(az))),v=cross(n,u);
    const p=[add(c,mul(n,haut)),add(c,mul(n,-haut*.75-.00025))];
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+(rnd()-.5)*.24, x=Math.cos(a),y=Math.sin(a),s=.78+.30*rnd();
      p.push(add(c,add(mul(u,x*long*s),mul(v,y*larg*s))));
    }
    // Garder le diametre, le sol et la largeur hors de tout depassement.
    if(p.some(q=>Math.hypot(q[0],q[1]-R)>R||Math.abs(q[2])>L))return false;
    const f=[];for(let i=0;i<4;i++){const a=i+2,b=(i+1)%4+2;f.push([0,a,b],[1,b,a]);}
    verser(piece,p,normales(p,f),f);return true;
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.68,souplesse:0,rayon:.41,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const N=loin?24:64, pr=profil(loin), M=pr.length, ext=loin?15:25, p=[],f=[],pieces=[];
      const piece=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
      const corps=piece('carcasse',7.25,[.052,.055,.061]), rnd=rng(g^0x51b62d3a);
      for(let i=0;i<N;i++){
        const a=i*TAU/N,cs=Math.cos(a),sn=Math.sin(a);
        for(let j=0;j<M;j++){
          const [z,r]=pr[j];
          // Rugosite basse amplitude : pas de facettes ou de pavage regulier.
          const bruit=(rnd()-.5)*2, couronne=j>0&&j<ext-1;
          const d=!loin&&couronne&&r>.300?bruit*.00135:!loin&&couronne&&r>.205?bruit*.00032:0;
          const rr=j===(ext-1)/2&&i%(N/4)===0?R:Math.min(R,r+d), zz=z;
          p.push([rr*cs,R+rr*sn,zz]);
        }
      }
      const idx=(i,j)=>(i%N)*M+(j%M);
      for(let i=0;i<N;i++)for(let j=0;j<M;j++){
        const a=idx(i,j),b=idx(i+1,j),c=idx(i+1,j+1),d=idx(i,j+1);
        f.push([a,b,c],[a,c,d]);
      }
      const n=normales(p,f);verser(corps,p,n,f);
      // Les eclats sont ancres sur les triangles reels, y compris au LOD1.
      // Tirage stratifie en angle avec une distribution de tailles biaisee.
      function semer(dest,qte,mode,sel){
        const r=rng(g^sel);let fait=0;
        for(let essai=0;fait<qte&&essai<qte*12;essai++){
          const i=Math.floor(r()*N), j=mode!==1?(loin?3+Math.floor(r()*8):7+Math.floor(r()*10)):
            (r()<.5?(loin?1+Math.floor(r()*3):1+Math.floor(r()*6)):(loin?10+Math.floor(r()*3):17+Math.floor(r()*6)));
          const t=f[2*(i*M+j)+(r()<.5?0:1)];
          let a=r(),b=r();if(a+b>1){a=1-a;b=1-b;}const w=[1-a-b,a,b];
          const mix=arr=>t.reduce((s,k,l)=>add(s,mul(arr[k],w[l])),[0,0,0]);
          const c=mix(p),nn=unit(mix(n));
          const taille=(loin?.0015:.00095)+(loin?.0024:.0034)*Math.pow(r(),1.7);
          const l=taille*(.9+.8*r()),la=taille*(.52+.46*r());
          const h=taille*(mode===0?.38:.28)*(.65+.45*r());
          if(grain(dest,add(c,mul(nn,h*.04)),nn,l,la,h,r()*TAU,r))fait++;
        }
      }
      semer(piece('gomme-grains-sombres',7.25,[.034,.036,.039]),loin?5:95,0,0x5638b4ef);
      semer(piece('gomme-grains-polis',7.25,[.077,.075,.070]),loin?3:65,0,0x761b267d);
      semer(piece('poussiere-creux',18.125,[.139,.110,.077]),loin?4:45,1,0x13d5241a);
      semer(piece('poussiere-fine',18.125,[.116,.091,.065]),loin?0:34,2,0x314d2c95);
      return pieces.filter(a=>a.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
