(function(B){'use strict';B.poste=B.poste||{};
  // Demi-train droit, x avant, y haut, z vers la roue. Cotes en mètres.
  // L'écart hors tout de 750 mm est invariant ; miroir possible au montage.
  const NOM='triangle-double-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function repere(a,b){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.95?[0,1,0]:[1,0,0]));
    return [w,u,cross(w,u)];
  }
  // Profil axial fermé, facettes orientées ; normales analytiques sur les
  // flancs et plans distincts aux extrémités usinées, sans effet de gourde.
  function profil(piece,a,b,sections,n){
    const [w,u,v]=repere(a,b), rings=[], ns=[];
    for(const [t,rx,ry,dx=0] of sections){
      const c=add(mix(a,b,t),mul(u,dx));
      rings.push(Array.from({length:n},(_,i)=>{
        const q=i*TAU/n;return add(c,add(mul(u,rx*Math.cos(q)),mul(v,ry*Math.sin(q))));
      }));
    }
    for(let k=0;k<rings.length;k++){
      const [,rx,ry]=sections[k], prev=rings[Math.max(0,k-1)], next=rings[Math.min(rings.length-1,k+1)];
      ns.push(rings[k].map((p,i)=>{
        const q=i*TAU/n, tang=add(mul(u,-rx*Math.sin(q)),mul(v,ry*Math.cos(q)));
        return unit(cross(tang,sub(next[i],prev[i])));
      }));
    }
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,A=rings[k],C=rings[k+1],N=ns[k],M=ns[k+1];
      piece.tri.push([A[i],A[j],C[j],N[i],N[j],M[j]],[A[i],C[j],C[i],N[i],M[j],M[i]]);
    }
    const last=rings.length-1, back=mul(w,-1);
    for(let i=1;i<n-1;i++){
      piece.tri.push([rings[0][0],rings[0][i+1],rings[0][i],back,back,back],
        [rings[last][0],rings[last][i],rings[last][i+1],w,w,w]);
    }
  }
  function hash(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1,souplesse:0,rayon:.46,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const patine=(hash(o.graine)%997)/997;
    const pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,mat,couleur,tri:[],groupe:NOM};pieces.push(p);return p;};
    const haut=piece('triangle-superieur',17,[.022,.025,.028]);
    const bas=piece('triangle-inferieur',17,[.019,.022,.025]);
    const poussee=piece('biellette-poussee',17,[.028,.031,.034]);
    const pivots=piece('douilles-ancrage',17,[.030,.032,.035]);
    const cages=piece('cages-rotules',17,[.028,.030,.032]);
    const rotules=piece('rotules-acier',1.125,[.22,.215,.20]);
    const fusee=piece('porte-moyeu',7,[.040,.043,.046]);
    const moyeu=piece('moyeu',1.125,[.10,.105,.11]);
    const vis=piece('boulonnerie',1.125,[.22,.21,.19]);
    const joints=piece('joints-noirs',7.25,[.033,.035,.038]);
    const soudures=loin?null:piece('soudures',17,[.034+patine*.006,.035+patine*.005,.037+patine*.004]);
    const n=loin?6:14;
    function tube(p,a,b,rx,ry=rx){
      profil(p,a,b,loin?[[0,rx,ry],[1,rx,ry]]:
        [[0,rx*.83,ry*.83],[.035,rx,ry],[.94,rx*.93,ry*.93],[1,rx*.78,ry*.78]],n);
    }
    function cyl(p,a,b,r,cotes=n){
      profil(p,a,b,loin?[[0,r,r],[1,r,r]]:[[0,r*.86,r*.86],[.16,r,r],[.84,r,r],[1,r*.86,r*.86]],cotes);
    }
    function bille(p,c,r){
      const a=add(c,[0,-r,0]),b=add(c,[0,r,0]);
      profil(p,a,b,loin?[[.12,r*.65,r*.65],[.88,r*.65,r*.65]]:
        [[.03,r*.34,r*.34],[.17,r*.75,r*.75],[.50,r,r],[.83,r*.75,r*.75],[.97,r*.34,r*.34]],n);
    }
    function ecrou(a,b,r){
      profil(vis,a,b,loin?[[0,r,r],[1,r,r]]:[[0,r*.82,r*.82],[.19,r,r],[.81,r,r],[1,r*.82,r*.82]],6);
    }
    const H=[-.016,.244,.303],L=[.016,.037,.310];
    const ha=[[.187,.252,-.353],[-.182,.243,-.353]],ba=[[.216,.061,-.353],[-.218,.069,-.353]];
    // Les deux V sont indépendants ; le supérieur est plus court dans l'axe x.
    for(const [p,points,c,rx,ry] of [[haut,ha,H,.013,.0085],[bas,ba,L,.014,.0095]]){
      for(const a of points){
        tube(p,a,c,rx,ry);
        const x=a[0];
        cyl(pivots,[x-.025,a[1],a[2]],[x+.025,a[1],a[2]],.022);
        ecrou([x+.025,a[1],a[2]],[x+.035,a[1],a[2]],.013);
        if(!loin)profil(vis,[x-.029,a[1],a[2]],[x-.025,a[1],a[2]],[[0,.016,.016],[1,.016,.016]],8);
        if(!loin){
          const s=mix(a,c,.052),t=mix(a,c,.064);
          profil(soudures,s,t,[[0,rx*.96,ry*.96],[.5,rx*1.12,ry*1.12],[1,rx*.96,ry*.96]],8);
          const q=mix(a,c,.94),r=mix(a,c,.95);
          profil(soudures,q,r,[[0,rx*.95,ry*.95],[.5,rx*1.1,ry*1.1],[1,rx*.95,ry*.95]],8);
        }
      }
      cyl(cages,add(c,[0,-.013,0]),add(c,[0,.013,0]),.023);
      bille(rotules,add(c,[0,p===haut?-.013:.013,0]),.014);
      if(!loin)cyl(joints,add(c,[0,p===haut?-.027:.019,0]),add(c,[0,p===haut?-.019:.027,0]),.013);
    }
    // Tige de poussée de la rotule basse vers l'ancrage intérieur haut.
    const P=[.011,.052,.273],Q=[-.067,.304,-.289];
    tube(poussee,P,Q,.0095,.0085);
    if(!loin)for(const t of [.075,.895])ecrou(mix(P,Q,t),mix(P,Q,t+.021),.012);
    for(const c of [P,Q]){
      cyl(cages,add(c,[-.014,0,0]),add(c,[.014,0,0]),.015);
      if(!loin){cyl(rotules,add(c,[-.018,0,0]),add(c,[.018,0,0]),.007);ecrou(add(c,[.018,0,0]),add(c,[.023,0,0]),.009);}
    }
    // Porte-moyeu forgé : étroit aux articulations, renflé au roulement.
    profil(fusee,[0,0,.306],[0,.266,.306],loin?
      [[0,.012,.014],[.52,.045,.033],[1,.013,.015]]:
      [[0,.010,.012],[.07,.021,.022],[.25,.025,.025],[.43,.044,.035],[.57,.046,.036],[.76,.025,.024],[.93,.020,.021],[1,.010,.012]],loin?8:16);
    const C=[0,.144,.310];
    cyl(moyeu,add(C,[0,0,-.034]),add(C,[0,0,.047]),.047,loin?8:20);
    cyl(joints,add(C,[0,0,.047]),add(C,[0,0,.054]),.036,loin?8:16);
    cyl(moyeu,add(C,[0,0,.054]),add(C,[0,0,.065]),.026,loin?8:16);
    if(!loin){
      for(let i=0;i<4;i++){
        const a=i*TAU/4+Math.PI/4,d=[Math.cos(a)*.033,Math.sin(a)*.033,.043];
        const q=add(C,d);ecrou(q,add(q,[0,0,.008]),.005);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
