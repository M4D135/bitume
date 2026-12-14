(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='jante-filetee', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 180;
    let h=2166136261;
    for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function random(g){
    let s=g;
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Profil fermé (rayon, z), extérieur parcouru vers +z, intérieur vers -z.
  // L'axe de roue est z, le centre est à y=.25. Les normales de révolution
  // sont analytiques; les plis francs ne moyennent pas deux faces opposées.
  function tour(piece,profil,n,seuil=.55){
    const m=profil.length, p=[], ns=[];
    for(let i=0;i<m;i++){
      const [r,z]=profil[i], [r2,z2]=profil[(i+1)%m];
      ns.push(unit([z2-z,r-r2]));
      p.push(Array.from({length:n},(_,k)=>{const a=TAU*k/n;return [r*Math.cos(a),.25+r*Math.sin(a),z];}));
    }
    function normale(i,k,j){
      const a=TAU*k/n, u=ns[i],v=ns[j], w=dot(u,v)>seuil?unit(add(u,v)):u;
      return [w[0]*Math.cos(a),w[0]*Math.sin(a),w[1]];
    }
    for(let i=0;i<m;i++)for(let k=0;k<n;k++){
      const l=(k+1)%n,j=(i+1)%m,h=(i+m-1)%m;
      const A=p[i][k],C=p[j][l],D=p[j][k],E=p[i][l];
      const na=normale(i,k,h),ne=normale(i,l,h),nc=normale(i,l,j),nd=normale(i,k,j);
      piece.tri.push([A,E,C,na,ne,nc],[A,C,D,na,nc,nd]);
    }
  }
  // Rayon en coin trapézoïdal, quatre sections chanfreinées au niveau 0.
  // Les cinq rayons sont des volumes fermés qui pénètrent le bol et le fût.
  function rayon(piece,a,loin){
    const c=Math.cos(a),s=Math.sin(a), p=[],faces=[];
    const contour=[[.065,-.022],[.228,-.038],[.228,.038],[.065,.022]];
    const sections=loin?[[.100,1],[.134,1]]:[[.100,.84],[.104,1],[.130,1],[.134,.84]];
    for(const [z,e] of sections)for(const [r,t] of contour){
      const R=.1465+(r-.1465)*(e===1?1:.985),T=t*e;
      p.push([R*c-T*s,.25+R*s+T*c,z]);
    }
    faces.push([0,2,1],[0,3,2]);
    const end=p.length-4;faces.push([end,end+1,end+2],[end,end+2,end+3]);
    for(let i=0;i<sections.length-1;i++)for(let k=0;k<4;k++){
      const j=(k+1)%4,u=4*i;faces.push([u+k,u+j,u+j+4],[u+k,u+j+4,u+k+4]);
    }
    const centre=p.reduce(add,[0,0,0]).map(v=>v/p.length), normals=p.map(()=>[]);
    for(const f of faces){
      let n=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
      if(dot(n,sub(p[f[0]],centre))<0){[f[1],f[2]]=[f[2],f[1]];n=n.map(v=>-v);}
      f.n=n;
      for(let j=0;j<3;j++){
        const k=f[j],u=sub(p[f[(j+1)%3]],p[k]),v=sub(p[f[(j+2)%3]],p[k]);
        normals[k].push([n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);
      }
    }
    for(const f of faces){
      const ns=f.map(k=>unit(normals[k].filter(([n])=>dot(n,f.n)>.55).reduce((a,[n,w])=>add(a,n.map(v=>v*w)),[0,0,0])));
      piece.tri.push([...f.map(k=>p[k]),...ns]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[.4,1.2],pas:.65,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=random(seed(o.graine));
      const teinte=.92+.16*r(), jeu=.00025*(r()-.5), pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const fut=piece('fut',17,[.105*teinte,.112*teinte,.121*teinte]);
      const brut=piece('metal-use',1.125,[.34*teinte,.325*teinte,.305*teinte]);
      const bol=piece('bol',1.125,[.20,.21,.22]);
      const branches=piece('rayons',17,[.128*teinte,.136*teinte,.145*teinte]);
      // Largeur 300 mm choisie pour l'arrière; rebords de 500 mm et gorge
      // centrale pour le montage du pneu. Aucun disque de frein ou pneumatique.
      const corps=loin?[[.245,-.150],[.25,-.144],[.25,.144],[.245,.150],[.226,.145],[.226,-.145]]:
        [[.245,-.150],[.25,-.146],[.25,-.137],[.237,-.129],[.231,-.110],[.231,.110],[.237,.129],[.25,.137],[.25,.146],[.245,.150],[.228,.145],[.226,.100],[.226,-.100],[.228,-.145]];
      tour(fut,corps,loin?12:40);
      // Chemise intérieure fermée : son dos est noyé dans le fût, sans
      // surface coplanaire visible. Quatre sillons d'usinage/usure circulaires.
      const usure=loin?[[.228,-.105],[.228,.105],[.224+jeu,.105],[.224+jeu,-.105]]:
        [[.228,-.105],[.228,.105],[.225,.105],[.224,.097],[.224,.070+jeu],[.2248,.069+jeu],[.224,.068+jeu],
         [.224,.022-jeu],[.2248,.021-jeu],[.224,.020-jeu],[.224,-.029+jeu],[.2248,-.030+jeu],[.224,-.031+jeu],
         [.224,-.077-jeu],[.2248,-.078-jeu],[.224,-.079-jeu],[.225,-.105]];
      tour(brut,usure,loin?12:40,.92);
      tour(bol,loin?[[.077,.096],[.077,.136],[.032,.136],[.032,.096]]:
        [[.075,.096],[.077,.099],[.077,.133],[.075,.136],[.032,.136],[.032,.096]],loin?6:15);
      for(let k=0;k<5;k++)rayon(branches,TAU*k/5,loin);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
