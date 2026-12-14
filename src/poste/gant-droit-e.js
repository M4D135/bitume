(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='gant-droit-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 685;
  }
  // Balayage fermé : repère transporté par projection, normales lissées par angle.
  // Les deux pôles ferment les volumes, sans triangle nul ni éventail plat.
  function tube(p,profil,n,axe=[0,1,0],relief=()=>1){
    const rings=[],pts=[],faces=[];
    for(let i=0;i<profil.length;i++){
      const [c,ru,rv]=profil[i], t=unit(sub(profil[Math.min(i+1,profil.length-1)][0],profil[Math.max(0,i-1)][0]));
      let u=sub(axe,mul(t,dot(axe,t)));
      if(Math.hypot(...u)<.1)u=sub([0,0,1],mul(t,t[2]));
      u=unit(u);const v=cross(t,u);
      const ring=[];
      for(let j=0;j<n;j++){
        const a=TAU*j/n,k=relief(i,a);
        ring.push(add(c,add(mul(u,ru*Math.cos(a)*k),mul(v,rv*Math.sin(a)*k))));
      }
      rings.push(ring);pts.push(...ring);
    }
    const first=pts.length,last=first+1;
    pts.push(profil[0][0],profil[profil.length-1][0]);
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      faces.push([first,k,j],[last,(profil.length-1)*n+j,(profil.length-1)*n+k]);
      for(let i=0;i<profil.length-1;i++){
        const a=i*n+j,b=i*n+k,c=a+n,d=b+n;
        faces.push([a,b,d],[a,d,c]);
      }
    }
    maillage(p,pts,faces);
    return rings;
  }
  function maillage(p,pts,faces){
    const norm=pts.map(()=>[0,0,0]);
    const fn=faces.map(f=>{
      const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],normal=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);
        norm[i]=add(norm[i],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }return normal;
    });
    const smooth=norm.map(unit);
    faces.forEach((f,i)=>p.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(smooth[j],fn[i])>1e-5?smooth[j]:fn[i])]));
  }
  // Une section de couture est une corde elliptique, moitié incrustée dans le cuir.
  function couture(p,path,n,r){tube(p,path.map(c=>[c,r,r*.75]),n,[0,1,0]);}
  const placement={recul:[0,0],pas:.24,souplesse:0,rayon:.15,raccord:0};
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    let s=seed(o.graine);
    const rnd=()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
    const patine=(rnd()-.5)*.045, pieces=[];
    const piece=(nom,mat,c)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:c.map(v=>v*(1+patine)),groupe:NOM};pieces.push(p);return p;};
    const cuir=piece('cuir',28,[.50,.36,.24]), doigts=piece('doigts',28,[.47,.328,.212]);
    const pouce=piece('pouce',28,[.52,.372,.25]), paume=piece('renfort-paume',28,[.402,.278,.17]);
    const poignet=piece('poignet',28,[.43,.30,.195]), bande=piece('bande-rouge',28,[.42,.022,.016]);
    const fil=piece('coutures-doubles',29.125,[.55,.405,.265]);
    // La jante (non livrée) traverse la prise selon y, axe x=z=0, diamètre 26 mm.
    // Le dos est côté +z ; le pouce revient devant le pilote, côté -x.
    const prof=[ [[-.107,.063,.056],.029,.015], [[-.088,.065,.052],.033,.019],
      [[-.066,.066,.048],.039,.021], [[-.042,.066,.039],.041,.019],
      [[-.019,.065,.032],.040,.015], [[.002,.065,.027],.037,.011], [[.010,.064,.026],.030,.007] ];
    const pp=loin?[prof[0],prof[2],prof[4],prof[6]]:prof;
    const plisse=[];
    for(let i=0;i<prof.length-1;i++){
      const a=prof[i],b=prof[i+1];plisse.push(a,[mix(a[0],b[0],.5),(a[1]+b[1])*.5,(a[2]+b[2])*.5]);
    }
    plisse.push(prof[prof.length-1]);
    const ring=tube(cuir,loin?pp:plisse,loin?8:16,[0,1,0],(i,a)=>1+(loin?0:.018*Math.cos(3*a+i*.6)+.06*Math.sin(i*Math.PI/2+.8*Math.cos(a))*Math.max(0,Math.sin(a))**2*Math.exp(-((i-8)**2)/20)));
    const sur=(r,j)=>mix(r[Math.floor(j)],r[(Math.floor(j)+1)%r.length],j%1);
    // Poignet légèrement évasé, bande intégrée entre deux parties en cuir.
    tube(poignet,[[[-.139,.061,.064],.031,.016],[[-.130,.062,.062],.029,.015],[[-.106,.063,.056],.031,.016]],loin?6:14);
    tube(bande,[[[-.132,.062,.062],.031,.017],[[-.121,.062,.059],.0305,.017]],loin?6:14);
    // Chaque doigt garde sa propre longueur et son aplatissement de contact.
    const bases=[.039,.056,.073,.090], longueurs=[3.39,3.69,3.82,3.64];
    for(let k=0;k<4;k++){
      const y=bases[k]+(rnd()-.5)*.0011, fin=longueurs[k]+(rnd()-.5)*.06;
      const debut=-.76, n=loin?6:13, f=[];
      const largeur=[.0090,.0095,.0096,.0094][k];
      for(let i=0;i<n;i++){
        const t=i/(n-1), a=debut+(fin-debut)*t;
        const r=.0245+.003*Math.exp(-((t-.18)**2)/.025)-.0018*t;
        const taille=i===n-1?.28:(i===n-2?.72:1-.08*t);
        const plis=loin?1:1+.105*Math.cos(t*TAU*3.1)*Math.sin(Math.PI*t);
        f.push([[r*Math.sin(a),y+.0025*Math.sin(Math.PI*t)*(k-1.5)/1.5,r*Math.cos(a)],largeur*taille*plis,(.0105-.001*t)*taille*plis]);
      }
      const fr=tube(doigts,f,loin?5:12);
      if(!loin){
        // Deux lignes latérales suivent les phalanges sans masquer les plis.
        for(const j of [1.35,1.66])couture(fil,fr.slice(1,-1).map(r=>sur(r,j)),4,.00038);
      }
    }
    const th=[ [[-.062,.093,.047],.012,.013], [[-.049,.104,.037],.014,.013],
      [[-.034,.105,.019],.013,.012], [[-.030,.096,.003],.012,.011],
      [[-.030,.084,-.014],.011,.010], [[-.027,.075,-.020],.008,.008], [[-.024,.073,-.022],.003,.004] ];
    const doux=[];
    for(let i=0;i<th.length-1;i++){
      const a=th[i],b=th[i+1],m=th[Math.max(0,i-1)],p=th[Math.min(th.length-1,i+2)];
      doux.push(a,[add(mix(a[0],b[0],.5),mul(sub(sub(a[0],m[0]),sub(p[0],b[0])),.0625)),(a[1]+b[1])*.5,(a[2]+b[2])*.5]);
    }
    doux.push(th[th.length-1]);
    const tr=tube(pouce,loin?[th[0],th[1],th[3],th[4],th[6]]:doux,loin?6:14,[0,1,0],(i,a)=>1+(loin?0:.04*Math.cos(a*2+i*2)));
    // Renfort de paume : cuir plus sombre, fin, bombé et arrondi aux extrémités.
    const debutPatch=loin?1:3, finPatch=loin?3:9, largeurPatch=loin?[.65,1.35,.68]:[.7,1.65,2.1,2.2,2.05,1.65,.7];
    const cols=4, rows=finPatch-debutPatch+1, pts=[], faces=[], off=rows*cols;
    for(const d of [.00165,-.0012])for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const r=ring[debutPatch+i], centre=(loin?pp:plisse)[debutPatch+i][0];
      const v=sur(r,r.length*.75+largeurPatch[i]*(2*j/(cols-1)-1));
      pts.push(add(v,mul(unit(sub(v,centre)),d)));
    }
    function face(a,b,c){faces.push([a,b,c],[a+off,c+off,b+off]);}
    function bord(a,b){faces.push([b,a,a+off],[b,a+off,b+off]);}
    for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){
      const a=i*cols+j,b=a+1,c=a+cols,d=c+1;face(a,b,d);face(a,d,c);
      if(i===0)bord(a,b);if(i===rows-2)bord(d,c);if(j===0)bord(c,a);if(j===cols-2)bord(b,d);
    }
    maillage(paume,pts,faces);
    if(loin){
      // Au loin, deux bourrelets continus seulement (silhouette conservée).
      for(const j of [2,3])couture(fil,ring.map(r=>r[j]),3,.00058);
    }else{
      for(const j of [2,2.35,6,6.35])couture(fil,ring.map(r=>sur(r,j)),3,.00044);
      for(const j of [2,2.4])couture(fil,tr.filter((_,i)=>i%2===0&&i>0&&i<tr.length-1).map(r=>sur(r,j)),4,.00040);
      // Surpiqûres courtes, décalées, sur le bord du poignet.
      for(let i=0;i<6;i++){
        const a=i*TAU/6;
        const c=[-.118,.062+.0305*Math.cos(a),.058+.0165*Math.sin(a)];
        couture(fil,[c,add(c,[.0024,0,-.0005])],3,.00042);
      }
    }
    // Le repère au sol est exact pour chaque graine et niveau, sans changer l'axe de prise.
    let bas=Infinity;for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)bas=Math.min(bas,t[i][1]);
    const vus=new Set();for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)if(!vus.has(t[i])){vus.add(t[i]);t[i][1]-=bas;}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
