(function(B){'use strict';B.poste=B.poste||{};
  // Quercus coccifera : sempervirent, buisson calcicole à feuilles sclérifiées.
  const T=2*Math.PI, nom='chene-kermes';
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(x){if(typeof x==='number'&&Number.isFinite(x))return x>>>0;if(typeof x==='string'){let h=2166136261;for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  // Chaque solide est orienté par construction ; lissage pondéré par angle.
  // Les feuilles sont fermées mais possèdent un pli sur leur bord piquant.
  function mesh(p,V,F,centre){const N=V.map(()=>[0,0,0]), faces=[];
    for(const f of F){let [a,b,c]=f;let n=cross(sub(V[b],V[a]),sub(V[c],V[a]));
      if(centre&&dot(n,sub(V[a],centre))<0){[b,c]=[c,b];n=mul(n,-1);}
      n=unit(n);const ids=[a,b,c];faces.push([ids,n]);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(V[ids[(j+1)%3]],V[i]),v=sub(V[ids[(j+2)%3]],V[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=N.map(unit);for(const [ids,n] of faces){p.tri.push([...ids.map(i=>V[i]),...ids.map(i=>dot(smooth[i],n)>0.025?smooth[i]:unit(add(smooth[i],mul(n,1.05))))]);}}
  // Enveloppe oblongue irrégulière, deux couronnes décalées en LOD0.
  function volume(p,c,R,n,deux,r){const V=[add(c,[0,-R[1],0]),add(c,[0,R[1],0])],F=[],k=deux?2:1,phase=r()*T;
    for(let j=0;j<k;j++){const h=deux?(j? .43:-.43):0;for(let i=0;i<n;i++){const a=phase+i*T/n+(j?.15:0),s=.88+.16*r();V.push(add(c,[R[0]*s*Math.cos(a),R[1]*(h+.10*(r()-.5)),R[2]*s*Math.sin(a)]));}}
    for(let i=0;i<n;i++){const a=2+i,b=2+(i+1)%n;F.push([0,b,a]);if(deux)F.push([a,b,b+n],[a,b+n,a+n]);F.push([1,a+(k-1)*n,b+(k-1)*n]);}mesh(p,V,F,c);return {V,F};}
  function branche(p,a,b,rayon){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u),V=[],F=[[0,2,1],[3,4,5]];
    for(let j=0;j<2;j++)for(let i=0;i<3;i++){const t=i*T/3;V.push(add(j?b:a,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),rayon*(j?.45:1))));}
    for(let i=0;i<3;i++){const j=(i+1)%3;F.push([i,j,j+3],[i,j+3,i+3]);}mesh(p,V,F,mix(a,b,.5));}
  // Deux éventails bombés, huit pointes/creux périphériques, nervure centrale.
  function feuille(p,c,u,v,L,W,detail){const n=cross(u,v),outline=detail===2?[[0,0],[.25,-.84],[.47,-.55],[.72,-1],[1,0],[.72,1],[.47,.55],[.25,.84]]:detail===1?[[0,0],[.47,-1],[1,0],[.47,1]]:[[0,0],[.44,-1],[1,0],[.56,1]];
    const base=add(c,mul(u,-L*.43)),V=outline.map(([x,y])=>add(base,add(mul(u,x*L),add(mul(v,y*W),mul(n,-.13*W*Math.abs(y)+.06*W*x)))));
    const milieu=add(base,mul(u,detail?.46*L:.28*L)),haut=add(milieu,mul(n,W*.24)),bas=add(milieu,mul(n,-W*.15));
    if(!detail){V[1]=add(V[1],mul(n,-.13*W));V[3]=add(V[3],mul(n,-.07*W));const mini=Math.min(...V.map(v=>v[1]));if(mini<.005)for(const v of V)v[1]+=.005-mini;mesh(p,V,[[0,1,2],[0,2,3],[0,3,1],[1,3,2]],mul(V.reduce(add),.25));return;}
    const mini=Math.min(haut[1],bas[1],...V.map(v=>v[1]));if(mini<.005)for(const v of [...V,haut,bas])v[1]+=.005-mini;
    // Normales séparées aux bords, arêtes géométriquement soudées.
    for(let cote=0;cote<2;cote++){const centre=cote?bas:haut;const F=[],N=V.map(()=>[0,0,0]);let nc=[0,0,0];
      for(let i=0;i<V.length;i++){const j=(i+1)%V.length,a=cote?j:i,b=cote?i:j,face=unit(cross(sub(V[a],centre),sub(V[b],centre)));F.push([a,b,face]);N[a]=add(N[a],face);N[b]=add(N[b],face);nc=add(nc,face);}
      nc=unit(nc);for(const [a,b,f] of F){const norme=x=>{const z=unit(x);return dot(z,f)>.025?z:f;};p.tri.push([centre,V[a],V[b],norme(nc),norme(N[a]),norme(N[b])]);}}}
  const placement={recul:[.8,5.5],pas:2.4,souplesse:.19,rayon:1.28,raccord:0};
  B.poste[nom]={placement,creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const palette={coeur:[27,[.018,.034,.010]],ombre:[27,[.029,.056,.016]],bois:[26,[.083,.062,.039]],pierre0:[23,[.37,.35,.29]],pierre1:[23,[.25,.25,.22]],coupe:[26,[.145,.106,.049]],fruit:[17,saison==='ete'?[.25,.34,.075]:[.30,.155,.058]],chaton:[27,[.28,.25,.064]]};
    const verts={printemps:[[.074,.146,.032],[.122,.224,.052],[.051,.105,.023],[.17,.25,.071]],ete:[[.037,.091,.022],[.065,.124,.030],[.029,.064,.017],[.09,.145,.041]],automne:[[.040,.085,.023],[.076,.121,.037],[.035,.059,.019],[.104,.134,.050]],hiver:[[.031,.066,.021],[.055,.087,.033],[.026,.050,.020],[.074,.102,.044]]};
    verts[saison].forEach((c,i)=>palette['feuille'+i]=[27,c]);
    const pieces=[],map=Object.create(null),piece=k=>{if(!map[k]){const [mat,couleur]=palette[k];map[k]={nom:'poste-'+nom+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:nom};pieces.push(map[k]);}return map[k];};
    const tir=(fam,i)=>rng(g^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const lobes=[];
    // Un étage périphérique rampant, un étage intermédiaire, cinq bosses de cime.
    for(let i=0;i<26;i++){const r=tir(1,i),etage=i<12?0:i<21?1:2,j=etage===0?i:etage===1?i-12:i-21,n=[12,9,5][etage];
      const a=T*j/n+etage*.39+.27*(r()-.5),dist=[.73,.49,.18][etage]*(.84+.25*r());
      const c=[dist*Math.cos(a),[.34,.66,.91][etage]+.085*(r()-.5),dist*Math.sin(a)*.87];
      const R=[.27+.11*r(),[.24,.27,.20][etage]+.045*r(),.24+.11*r()];lobes.push({c,R,a,etage});}
    for(let i=0;i<26;i++){const {c,R,a,etage}=lobes[i];if(loin&&i<12&&i%2===1)continue;
      if(loin)volume(piece(i%3?'ombre':'coeur'),c,R,6,false,tir(2,i));
      else if(i%2===0)volume(piece(i%3?'ombre':'coeur'),c,R.map(x=>x*.79),6,false,tir(2,i));
      if(!loin&&i<14){const r=tir(3,i);branche(piece('bois'),[.06*Math.cos(a),.032,.06*Math.sin(a)],mix(c,[.10*Math.cos(a),.18,.10*Math.sin(a)],.36),.012+.012*r());}
      if(loin&&i%4!==0)continue;
      const n=loin?1:24;
      for(let j=0;j<n;j++){const r=tir(4,i*24+j),az=a+j*2.39996323+.48*(r()-.5),dy=loin?.65:-.58+1.52*(j+.5)/n;
        const h=Math.sqrt(1-dy*dy),norm=unit([Math.cos(az)*h,dy,Math.sin(az)*h]);
        const radial=loin?.85:.43+.51*r(),pos=add(c,[R[0]*norm[0]*radial,R[1]*norm[1]*radial,R[2]*norm[2]*radial]);
        const ref=Math.abs(norm[1])>.95?[1,0,0]:[0,1,0],side=unit(cross(ref,norm)),up=cross(norm,side),angle=r()*T;
        let u=add(mul(side,Math.cos(angle)),mul(up,Math.sin(angle)));u=unit(add(u,mul(norm,.40+.65*r())));const v=unit(cross(norm,u));
        const detail=loin||j===3||j===17?2:0,L=(loin?.14:detail===2?.095:.15)+r()*(loin?.04:.065),W=L*(detail===2?.29:.38+.14*r());
        feuille(piece('feuille'+Math.floor(r()*4)),add(pos,mul(u,L*.28)),u,v,L,W,detail);}}

    if(!loin)volume(piece('coeur'),[0,.43,0],[.44,.37,.40],4,false,tir(7,0));
    // Glands ovoïdes et cupules séparées. Au printemps, chatons discrets ; en hiver pas de fruit.
    const fruits=loin?1:6;
    if(saison!=='hiver')for(let j=0;j<fruits;j++){const i=(j*4+2)%26,{a,c,R}=lobes[i],r=tir(5,j),base=add(c,[R[0]*.63*Math.cos(a),R[1]*.47,R[2]*.63*Math.sin(a)]);
      if(saison==='printemps'){volume(piece('chaton'),add(base,[0,-.045,0]),[.012,.045,.012],loin?3:6,false,r);continue;}
      const s=saison==='ete'?.74:1;volume(piece('coupe'),base,[.019*s,.012*s,.019*s],loin?3:6,false,r);volume(piece('fruit'),add(base,[0,-.024*s,0]),[.015*s,.027*s,.015*s],6,false,r);}
    // Éclats calcaires disjoints, ancrés exactement sur le plan y=0.
    for(let i=0;i<(loin?3:5);i++){const r=tir(6,i),a=i*2.39996323+.35,dist=.83+.11*r(),h=.065+.05*r();volume(piece('pierre'+i%2),[dist*Math.cos(a),h,dist*Math.sin(a)*.9],[.13+.06*r(),h,.10+.06*r()],loin?3:6,false,r);}
    // Ajuste la hauteur de chaque LOD à 1,20 m et corrige les normales par la
    // transposée inverse de la mise à l'échelle, sans modifier les coordonnées x/z.
    let h=0;for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)h=Math.max(h,t[k][1]);
    const sy=1.2/h,pts=new Map(),ns=new Map();
    for(const p of pieces)for(const t of p.tri)for(let k=0;k<6;k++){const a=t[k],m=k<3?pts:ns;if(!m.has(a))m.set(a,k<3?[a[0],a[1]*sy,a[2]]:unit([a[0],a[1]/sy,a[2]]));t[k]=m.get(a);}
    return pieces;}};
})(globalThis.BITUME=globalThis.BITUME||{});
