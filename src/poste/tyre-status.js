(function(B){'use strict';
  B.poste=B.poste||{};
  // Vue de dessus : x avant, y haut, z droite. Cotes en mètres.
  // Ordre stable : avant gauche, avant droite, arrière gauche, arrière droite.
  const roues=['av-g','av-d','ar-g','ar-d'];
  const groupe='tyre-status', prefixe='poste-'+groupe+'-';
  const nomsRoues=roues.map(nom=>prefixe+nom);
  const clamp=v=>Math.max(0,Math.min(1,v));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function piece(nom,mat,couleur){return {nom:prefixe+nom,tri:[],mat,couleur,groupe};}
  // Les températures sont normalisées 0..1, ou données en °C (60..120).
  // Une mesure absente / non finie revient à l'ambre neutre (0.25).
  function thermique(c,o,i){
    const cel=o&&o.temperaturesC, brut=cel!=null?cel[i]:o&&o.temperatures&&o.temperatures[i];
    const t=Number.isFinite(brut)?clamp(cel!=null?(brut-60)/60:brut):.25;
    // Interpolation linéaire en RGB linéaire, sans changer le maillage.
    if(t<=.55){const k=t/.55;c[0]=.78+.19*k;c[1]=.36-.19*k;c[2]=.032-.012*k;}
    else{const k=(t-.55)/.45;c[0]=.97-.11*k;c[1]=.17-.155*k;c[2]=.020-.009*k;}
  }
  // Périmètres concentriques, parcourus dans le sens +x vers +z.
  // Un rayon nul donne quatre coins pour le LOD lointain.
  function boucle(cx,cz,hx,hz,r,y,n){
    const p=[];
    if(n===4)return [[cx+hx,y,cz+hz],[cx-hx,y,cz+hz],[cx-hx,y,cz-hz],[cx+hx,y,cz-hz]];
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2, x=cx+(k===0||k===3?1:-1)*(hx-r), z=cz+(k<2?1:-1)*(hz-r);
      for(let j=0;j<4;j++){
        const t=a+j*Math.PI/6;
        p.push([x+r*Math.cos(t),y,z+r*Math.sin(t)]);
      }
    }
    return p;
  }
  // Surfaces orientées par construction ; normales pondérées par angle.
  // Les anneaux sont fermés, y compris les faces internes et le dessous.
  function ajouter(p,ponts,faces,plan){
    const normales=ponts.map(()=>[0,0,0]);
    for(const f of faces){
      const [a,b,c]=f.map(i=>ponts[i]),n=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=f[j],u=sub(ponts[f[(j+1)%3]],ponts[i]),v=sub(ponts[f[(j+2)%3]],ponts[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)normales[i][k]+=angle*n[k];
      }
    }
    const lisses=normales.map(unit);
    if(plan){
      const centre=ponts[plan[1]+1];
      for(let i=plan[0];i<plan[1];i++)lisses[i]=unit([(ponts[i][0]-centre[0])*.00008/(.00485**2),1,(ponts[i][2]-centre[2])*.00008/(.00285**2)]);
    }
    if(plan)lisses[plan[1]+1]=[0,1,0];
    for(const [a,b,c] of faces)p.tri.push([ponts[a],ponts[b],ponts[c],lisses[a],lisses[b],lisses[c]]);
  }
  function volume(p,cx,cz,profils,n,anneau){
    const points=[],faces=[];
    for(const profil of profils)points.push(...boucle(cx,cz,...profil,n));
    const m=profils.length;
    for(let k=0;k<(anneau?m:m-1);k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=((k+1)%m)*n+j,c=((k+1)%m)*n+(j+1)%n,d=k*n+(j+1)%n;
      faces.push([a,b,c],[a,c,d]);
    }
    if(!anneau){
      const bas=points.length,haut=bas+1;
      points.push([cx,profils[0][3],cz],[cx,profils[m-1][3]+(n===4?0:.00004),cz]);
      for(let j=0;j<n;j++){
        const k=(j+1)%n,a=(m-1)*n;
        faces.push([bas,j,k],[haut,a+k,a+j]);
      }
    }
    ajouter(p,points,faces,!anneau&&n!==4?[(m-1)*n,m*n]:null);
  }
  B.poste[groupe]={
    placement:{recul:[0,0],pas:.04,souplesse:0,rayon:.019,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?4:16;
      const pieces=[],carter=piece('carter',7.375,[.018,.015,.013]);
      // Verre simulé par un chanfrein poli (aucune matière transparente dans le contrat).
      const verre=piece('contour-verre',1.25,[.16,.135,.11]);
      if(!loin)pieces.push(carter);
      pieces.push(verre);
      for(let i=0;i<4;i++){
        const x=i<2?.009:-.009,z=i%2?.006:-.006;
        if(loin){
          volume(verre,x,z,[[.006,.004,0,0],[.006,.004,0,.00155],[.005,.003,0,.00155],[.005,.003,0,0]],n,true);
        }else{
          volume(carter,x,z,[[.0058,.0038,.00055,0],[.006,.004,.00075,.00025],[.006,.004,.00075,.00116],[.0058,.0038,.00060,.0014],[.0051,.0031,.00045,.0014],[.0051,.0031,.00045,0]],n,true);
          volume(verre,x,z,[[.0058,.0038,.00060,.0014],[.00567,.00367,.00058,.00176],[.00515,.00315,.00048,.00191],[.0051,.0031,.00045,.0014]],n,true);
        }
        const insert=piece(roues[i],16,[0,0,0]);thermique(insert.couleur,o,i);
        volume(insert,x,z,loin?[[.00495,.00295,0,.0001],[.00495,.00295,0,.00144]]:
          [[.00506,.00306,.00043,.00012],[.00506,.00306,.00043,.0014],[.00485,.00285,.00040,.00170]],n,false);
        pieces.push(insert);
      }
      return pieces;
    },
    // Mise à jour optionnelle en place, sans allocation ni recalcul de géométrie.
    actualiser(pieces,options){
      if(!Array.isArray(pieces))return pieces;
      for(let i=0;i<pieces.length;i++){
        const p=pieces[i];
        if(!p||p.groupe!==groupe)continue;
        for(let j=0;j<4;j++)if(p.nom===nomsRoues[j]){thermique(p.couleur,options,j);break;}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
