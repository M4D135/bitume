(function(B){'use strict';B.poste=B.poste||{};
  // Altimetre mecanique : cotes de construction en mm, export en metres.
  // Face vers +x, z horizontal, y vertical. Trois tambours independants.
  const TAU=2*Math.PI, NOM='altimeter-tap';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const smooth=t=>t*t*(3-2*t);
  const mod=(a,b)=>((a%b)+b)%b;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 63;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  // Les triangles sont orientes par construction. Normales ponderees par angle,
  // avec lissage reserve aux sommets appartenant a la meme primitive fermee.
  function mesh(p,pts,faces){
    const n=pts.map(()=>[0,0,0]);
    for(const f of faces){
      const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],v=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const u=sub(pts[f[(j+1)%3]],pts[f[j]]),w=sub(pts[f[(j+2)%3]],pts[f[j]]);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));
        for(let k=0;k<3;k++)n[f[j]][k]+=v[k]*angle;
      }
    }
    const q=pts.map(v=>v.map(x=>x*.001)),l=n.map(unit);
    for(const f of faces)p.tri.push([q[f[0]],q[f[1]],q[f[2]],l[f[0]],l[f[1]],l[f[2]]]);
  }
  function strip(f,a,b,n){for(let i=0;i<n;i++){
    const j=(i+1)%n;f.push([a+i,a+j,b+j],[a+i,b+j,b+i]);
  }}
  // Contour arrondi, tourne de +y vers +z (normale axiale +x).
  function contour(x,h,w,r,k){
    const p=[];for(let c=0;c<4;c++){
      const a=c*Math.PI/2,cy=10+(c===0||c===3?h-r:-h+r),cz=c<2?w-r:-w+r;
      for(let i=0;i<k;i++){const t=a+i*Math.PI/(2*(k-1));p.push([x,cy+r*Math.cos(t),cz+r*Math.sin(t)]);}
    }return p;
  }
  function cadre(p,prof,k,ferme){
    const n=4*k,pts=prof.flatMap(q=>contour(...q,k)),f=[];
    for(let i=0;i<prof.length-1;i++)strip(f,i*n,(i+1)*n,n);
    if(ferme)strip(f,(prof.length-1)*n,0,n);
    else{
      const a=pts.push([prof[0][0],10,0])-1,b=pts.push([prof.at(-1)[0],10,0])-1,s=(prof.length-1)*n;
      for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a,j,i],[b,s+i,s+j]);}
    }
    mesh(p,pts,f);
  }
  // Tambour autour de z ; profil [z,rayon], les plats des flasques sont fermes.
  function cyl(p,cx,cy,prof,n,angle){
    const pts=[],f=[];for(const [z,r] of prof)for(let i=0;i<n;i++){
      const a=angle+i*TAU/n;pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a),z]);
    }
    for(let i=0;i<prof.length-1;i++)strip(f,i*n,(i+1)*n,n);
    const a=pts.push([cx,cy,prof[0][0]])-1,b=pts.push([cx,cy,prof.at(-1)[0]])-1,s=(prof.length-1)*n;
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a,j,i],[b,s+i,s+j]);}
    mesh(p,pts,f);
  }
  function box(p,x0,x1,y0,y1,z0,z1){
    const a=[[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]];
    mesh(p,a,[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]]);
  }
  // Index non typographiques : dix longueurs de trait, pas de chiffres lisibles.
  // Le trait est un petit volume pose sur une facette, solidaire du tambour.
  function trait(p,cx,cy,a,digit,loin){
    const longueur=4.5+1.55*digit,z0=-longueur/2,z1=longueur/2,da=loin?.12:.095;
    const pts=[];for(const z of [z0,z1])for(const [r,t] of [[2.33,-da],[2.56,-da],[2.56,da],[2.33,da]]){
      const b=a+t;pts.push([cx+r*Math.cos(b),cy+r*Math.sin(b),z]);
    }
    const f=[];strip(f,0,4,4);f.push([0,2,1],[0,3,2],[4,5,6],[4,6,7]);mesh(p,pts,f);
  }
  const placement={recul:[0,0],pas:.04,souplesse:0,rayon:.019,raccord:0};
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,k=loin?2:6;
    const altitude=Number.isFinite(o.altitude)?clamp(o.altitude,0,999.999):123;
    const h=Math.imul(seed(o.graine)^0x9e3779b9,0x85ebca6b)>>>0,nuance=.95+.10*h/4294967295;
    const pieces=[];
    function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.map(x=>x*nuance),groupe:NOM};pieces.push(p);return p;}
    cadre(piece('fond',7.375,[.018,.015,.013]),loin?[[-6,9.5,17,1.3],[-4.5,9.5,17,1.3]]:[[-6,9.1,16.6,1.1],[-5.65,9.5,17,1.4],[-4.8,9.5,17,1.4],[-4.5,9.2,16.7,1.2]],k,false);
    cadre(piece('carter',17,[.092,.064,.043]),loin?[[-5,10,17.5,1.8],[4.4,10,17.5,1.8],[4.4,6.65,14,1.2],[-5,8.6,14,1.2]]:[[-5,9.5,17,1.5],[-4.5,10,17.5,1.8],[3.6,10,17.5,1.8],[4.5,9.5,17,1.5],[4.5,6.85,14.2,1.2],[3.8,6.65,13.8,1.05],[-4.5,8.35,13.8,1.05],[-5,8.7,14.2,1.2]],k,true);
    // La surface transparente n'existe pas dans le format de piece opaque :
    // joint optique, tranche polie et reflet peripherique sans obturer la lecture.
    cadre(piece('verre-tranche',1.25,[.18,.16,.13]),loin?[[4.5,7.0,14.35,1.35],[5.0,7.0,14.35,1.35],[5.0,6.6,13.65,1.0],[4.5,6.6,13.65,1.0]]:[[4.5,7.0,14.35,1.35],[4.8,7.1,14.45,1.4],[5.15,6.95,14.2,1.3],[5.15,6.65,13.75,1.05],[4.85,6.55,13.6,.95],[4.5,6.55,13.6,.95]],k,true);
    const separation=piece('entretoises',7,[.022,.017,.013]);
    for(const y of [7.25,12.75])box(separation,3.8,4.35,y-1.65,y+1.65,-13.6,13.6);
    const noms=['centaines','dizaines','unites'];
    for(let i=0;i<3;i++){
      const cy=15.5-5.5*i,cx=1.0,div=10**(2-i),v=altitude/div,entier=Math.floor(v),fraction=v-entier;
      // Came implicite : unites continues, retenue puis report sur les 10 %
      // finaux de la revolution precedente. Pas de temps ni d'etat global.
      const phase=mod(entier+(i===2?fraction:smooth(clamp((fraction-.9)*10,0,1))),10),a=-phase*TAU/10;
      const roue=piece('roue-'+noms[i],7.375,[.036,.030,.023]);
      cyl(roue,cx,cy,loin?[[-12.6,2.4],[12.6,2.4]]:[[-12.6,2.18],[-12.35,2.4],[12.35,2.4],[12.6,2.18]],loin?10:40,a);
      const index=piece('index-'+noms[i],18.125,i===2?[.75,.29,.035]:[.67,.51,.32]);
      if(loin){const d=mod(Math.round(phase),10);trait(index,cx,cy,a+d*TAU/10,d,true);}
      else for(let d=0;d<10;d++)trait(index,cx,cy,a+d*TAU/10,d,false);
    }
    if(!loin){
      // Filet fin de metal chaud et reperes fixes de lecture.
      const filet=piece('filet',1.25,[.32,.19,.09]);
      cadre(filet,[[4.49,9.25,16.75,1.5],[4.63,9.25,16.75,1.5],[4.63,9.04,16.54,1.37],[4.49,9.04,16.54,1.37]],k,true);
      for(const y of [4.5,10,15.5])for(const z of [-1,1])box(filet,4.32,4.48,y-.11,y+.11,z*12.7-.60,z*12.7+.60);
      const axes=piece('paliers',1.125,[.19,.13,.075]);
      for(const y of [4.5,10,15.5])for(const z of [-1,1]){
        const centre=z*13.0;cyl(axes,1.0,y,[[centre-.38,.78],[centre+.38,.78]],8,0);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
