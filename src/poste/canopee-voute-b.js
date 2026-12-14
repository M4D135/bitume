(function(B){'use strict';B.poste=B.poste||{};
  // Voûte de lisière feuillue, suspendue aux houppiers latéraux : x avant,
  // z droite, y haut. Pas de piliers ni de socle au milieu de la chaussée.
  const NOM='canopee-voute-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 372;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle, sur chaque primitive fermée indépendamment.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){const k=t[j],a=sub(p[t[(j+1)%3]],p[k]),b=sub(p[t[(j+2)%3]],p[k]);
        n[k]=add(n[k],mul(face,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=n.map(unit);
    for(const t of f){const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      // Aux bifurcations très obliques, un pli local préserve la face externe.
      piece.tri.push([...t.map(i=>p[i]),...t.map(i=>dot(smooth[i],face)>1e-5?smooth[i]:face)]);}
  }
  function frame(w){const u=unit(cross(Math.abs(w[1])<.94?[0,1,0]:[1,0,0],w));return [u,cross(w,u)];}
  function tube(piece,path,radii,sides,r){
    const p=[],f=[],phase=r()*TAU,fac=Array.from({length:sides},()=>.89+.19*r());
    let lastU;
    for(let k=0;k<path.length;k++){
      const a=path[Math.max(0,k-1)],b=path[Math.min(path.length-1,k+1)],w=unit(sub(b,a));
      // Transport parallèle : pas de retournement du repère dans les coudes.
      let u=lastU?sub(lastU,mul(w,dot(lastU,w))):frame(w)[0];
      u=Math.hypot(...u)<.01?frame(w)[0]:unit(u);lastU=u;const v=cross(w,u);
      for(let i=0;i<sides;i++){const t=phase+i*TAU/sides,rr=radii[k]*fac[i];p.push(add(path[k],add(mul(u,rr*Math.cos(t)),mul(v,rr*Math.sin(t)))));}
    }
    for(let k=0;k<path.length-1;k++)for(let i=0;i<sides;i++){
      const a=k*sides+i,b=k*sides+(i+1)%sides,c=b+sides,d=a+sides;f.push([a,b,c],[a,c,d]);}
    const bottom=p.length,top=bottom+1,end=(path.length-1)*sides;p.push(path[0],path[path.length-1]);
    for(let i=0;i<sides;i++){const j=(i+1)%sides;f.push([bottom,j,i],[top,end+i,end+j]);}
    mesh(piece,p,f);
  }
  // Rameau distal : cône fermé à trois pans, réservé aux petites pousses.
  function brindille(piece,a,b,radius,r){
    const [u,v]=frame(unit(sub(b,a))),p=[b],angle=r()*TAU;
    for(let i=0;i<3;i++){const t=angle+i*TAU/3;p.push(add(a,add(mul(u,radius*Math.cos(t)),mul(v,radius*Math.sin(t)))));}
    mesh(piece,p,[[1,3,2],[1,2,0],[2,3,0],[3,1,0]]);
  }
  // Petit limbe à quatre faces, plié en selle : les deux diagonales
  // sont à des hauteurs distinctes. Tétrèdre fermé, silhouette à 4 sommets.
  function petitLimbe(piece,c,d,l,w,tilt,r){
    const [u0,v0]=frame(d),u=add(mul(u0,Math.cos(tilt)),mul(v0,Math.sin(tilt))),v=cross(d,u);
    const pt=(x,y,z)=>add(c,add(mul(d,l*x),add(mul(u,w*y),mul(v,w*z))));
    const p=[pt(-.5,0,.045),pt(-.16-.17*r(),.43+.08*r(),-.06),pt(.5,0,.025),pt(.05+.18*r(),-.43-.08*r(),-.045)];
    const centre=mul(p.reduce(add,[0,0,0]),.25),f=[[0,1,2],[0,2,3],[0,3,1],[1,3,2]];
    for(const t of f)if(dot(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])),sub(p[t[0]],centre))<0)[t[1],t[2]]=[t[2],t[1]];
    mesh(piece,p,f);
  }
  // Limbe de premier plan à six bords inégaux et nervure bombée.
  function leaf(piece,c,d,l,w,tilt,r){
    const [u0,v0]=frame(d),u=add(mul(u0,Math.cos(tilt)),mul(v0,Math.sin(tilt))),v=cross(d,u);
    const pt=(x,y)=>add(c,add(mul(d,l*x),mul(u,w*y)));
    const p=[pt(-.5,0),pt(-.23,.36+.13*r()),pt(.20,.42+.09*r()),pt(.5,0),pt(.14,-.43-.08*r()),pt(-.29,-.29-.11*r()),
      add(c,mul(v,w*(.075+.08*r()))),add(c,mul(v,-w*(.035+.035*r())))];
    const f=[];for(let i=0;i<6;i++){const j=(i+1)%6;f.push([6,j,i],[7,i,j]);}mesh(piece,p,f);
  }
  function at(path,t){const f=t*(path.length-1),i=Math.min(path.length-2,Math.floor(f));return mix(path[i],path[i+1],f-i);}
  const PALETTES={
    automne:[[.022,.031,.007],[.060,.059,.012],[.150,.096,.016],[.280,.142,.024],[.420,.225,.035],[.62,.36,.06],[.176,.063,.018]],
    printemps:[[.022,.048,.009],[.034,.077,.014],[.060,.123,.023],[.090,.168,.034],[.135,.206,.047],[.204,.285,.063],[.047,.096,.019]],
    ete:[[.018,.032,.006],[.027,.049,.008],[.043,.073,.012],[.063,.100,.017],[.089,.134,.023],[.128,.175,.032],[.033,.061,.012]],
    hiver:[[.052,.035,.015],[.073,.043,.017],[.100,.055,.020],[.142,.074,.025],[.190,.092,.030],[.256,.135,.039],[.081,.041,.016]]
  };
  const ARMATURE=[
    [[-3.20,5.48,-4.76],[-2.63,6.56,-3.35],[-2.15,7.53,-2.16],[-1.47,8.32,1.25]],
    [[-.42,5.28,-4.78],[-.95,6.49,-3.41],[-.91,7.52,-2.05],[-.95,8.64,-.78]],
    [[2.74,5.58,-4.77],[2.43,6.83,-3.47],[1.78,7.75,-1.94],[2.77,8.37,.78]],
    [[-2.85,5.55,4.76],[-2.43,6.77,3.54],[-2.72,7.68,1.90],[-2.89,8.15,-.43]],
    [[.79,5.39,4.77],[.29,6.49,3.27],[.48,7.49,2.13],[1.36,8.36,.83]],
    [[3.15,5.67,4.76],[2.69,6.83,3.52],[2.74,7.83,2.42],[1.32,8.51,-.85]]
  ];
  const BRANCHES=[[-1,1,1],[1,-1,1],[-1,1,-1],[1,-1,1],[-1,1,-1],[-1,1,-1]];
  B.poste[NOM]={placement:{recul:[0,0],pas:8.2,souplesse:.32,rayon:6.11,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(PALETTES,o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0,pieces=[],cache=Object.create(null);
    const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    function piece(k){if(!cache[k]){const bois=k==='ecorce'||k==='rameaux';cache[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat:bois?26:27,couleur:bois?(k==='ecorce'?[.050,.036,.026]:[.077,.050,.029]):PALETTES[saison][+k.slice(1)].slice(),groupe:NOM};pieces.push(cache[k]);}return cache[k];}
    // Trouée non circulaire décentrée, large au sud et resserrée au nord.
    const rg=tirage(1,0),gx=.10+.21*(rg()-.5),gz=.17+.26*(rg()-.5),phase=rg()*TAU;
    function limite(c,m){c=[clamp(c[0],-3.5+m,3.5-m),clamp(c[1],5+m,9-m),clamp(c[2],-5+m,5-m)];
      const dx=(c[0]-gx)/.73,dz=(c[2]-gz)/.83,a=Math.atan2(dz,dx),h=Math.hypot(dx,dz),bord=.99+.17*Math.sin(a*3+phase)+.10*Math.cos(a*5-.6)+m*.86;
      if(h<bord){c[0]=gx+.73*bord*Math.cos(a);c[2]=gz+.83*bord*Math.sin(a);}return c;}
    let index=0;
    function bouquet(a,b,teinte){const id=index++,r=tirage(4,id),d=unit(sub(b,a));
      const bout=limite(add(b,[vent*.12,0,vent*.09]),.12),n=loin?2:saison==='hiver'?2:[14,18,15,17,16][id%5];
      const angle=r()*TAU,taille=(.87+.28*r())*(saison==='printemps'?.78:1),garder=saison!=='hiver'||id%9===2;
      if(loin){if(!garder)return;
        for(let j=0;j<2;j++){const az=angle+j*(1.9+.3*r()),l=(.83+.41*r())*taille;
          const c=limite(add(bout,[.31*Math.cos(az),.13*(r()-.5),.31*Math.sin(az)]),l*.52+.025);
          const out=unit(add([Math.cos(az),.25*(r()-.5),Math.sin(az)],mul(d,.43)));
          petitLimbe(piece('f'+clamp(teinte+j-1,0,6)),c,out,l,l*.82,(r()-.5)*1.58,r);
        }return;
      }
      // Quatre pousses en éventail, de longueurs inégales, chacune porte
      // des limbes alternes ancrés sur elle et non des feuilles flottantes.
      const pousses=[];
      for(let j=0;j<4;j++){
        const az=angle+j*2.39996323+.7*(r()-.5),long=.43+.53*r(),racine=mix(a,bout,.18+.18*r());
        const fin=limite(add(bout,[Math.cos(az)*long,(r()-.68)*.66,Math.sin(az)*long]),.24);
        brindille(piece('rameaux'),racine,fin,.009+.006*r(),r);pousses.push([racine,fin,az]);
      }
      if(!garder)return;
      for(let j=0;j<n;j++){
        const [racine,fin,az]=pousses[j%4],t=.26+.68*(Math.floor(j/4)+.3*r())/Math.ceil(n/4),base=mix(racine,fin,t);
        const theta=az+(j%2?1:-1)*(.64+.62*r()),out=unit([Math.cos(theta),.42*(r()-.5),Math.sin(theta)]);
        const grand=j===0,l=(grand?.43+.23*r():.34+.29*r())*taille,w=l*(grand?.58+.17*r():.61+.17*r());
        const c=limite(add(base,mul(out,l*.5)),l*.52+.025),couleur=clamp(teinte+(r()<.28?1:r()<.25?-1:0),0,6);
        (grand?leaf:petitLimbe)(piece('f'+couleur),c,out,l,w,(r()-.5)*1.80,r);
      }
    }
    for(let i=0;i<ARMATURE.length;i++){
      const r=tirage(2,i),s=i<3?-1:1,main=ARMATURE[i].map((p,k)=>add(p,[(r()-.5)*(.13+.14*k),(r()-.5)*.13,k?(r()-.5)*.20:0]));
      const rayon=.095+.068*r();
      tube(piece('ecorce'),loin?[main[0],main[2],main[3]]:main,loin?[rayon,rayon*.44,.027]:[rayon,rayon*.77,rayon*.45,.023],loin?4:5,r);
      for(let j=0;j<3;j++){
        const q=tirage(3,i*3+j),a=at(main,[.18,.45,.75][j]+.09*(q()-.5)),sx=BRANCHES[i][j];
        const tip=limite([a[0]+sx*(.80+q()*1.34),a[1]+.30+q()*.78,a[2]-s*(.28+q()*1.15)],.50);
        const mid=mix(a,tip,.50);mid[1]+=.14+q()*.23;mid[2]+=(q()-.5)*.34;
        const path=[a,mid,tip],rr=.045+.028*q();
        tube(piece('rameaux'),loin?[a,tip]:path,loin?[rr,.007]:[rr,rr*.61,.006],loin?3:4,q);
        for(let k=0;k<3;k++){
          const u=at(path,[.28,.65,.98][k]+.06*(q()-.5)),az=q()*TAU;
          const b=limite(add(u,[Math.cos(az)*(.23+.25*q()),.11+.18*q(),Math.sin(az)*(.23+.25*q())]),.19);
          const t=clamp(Math.floor(q()*5.8+(Math.abs(b[2])<2? .8:-.25)),0,6);
          bouquet(u,b,t);
        }
      }
      const b=limite(add(main[3],[(r()-.5)*.60,.07,(r()-.5)*.65]),.22);
      bouquet(main[3],b,2+i%4);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
