(function(B){'use strict';
  B.poste=B.poste||{};
  // Aubépine monogyne de haie : port serré, bois sombre, feuilles lobées,
  // corymbes de cinq pétales et cenelles. Cotes en mètres, RGB linéaire.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const polar=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function axes(n){const u=unit(cross(Math.abs(n[1])<.9?[0,1,0]:[1,0,0],n));return [u,cross(n,u)];}
  const saisonCouleurs={
    printemps:[[.034,.079,.014],[.049,.135,.022],[.075,.174,.034],[.105,.195,.041]],
    ete:[[.027,.065,.012],[.034,.093,.017],[.055,.128,.022],[.075,.15,.035]],
    automne:[[.078,.073,.018],[.112,.105,.018],[.242,.119,.022],[.208,.058,.018]],
    hiver:[]
  };
  B.poste.aubepine={placement:{recul:[1.7,4],pas:2.5,souplesse:.28,rayon:1.7,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(saisonCouleurs,o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const tir=(i,j=0)=>rng(s^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
    const pieces=[], registre=Object.create(null);
    function piece(n,mat,couleur){return registre[n]||(pieces.push(registre[n]={nom:'poste-aubepine-'+n,mat,couleur:couleur.slice(),groupe:'aubepine',tri:[]}),registre[n]);}
    const bois=piece('bois',26,[.083,.062,.047]), fin=()=>piece('rameaux',26,[.108,.079,.049]);
    const epine=()=>piece('epines',26,[.076,.054,.032]);
    const vert=i=>piece(i===0?'coeur':'feuilles-'+i,27,saisonCouleurs[saison][i]);
    const blanc=i=>piece('fleurs-'+i,27,i?[.91,.86,.75]:[.73,.70,.61]);
    const fruit=i=>piece('cenelles-'+i,17,i?[.43,.023,.012]:[.255,.009,.006]);
    function plier(p){const t=p[1]/3;return [p[0]+vent*.09*t*t,p[1],p[2]+vent*.025*t*t];}
    // Maillages convexes fermés. Moyenne pondérée par angle, pli local si
    // une normale lissée franchit le plan tangent (base ou pointe aiguë).
    function mesh(pce,pts,faces,oriente=false,pli=false){
      const p=pts.map(plier), centre=mul(p.reduce(add,[0,0,0]),1/p.length);
      const ns=p.map(()=>[0,0,0]);
      const f=faces.map(src=>{let [a,b,c]=src;let n=cross(sub(p[b],p[a]),sub(p[c],p[a]));
        if(!oriente&&dot(n,sub(p[a],centre))<0){[b,c]=[c,b];n=mul(n,-1);}
        n=unit(n);const ids=[a,b,c];
        for(let i=0;i<3;i++){const k=ids[i],u=sub(p[ids[(i+1)%3]],p[k]),v=sub(p[ids[(i+2)%3]],p[k]);
          ns[k]=add(ns[k],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
        return [ids,n];});
      for(const [ids,n] of f){const normals=ids.map(i=>{const a=ns[i],l=Math.hypot(...a);if(pli||l<1e-12)return n;const v=mul(a,1/l);return dot(v,n)>.08?v:n;});
        pce.tri.push([...ids.map(i=>p[i]),...normals]);}
    }
    function tube(pce,a,b,r0,r1,n){const w=unit(sub(b,a)),[u,v]=axes(w),p=[],f=[];
      for(let j=0;j<2;j++)for(let i=0;i<n;i++){const t=TAU*i/n,rr=j?r1:r0;
        let d=add(mul(u,rr*Math.cos(t)),mul(v,rr*Math.sin(t)));if(!j&&a[1]===0){d[1]=0;d=mul(unit(d),rr);}p.push(add(j?b:a,d));}
      for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}
      for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);mesh(pce,p,f);}
    function pointe(pce,a,b,r,sol=false){const w=unit(sub(b,a)),[u,v]=sol?[[1,0,0],[0,0,1]]:axes(w),p=[b];
      for(let j=0;j<3;j++){const t=j*TAU/3;p.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
      mesh(pce,p,[[1,2,3],[0,1,2],[0,2,3],[0,3,1]]);}
    function fuseau(pce,c,n,u,rx,ry,h,contour){const v=cross(n,u),p=[add(c,mul(n,h)),add(c,mul(n,-h))],f=[];
      for(const [x,y,z=0] of contour)p.push(add(c,add(add(mul(u,x*rx),mul(v,y*ry)),mul(n,z*h))));
      for(let i=0;i<contour.length;i++){const a=i+2,b=(i+1)%contour.length+2;f.push([0,a,b],[1,b,a]);}
      mesh(pce,p,f,true);}
    const losange=[[0,-1],[1,0],[0,1],[-1,0]];
    // Deux lobes latéraux, sinus profonds et apex : contour CCW en vue de dessus.
    const lobe=[[0,-1],[.85,-.37],[.39,.01],[1,.44],[0,1],[-1,.44],[-.39,.01],[-.85,-.37]];
    const fleur=Array.from({length:10},(_,i)=>{const a=i*TAU/10,r=i%2?.54:1;return [r*Math.cos(a),r*Math.sin(a),.24*(i%2)];});
    function feuille(c,d,r,detail,teinte){
      const n=unit([.55*d[0]+.72*(r()-.5),.18+.82*r(),.55*d[2]+.72*(r()-.5)]);
      const [u,v]=axes(n),a=r()*TAU,axe=add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),cot=cross(n,axe);
      const len=.078+.045*r(),large=len*(.62+.25*r());
      if(detail){fuseau(vert(teinte),c,n,axe,large,len,.006,detail===2?lobe:losange);return;}
      // Feuille économique : quatre sommets non coplanaires, silhouette
      // asymétrique en losange, deux faces de part et d'autre du limbe.
      const p=[add(c,mul(cot,-len)),add(c,mul(axe,large)),add(c,add(mul(cot,len),mul(n,.009))),add(c,mul(axe,-large*.82))];
      mesh(vert(teinte),p,[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]);
    }
    const phi=(1+Math.sqrt(5))/2;
    const ico=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(unit);
    const icoFaces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
    function coeur(c,d,r,taille,nc=6,teinte=0){
      const n=unit([d[0]*.23,1,d[2]*.23]),[u,v]=axes(n),a=r()*TAU;
      const axe=add(mul(u,Math.cos(a)),mul(v,Math.sin(a))), axe2=cross(n,axe);
      c=[c[0],Math.min(c[1],3-1.12*taille),c[2]];
      if(nc===10){const p=ico.map(([x,y,z])=>{const rr=taille*(.79+.31*r());return add(c,add(mul(axe,x*rr),add(mul(axe2,z*rr),mul(n,y*rr*.84))));});mesh(vert(teinte),p,icoFaces);return;}
      const anneau=Array.from({length:nc},(_,i)=>{const a=i*TAU/nc,rr=.68+.34*r();return [rr*Math.cos(a),rr*Math.sin(a),.52*(r()-.5)];});
      fuseau(vert(teinte),c,n,axe,taille*(.89+.15*r()),taille*(.89+.16*r()),taille*(.65+.25*r()),anneau);
    }
    // Sept tiges qui s'écartent, dont un axe haut. LOD1 conserve cinq axes.
    for(let i=0;i<7;i++){
      if(loin&&i>=5)continue;
      const r=tir(i),az=i*2.39996323+.35*r(),d=polar(az),lat=polar(az+Math.PI/2);
      const haut=i===0?3:2.05+.71*r(),ray=i===0?.34:.53+.28*r();
      const a=mul(d,.075+.115*r()),b=add(mul(d,ray*.31),[0,haut*.32,0]);
      const c=add(add(mul(d,ray*.81),mul(lat,.13*(r()-.5))),[0,haut*.69,0]);
      const e=add(add(mul(d,ray),mul(lat,.18*(r()-.5))),[0,haut,0]);
      const base=.035+.018*r();
      if(loin){tube(bois,a,b,base,.024,3);pointe(bois,b,e,.024);}
      else{tube(bois,a,b,base,.032,4);tube(bois,b,c,.032,.019,4);pointe(bois,c,e,.019);}
      for(let j=0;j<5;j++){
        if(loin&&(i<4?j%2!==0:j!==0&&j!==3))continue;
        const q=tir(i,j+1),t=.14+j*.18+.022*q(),p=t<.32?mix(a,b,t/.32):t<.69?mix(b,c,(t-.32)/.37):mix(c,e,(t-.69)/.31);
        const ang=az+(j%2?1:-1)*(.35+1.00*q()),dir=polar(ang),cote=polar(ang+Math.PI/2);
        const extension=(.91+.28*q())*(1-.41*t),k=add(add(p,mul(dir,extension)),[0,.13+.24*q(),0]);
        // Couronne en dôme irrégulier ; les rameaux du bas ne dépassent pas la haie.
        const rr=Math.hypot(k[0],k[2]),lim=1.23-.43*Math.max(0,k[1]-2.05);
        if(rr>lim){k[0]*=lim/rr;k[2]*=lim/rr;}k[1]=Math.min(k[1],2.58);
        const z=add(mix(p,k,.58),[0,.043,0]);
        if(loin)pointe(fin(),p,k,.013);else tube(fin(),p,k,.013,.0035,3);
        const thorn=add(add(z,mul(cote,(j%2?1:-1)*(.044+.045*q()))),[0,.025+.018*q(),0]);
        if(!loin||i<4&&j===0||saison==='hiver'&&j===2)pointe(epine(),z,thorn,.0038);
        const sprig=add(add(k,mul(cote,.11*(q()-.5))),[0,.08+.08*q(),0]);
        if(!loin)pointe(fin(),mix(p,k,.71),sprig,.0055);
        if(saison==='hiver'){
          for(let l=0;l<(loin?2:4);l++){const a=mix(p,k,.22+l*.17),w=polar(ang+(l%2?1:-1)*(1.02+.33*q()));
            const b=add(add(a,mul(w,.18+.18*q())),[0,.08+.15*q(),0]);pointe(fin(),a,b,.005);pointe(epine(),mix(a,b,.58),add(b,mul(w,.04)),.0025);}
          continue;
        }
        const g=tir(i,20+j),centre=add(mix(p,k,.81),[0,.065,0]);
        if(loin){coeur(centre,dir,g,.52,10,1+(i+j)%2);if((saison==='printemps'||saison==='automne')&&(j===0||j===4)){
          const c=add(centre,add(mul(dir,.28),[0,.19,0]));c[1]=Math.min(c[1],2.88);pointe(saison==='printemps'?blanc(j%2):fruit(j%2),c,add(c,[0,.06,0]),.043);}
          continue;}
        // Des masses internes modestes cachent le bois, tandis que des
        // limbes séparés, décalés en profondeur, découpent toute la couronne.
        const interieur=add(mix(p,k,.70),[0,.13+.07*g(),0]);
        coeur(interieur,dir,g,.28+.045*g(),10,1+(i+j)%2);
        const nl=saison==='printemps'?6:saison==='automne'?8:14;
        for(let l=0;l<nl;l++){
          const a=ang+l*2.39996323+.9*g(),out=polar(a),offset=.18+.115*g();
          const t=.55+.47*g(),racine=mix(p,k,t),c=add(add(racine,mul(out,offset)),[0,.37*(g()-.21),0]);
          c[1]=Math.min(c[1],2.83);feuille(c,out,g,l===0?2:l<3?1:0,1+Math.floor(g()*3));
        }
        if(saison==='printemps'){
          for(let l=0;l<2;l++){const a=ang+(l-.5)*.23+.10*g(),d=polar(a),c=add(add(centre,mul(d,.29+.035*g())),[0,.17+.08*g(),0]);
            c[1]=Math.min(c[1],2.89);const n=unit([d[0]*.9,.48,d[2]*.9]),[u]=axes(n);
            const corolle=l===0&&i===0?fleur:fleur.filter((_,k)=>k%2===0);
            fuseau(blanc(l%2),c,n,u,.028,.028,.003,corolle);
            pointe(fin(),sprig,c,.0025);if(l===0)pointe(piece('etamines',27,[.38,.19,.075]),c,add(c,mul(n,.008)),.005);}
        }
        if(saison==='automne')for(let l=0;l<2;l++){const a=ang+l*2.094+.2*g(),c=add(add(centre,mul(polar(a),.33+.04*g())),[0,-.12-.06*g(),0]);
          const rad=.015+.006*g();fuseau(fruit(l%2),c,[0,1,0],[1,0,0],rad,rad,rad*1.12,losange);pointe(fin(),sprig,c,.0025);}
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
