(function(B){'use strict';B.poste=B.poste||{};
  // Portique galvanisé : x avant, y haut, z droite. Les feux regardent -x.
  const NOM='portique-depart-e', TAU=2*Math.PI;
  const palette={acier:[1.125,[.34,.29,.25]],ombre:[1.125,[.22,.19,.16]],
    goussets:[17,[.25,.23,.20]],socles:[23,[.17,.155,.14]],
    boulons:[1.25,[.31,.29,.26]],boitiers:[7.375,[.035,.037,.039]],
    cablage:[7.25,[.018,.021,.024]],cerclage:[17,[.075,.070,.062]],
    lentilles:[16,[.42,.022,.016]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  // Section droite, angles vifs aux profilés carrés, lissage radial aux tubes.
  function prisme(p,a,b,rx,ry,n,angle=0,lisse=false,profil=null){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w)),v=cross(w,u);
    const r=[],s=[],norm=[];
    for(let i=0;i<n;i++){
      const t=angle+TAU*i/n,cs=profil?profil[i][0]:Math.cos(t),sn=profil?profil[i][1]:Math.sin(t),off=add(mul(u,rx*cs),mul(v,ry*sn));
      r.push(add(a,off));s.push(add(b,off));norm.push(unit(add(mul(u,cs/rx),mul(v,sn/ry))));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      if(lisse)quad(p,r[i],r[j],s[j],s[i],norm[i],norm[j],norm[j],norm[i]);
      else quad(p,r[i],r[j],s[j],s[i]);
    }
    for(let i=1;i<n-1;i++){face(p,r[0],r[i+1],r[i]);face(p,s[0],s[i],s[i+1]);}
  }
  function barre(p,a,b,largeur,epaisseur=largeur,biseau=false){
    if(biseau){const q=.87;prisme(p,a,b,largeur/2,epaisseur/2,8,0,false,[[1,-q],[1,q],[q,1],[-q,1],[-1,q],[-1,-q],[-q,-1],[q,-1]]);}
    else prisme(p,a,b,largeur/Math.SQRT2,epaisseur/Math.SQRT2,4,Math.PI/4);
  }
  // Pour les sections orthogonales au trajet : dimensions exactes, angles vifs.
  function boite(p,x,y,z,dx,dy,dz){
    prisme(p,[x,y-dy/2,z],[x,y+dy/2,z],dz/Math.SQRT2,dx/Math.SQRT2,4,Math.PI/4);
  }
  // Lentille bombée, face arrière fermée ; la normale suit la courbure du verre.
  function lentille(p,x,y,z,r,n){
    const ring=[],norm=[],sommet=[x-.045,y,z],dos=[x+.012,y,z];
    for(let i=0;i<n;i++){
      const a=TAU*i/n,cs=Math.cos(a),sn=Math.sin(a);
      ring.push([x,y+r*cs,z+r*sn]);norm.push(unit([-1,.62*cs,.62*sn]));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      face(p,sommet,ring[j],ring[i],[-1,0,0],norm[j],norm[i]);
      face(p,dos,ring[i],ring[j]);
    }
  }
  // Casquette annulaire à paroi réelle : évite le contre-jour à travers le feu.
  function visiere(p,x,y,z,n){
    const pts=[];
    for(let i=0;i<=n;i++){
      const a=-1.38+2.76*i/n,cs=Math.cos(a),sn=Math.sin(a);
      pts.push([[x,y+.227*cs,z+.227*sn],[x,y+.245*cs,z+.245*sn],
        [x-.24+.045*Math.abs(sn),y+.227*cs,z+.227*sn],[x-.24+.045*Math.abs(sn),y+.245*cs,z+.245*sn]]);
    }
    // Le côté normal +x au départ, orientation par faces du volume annulaire.
    for(let i=0;i<n;i++){
      const [a,b,c,d]=pts[i],[e,f,g,h]=pts[i+1];
      quad(p,b,d,h,f);quad(p,a,e,g,c);quad(p,a,b,f,e);quad(p,c,g,h,d);
    }
    const [a,b,c,d]=pts[0],[e,f,g,h]=pts[n];
    quad(p,a,c,d,b);quad(p,e,f,h,g);
  }
  // Un seul faisceau fermé, sans doubles bouchons aux changements de pente.
  function tube(p,points,n){
    const rings=[],norms=[];
    for(let i=0;i<points.length;i++){
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const w=unit(sub(b,a)),u=unit(cross([1,0,0],w)),v=cross(w,u),r=i<9?.018:.022;
      const ring=[],ns=[];
      for(let j=0;j<n;j++){const t=TAU*j/n,q=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));ns.push(q);ring.push(add(points[i],mul(q,r)));}
      rings.push(ring);norms.push(ns);
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=rings[i],b=rings[i+1],u=norms[i],v=norms[i+1];
      quad(p,a[j],a[k],b[k],b[j],u[j],u[k],v[k],v[j]);
    }
    const a=rings[0],b=rings[rings.length-1];
    for(let j=1;j<n-1;j++){face(p,a[0],a[j+1],a[j]);face(p,b[0],b[j],b[j+1]);}
  }
  function graine(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:250,souplesse:0,rayon:7.15,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,seed=graine(o.graine),pieces=[],par={};
      function piece(k){if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];}
      const acier=piece('acier'),ombre=piece('ombre'),boitier=piece('boitiers');
      // 14 m hors tout ; culées hors chaussée, passage libre 12,6 m, hauteur sous feux 4,91 m.
      for(const s of [-1,1]){
        const z=s*6.65;
        if(loin){boite(piece('socles'),0,.10,z,1.35,.20,.70);for(const x of [-.40,.40])barre(acier,[x,.20,z],[x,6.42,z],.18);continue;}
        boite(piece('socles'),0,.10,z,1.35,.20,.70);
        boite(piece('goussets'),0,.218,z,1.12,.036,.61);
        for(const x of [-.40,.40]){
          barre(acier,[x,.235,z],[x,6.18,z],.18,.18,true);
          for(const zz of [z-.23,z+.23])prisme(piece('boulons'),[x,.236,zz],[x,.278,zz],.038,.038,6);
        }
        for(let j=0;j<4;j++){
          const y=.32+j*1.42, haut=y+1.42;
          barre(ombre,[-.40,y,z],[.40,y,z],.10);
          barre(ombre,[j%2?.40:-.40,y,z],[j%2?-.40:.40,haut,z],.085);
        }
        barre(ombre,[-.40,6.0,z],[.40,6.0,z],.10);
        // Deux jambes de force en tête, sous le longeron.
        for(const x of [-.40,.40])barre(ombre,[x,4.78,z],[x,5.49,z-s*.83],.10);
      }
      const bas=5.56,haut=6.42,ext=6.65,dep=.40;
      for(const x of [-dep,dep])for(const y of [bas,haut])barre(acier,[x,y,-ext],[x,y,ext],.15,.15,!loin);
      const nb=loin?5:8;
      for(let j=0;j<nb;j++){
        const z=-ext+2*ext*j/nb,z2=-ext+2*ext*(j+1)/nb;
        for(const x of (loin?[-dep]:[-dep,dep])){
          barre(ombre,[x,j%2?haut:bas,z],[x,j%2?bas:haut,z2],loin?.11:.095);
          if(!loin)barre(acier,[x,bas,z],[x,haut,z],.09);
        }
        if(!loin){
          for(const y of [bas,haut])barre(ombre,[-dep,y,z],[dep,y,z],.095);
          barre(ombre,[-dep,haut,z],[dep,haut,z2],.075);
        }
      }
      if(loin){for(const z of [-ext,ext])barre(acier,[-dep,haut,z],[dep,haut,z],.12);}
      else for(const y of [bas,haut])barre(acier,[-dep,y,ext],[dep,y,ext],.12);
      if(!loin){
        for(const x of [-dep,dep])barre(acier,[x,bas,ext],[x,haut,ext],.09);
        // Plaques fines sur le flanc visible, irrégularité de teinte par lot.
        for(let j=0;j<=nb;j++){
          const z=-ext+2*ext*j/nb;
          boite(piece('goussets'),-.487,j%2?bas:haut,z,.024,.20,.23);
        }
      }
      // Rail des feux, serré au longeron ; cinq optiques rondes indépendantes.
      boite(boitier,-.56,5.43,0,.19,.16,3.98);
      for(let i=0;i<5;i++){
        const z=(i-2)*.75,y=5.16;
        if(!loin){boite(piece('goussets'),-.56,5.37,z,.11,.25,.13);}
        prisme(boitier,[-.58,y,z],[-.81,y,z],.235,.235,loin?6:12,0,true);
        if(!loin){prisme(piece('cerclage'),[-.803,y,z],[-.833,y,z],.219,.219,12,0,true);visiere(boitier,-.82,y,z,7);}
        lentille(piece('lentilles'),loin?-.819:-.842,y,z,.196,loin?8:16);
      }
      // Faisceau apparent longeant le rail puis descendant le montant arrière.
      if(!loin){
        const cable=piece('cablage'),fleche=.035+.018*(seed%101)/100;
        const points=[[-.49,5.27,-1.5]];
        for(let i=0;i<4;i++){
          const z=(i-2)*.75,zz=z+.75;
          points.push([-.49,5.27-fleche,(z+zz)/2],[-.49,5.27,zz]);
        }
        points.push([-.49,5.53,2.0],[-.49,5.53,6.42],[-.51,5.19,6.65],[-.51,.80,6.65]);
        tube(cable,points,6);
        boite(boitier,-.49,.65,6.65,.18,.38,.27);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
