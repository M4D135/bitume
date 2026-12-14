(function(B){'use strict';B.poste=B.poste||{};
  const NOM='disque-etrier-b', T=2*Math.PI, H=.14;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const polar=(r,a,z)=>[r*Math.cos(a),H+r*Math.sin(a),z];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales analytiques sur les surfaces usinées, plis nets aux jonctions.
  function tri(p,a,b,c,n,m=n,k=n){if(dot(cross(sub(b,a),sub(c,a)),n)<0){[b,c]=[c,b];[m,k]=[k,m];}p.tri.push([a,b,c,n,m,k]);}
  function quad(p,a,b,c,d,n,m=n,k=n,l=n){tri(p,a,b,c,n,m,k);tri(p,a,c,d,n,k,l);}
  function cap(p,v,n){const c=mul(v.reduce(add,[0,0,0]),1/v.length);for(let i=0;i<v.length;i++)tri(p,c,v[i],v[(i+1)%v.length],n);}
  const zed=s=>[0,0,s];
  function extrude(p,poly,z0,z1,bevel=0){
    const c=mul(poly.reduce(add,[0,0,0]),1/poly.length);
    const ring=(z,b)=>poly.map(q=>[q[0]+(c[0]-q[0])*b,q[1]+(c[1]-q[1])*b,z]);
    const rings=bevel?[ring(z0,.12),ring(z0+bevel,0),ring(z1-bevel,0),ring(z1,.12)]:[ring(z0,0),ring(z1,0)];
    cap(p,rings[0],zed(-1));cap(p,rings.at(-1),zed(1));
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<poly.length;i++){
      const a=rings[j][i],b=rings[j][(i+1)%poly.length],d=rings[j+1][i],e=rings[j+1][(i+1)%poly.length];
      const n=unit(cross(sub(b,a),sub(d,a)));quad(p,a,b,e,d,n);
    }
  }
  function lathe(p,profile,n,cx=0,cy=H){
    const r=(i,j)=>{const a=T*(i%n)/n,[rad,z]=profile[j%profile.length];return [cx+rad*Math.cos(a),cy+rad*Math.sin(a),z];};
    for(let j=0;j<profile.length;j++){
      const [r0,z0]=profile[j],[r1,z1]=profile[(j+1)%profile.length];
      const normal=i=>{const a=T*(i%n)/n;return unit([(z1-z0)*Math.cos(a),(z1-z0)*Math.sin(a),r0-r1]);};
      for(let i=0;i<n;i++)quad(p,r(i,j),r(i+1,j),r(i+1,j+1),r(i,j+1),normal(i),normal(i+1),normal(i+1),normal(i));
    }
  }
  function tube(p,path,r,n,twist=0){
    const ring=[],norm=[];
    for(let j=0;j<path.length;j++){
      const w=unit(sub(path[Math.min(j+1,path.length-1)],path[Math.max(0,j-1)]));
      const u=unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[0,1,0])),v=cross(w,u);
      norm.push(Array.from({length:n},(_,i)=>add(mul(u,Math.cos(T*i/n+twist*j)),mul(v,Math.sin(T*i/n+twist*j)))));
      ring.push(norm[j].map(k=>add(path[j],mul(k,r))));
    }
    for(let j=0;j<ring.length-1;j++)for(let i=0;i<n;i++){const k=(i+1)%n;quad(p,ring[j][i],ring[j][k],ring[j+1][k],ring[j+1][i],norm[j][i],norm[j][k],norm[j+1][k],norm[j+1][i]);}
    cap(p,ring[0],unit(sub(path[0],path[1])));cap(p,ring.at(-1),unit(sub(path.at(-1),path.at(-2))));
    return {ring,norm};
  }
  function plate(p,lo,z0,z1,details,sign){
    const n=lo?12:24,ri=.083,ro=.14,rm=(ri+ro)/2;
    for(let i=0;i<n;i++){
      const a=T*i/n,b=T*((i+1)%n)/n,m=T*(i+.5)/n;
      const outer=lo?[[ri,a],[ro,a],[ro,b],[ri,b]]:[[ri,a],[rm,a],[ro,a],[ro,m],[ro,b],[rm,b],[ri,b],[ri,m]];
      const uv=outer.map(([r,t])=>polar(r,t,0)),k=uv.length;
      const {slot,rad,az,rw,tw}=details[i],center=polar(rad,az,0);
      const hole=!lo||i%4===1;
      const inner=uv.map(q=>{
        const d=sub(q,center),u=[Math.cos(az),Math.sin(az),0],v=[-u[1],u[0],0];
        const x=dot(d,u),y=dot(d,v),l=Math.hypot(x,y);
        return add(center,add(mul(u,rw*x/l),mul(v,tw*y/l+.18*rw*x/l)));
      });
      const at=(q,z)=>[q[0],q[1],z],A=uv.map(q=>at(q,z0)),D=uv.map(q=>at(q,z1));
      const C=inner.map(q=>at(q,z0)),E=inner.map(q=>at(q,z1));
      for(let j=0;j<k;j++){
        const l=(j+1)%k;
        if(hole){quad(p,A[j],A[l],C[l],C[j],zed(-1));quad(p,D[j],D[l],E[l],E[j],zed(1));
          // Rainure borgne côté extérieur, face interne pleine. Perçages réellement traversants.
          const floor=slot&&!lo?(sign>0?z1-.0017:z0+.0017):null;
          const S=floor===null?C:inner.map(q=>at(q,sign>0?floor:z0));
          const U=floor===null?E:inner.map(q=>at(q,sign>0?z1:floor));
          const normal=q=>unit([center[0]-q[0],center[1]-q[1],0]);
          quad(p,S[j],S[l],U[l],U[j],normal(S[j]),normal(S[l]),normal(U[l]),normal(U[j]));
        }
        if((outer[j][0]===ri&&outer[l][0]===ri)||(outer[j][0]===ro&&outer[l][0]===ro)){
          const s=outer[j][0]===ri?-1:1,normal=q=>unit([s*q[0],s*(q[1]-H),0]);
          quad(p,A[j],A[l],D[l],D[j],normal(A[j]),normal(A[l]),normal(D[l]),normal(D[j]));
        }
      }
      if(!hole){quad(p,A[0],A[1],A[2],A[3],zed(-1));quad(p,D[0],D[1],D[2],D[3],zed(1));}
      if(hole&&slot&&!lo){cap(p,sign>0?C:E,zed(-sign));cap(p,inner.map(q=>at(q,sign>0?z1-.0017:z0+.0017)),zed(sign));}
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.4,souplesse:0,rayon:.24,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},lo=o.niveau===1,r=rng(seed(o.graine)),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const disque=piece('pistes',1.125,[.32,.30,.275]),vent=piece('ailettes',7,[.085,.072,.062]);
    const moyeu=piece('bol',1.125,[.125,.113,.095]),or=piece('etrier',17,[.39,.225,.063]);
    const pistons=piece('pistons',1.125,[.46,.315,.13]),plaquettes=piece('plaquettes',7,[.054,.043,.034]);
    const boulons=piece('fixations',1.25,[.28,.25,.21]),durite=piece('durite',7.375,[.048,.052,.054]);
    const tresse=lo?null:piece('tresse',1.125,[.21,.205,.19]);
    const details=Array.from({length:lo?12:24},(_,i)=>{const slot=!lo&&i%4===2;return {slot,rad:.111+.010*(r()-.5),az:T*(i+.5)/(lo?12:24)+.017*(r()-.5),rw:slot?.016:.0052+.0008*r(),tw:slot?.0034:.0050+.0007*r()};});
    plate(disque,lo,-.014,-.008,details,-1);plate(disque,lo,.008,.014,details,1);
    // Bol à épaulement creux : alésage de 70 mm et portée mécanique à l'intérieur des pistes.
    lathe(moyeu,lo?[[.035,-.028],[.053,-.028],[.087,-.008],[.087,.008],[.035,.028]]:[[.035,-.028],[.059,-.028],[.087,-.008],[.087,.008],[.077,.010],[.062,.026],[.035,.026]],lo?8:24);
    const nv=lo?4:12;
    for(let i=0;i<nv;i++){const a=T*(i+.22)/nv+.022*(r()-.5);extrude(vent,[polar(.084,a-.028,0),polar(.138,a+.08,0),polar(.138,a+.117,0),polar(.084,a+.020,0)],-.008,.008);}
    const a=.18+.035*(r()-.5),co=Math.cos(a),si=Math.sin(a),loc=(u,v,z)=>[u*co-v*si,H+u*si+v*co,z];
    const outline=[[.094,-.046],[.112,-.061],[.143,-.052],[.156,-.037],[.160,.025],[.146,.053],[.118,.060],[.097,.043],[.090,.018],[.092,-.020]];
    const profile=(v)=>v.map(([u,t])=>loc(u,t,0));
    const shape=lo?[[.094,-.046],[.143,-.052],[.159,.030],[.146,.053],[.118,.060],[.090,.018]]:outline;
    for(const s of [-1,1]){
      extrude(or,profile(shape),s<0?-.039:.017,s<0?-.017:.039,lo?0:.0035);
      extrude(plaquettes,profile([[.101,-.041],[.133,-.040],[.134,.038],[.102,.044]]),s<0?-.018:.014,s<0?-.014:.018);
      for(let i=0;i<2;i++){
        const rr=i?.018:.0195;
        const path=[loc(.121+(i?.002:0),i?.026:-.027,s*.038),loc(.121+(i?.002:0),i?.026:-.027,s*.046)];
        tube(pistons,path,rr,lo?4:12);
        if(!lo&&i===0)tube(boulons,[loc(.121,i?.026:-.027,s*.046),loc(.121,i?.026:-.027,s*.049)],.006,6);
      }
    }
    // Ponts de l'étrier au-delà de la piste ; passage libre du rotor.
    for(const v of [-.031,.029])extrude(or,profile([[.140,v-.014],[.158,v-.013],[.161,v+.011],[.143,v+.014]]),-.018,.018,lo?0:.002);
    for(let i=0;i<(lo?1:5);i++){const t=T*(i+.13)/5;const c=polar(.058,t,lo?.018:.025);tube(boulons,[c,[c[0],c[1],.032]],.005,lo?4:6);}
    const path=[loc(.132,.053,-.028),loc(.139,.075,-.036),loc(.165,.092,-.043),loc(.193,.106,-.060),loc(.203,.136,-.077)];
    const hp=lo?[path[0],path[2],path[4]]:Array.from({length:11},(_,i)=>{const t=i*4/10,j=Math.min(3,Math.floor(t)),f=t-j;const a=path[Math.max(0,j-1)],b=path[j],c=path[j+1],d=path[Math.min(4,j+2)];return b.map((v,k)=>.5*((2*v)+(-a[k]+c[k])*f+(2*a[k]-5*v+4*c[k]-d[k])*f*f+(-a[k]+3*v-3*c[k]+d[k])*f*f*f));});
    const mesh=tube(durite,hp,.004,lo?5:8);
    if(!lo){ // Deux familles de brins obliques, relief métallique sur gaine sombre.
      for(let i=0;i<2;i++)for(const s of [-1,1]){
        const points=mesh.ring.map((ring,j)=>add(ring[(i*4+s*j+16)%8],mul(mesh.norm[j][(i*4+s*j+16)%8],.00055)));
        tube(tresse,points,.00062,3);
      }
      tube(boulons,[path[0],path[1]],.006,8);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
