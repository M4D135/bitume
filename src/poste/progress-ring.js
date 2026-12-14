(function(B){'use strict';B.poste=B.poste||{};
  // Face vers +x, centre à 25 mm du sol, progression horaire depuis midi.
  const R=.025, DEMI=4*.0254/96/2, TAU=2*Math.PI, EPS=1e-7;
  const borne=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
  // Section convexe : [profondeur x, rayon relatif]. Chanfreins de la laque.
  function section(loin){
    const h=.00025,b=.00009,w=DEMI;
    return loin?[[h,w],[h,-w],[-h,-w],[-h,w]]:
      [[h,w-b],[h,-w+b],[h-b,-w],[-h+b,-w],[-h,-w+b],[-h,w-b],[-h+b,w],[h-b,w]];
  }
  function anneau(nom,mat,couleur,opacite,angles,profil,ferme){
    const tri=[], m=profil.length, p=[], ns=[];
    // Normales analytiques : bissectrices de la section, continues en azimut.
    const normales=profil.map((v,k)=>{
      const a=profil[(k+m-1)%m],b=profil[(k+1)%m];
      const dx=v[0]-a[0],dr=v[1]-a[1],ex=b[0]-v[0],er=b[1]-v[1];
      const l=Math.hypot(dx,dr),q=Math.hypot(ex,er);
      const x=-dr/l-er/q,r=dx/l+ex/q,d=Math.hypot(x,r);
      return [x/d,r/d];
    });
    for(const a of angles){
      const c=a===TAU?1:Math.cos(a),s=a===TAU?0:Math.sin(a);
      p.push(profil.map(([x,dr])=>[x,R+(R-DEMI+dr)*c,(R-DEMI+dr)*s]));
      ns.push(normales.map(([x,r])=>[x,r*c,r*s]));
    }
    function face(i,k,j,l,t,u){tri.push([p[i][k],p[j][l],p[t][u],ns[i][k],ns[j][l],ns[t][u]]);}
    for(let i=0;i<angles.length-(ferme?0:1);i++){
      const j=(i+1)%angles.length;
      for(let k=0;k<m;k++){
        const l=(k+1)%m;face(i,k,j,k,j,l);face(i,k,j,l,i,l);
      }
    }
    if(!ferme){
      const fin=angles.length-1;
      const a=angles[0],b=angles[fin],n0=[0,Math.sin(a),-Math.cos(a)],n1=[0,-Math.sin(b),Math.cos(b)];
      for(let k=1;k<m-1;k++){
        tri.push([p[0][0],p[0][k],p[0][k+1],n0,n0,n0]);
        tri.push([p[fin][0],p[fin][k+1],p[fin][k],n1,n1,n1]);
      }
    }
    return {nom:'poste-progress-ring-'+nom,tri,mat,couleur,opacite,groupe:'progress-ring'};
  }
  B.poste['progress-ring']={
    placement:{recul:[0,0],pas:.06,souplesse:0,rayon:R,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const n=loin?16:72,profil=section(loin),v=borne(o.valeur),pas=TAU/n;
      // Fraction exacte sauf voisinage numérique d'un sommet (évite les micro-faces).
      let a=v*TAU;const proche=Math.round(a/pas)*pas;
      if(Math.abs(a-proche)<EPS)a=proche;
      const grille=Array.from({length:n},(_,i)=>i*pas),pieces=[];
      const ambre=[.94,.29,.024],graphite=[.085,.095,.105];
      if(a===0)return [anneau('piste',7,graphite,.44,grille,profil,true)];
      if(a>=TAU-EPS)return [anneau('ambre',17,ambre,1,grille,profil,true)];
      // Les deux arcs se partagent la grille et ne se recouvrent pas.
      const debut=grille.filter(t=>t<a-EPS);debut.push(a);
      const fin=[a,...grille.filter(t=>t>a+EPS),TAU];
      pieces.push(anneau('piste',7,graphite,.44,fin,profil,false));
      pieces.push(anneau('ambre',17,ambre,1,debut,profil,false));
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
