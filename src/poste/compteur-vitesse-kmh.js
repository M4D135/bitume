(function(B){'use strict';B.poste=B.poste||{};
  // Instrument face au pilote (-x), axe horizontal z, centre à 45 mm du sol.
  const NOM='compteur-vitesse-kmh', T=2*Math.PI, R=.045, H=.045;
  const police=['111/101/101/101/111','010/110/010/010/111','111/001/111/100/111','111/001/111/001/111','101/101/111/001/001','111/100/111/001/111','111/100/111/101/111','111/001/001/001/001','111/101/111/101/111','111/101/111/001/111'].map(s=>s.split('/'));
  const point=(u,v,d)=>[-d,H+v,u];
  const normale=(u,v,d)=>[-d,v,u];
  const pol=(r,a,d)=>point(r*Math.cos(a),r*Math.sin(a),d);
  const nface=normale(0,0,1), ndos=normale(0,0,-1);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function tri(p,a,b,c,na,nb,nc){
    const n=na||unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  // Profil annulaire fermé (r, profondeur), sens antihoraire. Normales
  // analytiques lissées le long des chanfreins, sans couture angulaire.
  function anneau(p,profil,n,u=0,v=0){
    const m=profil.length, pts=[], ns=[];
    for(let k=0;k<m;k++){
      const a=profil[(k+m-1)%m], b=profil[k], c=profil[(k+1)%m];
      const ab=unit([b[1]-a[1],a[0]-b[0]]), bc=unit([c[1]-b[1],b[0]-c[0]]);
      const [nr,nd]=unit([ab[0]+bc[0],ab[1]+bc[1]]);
      pts.push([]);ns.push([]);
      for(let i=0;i<n;i++){const t=i*T/n;pts[k].push(point(u+b[0]*Math.cos(t),v+b[0]*Math.sin(t),b[1]));ns[k].push(normale(nr*Math.cos(t),nr*Math.sin(t),nd));}
    }
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,l=(k+1)%m;
      quad(p,pts[k][i],pts[k][j],pts[l][j],pts[l][i],ns[k][i],ns[k][j],ns[l][j],ns[l][i]);
    }
  }
  // Cylindre plein avec flanc lissé et deux fonds plans à arête franche.
  function cyl(p,u,v,r,d0,d1,n,biseau=0){
    const a=[],b=[],c=[],ns=[],nb=[],nc=[];
    for(let i=0;i<n;i++){
      const t=i*T/n,x=Math.cos(t),y=Math.sin(t);
      a.push(point(u+r*x,v+r*y,d0));b.push(point(u+r*x,v+r*y,d1-biseau));c.push(point(u+(r-biseau)*x,v+(r-biseau)*y,d1));
      ns.push(normale(x,y,0));nb.push(biseau?normale(x*Math.cos(Math.PI/8),y*Math.cos(Math.PI/8),Math.sin(Math.PI/8)):ns[i]);
      nc.push(normale(x/Math.sqrt(2),y/Math.sqrt(2),1/Math.sqrt(2)));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;quad(p,a[i],a[j],b[j],b[i],ns[i],ns[j],nb[j],nb[i]);
      if(biseau)quad(p,b[i],b[j],c[j],c[i],nb[i],nb[j],nc[j],nc[i]);
      tri(p,point(u,v,d0),a[j],a[i],ndos,ndos,ndos);tri(p,point(u,v,d1),c[i],c[j],nface,nface,nface);
    }
  }
  function prisme(p,poly,d0,d1){
    const a=poly.map(([u,v])=>point(u,v,d0)), b=poly.map(([u,v])=>point(u,v,d1));
    for(let i=1;i<a.length-1;i++){tri(p,a[0],a[i+1],a[i],ndos,ndos,ndos);tri(p,b[0],b[i],b[i+1],nface,nface,nface);}
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(p,a[i],a[j],b[j],b[i]);}
  }
  // Un rectangle orienté radialement, extrudé et fermé.
  function trait(p,u,v,a,r0,r1,w,d0,d1){
    const c=Math.cos(a),s=Math.sin(a),q=(r,t)=>[u+r*c-t*s,v+r*s+t*c];
    prisme(p,[q(r0,-w/2),q(r1,-w/2),q(r1,w/2),q(r0,w/2)],d0,d1);
  }
  const angle=v=>(225-v*.75)*Math.PI/180;
  // Les 5 labels sont creusés dans le cadran, pas collés en relief.
  // Grille polaire 3x5 par chiffre, sens inversé sous l'horizontale.
  // Chaque arête de la gravure appartient à deux faces ; la peinture
  // blanche forme un volume indépendant dont la surface reste en retrait.
  function cadran(p,blanc,loin){
    const face=.0044, fond=.00395, peinture=.00426, arriere=.0028, ext=.041;
    if(loin){cyl(p,0,0,ext,arriere,face,20);return;}
    const bandes=[0,90,180,270,360].map(val=>{
      const a=angle(val), bas=Math.sin(a)<-1e-8, mots=String(val).split('');
      const cols=[];
      for(let k=0;k<mots.length;k++){
        if(k)cols.push([0,0,0,0,0]);
        for(let c=0;c<3;c++)cols.push(police[Number(mots[k])].map(r=>Number(r[c])));
      }
      // Coordonnées du tableau : colonnes à angle croissant, rangées à rayon croissant.
      if(!bas){cols.reverse();for(const c of cols)c.reverse();}
      const pas=.0305, debut=a-cols.length*pas/2;
      return {debut,fin:debut+cols.length*pas,pas,cols};
    }).sort((a,b)=>a.debut-b.debut);
    const angles=[-Math.PI/2], colonnes=[];
    function intervalle(fin,col){angles.push(fin);colonnes.push(col);}
    function vide(fin){const debut=angles[angles.length-1],n=Math.max(1,Math.ceil((fin-debut)/.14));for(let i=1;i<=n;i++)intervalle(debut+(fin-debut)*i/n,[0,0,0,0,0]);}
    for(const b of bandes){vide(b.debut);for(let i=0;i<b.cols.length;i++)intervalle(b.debut+(i+1)*b.pas,b.cols[i]);}
    vide(3*Math.PI/2);angles.pop();
    const n=angles.length, rayons=Array.from({length:6},(_,i)=>.026+i*.00122);
    const cache=new Map();
    function pt(i,j,d){i=(i+n)%n;const cle=i+':'+j+':'+d;if(!cache.has(cle))cache.set(cle,pol(rayons[j],angles[i],d));return cache.get(cle);}
    const actif=(i,j)=>j>=0&&j<5&&colonnes[(i+n)%n][j]===1;
    for(let i=0;i<n;i++){
      const k=(i+1)%n, a=angles[i], b=angles[k];
      // centre, anneau extérieur, chant et fond du disque.
      tri(p,point(0,0,face),pt(i,0,face),pt(k,0,face),nface,nface,nface);
      quad(p,pt(i,5,face),pol(ext,a,face),pol(ext,b,face),pt(k,5,face),nface,nface,nface,nface);
      const ni=normale(Math.cos(a),Math.sin(a),0),nk=normale(Math.cos(b),Math.sin(b),0);
      quad(p,pol(ext,a,arriere),pol(ext,b,arriere),pol(ext,b,face),pol(ext,a,face),ni,nk,nk,ni);
      tri(p,point(0,0,arriere),pol(ext,b,arriere),pol(ext,a,arriere),ndos,ndos,ndos);
      // Les plages sans chiffres n'ont pas besoin de cinq subdivisions.
      // Les jonctions conservent exactement les sommets du bord voisin.
      if(!colonnes[i].some(Boolean)){
        const gauche=colonnes[(i+n-1)%n].some(Boolean),droite=colonnes[k].some(Boolean);
        if(!gauche||!droite){
          const q=[];
          if(gauche){q.push(pt(k,0,face));for(let j=0;j<=5;j++)q.push(pt(i,j,face));q.push(pt(k,5,face));}
          else {q.push(pt(i,0,face),pt(i,5,face));for(let j=5;j>=0;j-=droite?1:5)q.push(pt(k,j,face));}
          for(let j=1;j<q.length-1;j++)tri(p,q[0],q[j],q[j+1],nface,nface,nface);
          continue;
        }
      }
      for(let j=0;j<5;j++){
        const oui=actif(i,j),d=oui?fond:face;
        const coins=[[i,j],[i,j+1],[k,j+1],[k,j]], q=(c,h)=>pt(c[0],c[1],h);
        quad(p,...coins.map(c=>q(c,d)),nface,nface,nface,nface);
        if(!oui)continue;
        quad(blanc,...coins.map(c=>q(c,peinture)),nface,nface,nface,nface);
        quad(blanc,...coins.slice().reverse().map(c=>q(c,fond)),ndos,ndos,ndos,ndos);
        const vois=[actif(i-1,j),actif(i,j+1),actif(i+1,j),actif(i,j-1)];
        for(let e=0;e<4;e++)if(!vois[e]){
          const c=coins[e],s=coins[(e+1)%4];
          quad(p,q(c,face),q(s,face),q(s,fond),q(c,fond));
          quad(blanc,q(c,fond),q(s,fond),q(s,peinture),q(c,peinture));
        }
      }
    }
  }
  function aiguille(p,u,v,a,longueur,largeur,d0,d1){
    const c=Math.cos(a),s=Math.sin(a),q=(r,t)=>[u+r*c-t*s,v+r*s+t*c];
    prisme(p,[q(-longueur*.17,-largeur*.5),q(longueur*.68,-largeur*.5),q(longueur,0),q(longueur*.68,largeur*.5),q(-longueur*.17,largeur*.5)],d0,d1);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.10,souplesse:0,rayon:.045,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const vitesse=typeof o.vitesse==='number'&&Number.isFinite(o.vitesse)?Math.max(0,Math.min(360,o.vitesse)):126;
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const boitier=piece('boitier',7.375,[.028,.031,.034]);
      cyl(boitier,0,0,.043,-.021,.0018,loin?12:24);
      const chrome=piece('lunette-chromee',1.25,[.76,.78,.80]);
      anneau(chrome,loin?[[R,.0005],[R,.0064],[.0405,.0064],[.0405,.0005]]:
        [[.0438,.0005],[R,.0015],[R,.0055],[.0434,.0075],[.0404,.0061],[.0404,.0005]],loin?16:56);
      const noir=piece('fond-grave',18.125,[.012,.014,.017]);
      const blanc=piece('chiffres-incrustes-et-graduations',18.125,[.83,.85,.81]);
      cadran(noir,blanc,loin);
      const pas=loin?60:10;
      for(let v=0;v<=360;v+=pas){const majeur=v%30===0;trait(blanc,0,0,angle(v),v%90===0?.0338:majeur?.0354:.0374,.0393,v%90===0?.00095:majeur?.00065:.00034,.00439,.00463);}
      const bague=piece('sous-cadran',7,[.026,.03,.035]);
      cyl(bague,0,-.0152,.009,.00441,.00482,loin?8:24);
      if(!loin)anneau(chrome,[[.009,.00476],[.009,.00488],[.0086,.00508],[.0084,.00476]],20,0,-.0152);
      if(!loin)for(let v=0;v<=180;v+=30)trait(blanc,0,-.0152,angle(v*2),v%90===0?.0058:.0068,.0081,v%90===0?.00055:.00032,.00481,.00503);
      const rouge=piece('aiguilles',17,[.77,.075,.025]);
      aiguille(rouge,0,0,angle(vitesse),.034,.0018,.00515,.00585);
      aiguille(rouge,0,-.0152,angle(vitesse),.0065,.0008,.00505,.0056);
      const pivots=piece('pivots',1.125,[.48,.49,.50]);
      cyl(pivots,0,0,.0036,.0048,.00605,loin?8:20,loin?0:.00045);
      cyl(pivots,0,-.0152,.00135,.00475,.00585,loin?6:12,loin?0:.00022);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
