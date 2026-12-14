(function(B){'use strict';B.poste=B.poste||{};
  // Insert suédé : 300 × 200 mm, sur le plan x/z. Le plastique prolonge
  // le bord droit de 12 mm. Le velours est couché vers +x.
  const NOM='panneau-alcantara';
  const PALETTE={
    dos:[29.125,[.034,.036,.039]],
    t0:[29.125,[.033,.035,.038]], t1:[29.125,[.041,.043,.046]],
    t2:[29.125,[.049,.051,.054]], t3:[29.125,[.056,.058,.061]],
    t4:[29.125,[.057,.059,.062]], t5:[29.125,[.060,.062,.065]],
    fibre0:[29.125,[.048,.050,.053]], fibre1:[29.125,[.067,.069,.072]],
    fibre2:[29.125,[.086,.088,.091]],
    colle:[7,[.019,.018,.017]], plastique:[7.375,[.024,.025,.027]]
  };
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 260;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  // Une nappe de contact et trois passages de doigts, sans contours francs.
  function champ(g){
    const r=alea(g^0x519bf24d), ox=(r()-.5)*.045, oz=(r()-.5)*.022;
    const doigts=Array.from({length:3},(_,i)=>({x:ox+(r()-.5)*.014,z:oz+.015+i*.020,l:.030+.015*r(),w:.0038+.0012*r(),a:.10+.04*r()}));
    const ph=r()*6.283;
    function marque(x,z){
      let m=.10*Math.exp(-(((x-ox+.018)/.05)**2+((z-oz-.026)/.037)**2));
      for(const d of doigts){const u=x-d.x,v=z-d.z-d.a*u-.004*Math.sin(u*48);m+=.84*Math.exp(-((u/d.l)**2+(v/d.w)**2));}
      return clamp(m,0,1);
    }
    function hauteur(x,z){
      const bord=Math.min(.15-Math.abs(x),.10-Math.abs(z));
      return .0065+.0009*smooth(bord/.005)+.00013*Math.sin(x*28+ph)*Math.cos(z*32-ph)-.00025*marque(x,z);
    }
    return {marque,hauteur,ph,ox,oz};
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), loin=o.niveau===1;
    const pieces=[], index=Object.create(null), {marque,hauteur,ph,ox,oz}=champ(g);
    const piece=k=>{if(!index[k]){const [mat,couleur]=PALETTE[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];};
    function face(k,a,b,c,na,nb,nc){
      if(!na)na=nb=nc=unit(cross(sub(b,a),sub(c,a)));
      piece(k).tri.push([a,b,c,na,nb,nc]);
    }
    const quad=(k,a,b,c,d)=>{face(k,a,b,c);face(k,a,c,d);};
    const nx=loin?10:24,nz=loin?13:36, r=alea(g^0xa827b1c7), points=[], normals=[];
    // Échantillonnage plus serré près des traces, cellules étirées dans
    // le sens de la nappe ; le maillage suit la courbe des frottements.
    function noeuds(a,b,c,d,na,nb,nc){
      const p=[a];for(const [v,n] of [[b,na],[c,nb],[d,nc]]){
        const u=p[p.length-1];for(let i=1;i<=n;i++)p.push(u+(v-u)*i/n);
      }return p;
    }
    const xs=[-.15,...noeuds(-.147,ox-.066,ox+.066,.147,loin?1:4,loin?6:14,loin?1:4),.15];
    const zs=[-.10,...noeuds(-.097,oz+.004,oz+.070,.097,loin?2:9,loin?8:20,loin?1:5),.10];
    function courbe(x,z){const u=x-ox;return (.12*u+.004*Math.sin(u*48))*Math.exp(-(((z-oz-.037)/.040)**2))*smooth((.10-Math.abs(z))/.014);}
    const decalage=(p,i)=>i>0&&i<p.length-1?(r()-.5)*.24*Math.min(p[i]-p[i-1],p[i+1]-p[i]):0;
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const x=xs[i]+decalage(xs,i),z0=zs[j]+decalage(zs,j);
      const z=z0+(j&&j<nz?courbe(x,z0):0);
      points.push([x,hauteur(x,z)+((i&&i<nx&&j&&j<nz)?(r()-.5)*.00008:0),z]);normals.push([0,0,0]);
    }
    const id=(i,j)=>j*(nx+1)+i, faces=[];
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
      if(r()<.5)faces.push([a,d,c],[a,c,b]);else faces.push([a,d,b],[b,d,c]);
    }
    for(const f of faces){
      const [a,b,c]=f.map(i=>points[i]), n=cross(sub(b,a),sub(c,a));
      for(const i of f)for(let k=0;k<3;k++)normals[i][k]+=n[k];
    }
    const lisses=normals.map((v,i)=>{
      const n=unit(v),[x,,z]=points[i],m=marque(x,z);
      // Micro-orientation de la nappe : très faible anisotropie au repos,
      // fibres rabattues sur les zones touchées. Normales partagées aux joints.
      const nappe=.018+.022*Math.sin(z*390+x*19+ph);
      return unit([n[0]-nappe*(1-m),n[1],n[2]+.025*Math.sin(z*525+x*53+ph)*(1-m)]);
    });
    for(const f of faces){
      const [a,b,c]=f.map(i=>points[i]),x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
      const t=clamp(Math.round(3.92-3.85*marque(x,z)+.33*Math.sin(z*240+x*18+ph)+.37*(r()-.5)),0,5);
      face('t'+t,a,b,c,...f.map(i=>lisses[i]));
    }
    // Le tissu est un seul volume fermé, réparti entre les teintes de pile.
    const bord=[];
    for(let i=0;i<nx;i++)bord.push(id(i,0));
    for(let j=0;j<nz;j++)bord.push(id(nx,j));
    for(let i=nx;i>0;i--)bord.push(id(i,nz));
    for(let j=nz;j>0;j--)bord.push(id(0,j));
    const bas=bord.map(i=>[points[i][0],0,points[i][2]]);
    for(let i=0;i<bord.length;i++){
      const j=(i+1)%bord.length;
      quad('dos',bas[i],points[bord[i]],points[bord[j]],bas[j]);
      face('dos',[0,0,0],bas[i],bas[j]);
    }
    // Altitude interpolée sur les triangles réels, pour ancrer chaque poil.
    function surface(x,z){
      const proche=(a,v)=>{const i=a.findIndex(u=>u>v);return i<0?a.length-2:Math.max(0,i-1);};
      const i0=proche(xs,x),j0=proche(zs,z-courbe(x,z));
      for(let j=Math.max(0,j0-2);j<=Math.min(nz-1,j0+2);j++)for(let i=Math.max(0,i0-1);i<=Math.min(nx-1,i0+1);i++){
        const f0=2*(j*nx+i);
        for(let k=0;k<2;k++){
          const [a,b,c]=faces[f0+k].map(v=>points[v]);
          const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
          const u=((x-a[0])*vz-(z-a[2])*vx)/det,v=(ux*(z-a[2])-uz*(x-a[0]))/det;
          if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
        }
      }
      return hauteur(x,z);
    }
    // Fibres courtes, isolées, toutes couchées vers l'avant ; la pression
    // des doigts raccourcit et fonce le poil. Le LOD les fond dans la trame.
    if(!loin){
      const f=alea(g^0x7d35a2eb);
      for(let j=0;j<19;j++)for(let i=0;i<30;i++){
        const x=-.145+.29*(i+.04+.92*f())/30,z=-.095+.19*(j+.04+.92*f())/19;
        const m=marque(x,z),h=surface(x,z)-.000035,w=.00010+.000065*f();
        const a=[x-w,h,z-w],b=[x+w,h,z-w],c=[x,h,z+w*1.25];
        const d=[x+.00043+.00025*f(),h+(.00034+.00030*f())*(1-.65*m),z+(f()-.5)*.00018];
        const k='fibre'+clamp(Math.floor(f()*3-m*1.4),0,2);
        face(k,a,b,c);face(k,a,d,b);face(k,b,d,c);face(k,c,d,a);
      }
    }
    // Joint de colle affleurant et plastique injecté, chanfrein de 0,7 mm.
    function bande(k,z0,z1,h,chanfrein){
      const ring=(y,e)=>[[-.15+e,y,z0+e],[.15-e,y,z0+e],[.15-e,y,z1-e],[-.15+e,y,z1-e]];
      const a=ring(0,0),b=ring(h-chanfrein,0),c=chanfrein?ring(h,chanfrein):b;
      for(let i=0;i<4;i++){const j=(i+1)%4;quad(k,a[i],b[i],b[j],a[j]);if(chanfrein)quad(k,b[i],c[i],c[j],b[j]);}
      quad(k,a[0],a[1],a[2],a[3]);quad(k,c[3],c[2],c[1],c[0]);
    }
    bande('colle',.100,.1007,.0059,0);
    bande('plastique',.1007,.112,.0068,.0007);
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.32,souplesse:0,rayon:.19,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
