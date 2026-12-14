(function(B){'use strict';B.poste=B.poste||{};
  // Jante de monoplace : axe z, face visible vers +z, diametre 360 mm.
  const NOM='jante-sombre-a', TAU=2*Math.PI, H=.18;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const polar=(r,a,z)=>[r*Math.cos(a),H+r*Math.sin(a),z];
  const ident=p=>p;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  // Profil ferme dans le plan (rayon, profondeur), parcouru dans le sens direct.
  // Normales analytiques : pas de facettes diagonales sur les surfaces tournees.
  function tour(piece,profil,n,phase=0,pos=ident,norm=ident,facettes=false){
    const k=profil.length,p=[],nn=[];
    for(let i=0;i<k;i++){
      const a=profil[(i+k-1)%k],b=profil[i],c=profil[(i+1)%k];
      const v=unit([b[1]-a[1],a[0]-b[0]]),w=unit([c[1]-b[1],b[0]-c[0]]);
      nn.push(unit(add(v,w)));p.push([]);
      for(let j=0;j<n;j++)p[i].push(pos(polar(b[0],phase+TAU*j/n,b[1])));
    }
    function normale(i,j,secteur){
      const a=phase+TAU*(facettes?secteur+.5:j)/n,[r,z]=nn[i];
      return norm([r*Math.cos(a),r*Math.sin(a),z]);
    }
    for(let i=0;i<k;i++)for(let j=0;j<n;j++){
      const l=(i+1)%k,m=(j+1)%n,A=p[i][j],C=p[l][m],D=p[l][j],E=p[i][m];
      const a=normale(i,j,j),b=normale(i,m,j),c=normale(l,m,j),d=normale(l,j,j);
      piece.tri.push([A,E,C,a,b,c],[A,C,D,a,c,d]);
    }
  }
  // Branche forgee : section chanfreinee, dos creuse et devers axial progressif.
  // Dix volumes fermes, par paires, sans disque fictif derriere les ajours.
  function branche(piece,a,s,loin){
    const u=[Math.cos(a),Math.sin(a),0],v=[-u[1],u[0],0],w=[0,0,1];
    const stations=loin?[
      [.045,.009,.007,-.045,.011],[.102,.013,.0055,-.014,.009],[.165,.019,.008,.035,.012]
    ]:[
      [.044,.009,.008,-.046,.013],[.057,.011,.0068,-.044,.012],
      [.083,.0125,.0056,-.031,.010],[.120,.015,.0054,-.004,.008],
      [.146,.017,.0061,.022,.009],[.165,.019,.0082,.035,.012]
    ];
    const section=loin?[[-1,-1],[1,-1],[1,1],[-1,1]]:[[-.66,-1],[.66,-1],[1,-.60],[1,.60],[.66,1],[-.66,1],[-1,.60],[-1,-.60]];
    const p=stations.map(([r,t,l,z,e])=>section.map(([x,y])=>add([0,H,0],add(mul(u,r),add(mul(v,s*t+x*l),mul(w,z+y*e))))));
    const k=section.length,n=p.length,ns=p.map(r=>r.map(()=>[0,0,0])),faces=[];
    function face(i,j,l,m,o,q){
      const A=p[i][j],B=p[l][m],C=p[o][q],f=unit(cross(sub(B,A),sub(C,A)));
      const ids=[[i,j],[l,m],[o,q]];faces.push(ids);
      for(let h=0;h<3;h++){
        const [x,y]=ids[h],P=p[x][y],Q=p[ids[(h+1)%3][0]][ids[(h+1)%3][1]],R=p[ids[(h+2)%3][0]][ids[(h+2)%3][1]];
        const e=sub(Q,P),g=sub(R,P),angle=Math.atan2(Math.hypot(...cross(e,g)),dot(e,g));
        ns[x][y]=add(ns[x][y],mul(f,angle));
      }
    }
    for(let i=0;i<n-1;i++)for(let j=0;j<k;j++){
      const m=(j+1)%k;face(i,j,i,m,i+1,m);face(i,j,i+1,m,i+1,j);
    }
    for(const f of faces)piece.tri.push([...f.map(([i,j])=>p[i][j]),...f.map(([i,j])=>unit(ns[i][j]))]);
    for(let j=1;j<k-1;j++){
      const a=mul(u,-1);piece.tri.push([p[0][0],p[0][j+1],p[0][j],a,a,a]);
      piece.tri.push([p[n-1][0],p[n-1][j],p[n-1][j+1],u,u,u]);
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.40,souplesse:0,rayon:.18,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const phase=(seed(o.graine)%997)/997*TAU;
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const jante=piece('tonneau',1.125,[.057,.063,.071]);
      tour(jante,loin?[[.176,-.112],[.180,-.103],[.173,-.078],[.173,.053],[.180,.074],[.171,.086],[.159,.068],[.159,-.098]]:[
        [.174,-.112],[.179,-.109],[.180,-.103],[.180,-.095],[.175,-.090],[.171,-.073],
        [.171,.047],[.176,.059],[.180,.068],[.180,.077],[.177,.083],[.171,.086],
        [.164,.082],[.160,.075],[.159,.062],[.159,-.075],[.162,-.098],[.166,-.109]
      ],loin?20:64);
      if(!loin)tour(piece('anneau-renfort',1.125,[.041,.046,.054]),[[.160,.024],[.162,.028],[.162,.041],[.158,.046],[.155,.040],[.155,.031]],48);
      const branches=piece('cinq-doubles-branches',1.125,[.069,.074,.082]);
      for(let i=0;i<5;i++)for(const s of [-1,1])branche(branches,i*TAU/5+.12,s,loin);
      const moyeu=piece('moyeu',1.125,[.049,.055,.064]);
      tour(moyeu,loin?[[.041,-.076],[.056,-.064],[.056,-.036],[.043,-.021],[.020,-.021],[.020,-.076]]:[
        [.040,-.076],[.050,-.073],[.056,-.064],[.056,-.042],[.054,-.032],
        [.045,-.022],[.036,-.018],[.021,-.018],[.018,-.024],[.018,-.076]
      ],loin?12:32,.12);
      const ecrou=piece('ecrou-central-dore',1.125,[.39,.225,.047]);
      tour(ecrou,loin?[[.022,-.025],[.030,-.020],[.030,-.003],[.026,.004],[.014,.004],[.014,-.025]]:[
        [.022,-.025],[.027,-.024],[.030,-.020],[.030,-.005],[.028,.001],[.024,.004],[.014,.004],[.014,-.025]
      ],6,phase,ident,ident,true);
      // Valve inclinee vers l'interieur, a l'abri du rebord, capuchon distinct.
      const a=.12+TAU*((seed(o.graine)%5)+.5)/5+.05*Math.sin(phase),rad=[Math.cos(a),Math.sin(a),0],tan=[-rad[1],rad[0],0];
      const axe=unit(add(mul(rad,-.64),[0,0,.77])),b=cross(axe,tan),origine=polar(.161,a,.058);
      const rot=p=>add(mul(tan,p[0]),add(mul(b,p[1]),mul(axe,p[2])));
      const pos=p=>add(origine,rot([p[0],p[1]-H,p[2]]));
      const valve=piece('valve',1.125,[.27,.25,.22]);
      tour(valve,loin?[[.003,-.003],[.004,0],[.003,.014],[.001,.014]]:[
        [.003,-.003],[.004,-.001],[.004,.002],[.0023,.004],[.0023,.011],[.003,.012],[.003,.017],[.001,.017],[.001,-.003]
      ],loin?5:8,0,pos,rot);
      if(!loin)tour(piece('capuchon-valve',7.375,[.029,.032,.036]),[[.0028,.012],[.0034,.013],[.0034,.018],[.0027,.019],[.0007,.019],[.0007,.012]],8,0,pos,rot);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
