(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, nom='combo-streak';
  const chiffres=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
  const borne=(v,a,b,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(a,Math.min(b,v)):d;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function maille(p,pts,faces){
    const ns=faces.map(f=>unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]))));
    const adj=pts.map(()=>[]);
    faces.forEach((f,i)=>f.forEach(j=>adj[j].push(i)));
    faces.forEach((f,i)=>{
      const lisses=f.map(j=>{
        // Les plages frontales restent planes, les biseaux et flancs sont lissés.
        if(Math.abs(ns[i][0])>.999999)return ns[i].slice();
        const n=[0,0,0];
        for(const k of adj[j])if(dot(ns[i],ns[k])>.30)for(let a=0;a<3;a++)n[a]+=ns[k][a];
        return unit(n);
      });
      p.tri.push([...f.map(j=>pts[j]),...lisses]);
    });
  }
  // Profils orientés dans le plan (y,z), avec x positif vers le spectateur.
  function bande(f,a,b,n){for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a+i,a+j,b+j],[a+i,b+j,b+i]);}}
  function prisme(p,profil,couches){
    const n=profil.length,pts=[],f=[];
    for(const [x,s,cy,cz] of couches)for(const [y,z] of profil)pts.push([x,cy+y*s,cz+z*s]);
    for(let i=1;i<couches.length;i++)bande(f,(i-1)*n,i*n,n);
    const k=(couches.length-1)*n;
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[k,k+i,k+i+1]);
    maille(p,pts,f);
  }
  function rectangle(hy,hz,r,n){
    if(!n)return [[hy,hz],[-hy,hz],[-hy,-hz],[hy,-hz]];
    const pts=[];
    for(let k=0;k<4;k++)for(let i=0;i<=n;i++){
      const a=k*Math.PI/2+i*Math.PI/(2*n);
      const cy=k===0||k===3?hy-r:-hy+r,cz=k<2?hz-r:-hz+r;
      pts.push([cy+r*Math.cos(a),cz+r*Math.sin(a)]);
    }
    return pts;
  }
  function etoile(p,y,z,r,loin){
    const contour=Array.from({length:10},(_,i)=>{const a=i*TAU/10,s=i%2?r*.46:r;return [s*Math.cos(a),s*Math.sin(a)];});
    const pts=[],f=[];
    // Le LOD conserve cinq pointes fermées ; de près, véritable filet ajouré.
    if(loin){
      for(const [a,b] of contour)pts.push([.009,y+a,z+b]);
      pts.push([.0098,y,z],[.0079,y,z]);
      for(let i=0;i<10;i++){const j=(i+1)%10;f.push([10,i,j],[11,j,i]);}
    }else{
      const couches=[[.0079,1],[.0094,1],[.0101,.92],[.0101,.71],[.0094,.64],[.0079,.64]];
      for(const [x,s] of couches)for(const [a,b] of contour)pts.push([x,y+s*a,z+s*b]);
      for(let i=0;i<couches.length;i++)bande(f,i*10,((i+1)%couches.length)*10,10);
    }
    maille(p,pts,f);
  }
  // Tambour à axe z, méplat frontal pour la gravure. Profil (x,y) CCW.
  function tambour(p,loin){
    const prof=[],n=loin?6:20;
    const cy=.018,rx=.013,ry=.016;
    for(let i=0;i<=n;i++){
      const a=.91+i*(TAU-1.82)/n;
      prof.push([-.002+rx*Math.cos(a),cy+ry*Math.sin(a)]);
    }
    // Les extrémités du méplat sont prolongées pour porter le chiffre de 25 mm.
    const pts=[],f=[],m=prof.length;
    for(const z of [-.0092,.0092])for(const [x,y] of prof)pts.push([x,y,z]);
    bande(f,0,m,m);
    for(let i=1;i<m-1;i++)f.push([0,i+1,i],[m,m+i,m+i+1]);
    maille(p,pts,f);
  }
  function desature(rgb,t){const g=dot(rgb,[.2126,.7152,.0722]);return rgb.map(c=>c+(g-c)*t);}
  B.poste[nom]={
    placement:{recul:[0,0],pas:.055,souplesse:0,rayon:.034,raccord:0},
    // combo : dernier chiffre (0-9), etoiles : 3 à 5 ; decay : 0 vif, 1 gris.
    // État fourni par l'appelant, sans horloge ni état global.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const combo=Math.floor(borne(o.combo,0,Number.MAX_SAFE_INTEGER,8))%10;
      const nb=Math.round(borne(o.etoiles,3,5,5)),decay=borne(o.decay,0,1,0);
      const pieces=[];
      function piece(id,mat,couleur){const p={nom:'poste-'+nom+'-'+id,tri:[],mat,couleur,groupe:nom};pieces.push(p);return p;}
      // Boîtier graphite et lèvre bronze satinée, géométrie non texturée.
      const coque=piece('coque',7.375,[.039,.030,.024]);
      const ext=rectangle(.022,.025,.004,loin?0:4),int=rectangle(.0165,.0104,.002,loin?0:4);
      prisme(coque,ext,[[-.016,1,.022,0],[-.0131,1,.022,0]]);
      const pts=[],f=[],m=ext.length;
      const couches=loin?[[ext,-.013,1,.022],[ext,.008,1,.022],[int,.008,1,.018],[int,-.013,1,.018]]:
        [[ext,-.013,1,.022],[ext,.0055,1,.022],[ext,.008,.94,.022],[int,.008,1,.018],[int,.006,.96,.018],[int,-.013,.96,.018]];
      for(const [profil,x,s,y] of couches)for(const [a,b] of profil)pts.push([x,y+s*a,s*b]);
      for(let i=0;i<couches.length;i++)bande(f,i*m,((i+1)%couches.length)*m,m);
      maille(coque,pts,f);
      const jonc=piece('jonc',1.125,[.32,.19,.085]);
      if(!loin){
        const contour=rectangle(.0207,.0236,.0038,4),m=contour.length,pts=[],f=[];
        for(const [x,s] of [[.007,1],[.00835,1],[.00835,.965],[.007,.965]])for(const [y,z] of contour)pts.push([x,.022+y*s,z*s]);
        for(let i=0;i<4;i++)bande(f,i*m,((i+1)%4)*m,m);
        maille(jonc,pts,f);
      }
      // Lèvre métallique très fine au bord du logement du tambour.
      const bord=rectangle(.01675,.01065,.0021,loin?0:3),vide=rectangle(.01635,.01025,.0018,loin?0:3);
      const levre=[],faces=[],n=bord.length;
      for(const [profil,x] of [[bord,.0078],[bord,.0085],[vide,.0085],[vide,.0078]])
        for(const [y,z] of profil)levre.push([x,.018+y,z]);
      for(let i=0;i<4;i++)bande(faces,i*n,((i+1)%4)*n,n);
      maille(jonc,levre,faces);
      tambour(piece('tambour',7,[.017,.014,.012]),loin);
      const digit=piece('chiffre',17,desature([.95,.68,.37],decay));
      const cx=.018, x=.0059;
      const formes={a:[.011,0,.0015,.0044],g:[0,0,.00135,.0044],d:[-.011,0,.0015,.0044],
        b:[.00645,.006,.00605,.00125],c:[-.00645,.006,.00605,.00125],
        f:[.00645,-.006,.00605,.00125],e:[-.00645,-.006,.00605,.00125]};
      for(const s of chiffres[combo]){
        const [y,z,hy,hz]=formes[s];
        const pr=rectangle(hy,hz,Math.min(hy,hz)*.38,loin?0:1);
        prisme(digit,pr,[[x,1,cx+y,z],[x+.0012,1,cx+y,z],...(!loin?[[x+.00165,.82,cx+y,z]]:[])]);
      }
      const stars=piece('etoiles',17,desature([1,.39,.035],decay));
      for(let i=0;i<nb;i++){
        const a=(-68+136*i/(nb-1))*Math.PI/180;
        etoile(stars,.018+.0206*Math.cos(a),.0206*Math.sin(a),.0032,loin);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
