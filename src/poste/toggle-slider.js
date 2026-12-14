(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='toggle-slider';
  const palette={
    socle:[7.375,[.028,.025,.023]],
    gorge:[7,[.009,.010,.011]],
    rails:[1.125,[.063,.059,.053]],
    ambre:[16,[.48,.135,.009]],
    butees:[7.25,[.037,.033,.030]],
    nervures:[7.25,[.052,.046,.039]],
    sertis:[1.25,[.23,.25,.26]],
    'verre-gauche':[16,[.075,.115,.145]],
    'verre-droite':[16,[.075,.115,.145]],
    index:[17,[.95,.47,.055]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const nombre=(v,d)=>typeof v==='number'&&Number.isFinite(v)?v:d;

  // Contours convexes arrondis dans XZ, longueur horizontale selon Z.
  // Chaque profil [hauteur, retrait] conserve une vraie tranche de matière.
  function volume(piece,cx,cz,lx,lz,r,profil,segments){
    const p=[],f=[],n=4*segments;
    for(const [y,retrait] of profil){
      const hx=lx/2-retrait,hz=lz/2-retrait,rr=Math.min(r-retrait,hx*.98,hz*.98);
      for(let q=0;q<4;q++){
        const sx=q===0||q===3?1:-1,sz=q<2?1:-1;
        for(let i=0;i<segments;i++){
          const a=(q+i/(segments-1))*Math.PI/2;
          p.push([cx+sx*(hx-rr)+rr*Math.cos(a),y,cz+sz*(hz-rr)+rr*Math.sin(a)]);
        }
      }
    }
    const k=profil.length,bas=p.length,haut=bas+1;
    p.push([cx,profil[0][0],cz],[cx,profil[k-1][0],cz]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      f.push([bas,i,j],[haut,(k-1)*n+j,(k-1)*n+i]);
      for(let h=0;h<k-1;h++){
        const a=h*n+i,b=h*n+j,c=(h+1)*n+i,d=(h+1)*n+j;
        f.push([a,c,d],[a,d,b]);
      }
    }
    // Normales par angle : les diagonales ne créent pas de facettes artificielles.
    const ns=p.map(()=>[0,0,0]);
    for(const t of f){
      const normal=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const v=t[j],a=sub(p[t[(j+1)%3]],p[v]),b=sub(p[t[(j+2)%3]],p[v]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let axe=0;axe<3;axe++)ns[v][axe]+=angle*normal[axe];
      }
    }
    const normals=ns.map(unit);
    for(const t of f)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>normals[i])]);
  }
  // Prisme simple du LOD1 : arêtes franches, normales séparées par face.
  function boite(piece,cx,cz,lx,lz,y0,y1){
    const p=[];
    for(const y of [y0,y1])for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])p.push([cx+x*lx/2,y,cz+z*lz/2]);
    for(const q of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]){
      const n=unit(cross(sub(p[q[1]],p[q[0]]),sub(p[q[2]],p[q[0]])));
      for(const t of [[q[0],q[1],q[2]],[q[0],q[2],q[3]]])piece.tri.push([...t.map(i=>p[i]),n.slice(),n.slice(),n.slice()]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,.02],pas:.12,souplesse:0,rayon:.051,raccord:0},
    // gauche/droite : positions normalisées, 0..1. Une surcourse de 0,1
    // comprime la gomme jusqu'à 1,5 mm ; revenir à la borne restaure la butée.
    // L'ordre et l'écart de 14 mm sont garantis, même si les entrées se croisent.
    // La pièce n'est pas végétale : saison, vent et graine ne changent pas le métal.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const a=nombre(o.gauche,.25),b=nombre(o.droite,.75);
      let g=-.037+.074*clamp(a,0,1),d=-.037+.074*clamp(b,0,1);
      if(d-g<.014){const m=clamp((g+d)/2,-.030,.030);g=m-.007;d=m+.007;}
      const cg=g<=-.037+1e-10?.0015*clamp(-a/.1,0,1):0;
      const cd=d>=.037-1e-10?.0015*clamp((b-1)/.1,0,1):0;
      g-=cg;d+=cd;
      const pieces=[],par=Object.create(null);
      function piece(nom){
        if(!par[nom]){const [mat,couleur]=palette[nom];par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[nom]);}
        return par[nom];
      }
      function detail(nom,x,z,lx,lz,r,y0,y1,bevel,segments=4){
        volume(piece(nom),x,z,lx,lz,r,[[y0,bevel],[y0+bevel,0],[y1-bevel,0],[y1,bevel]],segments);
      }
      // Rail hors tout 100 mm ; les épaules protègent le canal central.
      if(loin)volume(piece('socle'),0,0,.014,.100,.003,[[0,.0007],[.001,0],[.003,.0007]],2);
      else detail('socle',0,0,.014,.100,.003,0,.003,.00065,6);
      const plat=(nom,x,z,lx,lz,r,y0,y1,bevel)=>loin?boite(piece(nom),x,z,lx,lz,y0,y1):detail(nom,x,z,lx,lz,r,y0,y1,bevel);
      plat('gorge',0,0,.0078,.094,.0015,.0029,.00335,.00016);
      if(!loin)for(const x of [-.0055,.0055])detail('rails',x,0,.0009,.087,.00041,.00298,.00343,.00012,4);
      plat('ambre',0,(g+d)/2,.0048,d-g,.001,.00332,.00385,.00018);
      for(const signe of [-1,1]){
        const compression=signe<0?cg:cd,l=.005-compression;
        // Extrémité extérieure fixe, face intérieure repoussée par la poignée.
        plat('butees',0,signe*(.048-l/2),.0076,l,.0012,.00328,.0048,.00035);
        if(!loin)for(const t of [.36,.64])boite(piece('nervures'),0,signe*(.048-l*t),.0044,l*.105,.00476,.00502);
      }
      for(const [nom,z] of [['verre-gauche',g],['verre-droite',d]]){
        if(loin){
          volume(piece(nom),0,z,.013,.012,.0032,[[.0036,.0006],[.0053,0],[.0085,.0011]],2);
        }else{
          detail('sertis',0,z,.0129,.0119,.0032,.0036,.0051,.00035,4);
          volume(piece(nom),0,z,.013,.012,.0034,[[.00495,.0008],[.00555,0],[.00665,.00012],[.00785,.00065],[.0085,.0020]],6);
        }
        // Repère ambre sans caractères, perceptible de face et du dessus.
        plat('index',0,z,.0054,.00085,.00038,.00843,.00868,.00008);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
