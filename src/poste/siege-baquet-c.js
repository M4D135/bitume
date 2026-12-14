(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='siege-baquet-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const S=[0,.22,.34,.52,.76,.82,1], U=[-1,-.86,-.60,-.45,-.12,.12,.45,.60,.86,1];
  // Deux fentes abdominales et deux fentes d'épaules, découpées dans les deux peaux.
  const trous=[[1,1],[1,7],[4,3],[4,5]];
  const profil=[ // abscisse, hauteur, demi-largeur, profondeur des ailes
    [0,.36,.19,.213,.055],[.13,.205,.157,.224,.082],
    [.29,-.035,.13,.224,.166],[.41,-.24,.222,.237,.154],
    [.56,-.35,.405,.216,.083],[.70,-.392,.58,.247,.135],
    [.83,-.427,.75,.249,.130],[1,-.452,.922,.177,.038]
  ];
  function courbe(s){
    let i=0; while(i<profil.length-2&&s>profil[i+1][0])i++;
    const a=profil[i],b=profil[i+1],p=profil[Math.max(0,i-1)],q=profil[Math.min(profil.length-1,i+2)];
    const d=b[0]-a[0],t=clamp((s-a[0])/d,0,1),t2=t*t,t3=t2*t;
    return a.slice(1).map((v,j)=>{j++; const m=(b[j]-p[j])/(b[0]-p[0])*d, n=(q[j]-a[j])/(q[0]-a[0])*d;
      return (2*t3-3*t2+1)*v+(t3-2*t2+t)*m+(-2*t3+3*t2)*b[j]+(t3-t2)*n;});
  }
  function repere(s){
    const a=courbe(Math.max(0,s-.0001)),b=courbe(Math.min(1,s+.0001));
    return unit([b[1]-a[1],a[0]-b[0],0]);
  }
  function graine(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function grille(a,n){const r=[];for(let i=0;i<a.length-1;i++)for(let j=0;j<n;j++)r.push(a[i]+(a[i+1]-a[i])*j/n);r.push(a.at(-1));return r;}
  function tranche(a,v){let i=0;while(i<a.length-2&&v>a[i+1])i++;return [i,clamp((v-a[i])/(a[i+1]-a[i]),0,1)];}
  // Coins des ajours rentrés dans la découpe : les trous ne sont pas des decals.
  // Le cuir s'écarte un peu du bord pour laisser visible le jonc en composite.
  function coord(s,u,cuir,fin){
    let a=s,b=u;
    if(cuir){if(s<.22)a+=.018*(1-s/.22);if(s>.82)a-=.021*(s-.82)/.18;
      if(Math.abs(u)>.86)b-=Math.sign(u)*.060*(Math.abs(u)-.86)/.14;}
    for(const [i,j] of trous){
      const s0=S[i],s1=S[i+1],u0=U[j],u1=U[j+1],cs=(s0+s1)/2,cu=(u0+u1)/2;
      if(s<s0-1e-8||s>s1+1e-8||u<u0-1e-8||u>u1+1e-8)continue;
      const x=(s-cs)/((s1-s0)/2),z=(u-cu)/((u1-u0)/2);
      if(Math.abs(x)<.999999&&Math.abs(z)<.999999)continue;
      const f=fin?Math.pow(Math.abs(x)**4+Math.abs(z)**4,-.25):1;
      a=cs+x*(s1-s0)/2*f*(cuir?1.12:1);
      b=cu+z*(u1-u0)/2*f*(cuir?1.10:1);
    }
    return [a,b];
  }
  function peau(s,u,cuir,fin,face,phase){
    const [a,b]=coord(s,u,cuir,fin),[x,y,w,h]=courbe(a),n=repere(a),v=Math.abs(b);
    // Le berceau est transversalement creux. Les ailes se redressent sans angle vif.
    const aile=h*(.28*v*v+.72*v**6);
    let ep=face?0:-.014;
    if(cuir){
      const [,ts]=tranche(S,s),[,tu]=tranche(U,u);
      const quilt=Math.sin(Math.PI*ts)**1.5*Math.sin(Math.PI*tu)**1.3;
      const centre=Math.exp(-((v/.66)**6));
      const renfort=.041*Math.exp(-(((v-.77)/.15)**2));
      const bord=Math.sin(Math.PI*clamp(s,0,1))**.45;
      const relief=(.002+.0004*Math.sin(phase+s*13+u*6))*quilt*centre;
      ep=face?.012+bord*(.010+renfort)+relief:-.002;
    }
    return add([x,y-.025*v**6*Math.max(0,(a-.89)/.11),w*b],mul(n,aile+ep));
  }
  function maillage(piece,p,f){
    // Moyenne angulaire : la diagonale d'une cellule ne marque pas le cuir.
    const ns=p.map(()=>[0,0,0]), normals=[];
    for(const ids of f){
      const [a,b,c]=ids.map(i=>p[i]);const d=unit(cross(sub(b,a),sub(c,a))); normals.push(d);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
    }
    const smooth=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    f.forEach((ids,k)=>piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(smooth[i],normals[k])>.03?smooth[i]:normals[k])]));
  }
  function volume(piece,ss,uu,cuir,fin,phase){
    const n=ss.length*uu.length,w=uu.length,p=[],f=[],edges=new Map();
    for(const face of [true,false])for(const s of ss)for(const u of uu)p.push(peau(s,u,cuir,fin,face,phase));
    function face(a,b,c){f.push([a,b,c],[a+n,c+n,b+n]);for(const [i,j] of [[a,b],[b,c],[c,a]]){
      const key=Math.min(i,j)+','+Math.max(i,j);if(edges.has(key))edges.delete(key);else edges.set(key,[i,j]);}}
    for(let i=0;i<ss.length-1;i++)for(let j=0;j<w-1;j++){
      const s=(ss[i]+ss[i+1])/2,u=(uu[j]+uu[j+1])/2;
      if(trous.some(([k,l])=>s>S[k]&&s<S[k+1]&&u>U[l]&&u<U[l+1]))continue;
      const a=i*w+j,b=a+w;face(a,b,b+1);face(a,b+1,a+1);
    }
    const suivant=new Map();
    for(const [a,b] of edges.values()){f.push([b,a,a+n],[b,a+n,b+n]);suivant.set(a,b);}
    maillage(piece,p,f);
    const boucles=[];
    while(suivant.size){const depart=suivant.keys().next().value,loop=[];let i=depart;
      do{loop.push({p:cuir? p[i]:mul(add(p[i],p[i+n]),.5),n:repere(ss[Math.floor(i/w)])});const j=suivant.get(i);suivant.delete(i);i=j;}while(i!==depart);
      boucles.push(loop);
    }
    return {boucles:boucles.sort((a,b)=>b.length-a.length),surface(s,u){
      const [i,t]=tranche(ss,s),[j,v]=tranche(uu,u),a=i*w+j,b=a+w;
      return t>=v?add(add(mul(p[a],1-t),mul(p[b],t-v)),mul(p[b+1],v)):
        add(add(mul(p[a],1-v),mul(p[b+1],t)),mul(p[a+1],v-t));
    }};
  }
  // Jonc continu, section circulaire réelle, y compris au fond des quatre trous.
  function jonc(piece,path,r,k){
    const p=[],f=[],n=path.length;
    for(let i=0;i<n;i++){
      const {p:c,n:guide}=path[i],t=unit(sub(path[(i+1)%n].p,path[(i+n-1)%n].p));
      const a=unit(sub(guide,mul(t,dot(guide,t)))),b=cross(t,a);
      for(let j=0;j<k;j++){const ang=TAU*j/k;p.push(add(c,add(mul(a,r*Math.cos(ang)),mul(b,r*Math.sin(ang)))));}
    }
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){
      const a=i*k+j,b=i*k+(j+1)%k,c=((i+1)%n)*k+j,d=((i+1)%n)*k+(j+1)%k;
      f.push([a,b,c],[b,d,c]);
    }
    maillage(piece,p,f);
  }
  // Volumes de cuir posés sur le maillage réel, avec fonds de couture en creux.
  function capiton(piece,s0,s1,u0,u1,surface,loin,large){
    const p=[],f=[],cs=(s0+s1)/2,cu=(u0+u1)/2,hs=(s1-s0)/2,hu=(u1-u0)/2;
    function position(s,u,h){return add(surface(s,u),mul(repere(s),h));}
    const contour=[[1,.80],[.80,1],[-.80,1],[-1,.80],[-1,-.80],[-.80,-1],[.80,-1],[1,-.80]];
    if(large&&!loin)for(const i of [7,5,3,1]){const a=contour[i],b=contour[(i+1)%contour.length];
      contour.splice(i+1,0,[(a[0]+b[0])/2,(a[1]+b[1])/2]);}
    const n=contour.length,anneaux=loin?[[1,-.010],[.87,.013]]:[[1,-.010],[.97,.008],[.79,.015]];
    for(const [r,h] of anneaux)for(const [c,d] of contour)p.push(position(cs+hs*r*c,cu+hu*r*d,h));
    const k=anneaux.length*n;p.push(position(cs,cu,.020),position(cs,cu,-.016));
    for(let j=0;j<n;j++){
      const v=(j+1)%n;
      for(let i=0;i<anneaux.length-1;i++){const a=i*n+j,b=i*n+v;f.push([a,b,a+n],[b,b+n,a+n]);}
      f.push([k-n+j,k-n+v,k],[v,j,k+1]);
    }
    maillage(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1.1,souplesse:0,rayon:.60,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,phase=(Math.imul(graine(o.graine)^0x85ebca6b,0x9e3779b1)>>>0)/4294967296*TAU;
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const coque=piece('coque-carbone',7.125,[.017,.020,.023]);
      const {boucles:loops}=volume(coque,grille(S,loin?1:2),grille(U,loin?1:2),false,!loin,phase);
      const cuir=piece('cuir-capitonne',28,[.025,.022,.021]);
      const garniture=volume(cuir,grille(S,loin?1:3),grille(U,loin?1:2),true,!loin,phase);
      const pads=piece('capitons-bombes',28,[.029,.026,.024]);
      if(!loin){
        const rangs=[[.154,.28],[.284,.42],[.424,.55],[.554,.67],[.674,.75]];
        for(const [a,b] of rangs)for(const [c,d] of [[-.59,-.20],[-.193,.193],[.20,.59]])capiton(pads,a,b,c,d,garniture.surface,false,false);
        capiton(pads,.032,.15,-.59,.59,garniture.surface,false,true);
        capiton(pads,.835,.976,-.62,.62,garniture.surface,false,true);
        jonc(piece('bord-roule',7.125,[.027,.030,.033]),loops[0],.009,6);
        const passe=piece('passes-harnais',7.375,[.018,.019,.021]);
        for(const loop of garniture.boucles.slice(1))jonc(passe,loop,.006,6);
      }else{
        for(const [a,b] of [[.06,.20],[.40,.56],[.60,.74]])capiton(pads,a,b,-.59,.59,garniture.surface,true,false);
      }
      // Ancrage au sol exact et indépendant du niveau, sans écraser les normales.
      let min=Infinity;const uniques=new Set();for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){min=Math.min(min,t[i][1]);uniques.add(t[i]);}
      for(const p of uniques)p[1]-=min;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
