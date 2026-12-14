(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function variation(g){let h=(seed(g)+0x9e3779b9)>>>0;h=Math.imul(h^(h>>>16),0x21f0aaad);h=Math.imul(h^(h>>>15),0x735a2d97);return ((h^(h>>>15))>>>0)/4294967296-.5;}
  // Normales pondérées par angle, y compris les parois concaves. Le sens
  // des faces vient de la topologie, non d'un test par rapport au centre.
  function mesh(piece,p,f,normales){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const k=t[j],a=sub(p[t[(j+1)%3]],p[k]),b=sub(p[t[(j+2)%3]],p[k]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let l=0;l<3;l++)n[k][l]+=face[l]*w;
      }
    }
    const smooth=normales||n.map(unit);
    for(const [a,b,c] of f){
      const face=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      // Aux plis concaves grossiers du LOD, conserver la composante
      // tangentielle mais empêcher la normale de passer derrière la face.
      const normal=k=>{const n=smooth[k],d=dot(n,face);return d>.08?n:unit(n.map((v,i)=>v+(.15-d)*face[i]));};
      piece.tri.push([p[a],p[b],p[c],normal(a),normal(b),normal(c)]);
    }
  }
  // Section annulaire fermée : en tournant de +x vers +z, le profil
  // remonte à l'extérieur puis redescend dans l'alésage. Aucun bouchon
  // ne vient masquer les ouvertures de la pièce.
  function ring(piece,n,profile,point,normal){
    const p=[],f=[],ns=[],m=profile.length;
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const t=i*TAU/n;p.push(point(t,profile[j]));if(normal)ns.push(normal(t,j));
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
      f.push([a,d,b],[d,c,b]);
    }
    mesh(piece,p,f,normal?ns:null);
  }
  function eye(piece,x,z,n,profile){
    const m=profile.length;
    // Normale de révolution exacte, indépendante des diagonales du maillage.
    const section=profile.map((q,j)=>{
      const a=profile[(j+m-1)%m],b=profile[(j+1)%m];
      const u=unit([q[1]-a[1],a[0]-q[0],0]),v=unit([b[1]-q[1],q[0]-b[0],0]);
      return unit([u[0]+v[0],u[1]+v[1],0]);
    });
    ring(piece,n,profile,(t,[r,y])=>[x+r*Math.cos(t),y,z+r*Math.sin(t)],
      (t,j)=>[section[j][0]*Math.cos(t),section[j][1],section[j][0]*Math.sin(t)]);
  }
  // Profil de révolution plein, du bas vers le haut, extrémités fermées.
  function turned(piece,x,z,n,profile,phase=0){
    const p=[],f=[],m=profile.length;
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const t=phase+i*TAU/n,[r,y]=profile[j];p.push([x+r*Math.cos(t),y,z+r*Math.sin(t)]);
    }
    const bottom=p.push([x,profile[0][1],z])-1,top=p.push([x,profile[m-1][1],z])-1;
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      for(let j=0;j<m-1;j++){const a=j*n+i,b=j*n+k,c=(j+1)*n+k,d=(j+1)*n+i;f.push([a,d,b],[d,c,b]);}
      f.push([bottom,i,k],[top,(m-1)*n+k,(m-1)*n+i]);
    }
    mesh(piece,p,f);
  }
  B.poste['bras-train']={
    placement:{recul:[0,0],pas:.55,souplesse:0,rayon:.24,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,v=variation(o.graine);
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-bras-train-'+nom,tri:[],mat,couleur,groupe:'bras-train'};pieces.push(p);return p;}
      const corps=piece('alliage-forge',1.125,[.27+v*.025,.30+v*.025,.33+v*.025]);
      // Bras monobloc creux, silhouette en léger S, largeur des joues
      // variable, arêtes rayonnées, section en goutte aplatie.
      const section=loin?[[1,0],[1,1],[0,1],[0,0]]:[[1,.13],[1,.74],[.97,.90],[.84,1],[.18,.97],[.04,.85],[0,.70],[0,.20],[.10,0],[.88,0]];
      ring(corps,loin?8:26,section,(t,[a,h])=>{
        const c=Math.cos(t),s=Math.sin(t),x=(.122+.050*a)*Math.sign(c)*Math.pow(Math.abs(c),.90);
        const axe=.012*c+(.006+v*.001)*(1-c*c);
        const w=.014+.010*c*c+a*(.019+.019*c*c+.003*c+.003*s);
        const z=axe+w*Math.sign(s)*Math.pow(Math.abs(s),.77);
        const ep=.026+.010*c*c+.002*s;
        return [x,.011+.002*c+(h*ep)+.0015*s,z];
      });
      const bagues=piece('paliers-aluminium',1.125,[.48,.51,.54]);
      const polymeres=piece('rotules-polymere',7.375,[.028,.034,.039]);
      const chemises=loin?null:piece('chemises-usinees',1.25,[.32,.35,.38]);
      for(const [x,z] of [[-.190,-.012],[.190,.012]]){
        // Portées annulaires : diamètre 70 mm. Le passage de l'axe reste libre.
        eye(bagues,x,z,loin?6:20,loin?[[.035,0],[.035,.049],[.0235,.049],[.0235,0]]:
          [[.031,0],[.035,.006],[.035,.043],[.031,.049],[.022,.049],[.021,.045],[.021,.004],[.022,0]]);
        eye(polymeres,x,z,loin?5:16,loin?[[.0205,.004],[.0205,.051],[.010,.051],[.010,.004]]:
          [[.0208,.003],[.0208,.048],[.019,.052],[.013,.052],[.0128,.001],[.019,.001]]);
        if(chemises)eye(chemises,x,z,16,[[.0127,0],[.0127,.054],[.0095,.054],[.0095,0]]);
      }
      // Graisseur à tête bombée et embase hexagonale, placé sur le bossage
      // côté droit de l'œillet arrière, hors de l'alésage et accessible.
      const gx=-.190,gz=-.012+.027;
      const zerk=piece('graisseur',1.25,[.54,.48,.35]);
      if(loin)turned(zerk,gx,gz,5,[[.0045,.046],[.0035,.065]],Math.PI/10);
      else{
        const hex=piece('embase-hexagonale',1.125,[.36,.34,.29]);
        turned(hex,gx,gz,6,[[.0046,.0455],[.0046,.053]],Math.PI/6);
        turned(zerk,gx,gz,12,[[.0032,.0525],[.0024,.056],[.0022,.058],[.0034,.0605],[.0034,.062],[.0019,.065]]);
        const bille=piece('clapet-graisseur',1.25,[.13,.14,.15]);
        turned(bille,gx,gz,6,[[.00095,.0649],[.00060,.0656]]);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
