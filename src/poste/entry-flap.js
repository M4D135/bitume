(function(B){'use strict';
  B.poste=B.poste||{};
  // x avant, y haut, z droite. Le capot est à y=.052 m ; le servo repose à y=0.
  // Angle en degrés, autour de l'axe z de la charnière arrière basse.
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const TAU=2*Math.PI;
  const palette={
    cadre:[17,[.052,.061,.071]], volet:[17,[.105,.125,.148]], joint:[7.25,[.019,.021,.023]],
    axe:[1.25,[.56,.59,.63]], charniere:[1.125,[.26,.28,.31]],
    servo:[7.375,[.028,.031,.035]], couvercle:[1.125,[.16,.19,.22]],
    bielle:[1.25,[.52,.55,.57]], vis:[1.25,[.43,.46,.49]], nervures:[7.125,[.047,.051,.056]]
  };
  // Surface à facettes orientées : plis francs pour les pièces usinées,
  // normales analytiques/interpolées pour les rayons et les axes cylindriques.
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  // Contour dans le plan x,z, sens horaire vu d'en haut (+y).
  function contour(x0,x1,z0,z1,r){
    return r>0?[[x0+r,z0],[x1-r,z0],[x1,z0+r],[x1,z1-r],[x1-r,z1],[x0+r,z1],[x0,z1-r],[x0,z0+r]]:
      [[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
  }
  const identity=p=>p;
  function anneauProfil(p,profils){
    // Profils fermés successifs, extérieur bas -> extérieur haut -> intérieur haut -> intérieur bas.
    const n=profils[0].length;
    for(let k=0;k<profils.length;k++){
      const a=profils[k],b=profils[(k+1)%profils.length];
      for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,a[i],b[i],b[j],a[j]);}
    }
  }
  function bague(p,profils){
    anneauProfil(p,profils.map(([x0,x1,z0,z1,y,r])=>contour(x0,x1,z0,z1,r).map(([x,z])=>[x,y,z])));
  }
  // Prisme chanfreiné : les arêtes d'usinage gardent des normales franches.
  function bloc(p,x0,x1,y0,y1,z0,z1,b=0,T=identity,style=''){
    const c=b?b*.65:0;
    const niveaux=style==='servo'?[[x0,x1,z0,z1,y0,b],[x0,x1,z0,z1,y1-c,b],
      [x0+c,x1-c,z0+c,z1-c,y1,b-c]]:b?[[x0+c,x1-c,z0+c,z1-c,y0,b-c],[x0,x1,z0,z1,y0+c,b],
      [x0,x1,z0,z1,y1-c,b],[x0+c,x1-c,z0+c,z1-c,y1,b-c]]:
      [[x0,x1,z0,z1,y0,0],[x0,x1,z0,z1,y1,0]];
    if(style==='embouti')niveaux.push([x0+.009,x1-.009,z0+.009,z1-.009,y1-.001,.003]);
    const R=niveaux.map(([a,d,e,f,y,r])=>contour(a,d,e,f,r).map(([x,z])=>T([x,y,z]))),n=R[0].length;
    for(let k=0;k<R.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n;quad(p,R[k][i],R[k+1][i],R[k+1][j],R[k][j]);
    }
    for(let i=1;i<n-1;i++){face(p,R[0][0],R[0][i],R[0][i+1]);const a=R.at(-1);face(p,a[0],a[i+1],a[i]);}
  }
  function cyl(p,a,b,r,n){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const ns=[],A=[],B=[];
    for(let i=0;i<n;i++){
      const t=TAU*i/n,k=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));ns.push(k);A.push(add(a,mul(k,r)));B.push(add(b,mul(k,r)));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;quad(p,A[i],A[j],B[j],B[i],ns[i],ns[j],ns[j],ns[i]);
    }
    for(let i=1;i<n-1;i++){face(p,A[0],A[i+1],A[i]);face(p,B[0],B[i],B[i+1]);}
  }
  // Barre articulée de section rectangulaire dans le plan x,y, avec axe z.
  function barre(p,a,b,h,e,loin=false){
    const w=unit(sub(b,a)),n=[-w[1],w[0],0],L=Math.hypot(...sub(b,a));
    const T=q=>add(a,add(mul(w,q[0]),add(mul(n,q[1]),[0,0,q[2]])));
    if(!loin){bloc(p,-h,L+h,-h,h,-e,e,0,T);return;}
    const A=[[-h,-e],[h,0],[-h,e]].map(([y,z])=>T([-h,y,z]));
    const B=[[-h,-e],[h,0],[-h,e]].map(([y,z])=>T([L+h,y,z]));
    face(p,A[0],A[2],A[1]);face(p,B[0],B[1],B[2]);
    for(let i=0;i<3;i++){const j=(i+1)%3;quad(p,A[i],A[j],B[j],B[i]);}
  }
  const placement={recul:[0,0],pas:.25,souplesse:0,rayon:.145,raccord:0};
  B.poste['entry-flap']={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const deg=typeof o.angle==='number'&&Number.isFinite(o.angle)?Math.min(45,Math.max(0,o.angle)):22.5;
    const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),pivot=[-.075,.049,0];
    const T=([x,y,z])=>[pivot[0]+c*x-s*y,pivot[1]+s*x+c*y,z];
    const pieces=[],par=Object.create(null);
    const piece=k=>{if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-entry-flap-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'entry-flap'};pieces.push(par[k]);}return par[k];};
    // Cadre réellement ajouré, avec lèvre chanfreinée et un jeu latéral de 2 mm.
    if(loin)bague(piece('cadre'),[[-.087,.087,-.112,.112,.045,0],[-.087,.087,-.112,.112,.052,0],[-.078,.078,-.102,.102,.052,0],[-.078,.078,-.102,.102,.045,0]]);
    else bague(piece('cadre'),[[-.087,.087,-.112,.112,.045,.006],[-.087,.087,-.112,.112,.050,.006],[-.085,.085,-.110,.110,.052,.005],[-.079,.079,-.103,.103,.052,.004],[-.078,.078,-.102,.102,.051,.003],[-.078,.078,-.102,.102,.045,.003]]);
    // Le volet conserve exactement son encombrement de 150 x 200 mm à 0°.
    bloc(piece('volet'),0,.150,-.003,.003,-.100,.100,loin?0:.0015,T,loin?'':'embouti');
    const zServo=.084, S=[-.035,.025,zServo],A=T([.050,-.008,zServo]);
    // Résolution de la fermeture géométrique : deux longueurs fixes, 22 et 35 mm.
    const d=sub(A,S),D=Math.hypot(...d),u=mul(d,1/D),v=[u[1],-u[0],0];
    const r=.022,l=.035,t=(D*D+r*r-l*l)/(2*D),h=Math.sqrt(Math.max(0,r*r-t*t));
    const K=add(S,add(mul(u,t),mul(v,h)));
    if(loin){
      cyl(piece('axe'),[-.075,.049,-.106],[-.075,.049,.106],.004,5);
      bloc(piece('servo'),-.060,-.010,0,.039,.058,.080);
      bloc(piece('servo'),-.061,-.046,.032,.045,.073,.109);
      barre(piece('bielle'),K,A,.002,.0017,true);
      barre(piece('couvercle'),S,K,.003,.0018,true);
      return pieces;
    }
    // Joint sous la lèvre, encastré et ouvert au centre.
    bague(piece('joint'),[[-.084,.084,-.109,.109,.041,.005],[-.084,.084,-.109,.109,.0448,.005],[-.079,.079,-.103,.103,.0448,.004],[-.079,.079,-.103,.103,.041,.004]]);
    // Charnière en cinq manchons séparés et axe continu, extrémités polies.
    cyl(piece('axe'),[-.075,.049,-.108],[-.075,.049,.108],.0024,8);
    for(const [z0,z1] of [[-.100,-.061],[-.059,-.022],[-.020,.020],[.022,.059],[.061,.100]]){
      cyl(piece('charniere'),[-.075,.049,z0],[-.075,.049,z1],.0045,8);
    }
    for(const z of [-.085,0,.085])bloc(piece('charniere'),-.086,-.076,.046,.051,z-.010,z+.010);
    for(const z of [-.0405,.0405])bloc(piece('charniere'),.001,.018,-.005,-.002,z-.009,z+.009,0,T);
    // Renforts sous le volet, et patte de bielle solidaire du volet.
    for(const z of [-.064,.064])bloc(piece('nervures'),.019,.133,-.006,-.003,z-.003,z+.003,0,T);
    bloc(piece('charniere'),.043,.057,-.010,-.003,zServo-.004,zServo+.004,0,T);
    // Servo étanche avec pieds, couvercle et sortie d'axe.
    bloc(piece('servo'),-.060,-.010,.003,.037,.057,.080,.002,identity,'servo');
    for(const x of [-.064,-.012])bloc(piece('servo'),x,x+.009,0,.004,.055,.082);
    bloc(piece('couvercle'),-.058,-.012,.037,.040,.059,.079);
    bloc(piece('couvercle'),-.061,-.046,.032,.045,.073,.109);
    cyl(piece('axe'),[S[0],S[1],.079],[S[0],S[1],.087],.0042,8);
    barre(piece('couvercle'),S,K,.003,.0018);
    cyl(piece('bielle'),K,A,.0017,8);
    for(const P of [K,A])cyl(piece('axe'),[P[0],P[1],.081],[P[0],P[1],.088],.0032,8);
    // Quatre têtes de vis d'affleurement sur le cadre.
    for(const x of [-.070,.070])for(const z of [-.1065,.1065])cyl(piece('vis'),[x,.0518,z],[x,.0532,z],.0022,6);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
