(function(B){'use strict';B.poste=B.poste||{};
  // Manomètre 70 mm. Face tournée vers le conducteur (-x), axe à y=35 mm.
  // Les deux échelles sont réellement espacées en bar et psi, sans glyphes.
  const TAU=2*Math.PI, nom='manometre-essence';
  const palette={
    corps:[7,[.027,.029,.031]], lunette:[1.125,[.068,.064,.059]],
    joint:[7.25,[.012,.013,.014]], fond:[7.375,[.026,.028,.031]],
    grainClair:[7.375,[.035,.037,.040]], grainSombre:[7.375,[.019,.021,.024]],
    bar:[18.125,[.78,.79,.76]], subdivisions:[18.125,[.55,.57,.55]],
    psi:[18.125,[.48,.53,.55]], aiguille:[17,[.91,.92,.89]],
    moyeu:[1.25,[.18,.19,.20]], capot:[7,[.044,.047,.05]],
    vitre:[17,[.075,.086,.090]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const pt=(u,v,d)=>[-d,.035+v,u];
  const pol=(r,a,d)=>pt(r*Math.cos(a),r*Math.sin(a),d);
  const vec=(a,n)=>[-n[1],n[0]*Math.sin(a),n[0]*Math.cos(a)];
  const angle=bar=>Math.PI*1.25-bar/7*Math.PI*1.5;
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 244;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Profil dans le plan (rayon, profondeur), sens antihoraire. Les plis
  // francs restent francs, les chanfreins et la circonférence sont lissés.
  function tour(piece,p,n,ferme=false){
    const m=p.length, k=ferme?m:m-1;
    const points=p.map(([r,d])=>r===0?[pt(0,0,d)]:Array.from({length:n},(_,i)=>pol(r,i*TAU/n,d)));
    const normales=Array.from({length:k},(_,i)=>{const a=p[i],b=p[(i+1)%m];return unit([b[1]-a[1],a[0]-b[0]]);});
    const normale=(i,j,cote)=>{
      const a=normales[i],voisin=cote===0?i-1:i+1;
      if(!ferme&&(voisin<0||voisin>=k))return a;
      const b=normales[(voisin+k)%k];
      return dot(a,b)>.30?unit([a[0]+b[0],a[1]+b[1]]):a;
    };
    for(let i=0;i<k;i++){
      const j=(i+1)%m, ra=p[i][0],rb=p[j][0], na=normale(i,j,0),nb=normale(i,j,1);
      for(let t=0;t<n;t++){
        const u=(t+1)%n, a=t*TAU/n,b=u*TAU/n;
        const A=points[i][ra?t:0],B=points[i][ra?u:0],C=points[j][rb?u:0],D=points[j][rb?t:0];
        const N=ra?vec(a,na):[Math.sign(-normales[i][1]),0,0];
        const M=ra?vec(b,na):N;
        const O=rb?vec(b,nb):[Math.sign(-normales[i][1]),0,0];
        const P=rb?vec(a,nb):O;
        if(ra)piece.tri.push([A,B,C,N,M,O]);
        if(rb)piece.tri.push([A,C,D,N,O,P]);
      }
    }
  }
  // Prismes convexes fermés. Une normale par face plane, pas de bords mous
  // sur les index sérigraphiés ou la fine lame de l'aiguille.
  function plat(piece,a,b,c){const n=unit(cross(sub(b,a),sub(c,a)));piece.tri.push([a,b,c,n,n,n]);}
  function prisme(piece,poly,d0,d1){
    const a=poly.map(([u,v])=>pt(u,v,d0)),b=poly.map(([u,v])=>pt(u,v,d1)),m=a.length;
    for(let i=1;i<m-1;i++){plat(piece,a[0],a[i+1],a[i]);plat(piece,b[0],b[i],b[i+1]);}
    for(let i=0;i<m;i++){const j=(i+1)%m;plat(piece,a[i],a[j],b[j]);plat(piece,a[i],b[j],b[i]);}
  }
  const local=(r,t,a)=>[r*Math.cos(a)-t*Math.sin(a),r*Math.sin(a)+t*Math.cos(a)];
  function index(piece,a,r0,r1,largeur,loin){
    const w=largeur/2;
    const poly=loin?[[r0,0],[r1,-w],[r1,w]]:[[r0,-w*.82],[r1,-w],[r1,w],[r0,w*.82]];
    prisme(piece,poly.map(([r,t])=>local(r,t,a)),.00001,.00009);
  }
  function grain(piece,u,v,r,h,a){
    const A=pt(u+r*Math.cos(a),v+r*Math.sin(a),.000005),
      B=pt(u+r*Math.cos(a+TAU/3),v+r*Math.sin(a+TAU/3),.000005),
      C=pt(u+r*Math.cos(a+2*TAU/3),v+r*Math.sin(a+2*TAU/3),.000005),
      D=pt(u,v,.000005+h);
    plat(piece,A,C,B);plat(piece,A,B,D);plat(piece,B,C,D);plat(piece,C,A,D);
  }
  B.poste[nom]={
    placement:{recul:[0,0],pas:.10,souplesse:0,rayon:.035,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const r=alea(seed(o.graine)), pieces=[], map=Object.create(null);
      const piece=k=>{if(!map[k]){const [mat,couleur]=palette[k];map[k]={nom:'poste-'+nom+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:nom};pieces.push(map[k]);}return map[k];};
      const n=loin?16:64;
      // Boîtier embouti et gorge d'appui, diamètre extérieur exact 70 mm.
      tour(piece('corps'),loin?[[0,-.026],[.032,-.026],[.034,-.023],[.034,.001],[.0318,-.0012],[0,-.0012]]:
        [[0,-.026],[.032,-.026],[.034,-.023],[.034,.001],[.0319,.001],[.0319,-.0012],[0,-.0012]],n);
      // Lunette métallique avec arête arrondie, lèvre intérieure en retrait.
      tour(piece('lunette'),loin?[[.0318,.001],[.035,.001],[.035,.0035],[.0325,.0044]]:
        [[.0318,.0008],[.0339,.0008],[.0348,.0014],[.035,.0024],[.035,.0035],[.0346,.0042],[.0341,.0044],[.0329,.0044],[.0320,.0036]],n,true);
      // Le disque opaque est au fond, non à l'emplacement du vitrage.
      tour(piece('fond'),[[0,-.001],[.0318,-.001],[.0318,0],[0,0]],n);
      if(!loin){
        tour(piece('joint'),[[.0314,.0003],[.0323,.0003],[.0325,.0014],[.0319,.002],[.0314,.0015]],32,true);
        // Le contrat ne fournit aucune matière transparente. On matérialise
        // seulement le bord anti-reflet satiné, en laissant le champ optique libre.
        tour(piece('vitre'),[[.0312,.0025],[.0321,.0025],[.0321,.0032],[.0313,.0034],[.0312,.0031]],32,true);
        // Microrelief moulé dispersé sans texture, ni motif répété, ni bruit de couleur fort.
        for(let i=0;i<170;i++){
          const a=r()*TAU, rr=.0282*Math.sqrt(r()),u=rr*Math.cos(a),v=rr*Math.sin(a);
          grain(piece(i%2?'grainClair':'grainSombre'),u,v,.00016+.00012*r(),.000014+.000025*r(),r()*TAU);
        }
      }
      for(let i=0;i<=35;i++){
        const majeur=i%5===0;if(loin&&!majeur)continue;
        index(piece(majeur?'bar':'subdivisions'),angle(i/5),majeur?.0242:.0270,.0296,majeur?.00090:.00044,loin);
      }
      // 1 bar = 14,5037738 psi. Les index internes ne sont donc pas calés
      // sur les index métriques. Les dizaines sont plus longues que les cinq.
      for(let psi=0;psi<=100;psi+=loin?20:5){
        const majeur=psi%10===0;
        index(piece('psi'),angle(psi/14.5037738),majeur?.0170:.0188,.0205,majeur?.00065:.00037,loin);
      }
      const pression=typeof o.pression==='number'&&Number.isFinite(o.pression)?Math.max(0,Math.min(7,o.pression)):3.1;
      const a=angle(pression);
      const contour=loin?[[-.005,-.001],[.027,0],[-.005,.001]]:
        [[-.006,-.00105],[.004,-.00105],[.027,-.00024],[.027,.00024],[.004,.00105],[-.006,.00105]];
      prisme(piece('aiguille'),contour.map(([x,y])=>local(x,y,a)),.0010,.0016);
      tour(piece('moyeu'),loin?[[0,.0007],[.0033,.0007],[.0033,.0021],[0,.0021]]:
        [[0,.0007],[.0037,.0007],[.0037,.0013],[.0033,.0020],[.0028,.0023],[0,.0023]],loin?8:32);
      if(!loin)tour(piece('capot'),[[0,.0023],[.0024,.0023],[.0024,.0025],[.0021,.0027],[0,.0027]],24);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
