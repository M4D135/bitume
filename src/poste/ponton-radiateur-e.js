(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='ponton-radiateur-e', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  // Profil : x avant, y haut, z droite. Chaque section est un rectangle
  // arrondi, avec un sommet légèrement plus étroit que le soubassement.
  // Le contour extérieur rejoint le conduit intérieur aux deux lèvres.
  const dehors=[
    [.550,.170,.111,.190], [.545,.170,.124,.204], [.529,.168,.135,.215],
    [.470,.167,.147,.225], [.350,.165,.161,.232], [.285,.165,.165,.234],
    [.055,.165,.165,.234], [-.155,.162,.154,.219], [-.260,.155,.137,.194],
    [-.390,.140,.113,.163], [-.510,.125,.090,.139], [-.545,.120,.080,.126],
    [-.550,.120,.071,.117]
  ];
  const dedans=[
    [-.542,.120,.062,.105], [-.510,.125,.066,.108], [-.370,.142,.085,.134],
    [-.125,.160,.116,.167], [.310,.166,.112,.166], [.470,.170,.091,.156],
    [.542,.170,.098,.175]
  ];
  const palette={rouge:[16,[.42,.022,.016]], creme:[16,[.72,.62,.50]],
    conduit:[7.125,[.025,.027,.030]], levre:[17,[.19,.014,.011]],
    cadre:[1.125,[.20,.19,.18]], faisceau:[7,[.036,.040,.043]],
    ailettes:[1.125,[.16,.17,.18]], ailettesombre:[1.125,[.105,.115,.120]],
    tubes:[1.125,[.13,.14,.15]], fixations:[1.25,[.43,.42,.40]]};
  const pow=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v)<1e-12?0:Math.abs(v),e);
  function anneau([x,cy,ry,rz],j,n){
    const t=j*TAU/n, s=pow(Math.sin(t),.67), c=pow(Math.cos(t),.67);
    // Retrait de la queue vers le châssis et épaules de carrosserie.
    const queue=Math.max(0,(-x-.05)/.50), decalage=-.045*queue*queue;
    const biais=x===.285?.043*s:x===-.260?.029*s:0;
    return [x+biais,cy+ry*s,decalage+rz*c*(1-.105*s)];
  }
  // Maillage partagé entre peintures : normales calculées avant séparation,
  // aucune marche ni surface superposée à la frontière rouge/crème.
  function coque(piece,loin){
    const n=loin?12:32;
    const ext=loin?[0,2,5,8,11,12]:dehors.map((_,i)=>i);
    const inn=loin?[0,3,6]:dedans.map((_,i)=>i);
    const r=ext.map(i=>dehors[i]).concat(inn.map(i=>dedans[i]));
    const p=r.flatMap(a=>Array.from({length:n},(_,j)=>anneau(a,j,n)));
    const faces=[], ns=p.map(()=>[0,0,0]);
    function face(a,b,c,mat){
      const f=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      for(const [i,j,k] of [[a,b,c],[b,c,a],[c,a,b]]){
        const u=sub(p[j],p[i]),v=sub(p[k],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let l=0;l<3;l++)ns[i][l]+=f[l]*angle;
      }
      faces.push([a,b,c,mat,f]);
    }
    for(let i=0;i<r.length;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,k=(i+1)%r.length,c=k*n+(j+1)%n,d=k*n+j;
      let mat='conduit';
      if(i<ext.length-1){
        const x=(r[i][0]+r[i+1][0])*.5;
        mat=x<=.285&&x>=-.26?'creme':'rouge';
      }else if(i===ext.length-1||i===r.length-1)mat='levre';
      face(a,b,c,mat);face(a,c,d,mat);
    }
    const normals=ns.map(unit);
    for(const [a,b,c,mat,f] of faces){
      const nrm=i=>dot(normals[i],f)>1e-6?normals[i]:f;
      piece(mat).tri.push([p[a],p[b],p[c],nrm(a),nrm(b),nrm(c)]);
    }
  }
  // Boîte fermée, normales franches aux arêtes usinées. Le faisceau est
  // incliné vers l'arrière en haut ; les bords métalliques restent visibles.
  function boite(piece,x,y,z,dx,dy,dz,pente=.31){
    const p=[];
    for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1])
      p.push([x+a*dx*.5-pente*(y+b*dy*.5-.166),y+b*dy*.5,z+c*dz*.5]);
    for(const q of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]){
      const [a,b,c,d]=q.map(i=>p[i]), n=unit(cross(sub(b,a),sub(c,a)));
      piece.tri.push([a,b,c,n,n,n],[a,c,d,n,n,n]);
    }
  }
  // Têtes de fixation à épaulement, affleurantes sur la peau laquée.
  function fixation(piece,i,j){
    const n=32,p=anneau(dehors[i],j,n);
    const u=unit(sub(anneau(dehors[i],j+1,n),anneau(dehors[i],j-1,n)));
    const normale=unit(cross(u,sub(anneau(dehors[i+1],j,n),anneau(dehors[i-1],j,n))));
    const v=cross(normale,u), points=[];
    for(const [rayon,h] of [[.0046,-.0012],[.0046,.0005],[.0036,.0014]])for(let k=0;k<8;k++){
      const a=k*TAU/8;points.push(p.map((q,l)=>q+rayon*(u[l]*Math.cos(a)+v[l]*Math.sin(a))+h*normale[l]));
    }
    function face(a,b,c){const f=unit(cross(sub(b,a),sub(c,a)));piece.tri.push([a,b,c,f,f,f]);}
    for(let k=0;k<8;k++){
      const l=(k+1)%8;
      for(let r=0;r<2;r++){const a=r*8+k,b=r*8+l,c=b+8,d=a+8;face(points[a],points[b],points[c]);face(points[a],points[c],points[d]);}
    }
    for(let k=1;k<7;k++){face(points[0],points[k+1],points[k]);face(points[16],points[16+k],points[17+k]);}
  }
  function hash(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.15,souplesse:0,rayon:.61,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const pieces=[], index=Object.create(null);
      const piece=nom=>{
        if(!index[nom]){const [mat,couleur]=palette[nom];
          index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[nom]);}
        return index[nom];
      };
      coque(piece,loin);
      // Bloc de 33 cm de large, 18 cm de haut, à 21 cm de la prise d'air.
      // Les fines bandes sont de vraies lames, non une texture ou un aplat.
      const x=.335,y=.166,w=.326,h=.178;
      boite(piece('faisceau'),x-.041,y,0,.009,h-.014,w-.017);
      for(const s of [-1,1]){
        boite(piece('cadre'),x-.020,y+s*(h*.5-.004),0,.052,.008,w);
        boite(piece('cadre'),x-.020,y,s*(w*.5-.005),.052,h-.018,.010);
      }
      const n=loin?8:38, pas=(w-.026)/n, phase=hash(o.graine);
      for(let j=0;j<n;j++){
        const z=(j+.5-n*.5)*pas;
        const sombre=((j*7+(phase%11))%11)<4;
        boite(piece(sombre?'ailettesombre':'ailettes'),x-.016,y,z,.035,h-.020,loin?.0038:.0018);
      }
      if(!loin){
        for(let j=0;j<7;j++)boite(piece('tubes'),x+.003,y+(j-3)*.0205,0,.008,.0038,w-.024);
        for(const i of [4,7])for(const j of [5,11])fixation(piece('fixations'),i,j);
        for(const z of [-.137,.137])for(const yy of [.103,.229])
          boite(piece('fixations'),x+.011,yy,z,.004,.009,.009);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
