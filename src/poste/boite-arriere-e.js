(function(B){'use strict';B.poste=B.poste||{};
  // Boîte transaxle longitudinale : x avant, y haut, z droite. Cotes en m.
  const NOM='boite-arriere-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const X=[1,0,0], Y=[0,1,0], O=[0,.16,0];
  const palette={
    carter:[1.125,[.145,.135,.118]], nervures:[1.125,[.179,.164,.142]],
    couvercles:[1.125,[.108,.104,.096]], usinage:[1.25,[.29,.29,.28]],
    acier:[1.125,[.115,.118,.121]], soufflets:[7.25,[.034,.037,.040]],
    vis:[1.25,[.24,.23,.21]], triangles:[7,[.041,.043,.045]],
    ancrages:[1.125,[.105,.101,.091]], bouchons:[1.125,[.29,.21,.098]]
  };
  const puissance=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e);
  // Révolution elliptique (ou rectangle arrondi), capots plans à normales
  // séparées. Les normales des flancs sont pondérées par angle, pas par aire.
  // Le repère u,v,w est direct ; les triangles sont tous orientés dehors.
  function loft(p,origine,w,u,profil,n,e=1,phase=0){
    const v=cross(w,u), pts=[], acc=[], faces=[];
    for(const [t,ru,rv,du=0,dv=0] of profil)for(let i=0;i<n;i++){
      const a=phase+i*TAU/n;
      pts.push(add(add(add(origine,mul(w,t)),mul(u,du+ru*puissance(Math.cos(a),e))),mul(v,dv+rv*puissance(Math.sin(a),e)*(n===4&&p.nom.endsWith('-nervures')&&Math.cos(a)>0?.58:1))));
      acc.push([0,0,0]);
    }
    function face(i,j,k){
      const ids=[i,j,k], normal=unit(cross(sub(pts[j],pts[i]),sub(pts[k],pts[i])));
      faces.push([ids,normal]);
      for(let a=0;a<3;a++){
        const l=ids[a], b=sub(pts[ids[(a+1)%3]],pts[l]),c=sub(pts[ids[(a+2)%3]],pts[l]);
        acc[l]=add(acc[l],mul(normal,Math.atan2(Math.hypot(...cross(b,c)),dot(b,c))));
      }
    }
    for(let k=0;k<profil.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      face(a,b,c);face(a,c,d);
    }
    const norm=acc.map(unit);
    for(const [ids,f] of faces)p.tri.push([...ids.map(i=>pts[i]),...ids.map(i=>dot(norm[i],f)>1e-6?norm[i]:f)]);
    // Fan sans centre : n-2 triangles par fond, sans arête dégénérée.
    const fin=(profil.length-1)*n;
    for(let i=1;i<n-1;i++){
      const m=mul(w,-1);
      p.tri.push([pts[0],pts[i+1],pts[i],m,m,m]);
      p.tri.push([pts[fin],pts[fin+i],pts[fin+i+1],w,w,w]);
    }
  }
  function tube(p,a,b,r,n,r2=r){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?Y:X,w));
    loft(p,a,w,u,[[0,r,r],[Math.hypot(...sub(b,a)),r2,r2]],n);
  }
  function barre(p,a,b,r,n){ // section ovale des bras de suspension
    const w=unit(sub(b,a)),u=unit(sub(Y,mul(w,dot(w,Y))));
    loft(p,a,w,u,[[0,r*.58,r],[Math.hypot(...sub(b,a)),r*.48,r*.83]],n);
  }
  function graine(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1,souplesse:0,rayon:.46,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    const pieces=[],parNom=Object.create(null), p=nom=>{
      if(!parNom[nom]){const [mat,couleur]=palette[nom];parNom[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[nom]);}
      return parNom[nom];
    };
    let s=graine(o.graine);s=Math.imul(s^s>>>16,0x45d9f3b);s=Math.imul(s^s>>>16,0x45d9f3b);s=(s^s>>>16)>>>0;
    const patine=(s/4294967295-.5)*.045;
    // Carter principal et nez de différentiel, fonderie magnésium moulée.
    const n=loin?6:14;
    loft(p('carter'),O,X,Y,[[-.215,.079,.077],[-.18,.108,.102],[-.045,.123,.123],[.095,.126,.118],[.125,.139,.143],[.249,.139,.148]],n,.75);
    p('carter').couleur=p('carter').couleur.map(v=>v*(1+patine));
    loft(p('couvercles'),O,X,Y,[[-.275,.046,.054],[-.262,.070,.075],[-.247,.075,.079],[-.215,.083,.086]],loin?6:12,.8);
    // Portée de cloche et joint de plan de séparation : lèvres usinées.
    loft(p('usinage'),O,X,Y,[[.249,.139,.148],[.255,.145,.154],[.265,.145,.154],[.266,.115,.121],[.262,.111,.117]],loin?6:14,.75);
    if(loin)tube(p('acier'),[.262,.16,0],[.275,.16,0],.018,5);
    loft(p('couvercles'),O,X,Y,[[-.218,.085,.088],[-.208,.089,.092],[-.202,.087,.090]],loin?6:12,.8);
    if(!loin){
      tube(p('acier'),[.261,.16,0],[.266,.16,0],.041,12);
      tube(p('usinage'),[.265,.16,0],[.275,.16,0],.015,10);
      loft(p('usinage'),O,X,Y,[[.104,.129,.124],[.111,.138,.134],[.119,.137,.134]],14,.75);
      // Plaque de vidange à pan coupé. Le pied inférieur fixe y=0.
      loft(p('couvercles'),[0,.025,0],Y,X,[[-.025,.105,.061],[-.019,.115,.071],[.007,.128,.082],[.013,.129,.084]],8,.58,Math.PI/8);
      // Nervures longitudinales réellement en relief. Leur pied traverse
      // légèrement le carter, leur sommet s'amenuise aux deux extrémités.
      for(const deg of [-140,-90,-45,0,45,90,140]){
        const a=deg*Math.PI/180,u=[0,Math.cos(a),Math.sin(a)];
        const R=(r)=>r*Math.hypot(puissance(Math.cos(a),.75),puissance(Math.sin(a),.75));
        loft(p('nervures'),O,X,u,[[-.178,.004,.004,R(.101)],[-.145,.018,.010,R(.111)],[-.045,.025,.009,R(.124)],[.078,.023,.008,R(.122)],[.103,.003,.003,R(.125)]],4,.7,Math.PI/4);
      }
      // Boulons de cloche (tête hexagonale, pas de fausse texture).
      for(let i=0;i<8;i++){
        const a=TAU*(i+.5)/8, y=.16+.132*puissance(Math.cos(a),.75),z=.140*puissance(Math.sin(a),.75);
        tube(p('vis'),[.264,y,z],[.273,y,z],.007,6);
      }
      for(let i=0;i<6;i++){
        const a=TAU*i/6,y=.16+.055*Math.cos(a),z=.062*Math.sin(a);
        tube(p('vis'),[-.271,y,z],[-.256,y,z],.007,6);
      }
      tube(p('bouchons'),[.019,.265,0],[.019,.294,0],.014,8,.011);
      tube(p('bouchons'),[-.058,.01,0],[-.058,.021,0],.010,6);
    }else{
      // Fond simplifié, conserve exactement le plan de pose.
      loft(p('couvercles'),[0,.025,0],Y,X,[[-.025,.105,.061],[.013,.129,.084]],4,1,Math.PI/4);
      for(const a of [0,Math.PI/2,Math.PI*1.5]){
        const u=[0,Math.cos(a),Math.sin(a)];
        loft(p('nervures'),O,X,u,[[-.15,.011,.008,.103],[.09,.015,.008,.123]],3);
      }
    }
    for(const signe of [-1,1]){
      const q=(x,y,z)=>[x,y,z*signe], centre=q(-.095,.158,0), w=[0,0,signe], u=Y;
      // Bossage de différentiel avec portée de roulement et joint tripode.
      loft(p('couvercles'),centre,w,u,loin?[[.101,.049,.048],[.146,.035,.035]]:[[.101,.053,.052],[.117,.057,.057],[.138,.047,.047],[.151,.035,.035]],loin?6:10);
      if(!loin)loft(p('usinage'),centre,w,u,[[.146,.035,.035],[.157,.034,.034]],12);
      loft(p('soufflets'),centre,w,u,loin?[[.146,.034,.034],[.200,.017,.017]]:[[.151,.035,.035],[.159,.035,.035],[.166,.026,.026],[.174,.031,.031],[.182,.021,.021],[.19,.025,.025],[.199,.015,.015],[.208,.015,.015]],loin?5:8);
      tube(p('acier'),q(-.095,.158,.197),q(-.117,.149,.397),.010,loin?5:10);
      if(!loin){
        tube(p('soufflets'),q(-.112,.151,.353),q(-.117,.149,.395),.019,6,.027);
        tube(p('usinage'),q(-.117,.149,.395),q(-.117,.149,.409),.024,8);
        for(const z of [.156,.203,.389])tube(p('vis'),q(-.095-(z>.3?.022:0),z>.3?.149:.158,z),q(-.095-(z>.3?.022:0),z>.3?.149:.158,z+.003),z===.156?.036:z===.203?.016:.025,6);
      }
      // Deux vrais triangles superposés : chaque branche touche un axe
      // intérieur supporté par le carter et converge vers le porte-moyeu.
      for(const [y,zo,yo] of [[.078,.402,.085],[.235,.393,.223]]){
        const bout=q(-.116,yo,zo);
        for(const x of [-.187,.09]){
          const pied=q(x,y,loin?.075:.111);
          barre(p('triangles'),pied,bout,y<.1?.012:.009,loin?3:8);
          if(!loin){
            tube(p('ancrages'),q(x-.016,y,.11),q(x+.016,y,.11),.017,6);
            tube(p('vis'),q(x-.021,y,.11),q(x-.016,y,.11),.009,6);
            // Oreille de fonderie : raccord du bossage au flanc du carter.
            tube(p('nervures'),q(x,y,.068),q(x,y,.109),.023,8,.017);
          }
        }
        if(!loin)tube(p('ancrages'),q(-.116,yo-.011,zo),q(-.116,yo+.011,zo),.017,8);
      }
      // Porte-moyeu minimal : relie les deux rotules au cardan.
      tube(p('ancrages'),q(-.116,.085,.402),q(-.116,.223,.393),.014,loin?3:6,.012);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
