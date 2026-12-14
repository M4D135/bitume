(function(B){'use strict';B.poste=B.poste||{};
  // Capot de monoplace : x avant, y haut, z droite. Coque mince en cinq
  // plages de laque, nez démontable et joint transversal. RGB linéaire.
  const NOM='capot-avant-a', PI=Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={rouge:[16,[.42,.022,.016]],creme:[16,[.72,.62,.50]],
    nez:[16,[.72,.62,.50]],joint:[7,[.027,.023,.020]],semelles:[7.25,[.056,.060,.068]],
    attaches:[1.125,[.25,.23,.20]],fentes:[7,[.034,.030,.026]]};
  // Le galbe longitudinal ne contient aucune rupture de pente. Le petit
  // rabattement terminal adoucit le nez, sans transformer le capot en cône.
  function profil(t){
    const fin=Math.max(0,(t-.90)/.10);
    return [.343-.218*t+.014*Math.sin(PI*t)-.030*fin*fin,
      .337-.254*t*t+.029*Math.sin(PI*t)-.022*fin*fin];
  }
  function point(t,a,interieur){
    const [w,h]=profil(t), c=Math.cos(a), s=Math.sin(a);
    return [1.1*t-.55,.004+h*s*(1+.12*c*c)-(interieur?.004:0),
      (w-(interieur?.004:0))*c];
  }
  function normale(t,a,interieur){
    const e=.00001, ta=Math.max(0,t-e),tb=Math.min(1,t+e);
    const dx=sub(point(tb,a,interieur),point(ta,a,interieur));
    const da=sub(point(t,a+e,interieur),point(t,a-e,interieur));
    return mul(unit(cross(dx,da)),interieur?-1:1);
  }
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d){face(p,a,b,c);face(p,a,c,d);}
  // Chaque plage est un volume fermé. Les normales analytiques restent
  // continues entre couleurs ; seuls les chants de la tôle sont francs.
  function peau(p,t0,t1,nx,angles,retrait=0){
    const m=angles.length-1, ext=[],int=[],ne=[],ni=[];
    for(let i=0;i<=nx;i++){
      const t=t0+(t1-t0)*i/nx;
      ext[i]=[];int[i]=[];ne[i]=[];ni[i]=[];
      for(let j=0;j<=m;j++){
        const a=angles[j], n=normale(t,a,false);
        ext[i][j]=sub(point(t,a,false),mul(n,retrait));
        int[i][j]=sub(point(t,a,true),mul(n,retrait));
        ne[i][j]=n;ni[i][j]=normale(t,a,true);
      }
    }
    for(let i=0;i<nx;i++)for(let j=0;j<m;j++){
      const a=ext[i][j],b=ext[i+1][j],c=ext[i+1][j+1],d=ext[i][j+1];
      const A=ne[i][j],B=ne[i+1][j],C=ne[i+1][j+1],D=ne[i][j+1];
      face(p,a,b,c,A,B,C);face(p,a,c,d,A,C,D);
      const e=int[i][j],f=int[i+1][j],g=int[i+1][j+1],h=int[i][j+1];
      const E=ni[i][j],F=ni[i+1][j],G=ni[i+1][j+1],H=ni[i][j+1];
      face(p,e,g,f,E,G,F);face(p,e,h,g,E,H,G);
    }
    for(let j=0;j<m;j++){
      quad(p,ext[0][j],ext[0][j+1],int[0][j+1],int[0][j]);
      quad(p,ext[nx][j+1],ext[nx][j],int[nx][j],int[nx][j+1]);
    }
    for(let i=0;i<nx;i++){
      quad(p,ext[i+1][0],ext[i][0],int[i][0],int[i+1][0]);
      quad(p,ext[i][m],ext[i+1][m],int[i+1][m],int[i][m]);
    }
  }
  // Extrémité de nez arrondie, fermée par une calotte peu profonde.
  function fermerNez(p,tour){
    const t=.988, bord=tour.map(a=>point(t,a,false));
    const n=tour.map(a=>normale(t,a,false));
    bord.push([1.1*t-.55,0,0]);n.push([0,-1,0]);
    const avant=[.55,.028,0],arriere=[1.1*t-.55-.002,.026,0];
    for(let i=0;i<bord.length;i++){
      const j=(i+1)%bord.length;
      face(p,avant,bord[j],bord[i],[1,0,0],n[j],n[i]);
      face(p,arriere,bord[i],bord[j]);
    }
  }
  const angles=(a,b,n)=>Array.from({length:n+1},(_,i)=>i===n?b:a+(b-a)*i/n);
  function repere(t,a,fin,nx,bande){
    // Ancrage sur le triangle réellement dessiné, pas sur la surface idéale :
    // en niveau 1 les attaches ne flottent pas au-dessus des facettes.
    const i=Math.min(nx-1,Math.floor(t/fin*nx)), x0=fin*i/nx,x1=fin*(i+1)/nx;
    let j=0;while(j<bande.length-2&&a>bande[j+1])j++;
    const a0=bande[j],a1=bande[j+1],u=(t-x0)/(x1-x0),v=(a-a0)/(a1-a0);
    const A=point(x0,a0,false),C=point(x1,a1,false);
    const o=u>=v?add(mul(A,1-u),add(mul(point(x1,a0,false),u-v),mul(C,v))):
      add(mul(A,1-v),add(mul(C,u),mul(point(x0,a1,false),v-u)));
    const n=normale(t,a,false);
    const U=unit(sub([1,0,0],mul(n,n[0]))),V=cross(n,U);
    return (x,y,z)=>add(o,add(mul(U,x),add(mul(V,y),mul(n,z))));
  }
  // Petites rondelles embouties : anneau sombre, tête métallique biseautée.
  // Les normales de révolution lissent les flancs et le chanfrein.
  function disque(p,tr,rings,n){
    const pts=rings.map(([r,h])=>Array.from({length:n},(_,i)=>{
      const a=2*PI*i/n;return tr(r*Math.cos(a),r*Math.sin(a),h);
    }));
    const ns=rings.map(([r,h],k)=>{
      const a=rings[Math.max(0,k-1)],b=rings[Math.min(rings.length-1,k+1)];
      const nr=b[1]-a[1],nz=a[0]-b[0];
      const o=tr(0,0,0);
      return Array.from({length:n},(_,i)=>{
        const t=2*PI*i/n;return unit(sub(tr(nr*Math.cos(t),nr*Math.sin(t),nz),o));
      });
    });
    for(let k=0;k<pts.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      face(p,pts[k][i],pts[k][j],pts[k+1][j],ns[k][i],ns[k][j],ns[k+1][j]);
      face(p,pts[k][i],pts[k+1][j],pts[k+1][i],ns[k][i],ns[k+1][j],ns[k+1][i]);
    }
    const k=pts.length-1;
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      face(p,tr(0,0,rings[0][1]),pts[0][j],pts[0][i]);
      face(p,tr(0,0,rings[k][1]),pts[k][i],pts[k][j]);
    }
  }
  function fente(p,tr,angle){
    const c=Math.cos(angle),s=Math.sin(angle);
    const q=(x,y,z)=>tr(c*x-s*y,s*x+c*y,z);
    const a=q(-.0058,-.00075,.0019),b=q(.0058,-.00075,.0019),
      d=q(-.0058,.00075,.0019),e=q(.0058,.00075,.0019);
    const A=q(-.0058,-.00075,.0021),B=q(.0058,-.00075,.0021),
      D=q(-.0058,.00075,.0021),E=q(.0058,.00075,.0021);
    quad(p,A,B,E,D);quad(p,d,e,b,a);quad(p,a,b,B,A);
    quad(p,b,e,E,B);quad(p,e,d,D,E);quad(p,d,a,A,D);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.1,souplesse:0,rayon:.66,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const pieces=[],parNom=Object.create(null);
      const piece=nom=>parNom[nom]||(pieces.push(parNom[nom]={nom:'poste-'+NOM+'-'+nom,
        tri:[],mat:palette[nom][0],couleur:palette[nom][1].slice(),groupe:NOM}),parNom[nom]);
      const limites=[0,.54,.91,PI-.91,PI-.54,PI],
        subdivisions=loin?[1,1,4,1,1]:[4,3,12,3,4];
      const bandes=subdivisions.map((n,i)=>angles(limites[i],limites[i+1],n));
      const tour=bandes.flatMap((b,i)=>i?b.slice(1):b);
      const jonction=.685,demi=.0012;
      for(let i=0;i<5;i++)peau(piece(i%2?'creme':'rouge'),0,jonction-demi,loin?4:22,bandes[i]);
      peau(piece('creme'),jonction+demi,.988,loin?3:10,tour);
      fermerNez(piece('nez'),tour);
      peau(piece('joint'),jonction-demi,jonction+demi,1,tour,.0012);
      // Quatre attaches quart de tour ; deux au pied du capot, deux plus en avant.
      // Une graine n'altère que l'orientation des fentes, pas les ancrages.
      let g=0x9e3779b9;
      if(typeof o.graine==='number'&&Number.isFinite(o.graine))g=o.graine>>>0;
      else if(typeof o.graine==='string')for(let i=0;i<o.graine.length;i++)g=Math.imul(g^o.graine.charCodeAt(i),16777619)>>>0;
      for(const t of [.12,.51])for(const a of [1.12,PI-1.12]){
        const tr=repere(t,a,jonction-demi,loin?4:22,bandes[2]);
        disque(piece('semelles'),tr,[[.0125,loin?-.003:-.0012],[.0125,.0006]],loin?6:12);
        disque(piece('attaches'),tr,loin?[[.0108,.0005],[.0095,.002]]:
          [[.0108,.0004],[.0108,.001],[.0095,.002]],loin?8:16);
        g=(Math.imul(g,1664525)+1013904223)>>>0;
        fente(piece('fentes'),tr,(g/4294967296-.5)*.8);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
