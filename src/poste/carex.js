(function(B){'use strict';B.poste=B.poste||{};
  // Laîches en touradons : pieds fibreux, lames carénées, port retombant.
  // Coordonnées en mètres, couleurs RGB linéaires, volumes orientés fermés.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={
    printemps:[[.060,.147,.031],[.105,.220,.042],[.037,.091,.022],[.150,.203,.050],[.151,.079,.031]],
    ete:[[.053,.104,.026],[.105,.159,.039],[.028,.067,.020],[.169,.168,.049],[.176,.099,.042]],
    automne:[[.092,.111,.028],[.166,.160,.049],[.050,.075,.025],[.263,.187,.063],[.177,.095,.037]],
    hiver:[[.105,.100,.034],[.196,.148,.061],[.055,.066,.028],[.217,.143,.055],[.134,.073,.032]]
  };
  function semence(s){
    if(typeof s==='number'&&Number.isFinite(s))return s>>>0;
    if(typeof s==='string'){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
    return 65;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales moyennées par angle, indépendantes d'un limbe à l'autre.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    const directions=f.map(t=>{
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const k=t[j],a=sub(p[t[(j+1)%3]],p[k]),b=sub(p[t[(j+2)%3]],p[k]);
        n[k]=add(n[k],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return d;
    });
    const normales=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(normales[j],directions[i])>1e-8?normales[j]:directions[i])]));
  }
  // Anneaux en sens direct dans le repère tangent, fond et pointe fermés.
  function bandes(f,n,k){for(let j=0;j<k;j++){const a=n*j,b=n*(j+1);for(let i=0;i<n;i++){const q=(i+1)%n;f.push([a+i,a+q,b+q],[a+i,b+q,b+i]);}}}
  function pied(piece,c,rx,rz,h,loin,r){
    const n=loin?6:8,k=loin?1:2,p=[],f=[],phase=r()*TAU;
    for(let j=0;j<k;j++)for(let i=0;i<n;i++){
      const a=phase-i*TAU/n,rr=(.84+.16*r())*(j?.72:1);
      p.push([c[0]+rx*rr*Math.cos(a),j?h*.61:0,c[2]+rz*rr*Math.sin(a)]);
    }
    bandes(f,n,k-1);const bas=p.length,haut=bas+1;
    p.push([c[0],0,c[2]],[c[0]+.012,h,c[2]-.009]);
    for(let i=0;i<n;i++){const q=(i+1)%n;f.push([bas,q,i],[haut,(k-1)*n+i,(k-1)*n+q]);}
    mesh(piece,p,f);
  }
  function lame(piece,c,a,base,H,L,w,courbe,vrille,vent,loin,haut){
    const dx=Math.cos(a),dz=Math.sin(a),lateral=[-dz,0,dx];
    const centre=t=>[c[0]+dx*L*Math.pow(t,1.04)+vent*.075*t*t-dz*.055*vrille*t*t,c[1]+base+(H-base)*Math.sin(Math.PI*courbe*t),c[2]+dz*L*Math.pow(t,1.04)+dx*.055*vrille*t*t];
    const stations=loin?[0,.55]:haut?[0,.22,.43,.58,.72,.86]:[0,.21,.42,.63,.82],n=3,p=[],f=[];
    for(const t of stations){
      const T=unit(sub(centre(Math.min(1,t+.001)),centre(Math.max(0,t-.001))));
      const v0=unit(cross(T,lateral)),u0=unit(cross(v0,T)),angle=vrille*t;
      const u=add(mul(u0,Math.cos(angle)),mul(v0,Math.sin(angle))),v=cross(T,u);
      const largeur=w*(.66+.62*Math.sin(Math.PI*t))*(1-.60*t),q=centre(t);
      const section=[[1,0],[0,.40],[-1,0]];
      for(const [x,y] of section)p.push(add(q,add(mul(u,x*largeur),mul(v,y*largeur))));
    }
    bandes(f,n,stations.length-1);
    for(let i=1;i<n-1;i++)f.push([0,i+1,i]);
    const tip=p.length,last=tip-n;p.push(centre(1));
    for(let i=0;i<n;i++)f.push([last+i,last+(i+1)%n,tip]);
    mesh(piece,p,f);
  }
  B.poste.carex={
    placement:{recul:[.45,3.8],pas:1.55,souplesse:.76,rayon:.94,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=semence(o.graine);
      const saison=Object.prototype.hasOwnProperty.call(palette,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],m=Object.create(null),couleurs=palette[saison];
      const piece=(nom,mat,couleur)=>m[nom]||(m[nom]={nom:'poste-carex-'+nom,mat,couleur:couleur.slice(),groupe:'carex',tri:[]},pieces.push(m[nom]),m[nom]);
      const r=alea(g),phase=r()*TAU,cs=[[0,0,0],[.17,0,.10],[-.14,0,-.14]];
      const counts=loin?[8,6,6]:[34,26,22];
      cs.forEach((pos,i)=>{
        const c=[pos[0]*Math.cos(phase)-pos[2]*Math.sin(phase),0,pos[0]*Math.sin(phase)+pos[2]*Math.cos(phase)];
        const ri=alea(g^Math.imul(i+1,0x9e3779b1)),s=i===0?1:i===1?.83:.72,h=.12*s;
        pied(piece(i===2?'pied-clair':'pied-brun',7,i===2?[.091,.052,.025]:[.052,.029,.014]),c,.105*s,.095*s,h,loin,ri);
        if(!loin)for(let k=0;k<3;k++){
          const a=phase+i*1.1+k*TAU/3+.5*ri(),racine=[c[0]+.04*Math.cos(a),0,c[2]+.04*Math.sin(a)];
          lame(piece('gaine',27,[.116,.061,.025]),racine,a,.035*s,.11*s,.23*s,.012*s,.99,.32,0,true);
        }
        for(let j=0;j<counts[i];j++){
          const q=alea(g^Math.imul(i+1,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
          const a=phase+j*2.39996323+i*1.7+(q()-.5)*.8,sec=j%4===3,haut=j%5===0&&!sec;
          const couleur=sec?4:haut?1:j%3===0?2:0;
          const idx=saison==='hiver'&&!sec&&j%3===0?3:saison==='automne'&&!sec&&j%4===0?3:couleur;
          const base=(.064+.052*q())*s, H=sec?(.14+.13*q())*s:haut?(.64+.14*q())*s:(.39+.24*q())*s;
          const L=(sec?.29+.16*q():haut?.35+.19*q():.40+.21*q())*s;
          const w=(.007+.009*q())*(loin?2.0:1)*(.85+.15*s);
          const racine=[c[0]+.062*s*Math.cos(a),0,c[2]+.062*s*Math.sin(a)];
          lame(piece(['vert','jeune','ombre','paille','sec'][idx],27,couleurs[idx]),racine,a,base,H,L,w,sec?.98:haut?.79+.12*q():.88+.09*q(),(q()-.5)*1.25,vent,loin,haut);
        }
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
