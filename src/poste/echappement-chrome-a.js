(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='echappement-chrome-a', TAU=2*Math.PI;
  // Deux tubes d'une monoplace ancienne, en metres. Les bouches regardent -x.
  // Teintes d'oxydation lineaires : acier, paille, bronze, violet, bleu, suie.
  const PALETTE={
    chrome:[1.25,[.61,.59,.56]], chaud:[1.25,[.56,.52,.45]],
    paille:[1.25,[.48,.39,.27]], bronze:[1.25,[.39,.30,.23]],
    violet:[1.25,[.33,.29,.37]], bleu:[1.25,[.22,.30,.44]],
    acierbleu:[1.25,[.30,.37,.45]], levre:[1.25,[.70,.68,.64]],
    suie:[7,[.008,.009,.011]], gorge:[1.125,[.065,.058,.052]], depot:[7,[.022,.023,.024]],
    soudure:[1.125,[.35,.30,.27]], collier:[1.125,[.43,.41,.38]],
    visserie:[1.125,[.27,.26,.24]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 321;
  }
  function phase(g,s){let h=Math.imul(g^s,0x9e3779b1);h=Math.imul(h^(h>>>16),0x85ebca6b);return ((h^(h>>>13))>>>0)/4294967296*TAU;}
  function centre(x,s){const u=Math.max(0,Math.min(1,(x+.25)/.37)),t=1-u*u*(3-2*u);return [.039+.067*t,s*(.049+.015*t)];}
  function point(x,r,a,s){const [y,z]=centre(x,s);return [x,y+r*Math.cos(a),z+r*Math.sin(a)];}
  // Section annulaire fermee, parcourue d'abord sur l'extrados vers +x.
  // Les normales angulaires sont partagees entre les plages thermiques : aucune
  // cassure de reflet aux limites de couleur. L'intrados a son propre sens.
  function anneaux(pieces,grilles,teintes){
    const m=grilles.length,n=grilles[0].length,P=grilles.flat(),N=P.map(()=>[0,0,0]),F=[];
    for(let k=0;k<m;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=((k+1)%m)*n+j,d=((k+1)%m)*n+(j+1)%n;
      F.push([a,b,d,teintes[k]],[a,d,c,teintes[k]]);
    }
    for(const f of F){const [a,b,c]=f,normal=unit(cross(sub(P[b],P[a]),sub(P[c],P[a])));
      for(let j=0;j<3;j++){const i=f[j],u=sub(P[f[(j+1)%3]],P[i]),v=sub(P[f[(j+2)%3]],P[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));for(let l=0;l<3;l++)N[i][l]+=normal[l]*w;}}
    const L=N.map(unit);
    for(const f of F){const [a,b,c,mat]=f,face=unit(cross(sub(P[b],P[a]),sub(P[c],P[a])));
      const normale=i=>dot(face,L[i])>1e-5?L[i]:face;
      pieces(mat).tri.push([P[a],P[b],P[c],normale(a),normale(b),normale(c)]);}
  }
  // [x, rayon, teinte du segment suivant, amplitude du bord d'oxyde]
  const PROFIL=[
    [-.300,.045,'levre'],[-.298,.0465,'levre'],[-.291,.047,'acierbleu'],
    [-.269,.047,'bleu',.0035],[-.253,.047,'violet',.004],[-.236,.0465,'bronze',.0042],
    [-.216,.0455,'paille',.0038],[-.200,.0445,'chaud',.004],[-.183,.044,'chrome',.004],
    [-.165,.042,'chrome'],[-.125,.039,'chrome'],[-.065,.036,'chrome'],
    [.025,.035,'chrome'],[.150,.035,'chrome'],[.270,.033,'chrome'],[.300,.033,'levre'],
    [.300,.029,'suie'],[.200,.031,'suie'],[.030,.031,'suie'],[-.120,.034,'suie'],
    [-.250,.041,'suie'],[-.277,.042,'depot'],[-.296,.043,'gorge'],[-.300,.043,'levre']
  ];
  const LOIN=[[-.300,.045,'bleu'],[-.253,.047,'paille',.002],[-.208,.044,'chrome',.002],
    [-.080,.036,'chrome'],[.150,.035,'chrome'],[.300,.033,'levre'],
    [.300,.029,'suie'],[.150,.031,'suie'],[-.080,.032,'suie'],[-.208,.040,'suie'],[-.300,.041,'levre']];
  function tube(piece,n,s,p,loin){const profil=loin?LOIN:PROFIL;
    anneaux(piece,profil.map(([x,r,_,amp=0],k)=>Array.from({length:n},(_,j)=>{
      const a=j*TAU/n,dx=amp*(.67*Math.sin(3*a+p)+.33*Math.sin(7*a+p*.7+k*.27));
      return point(x+dx,r,a,s);
    })),profil.map(v=>v[2]));
  }
  function soudure(piece,n,s,p,x,r){
    // Petites ecailles TIG superposees : ondulation axiale et relief arrondi.
    const profil=[[-.0043,-.0007],[0,.0027],[.0043,-.0007],[0,-.0014]];
    anneaux(piece,profil.map(([dx,dr],k)=>Array.from({length:n},(_,j)=>{
      const a=j*TAU/n,w=Math.sin(7*a+p),q=Math.cos(7*a+p);
      return point(x+dx+.0019*w,r+dr+(k===1?.0009*q:0),a,s);
    })),profil.map(()=> 'soudure'));
  }
  function collier(piece,n,s,loin){const profil=loin?[[.137,.039],[.161,.039],[.149,.0345]]:
    [[.137,.0365],[.139,.039],[.159,.039],[.161,.0365],[.161,.0345],[.137,.0345]];
    anneaux(piece,profil.map(([x,r])=>Array.from({length:n},(_,j)=>point(x,r,j*TAU/n,s))),profil.map(()=> 'collier'));
  }
  function boite(piece,x,y,z,l,h,w){const P=[];
    for(let i=0;i<8;i++)P.push([x+(i&1?1:-1)*l/2,y+(i&2?1:-1)*h/2,z+(i&4?1:-1)*w/2]);
    for(const f of [[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6]]){
      const [a,b,c,d]=f,N=unit(cross(sub(P[b],P[a]),sub(P[c],P[a])));
      piece.tri.push([P[a],P[b],P[c],N,N,N],[P[a],P[c],P[d],N,N,N]);}
  }
  function vis(piece,x,y,z){
    // Tete hexagonale, axe vertical, sans texte ni marque.
    const n=6,r=.0053,h=.004,P=Array.from({length:2*n},(_,i)=>{
      const a=i%n*TAU/n;return [x+r*Math.cos(a),y+(i<n?0:h),z+r*Math.sin(a)];});
    function face(a,b,c){const N=unit(cross(sub(b,a),sub(c,a)));piece.tri.push([a,b,c,N,N,N]);}
    for(let j=0;j<n;j++){const k=(j+1)%n;face(P[j],P[j+n],P[k+n]);face(P[j],P[k+n],P[k]);}
    for(let j=1;j<n-1;j++){face(P[0],P[j],P[j+1]);face(P[n],P[j+1+n],P[j+n]);}
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.33,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),n=loin?12:28;
      const pieces=[],par=Object.create(null);
      const piece=nom=>{if(!par[nom]){const [mat,couleur]=PALETTE[nom];par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[nom]);}return par[nom];};
      for(const s of [-1,1]){const p=phase(g,s);tube(piece,n,s,p,loin);
        if(!loin){soudure(piece,n,s,p,-.165,.042);soudure(piece,n,s,p+1.3,.025,.035);}
        collier(piece,n,s,loin);
        const z=centre(.149,s)[1];
        boite(piece('visserie'),.149,.079,z,.016,.009,.017);
        if(!loin){boite(piece('collier'),.149,.075,z,.021,.007,.022);vis(piece('visserie'),.149,.083,z);}
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
