(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, R=.010, Y=.010, PAS=.024;
  // Vue de face +x : quatre boutons, de gauche à droite selon z.
  // Les rainures sont schématiques : slick, intermédiaire, pluie, neige.
  const motifs=[[[.0035,.0011],[.0071,.0014]],
    [[.0027,.00075],[.0053,.0008],[.0075,.0008]],
    [[.0022,.00055],[.0041,.00055],[.0060,.00055],[.0078,.00065]],
    [[.0027,.00060],[.0064,.00065],[.0080,.00085]]];
  const teintes=[[.105,.111,.115],[.111,.117,.121],[.12,.126,.130],[.125,.131,.135]];
  const fini=(v,d)=>Number.isFinite(v)?v:d;
  const indice=(v,d)=>Number.isInteger(v)&&v>=0&&v<4?v:d;
  const unite=(x,y,z)=>{const l=Math.hypot(x,y,z);return [x/l,y/l,z/l];};
  const axe=(x)=>[x,0,0];
  function cercle(n,z,x,r){return Array.from({length:n},(_,i)=>{
    const a=TAU*i/n;return [x,Y+r*Math.cos(a),z+r*Math.sin(a)];
  });}
  function normales(n,x,r){return Array.from({length:n},(_,i)=>{
    const a=TAU*i/n;return unite(x,r*Math.cos(a),r*Math.sin(a));
  });}
  function bande(p,a,b,na,nb){for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length;
    p.tri.push([a[i],b[i],b[j],na[i],nb[i],nb[j]],
      [a[i],b[j],a[j],na[i],nb[j],na[j]]);
  }}
  function disque(p,a,z,x,devant){const c=[x,Y,z],n=axe(devant?1:-1);
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;
      p.tri.push(devant?[c,a[i],a[j],n,n,n]:[c,a[j],a[i],n,n,n]);
    }}
  function corps(p,z,loin){
    const n=loin?8:24, profil=loin?[[.0025,R,0,1],[0,R,0,1]]:
      [[.0032,.0096,1,0],[.00265,R,0,1],[.00050,R,0,1],[0,.0096,-1,0]];
    const v=profil.map(([x,r])=>cercle(n,z,x,r));
    const nn=profil.map(([, ,x,r])=>normales(n,x,r));
    disque(p,v[0],z,profil[0][0],true);
    for(let i=0;i<v.length-1;i++)bande(p,v[i],v[i+1],nn[i],nn[i+1]);
    disque(p,v[v.length-1],z,0,false);
  }
  // LOD0 : relief triangulaire fermé, normales analytiques lissées autour
  // du cercle et au sommet du bourrelet. LOD1 : dépôt surfacique frontal.
  function anneau(p,z,r,l,h,loin,halo){
    const n=loin?(halo?8:6):(halo?24:18), x=loin?.00251:.00319;
    const a=cercle(n,z,x,r-l/2), b=cercle(n,z,x,r+l/2);
    if(loin){const nn=normales(n,1,0);bande(p,a,b,nn,nn);return;}
    const c=cercle(n,z,x+h,r), inter=normales(n,l/2,-h),
      ext=normales(n,l/2,h), sommet=normales(n,1,0), dos=normales(n,-1,0);
    bande(p,a,c,inter,sommet);bande(p,c,b,sommet,ext);bande(p,b,a,dos,dos);
  }
  // Secondes depuis le refus ; décalage sur z, borné, sans horloge interne.
  function decalageRefus(temps){
    const t=fini(temps,0), duree=.36;
    if(t<=0||t>=duree)return 0;
    return .0012*Math.sin(TAU*11*t)*Math.pow(1-t/duree,2);
  }
  B.poste['tire-choice']={
    placement:{recul:[0,0],pas:.100,souplesse:0,rayon:.048,raccord:0},
    decalageRefus,
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      // Par défaut : pluie (index 2, état de la référence Pause).
      const selection=o.selection===null?-1:indice(o.selection,2);
      const refus=o.refus===true?selection:indice(o.refus,-1);
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-tire-choice-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'tire-choice'};pieces.push(p);return p;}
      for(let i=0;i<4;i++){
        const z=(i-1.5)*PAS+(i===refus?decalageRefus(o.temps):0);
        corps(piece('corps-'+i,7.25,i===selection?[.037,.031,.023]:[.023,.026,.029]),z,loin);
        const relief=piece('durete-'+i,7.25,teintes[i]);
        for(const [r,l] of motifs[i])anneau(relief,z,r,l,.00034,loin,false);
        if(i===selection){
          // Deux liserés physiques (pas de matière émissive inventée).
          if(!loin)anneau(piece('halo-'+i,17,[.38,.115,.014]),z,.00872,.00032,.00015,false,true);
          anneau(piece('ambre-'+i,16,[1,.47,.060]),z,.00923,.00060,.00030,loin,true);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
