(function(B){'use strict';B.poste=B.poste||{};
  // Lisiere de feuillus et coniferes, trois strates decalees en profondeur.
  // Volumes fermes, sans panneau ni texture : les recouvrements font la masse.
  const NOM='rideau-lointain-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 466;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales ponderees par angle, independantes entre les volumes imbriques.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), normals=[];
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],d=unit(cross(sub(b,a),sub(c,a)));normals.push(d);
      for(let j=0;j<3;j++){const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
    }
    const sm=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(sm[j],normals[i])>1e-8?sm[j]:normals[i])]));
  }
  function ring(p,c,u,v,rx,rz,n,phase,r){
    for(let i=0;i<n;i++){const a=phase+i*TAU/n,k=r?(.91+.09*r()):1;p.push(add(c,add(mul(u,rx*k*Math.cos(a)),mul(v,rz*k*Math.sin(a)))));}
  }
  function join(f,a,b,n){for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a+i,b+i,a+j],[a+j,b+i,b+j]);}}
  function cap(f,a,n,haut){for(let i=1;i<n-1;i++)f.push(haut?[a,a+i+1,a+i]:[a,a+i,a+i+1]);}
  function bois(piece,a,b,rayon,loin,r,branche){
    const p=[],f=[],n=loin||branche?3:5,w=unit(sub(b,a));
    const u=unit(cross(w,Math.abs(w[1])>.9?[0,0,1]:[0,1,0])),v=cross(u,w),phase=r()*TAU;
    // Les pieds sont horizontaux, les axes secondaires suivent le rameau.
    const u0=branche?u:[1,0,0],v0=branche?v:[0,0,1];
    ring(p,a,u0,v0,rayon,rayon*.86,n,phase,null);cap(f,0,n,false);
    if(!loin){
      const m=branche?b:mix(a,b,.44);
      ring(p,branche?m:add(m,[.10*(r()-.5),0,.12*(r()-.5)]),branche?u:u0,branche?v:v0,rayon*(branche?.16:.58),rayon*(branche?.14:.48),n,phase,null);
      join(f,0,n,n);
      if(branche)cap(f,n,n,true);
      else{p.push(b);for(let i=0;i<n;i++)f.push([n+i,2*n,n+(i+1)%n]);}
    }else{p.push(b);for(let i=0;i<n;i++)f.push([i,n,(i+1)%n]);}
    mesh(piece,p,f);
  }
  function houppier(piece,x,z,bas,haut,rx,rz,n,etages,r,bord){
    const p=[[x+.12*(r()-.5),bas,z+.20*(r()-.5)]],f=[],h=haut-bas;
    const phase=bord?0:r()*TAU,dx=.63*(r()-.5),dz=.66*(r()-.5);
    for(let k=0;k<etages;k++){
      const t=etages===1?.48:etages===3?[.13,.50,.87][k]:[.18,.79][k], e=etages===1?1:etages===3?[.66,1,.69][k]:k===0?.89:1;
      for(let i=0;i<n;i++){
        const a=phase+i*TAU/n, b=bord&&k===(etages===3?1:0)&&(i===0||i===n/2),q=b?1:.67+.33*r();
        const cx=x+(k&&!(bord&&k===1)?dx:0), largeur=Math.min(rx*e,15-Math.abs(cx));
        p.push([cx+largeur*q*Math.cos(a),bas+h*(t+.13*(r()-.5)),z+(k?dz:0)+rz*e*(.79+.21*r())*Math.sin(a)]);
      }
    }
    p.push([x+dx,haut,z+dz]);
    for(let i=0;i<n;i++)f.push([0,1+i,1+(i+1)%n]);
    for(let k=1;k<etages;k++)join(f,1+(k-1)*n,1+k*n,n);
    const a=1+(etages-1)*n;
    for(let i=0;i<n;i++)f.push([a+i,p.length-1,a+(i+1)%n]);
    mesh(piece,p,f);
  }
  const couleurs={
    printemps:[[.026,.047,.012],[.064,.101,.022],[.112,.153,.038]],
    ete:[[.022,.038,.009],[.042,.073,.014],[.076,.105,.021]],
    automne:[[.022,.031,.007],[.150,.096,.016],[.285,.163,.029]],
    hiver:[[.026,.039,.014],[.057,.045,.027],[.084,.072,.045]]
  };
  B.poste[NOM]={
    placement:{recul:[68,92],pas:30,souplesse:.20,rayon:16,raccord:30},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(couleurs,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], parNom=Object.create(null);
      const tirage=(j,i,k)=>rng(s^Math.imul(j+1,0x9e3779b1)^Math.imul(i+1,0x85ebca6b)^Math.imul(k+1,0xc2b2ae35));
      function piece(j,k){
        const id='plan-'+(j+1)+'-'+(k===3?'tronc':'feuille-'+k);
        if(!parNom[id]){
          const base=k===3?[.050,.036,.026]:couleurs[saison][k], voile=j*.12;
          const couleur=base.map((v,i)=>v*(1-voile)+[.095,.110,.084][i]*voile);
          parNom[id]={nom:'poste-'+NOM+'-'+id,tri:[],mat:k===3?26:27,couleur,groupe:NOM};pieces.push(parNom[id]);
        }return parNom[id];
      }
      for(let j=0;j<3;j++){
        const nombre=[12,10,9][j];
        for(let i=0;i<nombre;i++){
          const r=tirage(j,i,0),bord=j===2&&(i===0||i===nombre-1),t=i/(nombre-1);
          const x=(t-.5)*26.3+(bord?0:1.04*(r()-.5)),z=(j-1)*3.65+1.35*(r()-.5);
          const h=j===2&&i===4?14:[8.0,9.5,11.0][j]+[3.0,3.2,2.65][j]*r();
          const vert=bord||r()<.32,teinte=vert?0:1+(r()>.52?1:0),nu=saison==='hiver'&&!vert;
          const flex=.48*(r()-.5)+.22*vent,der=.32*(r()-.5),racine=[x,0,z];
          const fin=[x+flex,h*(nu?1:.83),z+der],tronc=piece(j,3),rayon=.085+.10*r();
          bois(tronc,racine,fin,rayon,loin,tirage(j,i,1),false);
          const signe=r()<.5?-1:1,rx=bord?1.85:Math.min(1.7+.55*r(),14.95-Math.abs(x+flex)),rz=1.15+.62*r();
          if(!loin||nu){
            for(let k=0;k<(nu&&!loin?4:1);k++){
              const a=mix(racine,fin,.33+.115*k),b=[clamp(x+flex+signe*(k%2?-1:1)*(1.05+.50*r()),-14.9,14.9),h*(.72+.06*k),z+der+(k%2?.62:-.58)];
              bois(tronc,a,b,rayon*(.55-.065*k),loin,tirage(j,i,2+k),true);
            }
          }
          if(nu)continue;
          const cx=bord?x:x+flex*.65,cz=z+der*.65;
          houppier(piece(j,teinte),cx,cz,h*(vert?.30+.12*r():.43+.13*r()),h,rx,rz,loin?(bord?4:5):6,loin?1:3,tirage(j,i,8),bord);
          if(!loin){
            const xx=clamp(cx+signe*(.75+.48*r()),-13.8,13.8),zz=cz-.48-.25*r(),alt=vert?0:3-teinte;
            houppier(piece(j,alt),xx,zz,h*(.29+.17*r()),h*(.73+.16*r()),Math.min(1.43+.46*r(),14.9-Math.abs(xx)),rz*.93,5,2,tirage(j,i,9),false);
            const xx2=clamp(cx-signe*.78,-13.8,13.8);
            houppier(piece(j,teinte),xx2,cz+.67,h*(.53+.10*r()),h*(.84+.13*r()),Math.min(1.18,14.9-Math.abs(xx2)),rz*.79,5,1,tirage(j,i,10),false);
            // Deux bouquets saillants, partiellement enfouis : bosses et creux
            // visibles a contre-jour, sans facettes alpha ni texture repetee.
            for(let k=0;k<2;k++){
              const q=tirage(j,i,11+k),bx=clamp(cx+(k?signe:-signe)*(.58+.65*q()),-14.2,14.2);
              const top=Math.min(h,h*(k?.93+.07*q():.79+.14*q()));
              houppier(piece(j,k?teinte:alt),bx,cz-(.48+.38*q()),top-(1.15+.95*q()),top,Math.min(.62+.31*q(),14.95-Math.abs(bx)),.58+.25*q(),4,1,q,false);
            }
          }
        }
      }
      // Buissons discontinus : gardent la lecture des troncs et des trouees.
      for(let i=0;i<9;i++){
        if(loin&&i%3===1)continue;
        const r=tirage(3,i,0),x=-13.6+i*27.2/8+1.45*(r()-.5),z=-4.85+3.1*r();
        if(saison==='hiver'&&i%3===1)continue;
        houppier(piece(0,i%3===1?1:0),x,z,.02,1.3+2.7*r(),Math.min(1.38+.69*r(),14.95-Math.abs(x)),.95+.45*r(),4,loin?1:2,tirage(3,i,1),false);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
