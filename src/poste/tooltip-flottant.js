(function(B){'use strict';B.poste=B.poste||{};
  // Infobulle FerroView : x avant, y haut, z droite. 60 × 20 mm, pointe incluse.
  const NOM='tooltip-flottant', H=.020, L=.060, P=.004, R=.003;
  const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=(v,d)=>Number.isFinite(v)?v:d;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  // L'ancre de la pointe ne bouge pas. Temps en ms, interpolation cubique sortante.
  function echelle(tempsMs){const t=borne(fini(tempsMs,120)/120,0,1);return 1-.2*(1-t)**3;}
  // Contour CCW en (z,y), vu depuis le dos. Les 3 sommets de la pointe
  // font partie du même volume de verre, sans plan de jonction parasite.
  function contour(w,h,b,r,n,pointe){
    const p=[];
    for(const [z,y,a] of [[w/2-r,b+r,-Math.PI/2],[w/2-r,b+h-r,0],[-w/2+r,b+h-r,Math.PI/2],[-w/2+r,b+r,Math.PI]]){
      for(let i=0;i<n;i++){const t=a+i*Math.PI/(2*(n-1));p.push([z+r*Math.cos(t),y+r*Math.sin(t)]);}
    }
    if(pointe!==null)p.push([pointe-.004,b],[pointe,0],[pointe+.004,b]);
    return p;
  }
  // Profils de biseau emboîtés, du dos vers l'avant ; le centre de capot
  // est dans le noyau étoilé de la forme, même pour une pointe décentrée.
  function volume(piece,c,profil,cz,cy,bombe){
    const p=[],f=[],n=c.length,k=profil.length;
    for(const [x,sz,sy] of profil)for(const [z,y] of c)p.push([x,cy+(y-cy)*sy,cz+(z-cz)*sz]);
    const dos=p.push([profil[0][0],cy,cz])-1;
    const face=p.push([profil[k-1][0]+bombe,cy,cz])-1;
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      f.push([dos,i,j],[face,(k-1)*n+j,(k-1)*n+i]);
      for(let r=0;r<k-1;r++){
        const a=r*n+i,b=r*n+j,d=(r+1)*n+i,e=(r+1)*n+j;
        f.push([a,d,e],[a,e,b]);
      }
    }
    // Normales lissées pondérées par angle, sans biais de triangulation.
    const acc=p.map(()=>[0,0,0]), normales=[];
    for(const t of f){
      const normal=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));normales.push(normal);
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let l=0;l<3;l++)acc[i][l]+=normal[l]*angle;
      }
    }
    const lisses=acc.map(unit);
    for(let i=0;i<f.length;i++){
      const t=f[i],normal=normales[i];
      const ns=t.map(j=>dot(lisses[j],normal)>1e-8?lisses[j]:normal);
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],ns[0],ns[1],ns[2]]);
    }
  }
  function piece(nom,mat,couleur,alpha){
    // FX FERRO : mélange source-alpha, sans écriture de profondeur. Le relais
    // vers le renderer doit conserver ces propriétés et l'ordre dos/avant.
    return {nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM,fx:true,alpha,fog:0};
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const cz=borne(fini(o.decalage,0),-.018,.018),cy=(H+P)/2;
    const pieces=[];
    // Ombre de contact douce, quatre enveloppes derrière le verre. Pas de
    // plan noir opaque : les alphas s'additionnent seulement par composition.
    const couches=loin?[[.058,.014,.0012,.15]]:[[.060,.0165,.0006,.025],[.059,.0155,.0008,.045],[.0575,.0145,.0011,.065],[.0555,.0134,.0016,.09]];
    for(let i=0;i<couches.length;i++){
      const [w,h,b,alpha]=couches[i],c=contour(w,h,b,.004,loin?2:4,null);
      const ombre=piece('ombre-'+i,7,[.012,.009,.007],alpha),x=-.0062+i*.0002;
      volume(ombre,c,[[x-.00005,1,1],[x+.00005,1,1]],0,b+h/2,0);pieces.push(ombre);
    }
    const verre=piece('verre',16,[.115,.085,.064],.72);
    const c=contour(L,H-P,P,R,loin?2:8,cz);
    const profil=loin?[[-.0015,.96,.93],[0,1,1],[.0015,.96,.93]]:
      [[-.0015,.97,.94],[-.0013,.992,.98],[-.0009,1,1],[.0007,1,1],[.0012,.992,.98],[.0015,.97,.94],[.00164,.84,.76]];
    volume(verre,c,profil,cz,cy,loin?.00009:.00006);pieces.push(verre);
    // Mise à l'échelle facultative en géométrie pour une capture hors moteur.
    // En animation, utiliser echelle() sur la transformation du maillage fixe.
    const s=echelle(o.tempsMs),vus=new Set();
    if(s!==1)for(const p of pieces)for(const tri of p.tri)for(let i=0;i<3;i++){
      const v=tri[i];if(vus.has(v))continue;vus.add(v);v[0]*=s;v[1]*=s;v[2]=cz+(v[2]-cz)*s;
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.080,souplesse:0,rayon:.034,raccord:0},creer,echelle};
})(globalThis.BITUME=globalThis.BITUME||{});
