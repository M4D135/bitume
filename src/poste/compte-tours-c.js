(function(B){'use strict';B.poste=B.poste||{};
  // Compteur mécanique : axe x, face de lecture vers le pilote (-x).
  // Profil axial en millimètres, conversion unique vers les mètres ; y=0 au pied.
  const NOM='compte-tours-c', TAU=2*Math.PI;
  const unit=v=>{const h=Math.hypot(...v);return v.map(x=>x/h);};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const p=(d,u,v)=>[-d*.001,(55+u)*.001,v*.001];
  const polar=(d,r,a)=>p(d,r*Math.cos(a),r*Math.sin(a));
  const normal=(d,r,a)=>unit([r,d*Math.cos(a),d*Math.sin(a)]);
  // Profil parcouru de la face arrière vers l'extérieur puis la face visible.
  // Normales analytiques de révolution ; les pôles ont leur normale axiale.
  function tour(piece,profil,n,ferme=false){
    const m=profil.length, pts=[], ns=[];
    for(let j=0;j<m;j++){
      const [d,r]=profil[j], pre=profil[j?j-1:ferme?m-1:j], sui=profil[j+1<m?j+1:ferme?0:j];
      const a=unit([d-pre[0],r-pre[1]].some(Boolean)?[d-pre[0],r-pre[1]]:[sui[0]-d,sui[1]-r]);
      const b=unit([sui[0]-d,sui[1]-r].some(Boolean)?[sui[0]-d,sui[1]-r]:[d-pre[0],r-pre[1]]);
      const tang=unit([a[0]+b[0],a[1]+b[1]]);
      pts[j]=[];ns[j]=[];
      for(let i=0;i<n;i++){
        const t=i*TAU/n;
        pts[j].push(r===0?p(d,0,0):polar(d,r,t));
        ns[j].push(r===0?[j===0?1:-1,0,0]:normal(tang[0],tang[1],t));
      }
    }
    for(let j=0;j<m-(ferme?0:1);j++){
      const k=(j+1)%m;
      for(let i=0;i<n;i++){
        const l=(i+1)%n;
        const emit=(a,b,c)=>piece.tri.push([pts[a[0]][a[1]],pts[b[0]][b[1]],pts[c[0]][c[1]],ns[a[0]][a[1]],ns[b[0]][b[1]],ns[c[0]][c[1]]]);
        if(profil[k][1]!==0)emit([j,i],[k,i],[k,l]);
        if(profil[j][1]!==0)emit([j,i],[k,l],[j,l]);
      }
    }
  }
  // Petits solides convexes : normales moyennées par angle, volumes fermés.
  function solide(piece,pts,faces){
    const c=pts.reduce((s,v)=>s.map((x,i)=>x+v[i]/pts.length),[0,0,0]);
    const nn=pts.map(()=>[0,0,0]);
    for(const f of faces){
      let q=cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]));
      if(dot(q,sub(pts[f[0]],c))<0){[f[1],f[2]]=[f[2],f[1]];q=q.map(x=>-x);}
      q=unit(q);
      for(let j=0;j<3;j++){
        const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);
        const a=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        nn[i]=nn[i].map((x,k)=>x+q[k]*a);
      }
    }
    const normals=nn.map(unit);
    for(const f of faces)piece.tri.push([...f.map(i=>pts[i]),...f.map(i=>normals[i])]);
  }
  function prisme(piece,contour,a,bas,haut,biseau){
    const n=contour.length,pts=[],faces=[];
    const centre=contour.reduce((s,v)=>[s[0]+v[0]/n,s[1]+v[1]/n],[0,0]);
    const rings=biseau?[[bas,1],[haut-biseau,1],[haut,.78]]:[[bas,1],[haut,.84]];
    for(const [d,f] of rings)for(const [r,t] of contour){
      const u=centre[0]+(r-centre[0])*f,v=centre[1]+(t-centre[1])*f;
      pts.push(p(d,u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a)));
    }
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,A=k*n+i,B=k*n+j,C=(k+1)*n+i,D=(k+1)*n+j;
      faces.push([A,B,D],[A,D,C]);
    }
    for(let i=1;i<n-1;i++)faces.push([0,i+1,i],[(rings.length-1)*n,(rings.length-1)*n+i,(rings.length-1)*n+i+1]);
    solide(piece,pts,faces);
  }
  function graduation(piece,a,longueur,largeur,loin){
    const r=48.2,l=r-longueur,w=largeur/2;
    if(loin){
      // Une petite pyramide aplatie conserve les 50 repères, en six triangles.
      const pts=[[l,-w],[r,-w],[r,w],[l,w]].map(([u,v])=>p(1.05,u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a)));
      pts.push(p(1.53,(l+r)/2*Math.cos(a),(l+r)/2*Math.sin(a)));
      solide(piece,pts,[[0,1,2],[0,2,3],[0,4,1],[1,4,2],[2,4,3],[3,4,0]]);
    }else{
      const b=.17;
      const contour=largeur>.9?[[l,-w+b],[l+b,-w],[r-b,-w],[r,-w+b],[r,w-b],[r-b,w],[l+b,w],[l,w-b]]:[[l,-w],[r,-w],[r,w],[l,w]];
      prisme(piece,contour,a,1.05,1.65,.16);
    }
  }
  function graineAngle(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.055,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const piece=(nom,mat,couleur)=>{const q={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(q);return q;};
      const boitier=piece('boitier',7.375,[.018,.019,.020]);
      tour(boitier,loin?[[-26,0],[-26,49],[-23,52],[0,52],[0,0]]:[[-26,0],[-26,47],[-25.7,49],[-24,50.8],[-22,52],[-2,52],[-1,51.4],[-1,0]],loin?12:32);
      const lunette=piece('lunette',1.25,[.58,.55,.49]);
      tour(lunette,loin?[[-3,52.1],[0,55],[4,54.5],[5.4,52.8],[3,51.7]]:[[-3.4,52.1],[-3.4,53.7],[-2.8,54.5],[-1.3,55],[1.5,55],[3.2,54.8],[4.5,54.1],[5.3,53.2],[5.3,52.8],[3.1,51.7]],loin?12:48,true);
      const joint=piece('joint',7.25,[.025,.023,.020]);
      tour(joint,loin?[[0,50.5],[0,52.4],[2.8,51.8]]:[[-.2,50.5],[-.2,52.4],[2.5,52.4],[2.8,50.5]],loin?8:32,true);
      const fond=piece('fond',7,[.014,.012,.010]);
      tour(fond,loin?[[-1.1,0],[-1.1,51],[1.15,51],[1.15,0]]:[[-1.1,0],[-1.1,50.5],[-.7,51.2],[.7,51.2],[1.15,50.7],[1.15,0]],loin?12:32);
      const grands=piece('graduations-majeures',18.125,[.62,.49,.33]);
      const petits=piece('graduations-fines',18.125,[.40,.32,.23]);
      for(let i=0;i<50;i++){
        const grand=i%5===0||i===49;
        graduation(grand?grands:petits,(-137+274*i/49)*Math.PI/180,grand?5.3:i%5===2?3.5:2.8,grand?.95:.58,loin);
      }
      const aiguille=piece('aiguille',17,[.74,.09,.014]);
      const g=graineAngle(o.graine), a=(-129+((g^g>>>16)>>>0)%7*.65)*Math.PI/180;
      prisme(aiguille,[[-16,-1.1],[-14,-1.45],[0,-1.45],[40.4,-.23],[41.6,0],[40.4,.23],[0,1.45],[-14,1.45],[-16,1.1]],a,2.1,loin?3.4:3.8,loin?0:.35);
      const moyeu=piece('moyeu',7,[.035,.030,.025]);
      tour(moyeu,loin?[[1.6,0],[1.6,4.6],[4.5,4],[4.5,0]]:[[1.6,0],[1.6,4.1],[2.1,4.6],[3.8,4.6],[4.45,4.1],[4.8,3.3],[4.65,0]],loin?8:24);
      // Verre séparé, lentille mince bombée de 2 mm. Le moteur voiture utilise
      // fx/alpha pour ses surfaces vitrées ; mêmes attributs facultatifs ici.
      const verre=piece('verre',1.25,[.83,.88,.90]);verre.fx=true;verre.alpha=.12;
      tour(verre,loin?[[5.0,0],[3.3,51.9],[4.1,51.9],[5.8,0]]:[[5.0,0],[4.82,19],[4.42,34],[3.85,44],[3.3,51.9],[4.1,51.9],[4.65,44],[5.22,34],[5.62,19],[5.8,0]],loin?12:32);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
