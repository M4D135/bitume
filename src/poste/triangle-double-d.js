(function(B){'use strict';
  B.poste=B.poste||{};
  // Demi-train avant droit, x avant, y haut, z droite. 75 cm hors tout.
  // Acier peint satiné, rotules métalliques, patine de service localisée.
  const NOM='triangle-double-d', TAU=2*Math.PI;
  const PALETTE={
    bras:[17,[.017,.018,.020]], poussant:[17,[.024,.026,.027]],
    cordons:[7,[.027,.027,.026]], chapes:[17,[.026,.028,.029]],
    soufflets:[7.25,[.021,.020,.019]], rotules:[1.125,[.25,.25,.23]],
    boulons:[1.125,[.17,.16,.145]], fusee:[7,[.053,.052,.049]],
    moyeu:[1.125,[.25,.24,.22]], ecrous:[1.25,[.29,.27,.24]],
    eclats:[1.125,[.11,.105,.093]], poussiere:[18.125,[.060,.047,.035]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function semence(s){
    if(typeof s==='number'&&Number.isFinite(s))return s>>>0;
    if(typeof s==='string'){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
    return 583;
  }
  function tirage(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Le repère transversal garde la petite épaisseur dans le plan vertical.
  function repere(a,b){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.95?[0,1,0]:[1,0,0],w));return [w,u,cross(w,u)];}
  function emet(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  // Sections elliptiques ou rondes profilées, flanc lissé par angle, bouchons
  // plats à arête franche. Tous les volumes sont fermés, même les micro-éclats.
  function tube(p,a,b,profil,n,phase=0,cordon=0){
    const [w,u,v]=repere(a,b), pts=[], acc=[], faces=[];
    for(const [t,rx,ry] of profil)for(let i=0;i<n;i++){
      const th=TAU*i/n+phase,ond=1+cordon*Math.sin(th*5+t*2);
      pts.push(add(mix(a,b,t),add(mul(u,ond*rx*Math.cos(th)),mul(v,ond*ry*Math.sin(th)))));acc.push([0,0,0]);
    }
    function face(i,j,k){
      const ids=[i,j,k],nn=unit(cross(sub(pts[j],pts[i]),sub(pts[k],pts[i])));
      for(let m=0;m<3;m++){const q=ids[m],d=sub(pts[ids[(m+1)%3]],pts[q]),e=sub(pts[ids[(m+2)%3]],pts[q]);acc[q]=add(acc[q],mul(nn,Math.atan2(Math.hypot(...cross(d,e)),dot(d,e))));}
      faces.push(ids);
    }
    for(let k=0;k<profil.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,l=k*n+i,m=k*n+j;face(l,m,m+n);face(l,m+n,l+n);
    }
    const norm=acc.map(unit);
    for(const [i,j,k] of faces)emet(p,pts[i],pts[j],pts[k],norm[i],norm[j],norm[k]);
    const bas=mul(w,-1),fin=(profil.length-1)*n;
    const A=mix(a,b,profil[0][0]),Z=mix(a,b,profil.at(-1)[0]);
    for(let i=0;i<n;i++){const j=(i+1)%n;emet(p,A,pts[j],pts[i],bas,bas,bas);emet(p,Z,pts[fin+i],pts[fin+j],w,w,w);}
  }
  const rond=(p,a,b,r,n,loin,phase=0)=>tube(p,a,b,loin?[[0,r,r],[1,r,r]]:[[0,r*.83,r*.83],[.12,r,r],[.88,r,r],[1,r*.83,r*.83]],n,phase);
  const axe=(p,c,d,l,r,n,loin,phase=0)=>rond(p,add(c,mul(d,-l/2)),add(c,mul(d,l/2)),r,n,loin,phase);
  function petitVolume(p,points,faces){
    const centre=mul(points.reduce(add,[0,0,0]),1/points.length);
    for(const f of faces){let [a,b,c]=f.map(i=>points[i]);let n=unit(cross(sub(b,a),sub(c,a)));if(dot(n,sub(a,centre))<0){[b,c]=[c,b];n=mul(n,-1);}emet(p,a,b,c,n,n,n);}
  }
  function rayon(profil,t){let i=1;while(i<profil.length-1&&profil[i][0]<t)i++;const a=profil[i-1],b=profil[i],q=(t-a[0])/(b[0]-a[0]);return [a[1]+q*(b[1]-a[1]),a[2]+q*(b[2]-a[2])];}
  // Micro-facettes rasantes, sans aplats ni décalcomanie. La position épouse
  // exactement les flancs polygonaux du tube et non son ellipse théorique.
  function marque(p,a,b,profil,n,t,angle,l,h){
    const [w,u,v]=repere(a,b),[rx,ry]=rayon(profil,t),s=angle*n/TAU,k=Math.floor(s),q=s-k;
    const th=k*TAU/n,ph=(k+1)*TAU/n;
    const r0=add(mul(u,rx*Math.cos(th)),mul(v,ry*Math.sin(th))),r1=add(mul(u,rx*Math.cos(ph)),mul(v,ry*Math.sin(ph)));
    const tangent=unit(sub(r1,r0)),norm=unit(cross(tangent,w)),c=add(mix(a,b,t),mix(r0,r1,q));
    const pos=(x,y,z)=>add(c,add(mul(w,x),add(mul(tangent,y),mul(norm,z))));
    petitVolume(p,[pos(-l,0,.00012),pos(0,h,.00013),pos(l,0,.00012),pos(.15*l,-h,.00011),pos(0,0,.00025),pos(0,0,-.00035)],
      [[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,5,1],[1,5,2],[2,5,3],[3,5,0]]);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.9,souplesse:0,rayon:.44,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=tirage(semence(o.graine));
      const pieces=[],registre=Object.create(null),P=nom=>{
        if(!registre[nom]){const [mat,couleur]=PALETTE[nom];registre[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(registre[nom]);}return registre[nom];
      };
      const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
      const n=loin?6:14,petit=loin?5:10;
      const dec=(r()-.5)*.003;
      const haut=[-.012+dec,.238,.282],bas=[.024+dec,.051,.292];
      const bras=[];
      for(const [y,x,z,bout] of [[.264,.177,-.350,haut],[.086,.209,-.350,bas]]){
        for(const signe of [-1,1]){
          const racine=[signe*x+dec,y,z],a=mix(racine,bout,.035),b=mix(racine,bout,.985);
          const profil=loin?[[0,.013,.012],[.52,.019,.010],[1,.013,.012]]:
            [[0,.012,.011],[.055,.016,.012],[.20,.020,.0105],[.75,.019,.010],[.94,.014,.011],[1,.012,.012]];
          tube(P('bras'),a,b,profil,n);bras.push([a,b,profil]);
          // Les axes intérieurs sont parallèles à x ; les silentblocs sont en retrait.
          axe(P('chapes'),racine,X,.050,.025,loin?6:12,loin);
          if(!loin){axe(P('soufflets'),racine,X,.054,.017,10,true);}
          axe(P('boulons'),add(racine,[signe*.029,0,0]),X,.012,.012,6,loin,Math.PI/6);
          if(!loin){
            // Manchon de soudure étroit, assombri par la cuisson de la peinture.
            const c=mix(a,b,.055),d=mix(a,b,.077);
            tube(P('cordons'),c,d,[[0,.0165,.0124],[.5,.018,.0132],[1,.017,.0125]],10,0,.032);
          }
        }
      }
      // Rotules haute et basse : corps noir, bague et axe acier, lèvre souple.
      for(const c of [haut,bas]){
        const a=add(c,[0,-.016,0]),b=add(c,[0,.016,0]);
        tube(P('chapes'),a,b,loin?[[0,.021,.021],[1,.021,.021]]:[[0,.016,.016],[.16,.022,.022],[.5,.024,.024],[.84,.022,.022],[1,.016,.016]],loin?6:14);
        axe(P('rotules'),add(c,[0,.015,0]),Y,.028,.011,loin?6:12,loin);
        if(!loin){axe(P('soufflets'),add(c,[0,-.014,0]),Y,.009,.017,12,false);axe(P('ecrous'),add(c,[0,.030,0]),Y,.010,.009,6,true,Math.PI/6);}
      }
      // Bielle poussée montante vers l'intérieur : corps mince et réglage acier.
      const a=[.098+dec,.328,-.306],b=[.052+dec,.065,.235],p0=mix(a,b,.012),p1=mix(a,b,.82);
      rond(P('poussant'),p0,p1,.0095,n,loin);
      rond(P('rotules'),mix(a,b,.80),mix(a,b,.99),.0068,petit,loin);
      if(loin){for(const c of [a,b])axe(P('chapes'),c,X,.024,.015,5,true);}
      else{
        rond(P('boulons'),mix(a,b,.77),mix(a,b,.805),.0105,6,false);
        for(const c of [a,b]){axe(P('chapes'),c,X,.024,.015,10,false);axe(P('boulons'),add(c,[.014,0,0]),X,.010,.0075,6,true);}
      }
      // Porte-moyeu forgé, épais au palier, effilé vers les deux oreilles.
      const u0=[.012+dec,0,.306],u1=[.012+dec,.268,.306];
      tube(P('fusee'),u0,u1,loin?[[0,.013,.019],[.52,.037,.026],[1,.014,.019]]:
        [[0,.012,.014],[.12,.019,.022],[.31,.031,.027],[.48,.041,.030],[.67,.031,.026],[.87,.020,.021],[1,.013,.015]],loin?6:16);
      // Nervures de fonderie derrière le palier, reprises dans les oreilles.
      if(!loin)for(const signe of [-1,1])for(const hauteur of [.072,.212]){
        const x=.012+dec+signe*.023, y=hauteur<.137?.133:.141, z=.279;
        petitVolume(P('fusee'),[[x-.005,y,z-.007],[x+.005,y,z-.007],[x,y,z+.016],
          [x-.003,hauteur,z+.013],[x+.003,hauteur,z+.013],[x,hauteur,z+.025]],
          [[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]]);
      }
      const m0=[.012+dec,.137,.315],m1=[.012+dec,.137,loin?.375:.369];
      tube(P('moyeu'),m0,m1,loin?[[0,.044,.044],[.72,.061,.061],[1,.061,.061]]:
        [[0,.039,.039],[.16,.046,.046],[.48,.046,.046],[.54,.063,.063],[.87,.063,.063],[1,.059,.059]],loin?8:20);
      if(!loin){
        axe(P('boulons'),add(m1,[0,0,.002]),Z,.004,.024,12,true);
        axe(P('ecrous'),add(m1,[0,0,.004]),Z,.004,.017,6,true,Math.PI/6);
        for(let i=0;i<4;i++){const t=TAU*i/4+.4;axe(P('ecrous'),add(m1,[.041*Math.cos(t),.041*Math.sin(t), .0025]),Z,.005,.007,6,true,Math.PI/6);}
        // Usure discrète près des raccords ; poussière essentiellement au-dessous.
        for(const [a,b,profil] of bras){
          for(let j=0;j<4;j++){
            const t=j<2?.11+.065*r():.79+.10*r(),ang=TAU*(.05+.40*r());
            marque(P('eclats'),a,b,profil,n,t,ang,.0017+.0018*r(),.00035+.00045*r());
          }
          for(let j=0;j<5;j++){
            const t=.14+.72*r(),ang=TAU*(.57+.32*r());
            marque(P('poussiere'),a,b,profil,n,t,ang,.0025+.004*r(),.0005+.0007*r());
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
