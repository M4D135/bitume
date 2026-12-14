(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, H=1/120, LX=12, LZ=7;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=v=>Number.isFinite(v)?v:0;
  const angle=v=>v-TAU*Math.floor((v+Math.PI)/TAU);
  function alea(graine){
    let s=46;
    if(Number.isFinite(graine)) s=graine>>>0;
    else if(typeof graine==='string'){
      s=2166136261;
      for(let i=0;i<graine.length;i++) s=Math.imul(s^graine.charCodeAt(i),16777619)>>>0;
    }
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Trois limbes de longueur unitaire, fermés (deux peaux et tranche), en x/y/z.
  // Les côtes de la nervure et les plis radiaux sont géométriques, non texturés.
  function maillage(forme){
    const n=64, couche=1+2*n, positions=new Float32Array(6*couche);
    const normales=new Float32Array(positions.length), nuances=new Float32Array(2*couche);
    const indices=new Uint16Array(24*n);let k=0;
    const face=(a,b,c)=>{indices[k++]=a;indices[k++]=b;indices[k++]=c;};
    for(let peau=0;peau<2;peau++){
      const base=peau*couche, signe=peau?-1:1;
      for(let j=0;j<couche;j++){
        const a=j?TAU*((j-1)%n)/n:0, r=j?(j<=n?.46:1):0;
        let x=Math.cos(a), z=Math.sin(a), largeur, lobes;
        if(forme===0){ // érable, lobes profonds et petites dents irrégulières
          const q=Math.abs(angle(a));
          lobes=.53+.43*Math.exp(-Math.pow(q/.26,2))+.36*Math.exp(-Math.pow((q-.94)/.22,2))
            +.28*Math.exp(-Math.pow((q-1.91)/.25,2))-.25*Math.exp(-Math.pow((q-Math.PI)/.42,2))
            +.58*Math.exp(-Math.pow((q-Math.PI)/.045,2))+.035*Math.cos(21*a+.3)+.014*Math.sin(31*a);
          largeur=.50; x*=lobes*.59;z*=lobes*largeur;
        }else if(forme===1){ // hêtre, oblong, pointe et bord dentelé
          lobes=1+.026*Math.cos(23*a)+.018*Math.cos(17*a);
          x*=.49*lobes;z*=.255*lobes*(.9+.12*Math.cos(a));
        }else{ // chêne, lobes arrondis en paires, base resserrée
          lobes=.79+.17*Math.cos(4*Math.PI*x+.3)+.025*Math.cos(8*Math.PI*x);
          x*=.51;z*=.34*lobes*(.88+.20*Math.cos(a));
        }
        x*=r;z*=r;
        const veine=Math.exp(-1000*z*z), pli=Math.cos((forme===0?5:8)*a);
        const y=-.015+.038*veine+.39*z*z+.26*x*x+ r*r*(.055*Math.sin(3*a+.6)+.023*Math.sin(11*a+.9))
          +.018*Math.sin(Math.PI*r)*pli+signe*.0025;
        const p=3*(base+j);positions[p]=x;positions[p+1]=y;positions[p+2]=z;
        nuances[base+j]=clamp((peau?.82:1)*(.91+.10*veine+.075*pli*r+.045*Math.sin(13*a)*r),.64,1.15);
      }
    }
    for(let i=0;i<n;i++){
      const a=1+i,b=1+(i+1)%n,c=a+n,d=b+n;
      face(0,b,a);face(a,b,d);face(a,d,c);
      face(couche,couche+a,couche+b);
      face(couche+a,couche+d,couche+b);face(couche+a,couche+c,couche+d);
      face(c,d,couche+d);face(c,couche+d,couche+c);
    }
    // Normales interpolées pondérées par l'aire, y compris les petites tranches.
    for(let i=0;i<indices.length;i+=3){
      const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
      const ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2];
      const vx=positions[c]-positions[a],vy=positions[c+1]-positions[a+1],vz=positions[c+2]-positions[a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      for(let j=0;j<3;j++){const p=3*indices[i+j];normales[p]+=nx;normales[p+1]+=ny;normales[p+2]+=nz;}
    }
    for(let i=0;i<normales.length;i+=3){const l=Math.hypot(normales[i],normales[i+1],normales[i+2]);
      normales[i]/=l;normales[i+1]/=l;normales[i+2]/=l;}
    let minY=Infinity;for(let i=1;i<positions.length;i+=3)minY=Math.min(minY,positions[i]);
    return {positions,normales,indices,nuances,minY};
  }
  // R_y(lacet) R_z(tangage) R_x(roulis). Hauteur de support exacte du limbe.
  function sol(e,i){
    const a=e.tangage[i],b=e.roulis[i];
    if(a===0&&b===0)return e.repos[i];
    const s=Math.sin(a),c=Math.cos(a);
    const u=c*Math.cos(b),v=-c*Math.sin(b),p=e.maillages[e.forme[i]].positions;
    let min=Infinity;
    for(let j=0;j<p.length;j+=3) min=Math.min(min,s*p[j]+u*p[j+1]+v*p[j+2]);
    return Math.max(.0015,.0015-e.taille[i]*min);
  }
  function creer(n=128,graine=46){
    n=Number.isFinite(n)?clamp(Math.floor(n),0,8192):128;
    const r=alea(graine), e={n,temps:0,reste:0,maillages:[maillage(0),maillage(1),maillage(2)]};
    for(const nom of ['x','y','z','vx','vy','vz','lacet','tangage','roulis','phase','frequence','taille','seuil','repos'])
      e[nom]=new Float32Array(n);
    e.forme=new Uint8Array(n);e.mode=new Uint8Array(n);e.couleur=new Float32Array(3*n);
    const palette=[[.42,.235,.034],[.24,.099,.022],[.15,.064,.023],[.62,.36,.06],[.30,.16,.038]];
    for(let i=0;i<n;i++){
      e.x[i]=(r()-.5)*2*LX;e.z[i]=(r()-.5)*2*LZ;e.forme[i]=Math.floor(3*r());
      e.taille[i]=.055+.085*r();e.repos[i]=Math.max(.0015,.0015-e.taille[i]*e.maillages[e.forme[i]].minY);e.phase[i]=TAU*r();e.frequence[i]=4.6+4.9*r();e.seuil[i]=3.0+2.7*r();
      e.lacet[i]=angle(TAU*r());e.mode[i]=r()<.32?0:1;
      e.tangage[i]=(r()-.5)*(e.mode[i]?.9:.18);e.roulis[i]=(r()-.5)*(e.mode[i]?1.7:.25);
      e.y[i]=e.mode[i]?.16+3.8*r():sol(e,i);e.vy[i]=e.mode[i]?-.28-.68*r():0;
      const col=palette[Math.floor(r()*palette.length)], lum=.8+.23*r();
      for(let c=0;c<3;c++)e.couleur[3*i+c]=col[c]*lum;
    }
    return e;
  }
  function avancer(e,dt,vent){
    // Vent en m/s : scalaire suivant x, triplet [x,y,z] ou {x,y,z,rafale}.
    // Rafale est un supplément de vitesse (m/s) dans la direction du vent.
    if(!e||!Number.isFinite(dt)||dt<=0)return e;
    let wx=0,wy=0,wz=0,rafale=0;
    if(typeof vent==='number')wx=fini(vent);
    else if(vent&&typeof vent==='object'){
      wx=fini(vent.x===undefined?vent[0]:vent.x);wy=fini(vent.y===undefined?vent[1]:vent.y);
      wz=fini(vent.z===undefined?vent[2]:vent.z);rafale=clamp(fini(vent.rafale),0,20);
    }
    wx=clamp(wx,-30,30);wy=clamp(wy,-10,10);wz=clamp(wz,-30,30);
    const w=Math.hypot(wx,wz);if(w>1e-6){wx+=rafale*wx/w;wz+=rafale*wz/w;}else wx+=rafale;
    const ventSol=Math.hypot(wx,wz), cap=Math.atan2(-wz,wx);
    const total=e.reste+Math.min(dt,1), pas=Math.floor((total+1e-10)/H);
    e.reste=Math.max(0,total-pas*H);
    for(let k=0;k<pas;k++){
      e.temps+=H;const t=e.temps;
      for(let i=0;i<e.n;i++){
        let x=e.x[i],y=e.y[i],z=e.z[i],vx=e.vx[i],vy=e.vy[i],vz=e.vz[i];
        let a=e.lacet[i],b=e.tangage[i],c=e.roulis[i],mode=e.mode[i];
        const p=angle(e.phase[i]+H*e.frequence[i]);e.phase[i]=p;
        const osc=Math.sin(p),osc2=Math.cos(p+1.15);
        // Nappes de turbulence spatiales lentes, désynchronisées entre feuilles.
        const souffle=.85+.22*Math.sin(.53*x+.71*z-1.6*t)+.12*Math.sin(1.13*z+.39*x+2.4*t);
        const local=ventSol*souffle, seuil=e.seuil[i];
        if(mode!==1&&local>seuil&&Math.sin(p+.32*x-.27*z)>.24){
          mode=1;vy=.75+Math.min(3.2,(local-seuil)*.43)+Math.max(0,wy)*.3;
          y+=.003;b=angle(b+.26*osc);c=angle(c+.40*osc2);
        }
        if(mode===1){
          a=angle(a+H*(.38+.82*osc+.11*local));
          b=angle(b+angle(.50*osc2+.10*Math.sin(2*p)-b)*H*6.2);
          c=angle(c+angle(.94*osc+.16*Math.sin(2*p+.4)-c)*H*5.7);
          const traverse=.64*osc+.19*Math.sin(2*p+.2), glisse=.24*osc2;
          const tx=.72*wx*souffle+Math.sin(a)*traverse+Math.cos(a)*glisse;
          const tz=.72*wz*souffle+Math.cos(a)*traverse-Math.sin(a)*glisse;
          vx+=(tx-vx)*H*3.3;vz+=(tz-vz)*H*3.3;
          const chute=.77+4.1*e.taille[i]+.37*Math.abs(Math.sin(c))+.18*osc2;
          const asc=(wy+.62*Math.max(0,local-3.5)*Math.max(0,Math.sin(.54*x-.27*z+1.1*t)))*Math.exp(-Math.max(0,y)*.48);
          vy+=(asc-chute-vy)*H*(vy>0?2.8:6.8);
          x+=vx*H;y+=vy*H;z+=vz*H;
          e.tangage[i]=b;e.roulis[i]=c;
          if(y<e.taille[i]*.75){const plancher=sol(e,i);if(y<=plancher){y=plancher;vy=0;mode=local>1.3?2:0;}}
        }else{
          const traction=Math.max(0,local-1.15)*.29, cible=ventSol>1e-6?traction/ventSol:0;
          vx+=(wx*cible-vx)*H*(traction>0?5.5:9);vz+=(wz*cible-vz)*H*(traction>0?5.5:9);
          const vitesse=Math.hypot(vx,vz);
          if(vitesse>.085){
            mode=2;a=angle(a+angle(cap-a)*H*2.7);
            b=angle(b+H*Math.min(20,vitesse/(.50*e.taille[i])));
            c=angle(c+angle(.42*osc-c)*H*5);
          }else{
            mode=0;b=angle(b+angle(-b)*H*8);c=angle(c+angle(-c)*H*8);
            if(vitesse<.005){vx=0;vz=0;}
            if(Math.abs(b)<.003)b=0;if(Math.abs(c)<.003)c=0;
          }
          x+=vx*H;z+=vz*H;vy=0;e.tangage[i]=b;e.roulis[i]=c;y=sol(e,i);
        }
        // Repli périodique hors de la zone de simulation, sans recréation de feuille.
        if(x>=LX||x< -LX)x-=2*LX*Math.floor((x+LX)/(2*LX));
        if(z>=LZ||z< -LZ)z-=2*LZ*Math.floor((z+LZ)/(2*LZ));
        e.x[i]=x;e.y[i]=y;e.z[i]=z;e.vx[i]=vx;e.vy[i]=vy;e.vz[i]=vz;e.lacet[i]=a;e.mode[i]=mode;
      }
    }
    return e;
  }
  B.poste['feuilles-vol-c']={creer,avancer};
})(globalThis.BITUME=globalThis.BITUME||{});
