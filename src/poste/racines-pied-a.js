(function(B){'use strict';B.poste=B.poste||{};
  // Empattement feuillu, sans socle ni tronc : le terrain masque le dessous.
  const NOM='racines-pied-a', TAU=2*Math.PI;
  const P={
    ecorce:[26,[.050,.036,.026]], sombre:[26,[.035,.025,.018]],
    relief:[26,[.073,.051,.035]], radicelle:[26,[.042,.029,.019]],
    crete:[26,[.062,.043,.028]],
    or:[27,[.150,.096,.016]], ocre:[27,[.104,.056,.018]],
    rouille:[27,[.176,.068,.025]], brun:[27,[.073,.035,.015]],
    olive:[27,[.051,.051,.015]]
  };
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const unit=a=>{const d=Math.hypot(...a);return d>1e-14?a.map(x=>x/d):[0,1,0];};
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 271;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales interpolées par angle, séparées aux bords minces de la litière.
  function mesh(piece,p,f,pli=0){
    const n=[p.map(()=>[0,0,0]),p.map(()=>[0,0,0])],fn=[];
    for(let i=0;i<f.length;i++){
      const a=f[i],g=pli&&i>=pli?1:0,face=unit(cross(sub(p[a[1]],p[a[0]]),sub(p[a[2]],p[a[0]])));fn.push(face);
      for(let j=0;j<3;j++){const k=a[j],u=sub(p[a[(j+1)%3]],p[k]),v=sub(p[a[(j+2)%3]],p[k]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));for(let l=0;l<3;l++)n[g][k][l]+=face[l]*w;}
    }
    for(let i=0;i<f.length;i++){const a=f[i],g=pli&&i>=pli?1:0;
      piece.tri.push([...a.map(k=>p[k]),...a.map(k=>{const v=unit(n[g][k]);return dot(v,fn[i])>.035?v:fn[i];})]);}
  }
  // Tube effilé fermé, section irrégulière, bas enfoui de quelques centimètres.
  function tube(piece,path,rings,sides,phase,detail){
    const p=[],f=[];
    for(let i=0;i<rings;i++){
      const t=i/(rings-1),q=path(t),a=path(Math.max(0,t-.001)),b=path(Math.min(1,t+.001));
      const d=unit([b[0]-a[0],0,b[1]-a[1]]),s=[-d[2],0,d[0]];
      for(let j=0;j<sides;j++){
        const u=j*TAU/sides,ir=detail?1+.17*Math.sin(3*u+phase+.9*t)+.10*Math.cos(5*u-phase+2*t)+.035*Math.sin(19*t+2*u):1;
        p.push([q[0]+s[0]*Math.cos(u)*q[2]*ir,q[3]+Math.sin(u)*q[4]*ir,q[1]+s[2]*Math.cos(u)*q[2]*ir]);
      }
    }
    for(let i=0;i<rings-1;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;f.push([a,c,d],[a,d,b]);
    }
    const a=path(0),b=path(1),k=p.length;p.push([a[0],a[3],a[1]],[b[0],b[3],b[1]]);
    for(let j=0;j<sides;j++){const l=(rings-1)*sides;f.push([k,j,(j+1)%sides],[k+1,l+(j+1)%sides,l+j]);}
    mesh(piece,p,f);
  }
  function racine(x,z,a,long,w,h,courbe,phase){
    return t=>{
      const sin=Math.sin(Math.PI*t),arc=courbe*sin+.040*Math.sin(TAU*t+phase)*sin;
      const xx=x+long*t*Math.cos(a)-arc*Math.sin(a),zz=z+long*t*Math.sin(a)+arc*Math.cos(a);
      const largeur=w*(.045+.955*Math.pow(1-t,1.38))*(1+.10*Math.sin(11*t+phase)*sin);
      const haut=.003+h*Math.pow(1-t,1.78)*(1+.17*Math.sin(10*t+phase)*sin);
      const bas=-.009-.021*(1-t);
      return [xx,zz,largeur,(haut+bas)/2,(haut-bas)/2];
    };
  }
  // Collet racinaire bas, masqué au centre par le futur tronc ; contour festonné.
  function collet(piece,loin,phase){
    const n=loin?4:10,rings=loin?2:3,p=[],f=[];
    for(let i=0;i<rings;i++)for(let j=0;j<n;j++){
      const a=j*TAU/n+phase,t=i/(rings-1),r=(.235-.116*t)*(1+.12*Math.sin(5*a+.6)+.06*Math.cos(3*a));
      p.push([r*Math.cos(a),-.023+.192*t+.012*Math.sin(3*a)*t,r*Math.sin(a)]);
    }
    for(let i=0;i<rings-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;f.push([a,c,d],[a,d,b]);
    }
    const k=p.length;p.push([0,-.023,0],[0,.169,0]);
    for(let j=0;j<n;j++){const l=(rings-1)*n;f.push([k,j,(j+1)%n],[k+1,l+(j+1)%n,l+j]);}
    mesh(piece,p,f);
  }
  // Feuille morte fermée, limbe lobé et nervure centrale bombée, bords relevés.
  function feuille(piece,x,z,a,L,W,h,r,loin){
    const ring=loin?[[-.5,0],[-.13,.45],[.22,.39],[.5,0],[.12,-.46],[-.22,-.32]]:
      [[-.5,0],[-.33,.27],[-.14,.47],[-.01,.31],[.22,.49],[.5,0],[.24,-.34],[.04,-.48],[-.13,-.30],[-.34,-.39]];
    const p=[],f=[],ca=Math.cos(a),sa=Math.sin(a),twist=(r()-.5)*.026,sec=r()<.5;
    const pli=(r()-.5)*.024;
    for(const [u,v] of ring){const du=u*L,dv=v*W*(sec?(.70+.38*Math.cos(4*u)):1)*( .85+.22*r());
      const y=h+.003+(.006+.017*r())*Math.pow(Math.abs(v)*1.8,1.3)+.015*Math.pow(2*Math.abs(u),3)+twist*u+pli*v;
      p.push([x+ca*du-sa*dv,y,z+sa*du+ca*dv]);}
    const k=p.length;p.push([x,h+.012,z],[x,h+.008,z]);
    // Contour horaire en x/z : normale haute pour l'éventail supérieur.
    for(let j=0;j<k;j++)f.push([k,j,(j+1)%k]);
    for(let j=0;j<k;j++)f.push([k+1,(j+1)%k,j]);
    mesh(piece,p,f,k);
  }
  B.poste[NOM]={placement:{recul:[1.1,8],pas:2.4,souplesse:0,rayon:.8,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const pieces=[],m=Object.create(null),piece=k=>{if(!m[k]){const [mat,couleur]=P[k];m[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(m[k]);}return m[k];};
      const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const rot=(tirage(1,0)()-.5)*.24,paths=[];
      collet(piece('ecorce'),loin,rot);
      const az=[.04,.81,2.15,3.21,4.76],dist=[.795,.62,.73,.795,.67],large=[.115,.067,.095,.134,.072];
      for(let i=0;i<5;i++){
        const r=tirage(2,i),a=az[i]+rot+(r()-.5)*.11,base=.058+.025*r();
        const path=racine(base*Math.cos(a),base*Math.sin(a),a,dist[i]-base,large[i]*(.94+.10*r()),.145+.055*r(),(i%2?1:-1)*(.060+.046*r()),r()*TAU);
        paths.push(path);tube(piece(['ecorce','sombre','ecorce','relief','sombre'][i]),path,loin?4:7,loin?5:12,i+.3,!loin);
      }
      // Les bifurcations prennent naissance sous les grosses racines ; pas de rosace régulière.
      for(let i=0;i<(loin?2:5);i++){
        const r=tirage(3,i),j=[0,3,1,2,4][i],q=paths[j](.32+.19*r()),a=az[j]+rot+(i%2?-1:1)*(.48+.42*r());
        const path=racine(q[0],q[1],a,.19+.095*r(),.022+.018*r(),.040+.035*r(),(r()-.5)*.065,r()*TAU);
        tube(piece('radicelle'),path,loin?3:5,loin?4:6,i,!loin);
      }
      // Crêtes de bois longitudinales irrégulières, noyées dans le profil principal.
      if(!loin)for(let i=0;i<12;i++){
        const r=tirage(4,i),path=paths[i%5],t0=.08+.27*r(),t1=t0+.18+.21*r(),cote=(i%2?1:-1)*(.20+.40*r());
        const ridge=t=>{const u=t0+(t1-t0)*t,q=path(u),qa=path(u-.001),qb=path(u+.001),d=unit([qb[0]-qa[0],0,qb[1]-qa[1]]),s=Math.sin(Math.PI*t),off=q[2]*cote;
          return [q[0]-d[2]*off,q[1]+d[0]*off,.0015+.0035*s,q[3]+q[4]*Math.sqrt(1-cote*cote)-.001,.001+.004*s];};
        tube(piece(i%3?'crete':'sombre'),ridge,4,4,i,false);
      }
      // Les feuilles s'accumulent contre les flancs et dans les fourches, pas au centre.
      const count=loin?6:({printemps:16,ete:13,automne:28,hiver:20}[saison]);
      const couleurs={printemps:['brun','olive','ocre'],ete:['brun','olive','ocre'],automne:['ocre','or','rouille','brun','or','olive'],hiver:['brun','ocre','brun','rouille']}[saison];
      for(let i=0;i<count;i++){
        const r=tirage(5,i),path=paths[i%5],t=.26+.53*r(),q=path(t),a=path(t-.001),b=path(t+.001),d=unit([b[0]-a[0],0,b[1]-a[1]]);
        const side=i%2?1:-1,off=side*(q[2]*(i%7===0?.73:1.04)+.011+.052*r());
        const x=q[0]-d[2]*off,z=q[1]+d[0]*off;
        feuille(piece(couleurs[i%couleurs.length]),x,z,r()*TAU,.061+.046*r(),.035+.034*r(),.003+.005*r()+(i%7===0?.009:0),r,loin);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
