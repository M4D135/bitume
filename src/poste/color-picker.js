(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, CY=.030;
  // Cadran dans YZ, face avant +X ; couleurs RGB linéaires, sans texture.
  const teintes=[
    [.82,.36,.065], [.90,.48,.085], [.91,.63,.17], [.70,.45,.13],
    [.40,.21,.067], [.23,.096,.033], [.48,.19,.042]
  ];
  const borner=(v,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):d;
  const point=(x,r,a,y=CY,z=0)=>[x,y+r*Math.cos(a),z+r*Math.sin(a)];
  const normale=(x,r,a)=>{const l=Math.hypot(x,r);return [x/l,r*Math.cos(a)/l,r*Math.sin(a)/l];};
  const tri=(p,a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
  const quad=(p,a,b,c,d,na,nb,nc,nd)=>{
    tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);
  };
  // Profil [rayon, profondeur], parcouru du dos vers la face.
  function disque(p,profil,n,y=CY,z=0){
    const a=Array.from({length:n},(_,i)=>i*TAU/n);
    const anneaux=profil.map(([r,x])=>a.map(t=>point(x,r,t,y,z)));
    const dos=[-1,0,0], face=[1,0,0];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      tri(p,[profil[0][1],y,z],anneaux[0][j],anneaux[0][i],dos,dos,dos);
      const k=profil.length-1;
      tri(p,[profil[k][1],y,z],anneaux[k][i],anneaux[k][j],face,face,face);
      for(let h=0;h<k;h++){
        const dr=profil[h+1][0]-profil[h][0], dx=profil[h+1][1]-profil[h][1];
        const ni=normale(-dr,dx,a[i]),nj=normale(-dr,dx,a[j]);
        quad(p,anneaux[h][i],anneaux[h][j],anneaux[h+1][j],anneaux[h+1][i],ni,nj,nj,ni);
      }
    }
  }
  function secteur(p,r0,r1,x0,x1,debut,fin,n,b){
    // Profil convexe : chanfreins sur les deux lèvres radiales, fermetures planes.
    const profil=b?[[r0,x0],[r1,x0],[r1,x1-b],[r1-b,x1],[r0+b,x1],[r0,x1-b]]:
      [[r0,x0],[r1,x0],[r1,x1],[r0,x1]];
    const ferme=Math.abs(fin-debut-TAU)<1e-10;
    const angles=Array.from({length:n+1},(_,i)=>ferme&&i===n?debut:debut+(fin-debut)*i/n);
    const v=profil.map(([r,x])=>angles.map(a=>point(x,r,a)));
    for(let h=0;h<profil.length;h++){
      const k=(h+1)%profil.length;
      const dr=profil[k][0]-profil[h][0],dx=profil[k][1]-profil[h][1];
      for(let i=0;i<n;i++){
        const ni=normale(-dr,dx,angles[i]),nj=normale(-dr,dx,angles[i+1]);
        quad(p,v[h][i],v[h][i+1],v[k][i+1],v[k][i],ni,nj,nj,ni);
      }
    }
    if(ferme)return;
    const gauche=[0,Math.sin(debut),-Math.cos(debut)],droite=[0,-Math.sin(fin),Math.cos(fin)];
    for(let k=1;k<profil.length-1;k++){
      tri(p,v[0][0],v[k][0],v[k+1][0],gauche,gauche,gauche);
      tri(p,v[0][n],v[k+1][n],v[k][n],droite,droite,droite);
    }
  }
  function saturer(c,s){
    const l=.2126*c[0]+.7152*c[1]+.0722*c[2];
    const neutre=[l*1.18,l*.91,l*.65];
    return c.map((v,i)=>neutre[i]+(v-neutre[i])*s);
  }
  B.poste['color-picker']={
    placement:{recul:[0,0],pas:.075,souplesse:0,rayon:.030,raccord:0},
    // teinte et saturation normalisées ; choix de sept teintes et quatre crans.
    // Pour actualiser le cadran, rappeler creer avec les deux valeurs.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const t=borner(o.teinte,.22),s=borner(o.saturation,.8);
      const choix=Math.min(6,Math.floor(t*7)),cran=Math.min(3,Math.floor(s*4));
      const angle=choix*TAU/7;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-color-picker-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'color-picker'};
        pieces.push(p);return p;
      };
      disque(piece('socle',7.375,[.058,.039,.025]),loin?[[.030,0],[.030,.0035]]:
        [[.029,0],[.030,.0008],[.030,.0026],[.029,.0035]],loin?16:64);
      for(let i=0;i<7;i++){
        const a=i*TAU/7, demi=Math.PI/7-.018;
        secteur(piece('teinte-'+i,17,teintes[i]),.0038,.0228,.0035,.0048,a-demi,a+demi,loin?2:8,loin?0:.00035);
      }
      for(let i=0;i<4;i++){
        const a=i*TAU/4,demi=Math.PI/4-.013;
        secteur(piece('saturation-'+i,i===cran?16:17,saturer(teintes[choix],i/3)),.0241,.0288,.0035,i===cran?.0055:.0047,
          a-demi,a+demi,loin?3:14,loin?0:.00028);
      }
      const y=CY+.0155*Math.cos(angle),z=.0155*Math.sin(angle);
      const clair=teintes[choix][1]>.28;
      const contraste=clair?[.075,.035,.012]:[.96,.68,.26];
      if(!loin){
        // Même alliage pour le chant du cadran, la bague et le repère du cran actif.
        const laiton=piece('laiton',1.125,[.63,.32,.085]);
        secteur(laiton,.0292,.02965,.0028,.00348,0,TAU,48,0);
        disque(laiton,[[.00275,.0048],[.003,.00515],[.003,.0064]],24,y,z);
        const a=cran*TAU/4;
        disque(laiton,[[.00085,.0055],[.00085,.00595]],12,CY+.0265*Math.cos(a),.0265*Math.sin(a));
      }
      disque(piece('selecteur-point',16,contraste),loin?[[.003,.0048],[.003,.0076]]:
        [[.00235,.0064],[.00235,.00675],[.00185,.0076],[.00125,.0078]],loin?8:24,y,z);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
