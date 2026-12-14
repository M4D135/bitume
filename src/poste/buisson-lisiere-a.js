(function(B){'use strict';B.poste=B.poste||{};
  // Lisière feuillue, 1,60 m : neuf rejets arqués, sans masse sphérique.
  const nom='buisson-lisiere-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palette={
    printemps:[[.037,.069,.012],[.074,.119,.022],[.118,.172,.037],[.16,.205,.048]],
    ete:[[.022,.031,.007],[.041,.066,.013],[.066,.099,.022],[.097,.13,.028]],
    automne:[[.022,.031,.007],[.052,.060,.015],[.112,.077,.022],[.177,.117,.032]],
    hiver:[[.038,.028,.012],[.074,.042,.016],[.113,.065,.023],[.15,.096,.016]]
  };
  // Tube effilé fermé, normales radiales continues et cassure aux bouchons.
  function tube(p,centres,rayons,n,ref,sol){
    const rings=[],norms=[],axes=[];
    for(let k=0;k<centres.length;k++){
      const a=sol&&k===0?[0,1,0]:unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      const u=unit(cross(a,ref)),v=cross(a,u);axes.push(a);
      const ring=[],ns=[];for(let i=0;i<n;i++){const t=TAU*i/n,rad=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));ring.push(add(centres[k],mul(rad,rayons[k])));ns.push(rad);}rings.push(ring);norms.push(ns);
    }
    const face=(a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,A=rings[k],B=rings[k+1],N=norms[k],M=norms[k+1];
      face(A[i],A[j],B[j],N[i],N[j],M[j]);face(A[i],B[j],B[i],N[i],M[j],M[i]);
    }
    const k=rings.length-1,bas=mul(axes[0],-1),haut=axes[k];
    for(let i=0;i<n;i++){const j=(i+1)%n;face(centres[0],rings[0][j],rings[0][i],bas,bas,bas);face(centres[k],rings[k][i],rings[k][j],haut,haut,haut);}
  }
  // Rameau LOD : quatre faces, base triangulaire et pointe.
  function pointe(p,a,b,ref){
    const w=unit(sub(b,a)),u=unit(cross(w,ref)),v=cross(w,u),ring=[];
    for(let i=0;i<3;i++){const t=TAU*i/3;ring.push(add(a,add(mul(u,.004*Math.cos(t)),mul(v,.004*Math.sin(t)))));}
    const bas=mul(w,-1);p.tri.push([ring[0],ring[2],ring[1],bas,bas,bas]);
    for(let i=0;i<3;i++){const j=(i+1)%3,n=unit(cross(sub(ring[j],ring[i]),sub(b,ring[i])));p.tri.push([ring[i],ring[j],b,n,n,n]);}
  }
  // Limbe véritable : contour hexagonal, nervure bombée, pointe recourbée,
  // deux faces jointes sur le bord, normales lissées séparément par face.
  function feuille(p,a,d,roll,L,W,courbe,loin){
    const u=unit(d),v0=unit(cross([0,1,0],u)),n0=cross(u,v0);
    const v=add(mul(v0,Math.cos(roll)),mul(n0,Math.sin(roll))),n=cross(u,v);
    const pt=(t,w,h)=>add(a,add(mul(u,t*L),add(mul(v,w*W),mul(n,h*L))));
    const bord=loin?[pt(0,0,0),pt(.43,1,-.027),pt(1,0,-courbe),pt(.49,-1,-.027)]:
      [pt(0,0,0),pt(.29,.83,-.016),pt(.65,1,-.043),pt(1,0,-courbe),pt(.70,-.83,-.051),pt(.26,-.95,-.023)];
    const haut=pt(.49,0,.048),bas=pt(.49,0,.016),m=bord.length;
    for(const dessus of [true,false]){
      const centre=dessus?haut:bas,faces=[],ns=bord.map(()=>[0,0,0]);let nc=[0,0,0];
      for(let i=0;i<m;i++){
        const j=(i+1)%m,b=dessus?j:i,c=dessus?i:j;
        const f=unit(cross(sub(bord[b],centre),sub(bord[c],centre)));faces.push([b,c,f]);ns[b]=add(ns[b],f);ns[c]=add(ns[c],f);nc=add(nc,f);
      }
      nc=unit(nc);for(const [b,c,f] of faces){const vers=x=>dot(x,f)>0?x:f;p.tri.push([centre,bord[b],bord[c],vers(nc),vers(unit(ns[b])),vers(unit(ns[c]))]);}
    }
  }
  function grain(p,c,r,h){ // tétraèdre : boutons, fleurs et drupes ponctuels
    const a=add(c,[0,h,0]),b=add(c,[r,-h*.35,0]),d=add(c,[-r*.5,-h*.35,r*.866]),e=add(c,[-r*.5,-h*.35,-r*.866]);
    const pts=[a,b,d,e],centre=mul(pts.reduce(add),.25),faces=[[0,1,2],[0,2,3],[0,3,1],[1,3,2]];
    for(const f of faces){let [x,y,z]=f.map(i=>pts[i]),n=cross(sub(y,x),sub(z,x));if(dot(n,sub(x,centre))<0){[y,z]=[z,y];n=mul(n,-1);}n=unit(n);p.tri.push([x,y,z,n,n,n]);}
  }
  B.poste[nom]={placement:{recul:[.65,4.5],pas:2.05,souplesse:.52,rayon:1.70,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const saison=Object.hasOwn(palette,o.saison)?o.saison:'automne',hiver=saison==='hiver';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],registre=Object.create(null);
      function piece(id,mat,couleur){if(!registre[id]){registre[id]={nom:'poste-'+nom+'-'+id,tri:[],mat,couleur:couleur.slice(),groupe:nom};pieces.push(registre[id]);}return registre[id];}
      const bois=piece('tiges',26,[.050,.036,.026]),rameaux=piece('rameaux',26,[.072,.053,.034]);
      const feuilleTeinte=i=>piece('limbe-'+i,27,palette[saison][i]);
      // Hauteurs et ouvertures dissymétriques : trois cimes décalées, un creux,
      // deux branches couchées vers les bords, aucun feuillage au ras du sol.
      const hauteurs=[1.50,1.17,1.36,.91,1.56,1.18,1.03,1.40,1.09];
      const extensions=[.44,.78,.62,.94,.33,.79,.91,.58,.72];
      const rotation=rng(g)()*TAU;
      for(let i=0;i<9;i++){
        const r=rng(g^Math.imul(i+1,0x9e3779b1)),az=rotation+i*2.39996323+.35*(r()-.5);
        const d=[Math.cos(az),0,Math.sin(az)],cote=[-d[2],0,d[0]];
        const H=hauteurs[i]*(.97+.04*r()),E=extensions[i]*(.92+.13*r());
        const pied=add(mul(d,.055+.16*r()),mul(cote,.11*(r()-.5)));pied[1]=0;
        const point=t=>add(pied,add(mul(d,E*(.14*t+.86*t*t)),add(mul(cote,.19*Math.sin(t*2.8)*(i%2?1:-1)),[vent*.085*t*t,H*(1.18*t-.18*t*t),0])));
        const ts=loin?[0,.49,1]:[0,.34,.69,1],rad=.014+.009*r();
        const centres=ts.map(point);
        tube(bois,centres,ts.map(t=>rad*(1-.86*t)),loin?3:5,cote,true);
        const axe=t=>{let k=0;while(k<ts.length-2&&t>ts[k+1])k++;return mix(centres[k],centres[k+1],(t-ts[k])/(ts[k+1]-ts[k]));};
        for(let j=0;j<3;j++){
          const q=rng(g^Math.imul(i+1,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
          const t=(j===0?.37+.16*q():j===1?.64+.08*q():.88+.08*q()),a=axe(t),theta=az+(j===2?.35:(j===0?1:-1)*(1.03+.48*q()));
          const dir=[Math.cos(theta),0,Math.sin(theta)],span=(.31+.12*q())*(j===2?.68:1),rise=j===0?.08+.12*(q()-.5):j===1?.06+.14*(q()-.5):.035;
          const b=add(a,add(mul(dir,span),[vent*.025,rise+.048*(q()-.5),0]));
          const milieu=add(mix(a,b,.52),[0,.045,0]);
          if(loin)pointe(rameaux,a,b,[-dir[2],0,dir[0]]);
          else tube(rameaux,j===1?[a,milieu,b]:[a,b],j===1?[.0038,.0023,.0012]:[.0038,.0012],3,[-dir[2],0,dir[0]],false);
          const arc=f=>j===1&&!loin?(f<.52?mix(a,milieu,f/.52):mix(milieu,b,(f-.52)/.48)):mix(a,b,f);
          const nb=loin?1:8;
          for(let k=0;k<nb;k++){
            const f=loin?.74:.10+k*.12+.035*(q()-.5),base=arc(f),angle=theta+(loin?0:(k%2?1:-1)*(.85+.80*q()))+.44*(q()-.5);
            const D=[Math.cos(angle),.10+1.25*(q()-.5),Math.sin(angle)];
            const roll=(q()-.5)*2.65,taille=(.137+.068*q())*(loin?1.95:1),largeur=taille*(.33+.10*q()),curl=.06+.12*q();
            const col=Math.max(0,Math.min(3,Math.floor(q()*3.4+.68*f+.20*j-.28)));
            if(!hiver||(i+j+k)%9===0)feuille(feuilleTeinte(col),base,D,roll,taille,largeur,curl,loin);
          }
          if(!loin&&j===2){const D=add(dir,[0,.15,0]);if(!hiver||(i+j)%7===0)feuille(feuilleTeinte((i+j)%4),b,D,.3*(i%2?1:-1),.124,.043,.09,false);}
        }
        if(!loin&&saison!=='automne'){
          const p=piece(saison==='ete'?'drupes':saison==='printemps'?'fleurs':'bourgeons',27,saison==='ete'?[.053,.026,.031]:saison==='printemps'?[.43,.41,.25]:[.12,.071,.028]);
          for(let k=0;k<1;k++)grain(p,add(axe(.88+.09*k),mul(cote,.012*(k-1))),saison==='printemps'?.009:.006,saison==='hiver'?.011:.007);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
