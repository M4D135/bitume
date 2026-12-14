(function(B){'use strict';B.poste=B.poste||{};
  // Cépée de lisière : trois brins de semis, chacun avec sa propre dominance.
  const NOM='jeune-arbre-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 360;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={
    printemps:[[.091,.195,.026],[.15,.269,.048],[.048,.108,.019],[.23,.31,.061]],
    ete:[[.057,.115,.019],[.104,.172,.028],[.026,.055,.010],[.146,.212,.037]],
    automne:[[.29,.17,.025],[.54,.32,.052],[.066,.077,.014],[.17,.085,.015]],
    hiver:[[.052,.029,.013],[.076,.042,.018],[.042,.035,.017],[.099,.054,.021]]
  };
  function tri(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    // Aux arêtes vives, garder le côté de la face au lieu d'inverser une normale.
    const cote=v=>dot(v,n)>1e-5?v:n;
    p.tri.push([a,b,c,cote(na),cote(nb),cote(nc)]);
  }
  // Tube effilé fermé, sections lissées et anisotropie d'écorce discrète.
  function tube(p,centres,rayons,n,phase,sol){
    const R=[],N=[],axes=[];let precedent;
    for(let k=0;k<centres.length;k++){
      const a=centres[Math.max(0,k-1)], b=centres[Math.min(centres.length-1,k+1)];
      const w=k===0&&sol?[0,1,0]:unit(sub(b,a));
      const u=precedent?unit(sub(precedent,mul(w,dot(precedent,w)))):unit(cross(Math.abs(w[1])>.87?[0,0,1]:[0,1,0],w)),v=cross(w,u);precedent=u;
      const rs=rayons[k], d=(rayons[Math.max(0,k-1)]-rayons[Math.min(rayons.length-1,k+1)])/Math.hypot(...sub(b,a));
      const ring=[],norm=[];axes.push(w);
      for(let j=0;j<n;j++){
        const th=phase+j*TAU/n, rr=1+.075*Math.sin(3*th+phase)+.035*Math.cos(5*th+k*.28);
        const r=add(mul(u,Math.cos(th)),mul(v,Math.sin(th)));
        ring.push(add(centres[k],mul(r,rs*rr)));norm.push(unit(add(r,mul(w,d))));
      }
      R.push(ring);N.push(norm);
    }
    for(let k=0;k<R.length-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n,a=R[k],b=R[k+1],u=N[k],v=N[k+1];
      tri(p,a[j],a[l],b[l],u[j],u[l],v[l]);tri(p,a[j],b[l],b[j],u[j],v[l],v[j]);
    }
    const k=R.length-1,bas=mul(axes[0],-1),haut=axes[k];
    for(let j=0;j<n;j++){
      const l=(j+1)%n;tri(p,centres[0],R[0][l],R[0][j],bas,bas,bas);
      tri(p,centres[k],R[k][j],R[k][l],haut,haut,haut);
    }
  }
  // Limbe véritable : pourtour denté dissymétrique, nervure bombée, deux faces.
  // Pas de cartes ni de texture : silhouette et lumière proviennent du volume.
  function feuille(p,base,d,l,w,roulis,r,niveau){
    let s=unit(cross(Math.abs(d[1])>.999?[0,0,1]:[0,1,0],d));
    let n=cross(d,s);s=add(mul(s,Math.cos(roulis)),mul(n,Math.sin(roulis)));n=unit(cross(d,s));
    const asym=.78+.44*r(), pli=.055+.16*r(), tordu=(r()-.5)*.24;
    const point=(t,y,h)=>add(base,add(mul(d,l*t),add(mul(s,w*y),mul(n,l*h))));
    const bord=[point(0,0,0)];
    if(niveau===0){
      bord.push(point(.22,-.72,-.025),point(.44,-asym,-.038),point(.70,-.66,-.018),point(.88,-.28,-.04),point(1,0,-.08));
      bord.push(point(.80,.43,.01+tordu*.1),point(.57,.91,-.027+tordu*.1),point(.30,.75,-.037+tordu*.1));
    }else bord.push(point(.46,-asym,-.045),point(1,0,-.08),point(.48,1,-.027+tordu*.1));
    if(niveau===2){
      // Quatre faces, foliole volumique simplifiée ; alternance des plans des bouquets.
      bord[1]=point(.43,-asym,-.07);bord[3]=point(.51,1,.05+pli*.3);
      const c=mul(bord.reduce(add,[0,0,0]),.25);
      for(const f of [[0,1,2],[0,2,3],[0,3,1],[1,3,2]]){
        let [a,b,d]=f.map(i=>bord[i]);let q=unit(cross(sub(b,a),sub(d,a)));
        if(dot(q,sub(a,c))<0){[b,d]=[d,b];q=mul(q,-1);}tri(p,a,b,d,q,q,q);
      }return;
    }
    const haut=point(.45,.018,pli),bas=point(.45,.018,pli-.027);
    // Sur chaque face du limbe, interpolation des normales sans lisser à travers le bord.
    for(const [centre,sens] of [[haut,1],[bas,-1]]){
      const faces=bord.map((a,i)=>unit(mul(cross(sub(a,centre),sub(bord[(i+1)%bord.length],centre)),sens)));
      const cn=unit(faces.reduce(add,[0,0,0]));
      const ns=faces.map((a,i)=>unit(add(a,faces[(i+faces.length-1)%faces.length])));
      for(let i=0;i<bord.length;i++){const j=(i+1)%bord.length;
        if(sens>0)tri(p,centre,bord[i],bord[j],cn,ns[i],ns[j]);
        else tri(p,centre,bord[j],bord[i],cn,ns[j],ns[i]);
      }
    }
  }
  const placement={recul:[1.6,6.5],pas:3.3,souplesse:.67,rayon:2.0,raccord:0};
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine);
    const lod=o.niveau===1?1:o.niveau===2?2:0;
    const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne',hiver=saison==='hiver';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]};pieces.push(a);return a;};
    const tronc=p('tronc',26,[.050,.036,.026]),ram=p('rameaux',26,[.073,.052,.034]);
    const feuilles=palettes[saison].map((c,i)=>p((hiver?'bourgeons-':'feuilles-')+i,27,c));
    const fruit=saison==='printemps'||saison==='ete'||saison==='automne'?p(saison==='printemps'?'chatons':'fruits',27,saison==='printemps'?[.21,.17,.041]:saison==='ete'?[.09,.12,.021]:[.14,.075,.019]):null;
    const tir=(i,j,k)=>rng(g^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b)^Math.imul(k+1,0xc2b2ae35));
    const rot=tir(0,0,0)()*TAU;
    for(let i=0;i<3;i++){
      const r=tir(i,71,0),az=rot+[.2,2.52,4.61][i]+(r()-.5)*.45;
      const v=radial(az),w=radial(az+Math.PI/2);
      const h=i===0?3.96:([0,3.37,2.92][i]+(r()-.5)*.27);
      const rayon=[.051,.039,.030][i]*(.88+.23*r()),ecart=[.30,.72,.68][i]*(.85+.22*r());
      const courbe=(r()-.5)*.54;
      const axe=t=>add(add(mul(v,.060+ecart*Math.pow(t,1.42)),mul(w,courbe*Math.sin(Math.PI*t)+.06*Math.sin(2*Math.PI*t))),[vent*.12*t*t,h*t,0]);
      const ts=lod===0?[0,.13,.31,.52,.73,.89,1]:lod===1?[0,.25,.53,.78,1]:[0,.48,1];
      tube(tronc,ts.map(axe),ts.map(t=>rayon*Math.pow(1-t,.72)+.002),[9,6,3][lod],r()*TAU,true);
      const nb=[8,6,5][i];
      for(let j=0;j<nb;j++){
        if(lod===2&&i===2&&j===nb-1)continue;
        const q=tir(i,j,1),t=.25+.685*j/(nb-1)+(q()-.5)*.095;
        const a=axe(t),azb=az+.55+j*2.399963+(q()-.5)*1.45,dir=radial(azb),lat=radial(azb+Math.PI/2);
        const L=(.92-.66*Math.pow(t,1.65))*(.78+.42*q())*(i===0?1:.92),rise=.10+.40*q();
        const b=add(a,add(mul(dir,L*.52),[0,rise*.46,0]));
        const c=add(a,add(add(mul(dir,L),mul(lat,(q()-.5)*.18)),[0,Math.min(rise,3.93-a[1]),0]));
        const rad=rayon*(1-t)*(.46+.13*q())+.002;
        const curve=f=>f<.5?mix(a,b,f*2):mix(b,c,(f-.5)*2);
        tube(ram,lod===0?[a,mix(a,b,.44),b,c]:lod===1?[a,b,c]:[a,c],lod===0?[rad,rad*.79,rad*.54,.0015]:lod===1?[rad,rad*.55,.0017]:[rad,.002],[6,3,3][lod],q()*TAU,false);
        for(let k=0;k<3;k++){
          const u=tir(i,j,k+5),f=[.24,.55,.86][k]+(u()-.5)*.16;
          const origin=curve(f),theta=azb+(k===2?(u()-.5)*1.1:(k===0?1:-1)*(.83+.92*u()));
          const out=radial(theta),side=radial(theta+Math.PI/2),len=(.30+.24*u())*(.62+.38*(1-t));
          const hauteur=Math.min(-.075+.36*u(),3.91-origin[1]);
          const coude=add(origin,add(mul(out,len*.53),[0,hauteur*.65,0]));
          const end=add(origin,add(add(mul(out,len),mul(side,(u()-.5)*.10)),[0,hauteur,0]));
          if(lod===0)tube(ram,[origin,coude,end],[rad*.42+.0006,rad*.23+.0006,.00085],4,u()*TAU,false);
          else if(lod===1)tube(ram,[origin,end],[rad*.35+.0006,.0009],3,u()*TAU,false);
          const count=10+(u()>.65?1:0);
          for(let m=0;m<count;m++){
            const z=tir(i*19+j,k,m+12),f2=.18+.82*(m+.2+.5*z())/count;
            const pos=lod===2?curve(f):f2<.5?mix(origin,coude,f2*2):mix(coude,end,2*f2-1);
            let angle=theta+(m%2?1:-1)*(.61+1.00*z())+(z()-.5)*.37;
            if(m===count-1||lod===2)angle=theta+(z()-.5)*.5;
            const d=unit(add(radial(angle),[0,-.65+1.35*z(),0]));
            let l=(.088+.083*z())*(.90+.22*(1-t)),largeur=l*(.31+.14*z());
            const roll=(z()-.5)*2.65,teinte=z();
            const couleur=teinte<.44?0:teinte<.68?1:teinte<.87?2:3;
            if(hiver){if(m!==count-1||lod===2&&k!==2)continue;l*=.12;largeur*=.16;}
            else if(lod===1){if((m%3!==1&&m!==count-1)||(k===0&&m===1))continue;l*=1.36;largeur*=1.42;}
            else if(lod===2){if(m!==count-2)continue;l*=2.55;largeur*=2.30;}
            l=Math.min(l,(4.02-pos[1])/Math.max(.18,d[1]+.20));
            if(l>.001)feuille(feuilles[couleur],pos,d,l,largeur,roll,z,lod);
          }
          if(fruit&&lod<2&&k===1&&j%3===0){
            const zz=tir(i,j,98),d=unit([.10*(zz()-.5),-1,.12*(zz()-.5)]);
            const l=saison==='printemps'?.074:.021;
            feuille(fruit,mix(coude,end,.62),d,l,l*(saison==='printemps'?.13:.42),0,zz,1);
          }
        }
      }
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
