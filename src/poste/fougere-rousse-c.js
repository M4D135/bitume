(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='fougere-rousse-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>Math.hypot(...a), unit=a=>mul(a,1/norm(a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 459;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Palette linéaire : rachis, cœur, vert clair, transition, cuivre, rouille.
  const palettes={
    printemps:[[.067,.084,.025],[.050,.119,.024],[.098,.177,.034],[.15,.22,.049],[.17,.23,.055],[.14,.19,.037]],
    ete:[[.048,.060,.019],[.027,.073,.014],[.047,.113,.020],[.077,.142,.026],[.110,.155,.029],[.082,.121,.021]],
    automne:[[.080,.049,.018],[.033,.061,.013],[.069,.092,.020],[.142,.103,.025],[.295,.121,.026],[.205,.065,.018]],
    hiver:[[.053,.031,.013],[.069,.045,.016],[.087,.053,.019],[.112,.063,.023],[.132,.057,.020],[.090,.035,.014]]
  };
  // Normales lissées et pondérées par angle, séparées uniquement à la
  // tranche des pennes (pli mince). Toutes les enveloppes sont fermées.
  function surface(piece,p,f,group){
    const n=new Map(), normals=[];
    for(let i=0;i<f.length;i++){
      const a=f[i], d=unit(cross(sub(p[a[1]],p[a[0]]),sub(p[a[2]],p[a[0]])));normals.push(d);
      for(let j=0;j<3;j++){
        const k=a[j],u=sub(p[a[(j+1)%3]],p[k]),v=sub(p[a[(j+2)%3]],p[k]);
        const cle=k+':'+(group?group[i]:0),w=Math.atan2(norm(cross(u,v)),dot(u,v));
        n.set(cle,add(n.get(cle)||[0,0,0],mul(d,w)));
      }
    }
    f.forEach((a,i)=>{
      const d=normals[i];
      const nn=a.map(k=>{const s=n.get(k+':'+(group?group[i]:0));const u=norm(s)>1e-12?unit(s):d;return dot(d,u)>1e-6?u:d;});
      piece.tri.push([...a.map(k=>p[k]),...nn]);
    });
  }
  // Rachis fuselé suivant la courbure réelle, section triangulaire lissée.
  function rachis(piece,curve,tangente,loin,r){
    const ts=loin?[0,.56]:[0,.23,.46,.69,.88],p=[],f=[[0,2,1]];
    ts.forEach(t=>{
      const w=tangente(t),u=unit(cross(w,Math.abs(w[1])>.93?[1,0,0]:[0,1,0])),v=cross(w,u);
      const c=curve(t),rad=r*Math.pow(1-t,.80);
      for(let k=0;k<3;k++){
        const a=TAU*k/3, q=add(c,add(mul(u,rad*Math.cos(a)),mul(v,rad*Math.sin(a))));
        // Le pied reste à y=0, sans vertex sous terre.
        if(t===0)q[1]=0;
        p.push(q);
      }
    });
    for(let j=0;j<ts.length-1;j++)for(let k=0;k<3;k++){
      const a=3*j+k,b=3*j+(k+1)%3;f.push([a,b,b+3],[a,b+3,a+3]);
    }
    const tip=p.length;p.push(curve(1));
    for(let k=0;k<3;k++)f.push([tip-3+k,tip-3+(k+1)%3,tip]);
    surface(piece,p,f);
  }
  // Penne à nervure bombée, recourbure et découpes géométriques alternées.
  // Deux éventails de faces partagent le contour : ni cartes ni billboards.
  function penne(piece,base,axe,largeur,lon,ep,courbe,detail,roll){
    const w=unit(axe),u0=unit(sub(largeur,mul(w,dot(largeur,w)))),n0=cross(w,u0);
    const u=add(mul(u0,Math.cos(roll)),mul(n0,Math.sin(roll))),n=cross(w,u);
    const outline=detail===2?[[0,0],[.18,-.82],[.43,-.48],[.66,-.83],[1,0],[.70,.73],[.46,.43],[.21,.91]]:detail===1?[[0,0],[.20,-.77],[.62,-.80],[1,0],[.65,.73],[.24,.85]]:[[0,0],[.36,-.84],[1,0],[.41,.84]];
    const at=(s,v,h)=>add(base,add(mul(w,s*lon),add(mul(u,v*ep),mul(n,h+courbe*s*s))));
    const p=outline.map(([s,v])=>at(s,v,-Math.abs(v)*ep*.19));
    const top=p.length;p.push(at(.44,0,ep*.23));const bot=p.length;p.push(at(.44,0,-ep*.14));
    const f=[],g=[];for(let j=0;j<outline.length;j++){const k=(j+1)%outline.length;f.push([top,j,k],[bot,k,j]);g.push(1,-1);}
    surface(piece,p,f,g);
  }
  function penneLoin(piece,base,axe,largeur,lon,ep){
    const w=unit(axe),u=unit(sub(largeur,mul(w,dot(largeur,w)))),n=cross(w,u);
    const p=[base,add(base,mul(w,lon)),add(base,add(mul(w,lon*.36),mul(u,ep))),add(base,add(mul(w,lon*.49),add(mul(u,-ep*.82),mul(n,ep*.24))))];
    // Orientation du tétraèdre suivant son centre.
    const c=mul(p.reduce(add,[0,0,0]),.25),f=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
    for(const a of f)if(dot(cross(sub(p[a[1]],p[a[0]]),sub(p[a[2]],p[a[0]])),sub(p[a[0]],c))<0)[a[1],a[2]]=[a[2],a[1]];
    surface(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[.45,3.8],pas:.91,souplesse:.64,rayon:.82,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const hiver=saison==='hiver',printemps=saison==='printemps',vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[],par=Object.create(null),palette=palettes[saison];
      function piece(i){if(!par[i]){par[i]={nom:'poste-'+NOM+'-'+['rachis','coeur','vert','transition','cuivre','rouille'][i],tri:[],mat:27,couleur:palette[i].slice(),groupe:NOM};pieces.push(par[i]);}return par[i];}
      const phase=rng(g)()*TAU;
      // Sept frondes externes retombantes et trois jeunes frondes dressées.
      for(let i=0;i<10;i++){
        const r=rng(g^Math.imul(i+1,0x9e3779b1)),centre=i>=7;
        const a=phase+(centre?(i-7)*TAU/3+.43:i*TAU/7)+.40*(r()-.5);
        const dir=[Math.cos(a),0,Math.sin(a)],lat=[-dir[2],0,dir[0]];
        const reach=(centre?.25+.17*r():.54+.17*r())*(hiver?.87:1);
        const h=(centre?.72+.065*r():.40+.16*r())*(hiver?.78:printemps?.94:1);
        const arc=centre?.65+.10*r():.83+.095*r(),twist=.12*(r()-.5),sway=.05*vent;
        const root=mul(dir,.009+.019*r());
        const curve=t=>add(root,add(mul(dir,reach*(.14*t+.86*Math.pow(t,1.56))),add(mul(lat,twist*t*t+sway*t*t),[0,h*Math.sin(Math.PI*arc*t),0])));
        const tangent=t=>unit(add(mul(dir,reach*(.14+.86*1.56*Math.pow(t,.56))),add(mul(lat,2*(twist+sway)*t),[0,h*Math.PI*arc*Math.cos(Math.PI*arc*t),0])));
        rachis(piece(0),curve,tangent,loin,.0035+.001*r());
        const largeur=(centre?.155:.213)*(.87+.25*r())*(hiver?.78:1);
        const ts=loin?[0,.56,1]:[0,.23,.46,.69,.88,1];
        const ancrer=t=>{let k=1;while(ts[k]<t)k++;const a=curve(ts[k-1]),b=curve(ts[k]);return add(a,mul(sub(b,a),(t-ts[k-1])/(ts[k]-ts[k-1])));};
        const indices=loin?[2,5,7]:[0,1,2,3,4,5,6,7,8];
        for(const j of indices)for(const signe of [-1,1]){
          const q=rng(g^Math.imul(i+1,0x85ebca6b)^Math.imul(2*j+(signe>0?2:1),0xc2b2ae35));
          if(hiver&&j%3===2&&q()<.42)continue;
          const t=.218+.082*j+(signe>0?.014:0)+.018*(q()-.5),base=ancrer(t),tg=tangent(t);
          const taper=Math.pow(1-t,.38)*Math.min(1,.48+1.8*t);
          const lon=largeur*taper*(.88+.24*q())*(loin?1.13:1);
          const axe=add(mul(lat,signe),add(mul(tg,.36+.48*t),[0,-.18-.14*q(),0]));
          const ep=lon*(loin?.32:.212+.045*q());
          // La sénescence part des extrémités, avec des frondes internes vertes.
          const etat=t+(centre?-.28:.06)+.16*(q()-.5);
          const teinte=etat<.43?1:etat<.58?2:etat<.73?3:etat<.87?4:5;
          if(loin)penneLoin(piece(teinte),base,axe,tg,lon,ep);
          else penne(piece(teinte),base,axe,tg,lon,ep,-.006-.010*q(),j===2||j===3?2:j<=4?1:0,.50*(q()-.5));
        }
        if(!loin){const t=.922;penne(piece(centre?3:5),ancrer(t),sub(curve(1),ancrer(t)),lat,norm(sub(curve(1),ancrer(t))),.009,-.002,false,.06);}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
