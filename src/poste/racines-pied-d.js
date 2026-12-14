(function(B){'use strict';B.poste=B.poste||{};
  const NOM='racines-pied-d', TAU=2*Math.PI;
  const bois=[[.050,.036,.026],[.070,.052,.036],[.030,.022,.016]];
  const feuilles={printemps:[[.105,.056,.025],[.17,.102,.044],[.069,.046,.023]],ete:[[.14,.083,.033],[.21,.13,.048],[.085,.06,.025]],automne:[[.24,.104,.026],[.39,.215,.047],[.112,.056,.023]],hiver:[[.086,.047,.023],[.135,.077,.034],[.057,.039,.022]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return d>1e-14?a.map(v=>v/d):[0,1,0];};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle, avec pli local aux arêtes de contact avec le sol.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), faces=[];
    for(const ids of f){const a=p[ids[0]],b=p[ids[1]],c=p[ids[2]],v=unit(cross(sub(b,a),sub(c,a)));faces.push(v);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]),angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));for(let k=0;k<3;k++)n[i][k]+=v[k]*angle;}}
    const smooth=n.map(unit);
    f.forEach((ids,i)=>{const v=faces[i];piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(smooth[j],v)>.12?smooth[j]:v)]);});
  }
  // Profil de racine en D : ventre sous terre (fermeture à y=0), dos irrégulier.
  // Le repère transversal suit la tangente de la racine, non le rayon global.
  function sweep(piece,path,steps,detail,ecaille){
    const profile=detail?[[-.85,0],[-1,.24],[-.82,.70],[-.43,.94],[-.05,1],[.40,.89],[.82,.63],[1,.23],[.84,0]]:[[-.85,0],[-1,.34],[-.35,1],[.53,.81],[.94,0]];
    const m=profile.length,p=[],f=[];
    for(let i=0;i<=steps;i++){const t=i/steps,q=path(t),a=path(Math.max(0,t-.004)),b=path(Math.min(1,t+.004));const d=unit([b.x-a.x,0,b.z-a.z]),side=[-d[2],0,d[0]];
      for(let j=0;j<m;j++){const [u,h]=profile[j],w=q.w*u*(1+q.rib*Math.sin(j*2.7+t*16));p.push([q.x+side[0]*w,q.h*h*(1+q.rib*Math.cos(j*2.4+t*19)),q.z+side[2]*w]);}}
    for(let i=0;i<steps;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m;f.push([a,b,b+m],[a,b+m,a+m]);}
    for(const i of [0,steps]){const q=path(i/steps),c=p.length;p.push([q.x,q.h*.31,q.z]);for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m;f.push(i?[c,a,b]:[c,b,a]);}}
    mesh(piece,p,f);
    // Deux crêtes cassées suivent exactement le relief du dos. Leur dessous
    // pénètre l’écorce : pas de plaquettes flottantes ni de texture externe.
    if(ecaille)for(let k=0;k<2;k++){
      const j=k?5:3,start=k?1:0,nb=3,pp=[],ff=[];
      for(let i=0;i<=nb;i++){
        const a=p[(start+i)*m+j],b=p[(start+i)*m+j+1],c=p[(start+i)*m+j-1],s=.14+.06*Math.sin((i+1)*2+k),h=.002+.005*Math.sin(Math.PI*i/nb);
        pp.push(a.map((v,l)=>v+(c[l]-v)*s-(l===1?.003:0)),[a[0],a[1]+h,a[2]],a.map((v,l)=>v+(b[l]-v)*s-(l===1?.003:0)));
      }
      for(let i=0;i<nb;i++)for(let j=0;j<3;j++){const a=i*3+j,b=i*3+(j+1)%3;ff.push([a,b,b+3],[a,b+3,a+3]);}
      ff.push([0,2,1],[nb*3,nb*3+1,nb*3+2]);mesh(ecaille(k),pp,ff);
    }
  }
  function rootPath(x,z,az,len,w,h,bend,phase){return t=>{
    const side=bend*Math.sin(Math.PI*t)*(.72+.28*Math.sin(t*5+phase));
    const r=len*t, taper=Math.pow(1-t,1.35);
    return {x:x+Math.cos(az)*r-Math.sin(az)*side,z:z+Math.sin(az)*r+Math.cos(az)*side,
      w:.006+w*taper*(1+.10*Math.sin(t*15+phase)),h:.005+h*Math.pow(1-t,1.55)*(1+.17*Math.sin(t*13+phase))*(1-.38*Math.exp(-Math.pow((t-.58)*8,2))),rib:.07};};}
  // Limbe sec nervuré : volume mince à contour cassé, nervure haute et pointe recourbée.
  function leaf(piece,x,z,az,l,w,tilt,r,detail){
    const outline=detail?[[-.49,0],[-.30,-.69],[-.02,-1],[.18,-.72],[.50,0],[.17,.76],[-.10,.91],[-.34,.53]]:[[-.49,0],[-.04,-.85],[.50,0],[-.09,.86]];
    const p=[],f=[],m=outline.length,c=Math.cos(az),s=Math.sin(az);
    function pos(u,v,y){return [x+c*u*l-s*v*w,y,z+s*u*l+c*v*w];}
    for(let i=0;i<m;i++){const [u,v]=outline[i];p.push(pos(u,v,.002+tilt*(u+.49)+.008*Math.pow(Math.abs(u)*2,2)+.003*r()));}
    p.push(pos(-.04,0,.009+tilt*.45),pos(-.04,0,.002+tilt*.45));
    // Le contour est antihoraire dans x,z ; le dessus a donc le sens inverse.
    for(let j=0;j<m;j++){const k=(j+1)%m;f.push([m,k,j],[m+1,j,k]);}mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[.9,5],pas:2.4,souplesse:0,rayon:.8,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1, saison=Object.hasOwn(feuilles,o.saison)?o.saison:'automne';
    const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b)),pieces=[],index=Object.create(null);
    function piece(n,mat,couleur){if(!index[n]){index[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[n]);}return index[n];}
    const ec=(i)=>piece('ecorce-'+i,26,bois[i]);
    const fl=(i)=>piece('litiere-'+i,27,feuilles[saison][i]);
    const rotation=tirage(1,0)()*TAU, roots=[];
    // Six départs non équidistants sous le collet ; ni socle ni disque de terre.
    const angles=[0,.64,1.91,2.77,4.21,5.38],longueurs=[.66,.39,.57,.65,.40,.56];
    for(let i=0;i<6;i++){
      const r=tirage(2,i),az=rotation+angles[i]+.20*(r()-.5),start=.070+.018*r(),len=Math.min(.787-start,(longueurs[i]+.045)*(.94+.08*r())),w=(.066+.038*r())*(.72+.43*longueurs[i]),h=(.095+.085*r())*(.65+.65*longueurs[i]);
      const path=rootPath(Math.cos(az)*start,Math.sin(az)*start,az,len,w,h,(r()-.5)*.38,r()*TAU);roots.push({path,az});
      sweep(ec(i===2?2:i%3===0?1:0),path,loin?3:7,!loin,loin?null:k=>ec(k?2:1));
      if(!loin||i%2===0){const t=.35+.17*r(),q=path(t),sign=i%2?1:-1,a=az+sign*(.58+.45*r()),len2=.15+.105*r();const branch=rootPath(q.x,q.z,a,len2,q.w*.52,q.h*.61,(r()-.5)*.09,r()*TAU);sweep(ec(i%3===1?2:0),branch,loin?1:4,!loin);}
      if(!loin&&i%2===0){const t=.17+.13*r(),q=path(t),a=az+(i%2?-1:1)*(.89+.25*r());sweep(ec(2),rootPath(q.x,q.z,a,.10+.09*r(),q.w*.26,q.h*.40,(r()-.5)*.045,r()*TAU),3,false);}
    }
    if(!loin)for(const i of [1,4]){
      const r=tirage(3,i),{path,az}=roots[i],q=path(.60+.1*r());
      sweep(ec(2),rootPath(q.x,q.z,az+(i===1?.79:-.82),.12+.05*r(),.014,.016,(r()-.5)*.08,r()*TAU),2,false);
    }
    // Litière en poches, contre les flancs et dans les fourches, non uniformément répartie.
    const n=loin?5:23;
    for(let i=0;i<n;i++){
      const r=tirage(4,i),j=i%6,{path,az}=roots[j],t=.27+.51*r(),q=path(t),sign=(Math.floor(i/6)+j)%2?1:-1;
      const lateral=sign*(q.w+.009+.037*r()),x=q.x-Math.sin(az)*lateral,z=q.z+Math.cos(az)*lateral;
      leaf(fl(i%3),x,z,az+sign*(.5+2.2*r()),.060+.039*r(),.017+.017*r(),.003+.013*r(),r,!loin);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
