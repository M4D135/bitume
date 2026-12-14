(function(B){'use strict';B.poste=B.poste||{};
  // Affleurement schisteux miniature. X : longueur, Y : altitude, Z : front.
  const NOM='falaise-strates-b', TAU=2*Math.PI;
  const palette=[ [.105,.110,.111], [.160,.163,.156], [.215,.207,.185],
    [.125,.106,.083], [.210,.151,.093], [.156,.112,.075], [.070,.073,.071],
    [.302,.245,.173], [.094,.086,.073] ];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const mix=(a,b,t)=>a+(b-a)*t;
  const lim=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 422;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Fermeture des volumes, lissage angle-pondere sans effacer les cassures.
  function mesh(piece,p,f){
    const n=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    const adj=p.map(()=>[]);
    f.forEach((t,i)=>t.forEach((v,k)=>{
      const a=sub(p[t[(k+1)%3]],p[v]),b=sub(p[t[(k+2)%3]],p[v]);
      adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((t,i)=>{
      const normals=t.map(v=>{
        const a=[0,0,0];for(const [j,w] of adj[v])if(dot(n[i],n[j])>.57)for(let k=0;k<3;k++)a[k]+=n[j][k]*w;
        return unit(a);
      });
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],...normals]);
    });
  }
  function volume(piece,rings,creter){
    const n=rings[0].length,p=rings.flat(),f=[];
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      if((i+k)%2)f.push([a,d,b],[b,d,c]);else f.push([a,d,c],[a,c,b]);
    }
    for(const k of [0,rings.length-1]){
      const r=rings[k],idx=p.length,centre=[0,0,0];
      for(const q of r)for(let j=0;j<3;j++)centre[j]+=q[j]/n;
      if(k&&creter){
        // Le sommet est fracture en dalles, non en un unique eventail plat.
        const interieur=p.length;
        for(let i=0;i<n;i++){
          const q=r[i],t=.53+.10*Math.sin(i*2.7);
          p.push([mix(centre[0],q[0],t),lim(mix(centre[1],q[1],.72)+.10*Math.sin(i*1.83)+.025*Math.cos(i*.67),0,2),mix(centre[2],q[2],t)]);
        }
        const c=p.length;p.push([centre[0]-.06,centre[1]-.025,centre[2]+.025]);
        for(let i=0;i<n;i++){
          const j=(i+1)%n,a=k*n+i,b=k*n+j,u=interieur+i,v=interieur+j;
          f.push([a,u,b],[b,u,v],[c,v,u]);
        }
        continue;
      }
      p.push(centre);
      for(let i=0;i<n;i++){
        const a=k*n+i,b=k*n+(i+1)%n;f.push(k?[idx,b,a]:[idx,a,b]);
      }
    }
    mesh(piece,p,f);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const r=rng(g),pieces=[],parTeinte=[];
    const piece=i=>parTeinte[i]||(parTeinte[i]={nom:'poste-'+NOM+'-pierre-'+i,tri:[],mat:23,couleur:palette[i].slice(),groupe:NOM},pieces.push(parTeinte[i]),parTeinte[i]);
    // Les interfaces sont communes aux niveaux : une meme faille se propage.
    const n=loin?10:32;
    const phases=Array.from({length:5},()=>r()*TAU);
    const angles=Array.from({length:n},(_,i)=>(i+.23*(r()-.5))*TAU/n);
    const couches=[0,.105,.218,.323,.467,.515,.68,.795,1];
    const teintes=[0,4,1,6,5,2,3,1];
    const bord=(a,t)=>{
      const ca=Math.cos(a),sa=Math.sin(a),s=Math.sign(ca)*Math.pow(Math.abs(ca),.73);
      const q=Math.sign(sa)*Math.pow(Math.abs(sa),.56);
      const e=.070*Math.sin(a*3+phases[0])+.055*Math.sin(a*7+phases[1]);
      const failles=.085*Math.tanh(7*Math.sin(3*a+phases[4]))+.042*Math.sin(11*a+phases[1]);
      const entaille=.25*Math.exp(-Math.pow((s-.31)/.17,2))*Math.max(0,sa);
      const x=1.94*s*(1-.25*t+e)+.17*t;
      const z=q*(.73-.11*t+e+failles)-.11*t+.19*s*t-entaille*(.35+.65*t);
      // Pendage a droite, sommet dissymetrique et echancrures non periodiques.
      const toit=1.54+.43*s+.17*Math.sin(a*2+phases[2])+.08*Math.sin(a*5+phases[3]);
      const pente=.56*s+.07*Math.sin(a*3+phases[4])+.065*Math.tanh((s+.25)*14);
      const y=t*toit+.42*Math.sin(Math.PI*t)*pente;
      return [lim(x,-2,2),lim(y,0,2),z];
    };
    const limites=couches.map((t,k)=>angles.map((a,i)=>{
      const p=bord(a,t);
      if(k>0&&k<couches.length-1){p[1]+=.011*Math.sin(a*4+phases[1]+k*.65)+.012*Math.sin(a*2+phases[2]-k*1.72);p[1]=Math.max(.015,p[1]);}
      if(k===0)p[1]=0;
      if(k===0&&i===0)p[0]=2;
      if(k===0&&i===n/2)p[0]=-2;
      return p;
    }));
    const hautMax=Math.max(...limites[limites.length-1].map(p=>p[1]));
    for(const ring of limites)for(const p of ring)p[1]*=2/hautMax;
    // Des bancs plus durs ressortent sur les plans de clivage, sans marches paralleles.
    for(let k=0;k<teintes.length;k++){
      const a=limites[k],b=limites[k+1],rings=[a];
      if(!loin){
        for(const t of [.22,.69])rings.push(angles.map((az,i)=>{
          const A=a[i],B=b[i],p=A.map((v,j)=>mix(v,B[j],t));
          const dur=[.018,.074,.022,-.042,.012,.072,.020,.086][k]*(.64+.36*Math.sin(az*2.7+phases[0]+k));
          const fracture=.047*Math.sin(az*9+phases[2]+k*.77)+.025*Math.sin(az*13+phases[3]-k*.41);
          const relief=(dur+fracture)*(t<.5?1:.64);
          p[0]=lim(p[0]+Math.cos(az)*relief,-2,2);p[2]+=Math.sin(az)*relief;
          p[1]=mix(A[1],B[1],t+.05*Math.sin(az*7+phases[0]+k*1.9));return p;
        }));
      }
      rings.push(b);volume(piece(teintes[k]),rings,!loin&&k===teintes.length-1);
    }
    // Pied d'eboulis : blocs anguleux, de tailles et de rotations independantes.
    const nb=loin?10:34;
    for(let i=0;i<nb;i++){
      const q=rng(g^Math.imul(i+1,0x9e3779b1));
      const x=(q()*2-1)*1.78,z=.68+.46*q()-.14*Math.abs(x);
      const s=.045+.24*Math.pow(q(),2.0),h=s*(.36+.84*q()),rz=s*(.48+.52*q());
      const angle=q()*TAU, sides=loin?3:6,base=[],haut=[];
      for(let j=0;j<sides;j++){
        const a=angle+TAU*(j+.19*(q()-.5))/sides, v=.77+.23*q();
        const dx=Math.cos(a)*s*v,dz=Math.sin(a)*rz*v;
        base.push([lim(x+dx,-2,2),0,z+dz]);
        haut.push([lim(x+dx*(.38+.28*q())+.24*s*Math.cos(angle),-2,2),h*(.48+.52*q()),z+dz*.60+.10*s*Math.sin(angle)]);
      }
      volume(piece([0,2,4,8,1,5,6][Math.floor(q()*7)]),[base,haut]);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[1.5,6],pas:7,souplesse:0,rayon:2.5,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
