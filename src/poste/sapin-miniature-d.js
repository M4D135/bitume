(function(B){'use strict';B.poste=B.poste||{};
  const NOM='sapin-miniature-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 606;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces fermees : orientation globale, puis normales ponderees par angle.
  // Un pli tres aigu conserve sa normale de face si le lissage la retourne.
  function mesh(piece,p,f){
    let volume=0;const o=p[0];
    for(const [a,b,c] of f)volume+=dot(sub(p[a],o),cross(sub(p[b],o),sub(p[c],o)));
    if(volume<0)f=f.map(([a,b,c])=>[a,c,b]);
    const n=p.map(()=>[0,0,0]), faces=[];
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]], nf=unit(cross(sub(b,a),sub(c,a)));faces.push(nf);
      for(let j=0;j<3;j++){
        const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);
        n[k]=add(n[k],mul(nf,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const ns=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(k=>p[k]),...t.map(k=>dot(ns[k],faces[i])>1e-7?ns[k]:faces[i])]));
  }
  function tige(piece,centres,rayons,cotes,phase){
    const p=[],f=[],m=centres.length;
    for(let k=0;k<m;k++)for(let j=0;j<cotes;j++){
      const a=phase+j*TAU/cotes,r=rayons[k]*(1+.09*Math.sin(j*2.7+phase));
      p.push(add(centres[k],[r*Math.cos(a),0,r*Math.sin(a)]));
    }
    for(let k=0;k<m-1;k++)for(let j=0;j<cotes;j++){
      const a=k*cotes+j,b=k*cotes+(j+1)%cotes,c=b+cotes,d=a+cotes;
      f.push([a,b,c],[a,c,d]);
    }
    for(let j=1;j<cotes-1;j++)f.push([0,j+1,j],[cotes*(m-1),cotes*(m-1)+j,cotes*(m-1)+j+1]);
    mesh(piece,p,f);
  }
  // Rameau fuselé à section losange, huit triangles ; les bouquets latéraux
  // cassent sa silhouette au lieu d'employer un étage conique uniforme.
  function rameau(piece,a,m,b,l,h,cote){
    const p=[a,b,add(m,mul(cote,l)),add(m,[0,h,0]),add(m,mul(cote,-l)),add(m,[0,-h*.64,0])],f=[];
    for(let i=0;i<4;i++){const j=(i+1)%4;f.push([0,2+j,2+i],[1,2+i,2+j]);}
    mesh(piece,p,f);
  }
  // Petite touffe triangulaire volumique (4 triangles), jamais un billboard.
  function touffe(piece,a,b,w,h,cote){
    mesh(piece,[add(a,mul(cote,w)),add(a,mul(cote,-w)),add(a,[0,h,0]),b],[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);
  }
  function fleche(piece,a,b,r,cotes,phase){
    const p=[a,b],f=[];
    for(let j=0;j<cotes;j++){const t=phase+j*TAU/cotes;p.push(add(mix(a,b,.30),[r*Math.cos(t),0,r*Math.sin(t)]));}
    for(let j=0;j<cotes;j++){const k=(j+1)%cotes;f.push([0,2+j,2+k],[1,2+k,2+j]);}
    mesh(piece,p,f);
  }
  const palettes={
    printemps:[[.039,.061,.014],[.068,.102,.024],[.137,.191,.047],[.086,.092,.034],[.105,.075,.028]],
    ete:[[.024,.037,.008],[.048,.070,.016],[.087,.119,.028],[.069,.074,.025],[.091,.060,.022]],
    automne:[[.026,.036,.008],[.052,.065,.016],[.156,.116,.025],[.079,.077,.034],[.117,.076,.025]],
    hiver:[[.028,.038,.013],[.048,.060,.021],[.079,.089,.034],[.079,.081,.050],[.105,.070,.033]]
  };
  B.poste[NOM]={placement:{recul:[1.1,8],pas:.95,souplesse:.20,rayon:.48,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const palette=palettes[saison], pieces=[], parNom=Object.create(null);
      const noms=['ombre','olive','or','poussiere','sec'];
      function piece(n){
        if(!parNom[n]){const bois=n==='tronc'||n==='cones';const couleur=n==='tronc'?[.050,.036,.026]:n==='cones'?[.094,.056,.025]:palette[noms.indexOf(n)];
          parNom[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat:bois?26:27,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[n]);}
        return parNom[n];
      }
      const r0=rng(s^0x9e3779b9), phase=r0()*TAU;
      const penche=[.045*(r0()-.5),0,.045*(r0()-.5)];
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      function axe(y){return [penche[0]*y+.024*vent*y*y,y,penche[2]*y];}
      tige(piece('tronc'),(loin?[0,1.07]:[0,.53,1.07]).map(axe),loin?[.018,.004]:[.018,.010,.004],loin?4:5,phase);
      const hauteurs=[.285,.405,.525,.645,.765,.885,1.005];
      const rayons=[.37,.345,.302,.255,.205,.150,.098];
      for(let i=0;i<7;i++){
        const r=rng(s^Math.imul(i+1,0x85ebca6b)), rotation=phase+i*1.14+.45*(r()-.5);
        const y=hauteurs[i]+.024*(r()-.5), rayon=rayons[i]*(.94+.12*r());
        for(let j=0;j<5;j++){
          const q=rng(s^Math.imul(i+1,0x27d4eb2d)^Math.imul(j+1,0x165667b1));
          if(loin&&i>=4&&j===4)continue;
          const angle=rotation+j*TAU/5+.34*(q()-.5), d=[Math.cos(angle),0,Math.sin(angle)], cote=[-d[2],0,d[0]];
          const longueur=rayon*(.79+.24*q()), chute=longueur*(.16+.14*q()), largeur=longueur*(.26+.09*q());
          const a=axe(y+.034*(q()-.5)), b=add(a,add(mul(d,longueur),[0,-chute,0]));
          const m1=add(a,add(mul(d,longueur*.34),[0,.027*longueur/.37,0]));
          const m2=add(a,add(mul(d,longueur*.70),[0,-chute*.31,0]));
          const n=i<2&&q()<.28?'poussiere':q()<.29?'ombre':q()<.82?'olive':'or';
          if(loin){touffe(piece(n),mix(a,m1,.47),b,largeur*.89,longueur*.25,cote);continue;}
          rameau(piece(n),a,mix(m1,m2,.28),b,largeur*.50,longueur*.13,cote);
          for(let k=0;k<4;k++){
            const signe=(k+j)%2?-1:1, t=.27+k*.15+.06*(q()-.5), c=t<.34?mix(a,m1,t/.34):mix(m1,m2,(t-.34)/.36), az=angle+signe*(.57+.32*q());
            const dd=[Math.cos(az),0,Math.sin(az)], cc=[-dd[2],0,dd[0]];
            const f=add(c,add(mul(dd,longueur*(.48-.065*k+.11*q())),[0,-longueur*(.13+.13*q()),0]));
            const teinte=q()<.11?'sec':i<2&&q()<.42?'poussiere':q()<.60?'olive':'or';
            touffe(piece(teinte),c,f,longueur*(.074+.025*q()),longueur*(.06+.02*q()),cc);
          }
        }
      }
      fleche(piece('olive'),axe(1.012),axe(1.2),.023,4,phase);
      if(!loin)for(let k=0;k<2;k++){
        const a=phase+k*2.7,d=[Math.cos(a),0,Math.sin(a)],c=[-d[2],0,d[0]],p=axe(1.045+k*.027);
        touffe(piece('or'),p,add(p,add(mul(d,.067-k*.014),[0,-.015,0])),.013,.018,c);
      }
      // Les cones discrets restent sur les arbres de la maquette vus de pres.
      if(!loin&&(saison==='automne'||saison==='hiver'))for(let j=0;j<3;j++){
        const r=rng(s^Math.imul(j+1,0xc2b2ae35)), a=phase+j*2.4;
        const y=.78+j*.063, p=add(axe(y),[.064*Math.cos(a),0,.064*Math.sin(a)]);
        fleche(piece('cones'),p,add(p,[0,.035+.008*r(),0]),.009,3,a);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
