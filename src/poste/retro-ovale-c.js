(function(B){'use strict';B.poste=B.poste||{};
  const NOM='retro-ovale-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 489;
  }
  // Surface de révolution elliptique, balayage orienté et normales pondérées
  // par angle. Un profil cyclique décrit un joint annulaire fermé, non un disque.
  function surface(piece,n,profil,point,deb,fin){
    const p=[],f=[],m=profil.length, boucle=deb===null;
    for(let k=0;k<m;k++)for(let j=0;j<n;j++)p.push(point(profil[k],j*TAU/n));
    for(let k=0;k<(boucle?m:m-1);k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=((k+1)%m)*n+(j+1)%n,d=((k+1)%m)*n+j;
      f.push([a,b,c],[a,c,d]);
    }
    if(!boucle){const a=p.push(deb)-1,b=p.push(fin)-1;for(let j=0;j<n;j++)f.push([a,(j+1)%n,j],[b,(m-1)*n+j,(m-1)*n+(j+1)%n]);}
    const norm=p.map(()=>[0,0,0]);
    for(const t of f){
      const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        norm[i]=add(norm[i],mul(face,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const l=norm.map(unit);
    for(const t of f)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>l[i])]);
  }
  B.poste[NOM]={
    // Accessoire de carrosserie : ancrage au pied, miroir vers -x, bras fixe.
    placement:{recul:[0,0],pas:.34,souplesse:0,rayon:.29,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      let h=seed(o.graine);h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);h=(h^(h>>>16))>>>0;
      const phase=h/4294967296*TAU, flex=.0012*Math.sin(phase), pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const cy=.150,cz=.180;
      // Coque réelle fermée : calotte avant profonde, lèvre roulée puis retour
      // intérieur. Le bord ne repose pas sur une simple surface de verre plate.
      const coque=piece('coque-chromee',1.25,[.68,.66,.63]);
      const profil=loin?[[.037,.30],[.029,.65],[.012,.91],[-.008,1],[-.023,.982],[-.024,.956],[-.015,.926],[.009,.35]]:
        [[.039,.14],[.037,.31],[.033,.48],[.026,.65],[.017,.80],[.008,.91],[-.002,.973],[-.010,1],[-.017,.998],[-.022,.988],[-.024,.974],[-.0243,.960],[-.022,.950],[-.016,.944],[-.005,.84],[.010,.42]];
      // Superellipse polaire : côtés presque droits, coins généreusement
      // arrondis, échantillonnage uniforme jusque dans les raccords.
      const ellipse=([x,r],t)=>{const u=Math.cos(t),v=Math.sin(t),k=(Math.abs(u)**3+Math.abs(v)**3)**(-1/3);return [x,cy+.065*r*k*v,cz+.100*r*k*u];};
      surface(coque,loin?12:48,profil,([x,r],t)=>{
        // Très légère ondulation du métal embouti, bornée à 55 microns,
        // éteinte aux bords optiques et aux pôles.
        const ond=loin?0:.000055*Math.sin(7*t+phase)*Math.sin(11*r)*Math.max(0,1-Math.abs(x-.020)/.020);
        return ellipse([x+ond,r],t);
      },[.040,cy,cz],[.012,cy,cz]);
      // Joint en retrait, section arrondie : le verre n'affleure pas la lèvre.
      const joint=piece('joint-optique',7.25,[.020,.022,.025]);
      const pj=loin?[[-.021,.954],[-.022,.941],[-.019,.930],[-.017,.946]]:
        [[-.019,.956],[-.021,.955],[-.022,.947],[-.0215,.936],[-.019,.930],[-.017,.941]];
      surface(joint,loin?12:48,pj,ellipse,null,null);
      const verre=piece('miroir',1.25,[.61,.64,.65]);
      const pv=loin?[[-.016,.90],[-.019,.936],[-.0208,.91]]:
        [[-.0155,.84],[-.017,.927],[-.019,.937],[-.0206,.930],[-.02102,.89],[-.02116,.58]];
      surface(verre,loin?12:48,pv,ellipse,[-.015,cy,cz],[-.02125,cy,cz]);
      // Bras profilé de 160 mm, oblique vers l'extérieur comme au cockpit.
      // La section pivote progressivement depuis la semelle horizontale.
      const bras=piece('bras-laque',16,[.42,.022,.016]);
      const pb=loin?[[0,.014,.010],[.015,.012,.008],[.079,.009,.006],[.145,.010,.007],[.160,.009,.006]]:
        [[0,.014,.010],[.003,.016,.011],[.012,.015,.010],[.028,.012,.008],[.061,.010,.0065],[.099,.009,.006],[.132,.009,.006],[.150,.011,.0075],[.160,.009,.006]];
      const angle=Math.acos(.625), axe=s=>[.004-.009*s/.16+flex*Math.sin(Math.PI*s/.16),.003+.625*s,Math.sin(angle)*s];
      const section=([s,rx,rz],t)=>{const c=axe(s),a=angle*Math.min(1,s/.025),v=rz*Math.sin(t)*(1+.23*Math.cos(t));return [c[0]+rx*Math.cos(t),c[1]+v*Math.sin(a),c[2]-v*Math.cos(a)];};
      surface(bras,loin?8:16,pb,section,axe(0),axe(.160));
      const pied=piece('semelle-chromee',1.25,[.57,.55,.53]);
      const piedSection=([y,rx,rz],t)=>[.004+rx*Math.cos(t),y,-rz*Math.sin(t)];
      surface(pied,loin?8:20,loin?[[0,.014,.009],[.001,.020,.013],[.005,.016,.010]]:
        [[.0015,.018,.012],[.0025,.020,.013],[.0045,.019,.012],[.006,.015,.010]],piedSection,
        [.004,loin?0:.0015,0],[.004,loin?.005:.006,0]);
      if(!loin){
        const patin=piece('patin',7.25,[.026,.028,.031]);
        surface(patin,20,[[0,.016,.010],[.0007,.020,.013],[.002,.019,.012]],piedSection,[.004,0,0],[.004,.002,0]);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
