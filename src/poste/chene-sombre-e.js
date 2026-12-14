(function(B){'use strict';B.poste=B.poste||{};
  const NOM='chene-sombre-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const h=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function basis(w){const u=unit(cross(Math.abs(w[1])>.93?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Composantes fermées, normales moyennées localement. Un pli très aigu
  // conserve sa normale de face plutôt que de retourner une normale lissée.
  function mesh(p,V,F){const N=V.map(()=>[0,0,0]), fn=[];
    for(const f of F){const n=unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]])));fn.push(n);
      for(let j=0;j<3;j++){const i=f[j],a=sub(V[f[(j+1)%3]],V[i]),b=sub(V[f[(j+2)%3]],V[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const nn=N.map(unit);F.forEach((f,i)=>p.tri.push([...f.map(j=>V[j]),...f.map(j=>dot(nn[j],fn[i])>1e-7?nn[j]:fn[i])]));}
  // Les sections suivent la courbure ; transport du repère sans torsion brutale.
  function tube(p,pts,radii,sides,phase,relief,sol=false){const V=[],F=[];let u;
    for(let k=0;k<pts.length;k++){
      const w=k===0&&sol?[0,1,0]:unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      u=u?unit(sub(u,mul(w,dot(w,u)))):basis(w)[0];const v=cross(w,u);
      for(let j=0;j<sides;j++){const a=j*TAU/sides+phase;
        const r=radii[k]*(1+relief*(.65*Math.sin(5*a+.28*k)+.35*Math.cos(3*a-.43*k)));
        V.push(add(pts[k],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}}
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<sides;j++){
      const a=k*sides+j,b=k*sides+(j+1)%sides,c=b+sides,d=a+sides;F.push([a,b,c],[a,c,d]);}
    const b=V.length;V.push(pts[0],pts[pts.length-1]);const end=(pts.length-1)*sides;
    for(let j=0;j<sides;j++){const k=(j+1)%sides;F.push([b,k,j],[b+1,end+j,end+k]);}mesh(p,V,F);}
  // Petit bouquet tridimensionnel : contour irrégulier, crête et revers.
  // Les lobes représentent plusieurs feuilles serrées à l'échelle de la couronne.
  function bouquet(p,c,dir,l,w,d,phase,n){const axis=unit(dir),[u,v]=basis(axis),V=[],F=[];
    const a=add(mul(u,Math.cos(phase)),mul(v,Math.sin(phase))),b=cross(axis,a);
    V.push(add(c,mul(axis,d)),add(c,mul(axis,-d*.7)));
    for(let j=0;j<n;j++){const t=TAU*j/n,rr=1+.13*Math.cos(3*t+phase)+.10*Math.sin(5*t-phase);
      V.push(add(c,add(mul(a,l*rr*Math.cos(t)),add(mul(b,w*rr*Math.sin(t)),mul(axis,d*.15*Math.sin(2*t+phase))))));}
    for(let j=0;j<n;j++){const k=2+(j+1)%n;F.push([0,j+2,k],[1,k,j+2]);}mesh(p,V,F);}
  function limiter(c,l){const r=Math.hypot(c[0],c[2]),m=8.5-1.23*l;if(r>m){c[0]*=m/r;c[2]*=m/r;}}
  const palette={
    printemps:[[.041,.071,.015],[.072,.105,.023],[.13,.18,.035],[.032,.046,.009]],
    ete:[[.018,.029,.006],[.035,.051,.009],[.065,.086,.016],[.024,.033,.007]],
    automne:[[.022,.031,.007],[.037,.040,.009],[.074,.052,.014],[.121,.075,.020]],
    hiver:[[.064,.037,.012],[.105,.056,.018],[.15,.077,.022],[.044,.027,.009]]};
  B.poste[NOM]={placement:{recul:[7,15],pas:11,souplesse:.20,rayon:8.5,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),L=o.niveau===1?1:o.niveau===2?2:0;
      const saison=Object.prototype.hasOwnProperty.call(palette,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const R=(a,b=0)=>rng(g^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      const pieces=[],P=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
      const tronc=P('tronc',26,[.025,.018,.012]), branches=P('charpente',26,[.032,.023,.014]);
      const rameaux=L<2?P('rameaux',26,[.044,.030,.017]):branches;
      const feuilles=palette[saison].map((c,i)=>P('feuilles-'+i,27,c));
      const fruit=L===0&&saison!=='hiver'?P(saison==='printemps'?'chatons':'glands',saison==='printemps'?27:26,saison==='printemps'?[.18,.16,.038]:saison==='ete'?[.085,.11,.025]:[.11,.064,.023]):null;
      const r=R(0),phase=r()*TAU,dx=.35*(r()-.5),dz=.35*(r()-.5);
      const T=[[0,0,0],[.015,1.3,-.03],[.09,3.2,-.08],[-.12+dx,5.4,.15+dz],[.34+dx,8.1,.10+dz],[.15+dx,11,-.22+dz],[.48+dx,13.4,-.17+dz],[.36+dx,15.8,.12+dz]];
      const rad=[.46,.35,.30,.275,.21,.145,.084,.025];
      const ids=L===0?[0,1,2,3,4,5,6,7]:L===1?[0,1,3,4,6,7]:[0,1,4,7];
      tube(tronc,ids.map(i=>T[i]),ids.map(i=>rad[i]),[12,6,4][L],phase,L===0?.12:.05,true);
      if(L===0)for(let i=0;i<5;i++){const rr=R(1,i),a=phase+i*TAU/5+.28*rr();
        tube(tronc,[add(h(a,.14,.56),[0,0,0]),h(a,.55,.18),h(a,.96+.15*rr(),.055)],[.18,.105,.025],5,a,.10);}
      function pointY(y){let k=1;while(T[k][1]<y)k++;return mix(T[k-1],T[k],(y-T[k-1][1])/(T[k][1]-T[k-1][1]));}
      const centres=[],lointains=[];
      for(let i=0;i<8;i++){const q=R(2,i),az=phase+i*2.399963+.48*(q()-.5);
        const y=4.15+i*1.03+.85*q(),a=pointY(y),len=(6.05-i*.30)*(.86+.24*q());
        const b=add(a,h(az,len*.36,.40+.65*q()));
        const c=add(a,h(az+.16*(q()-.5),len*.74,1.45+1.00*q()));
        const d=add(a,h(az+.24*(q()-.5),len,2.8+1.3*q()));
        const br=.225-i*.014;
        if(L<2)tube(branches,L===0?[a,b,c,d]:[a,c,d],L===0?[br,br*.76,br*.42,.038]:[br,br*.50,.036],L===0?7:4,az,.08);
        else tube(branches,[a,d],[br,.034],3,az,0);
        lointains.push({c:d,az,id:i});if(i<6)lointains.push({c:mix(c,d,.30),az:az+.65,id:8+i});
        for(let j=0;j<3;j++){const s=R(3,i*3+j),sg=j===0?-1:j===1?1:0;
          const from=j===2?c:mix(b,c,.22+.48*s()),az2=az+sg*(.63+.52*s())+.23*(s()-.5);
          const len2=j===2?len*.30:1.55+1.05*s();
          const mid=add(from,h(az2,len2*.60,.50+.5*s()));
          const end=add(from,h(az2,len2,1.15+1.3*s()));
          if(j===2){end[0]=d[0]+.35*Math.cos(az);end[2]=d[2]+.35*Math.sin(az);end[1]=d[1]+.48;}
          end[1]=Math.min(14.55,end[1]);
          if(L<2)tube(rameaux,L===0?[from,mid,end]:[from,end],L===0?[br*.42,.055,.014]:[br*.37,.016],L===0?5:3,az2,.05);
          centres.push({c:end,az:az2,id:i*3+j,scale:1.0+.24*s()});
        }
        centres.push({c:add(c,[0,1.15,0]),az,id:28+i,scale:.91});
      }
      for(let j=0;j<4;j++){const q=R(4,j),az=phase+j*1.9,from=pointY(12.1+j*.68),end=add(from,h(az,1.45+.70*q(),1.15+.28*q()));end[1]=Math.min(15.05,end[1]);
        if(L<2)tube(rameaux,[from,end],[.070,.014],L===0?5:3,az,.05);
        centres.push({c:end,az,id:24+j,scale:.82+.15*q()});}
      if(L===2){
        lointains.push({c:add(T[7],[0,-1.15,0]),az:phase,id:14});
        for(const {c,az,id} of lointains){if(saison==='hiver'&&id%4!==1)continue;
          const q=R(7,id),l=saison==='hiver'?.38:1.72+.24*q();
          const centre=c.slice();centre[0]+=vent*.20*(centre[1]/16)**2;centre[2]+=vent*.08;centre[1]=Math.min(centre[1],16-l*.90);
          limiter(centre,l);
          bouquet(feuilles[id%4],centre,h(az,.55,.95),l,l*.81,l*.48,az,4);}
        return pieces.filter(p=>p.tri.length);
      }
      // Les mêmes ancrages pour tous les niveaux : pas de déplacement de couronne.
      for(const {c,az,id,scale} of centres){const q=R(5,id);
        const count=L===0?21:3;
        if(saison==='hiver'&&id%4!==1)continue;
        for(let j=0;j<count;j++){const a=az+j*2.399963+1.0*q(),f=Math.sqrt((j+.6)/count);
          const c2=add(c,h(a,(.10+1.12*f)*scale,1.85*(q()-.46)+.35*f*Math.sin(a*2)));
          c2[0]+=vent*.20*(c2[1]/16)**2;c2[2]+=vent*.08;
          const dir=unit(h(a,.35+.55*q(),.35+.85*q()));
          let l=(L===0?(j%4===0?.48+.18*q():.24+.19*q()):.86+.25*q())*scale;
          if(saison==='hiver')l*=.36;
          const w=l*(.70+.25*q()),d=l*(.23+.16*q());c2[1]=Math.min(c2[1],16-l*1.25);limiter(c2,l);
          const shade=(id*7+j*3)%17,idx=shade<7?0:shade<13?1:shade<16?2:3;
          bouquet(feuilles[idx],c2,dir,l,w,d,q()*TAU,L===0?(j%5===0?4:3):4);
          if(L===0&&j===0&&id<24){const twig=add(c2,mul(dir,-l*.5));tube(rameaux,[c,twig],[.012,.003],3,a,0);}
        }
        if(fruit&&id%2===0){const p=add(c,[.07,-.12,.03]);bouquet(fruit,p,[0,-1,0],saison==='printemps'?.035:.016,.014,saison==='printemps'?.095:.022,az,4);}
      }
      return pieces.filter(p=>p.tri.length);
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
