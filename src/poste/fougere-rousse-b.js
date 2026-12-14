(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'fougere-rousse-b', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 366;
  }
  function rng(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Teintes linéaires, du coeur frais aux extrémités sénescentes.
  const noms=['rachis','coeur-ombre','coeur-olive','transition','ocre','roux-ombre','cuivre','pointe-seche'];
  const palettes={
    automne:[[.075,.044,.020],[.026,.041,.009],[.057,.082,.017],[.108,.109,.024],[.186,.116,.026],[.146,.063,.018],[.295,.118,.031],[.105,.043,.017]],
    printemps:[[.076,.103,.024],[.033,.069,.012],[.060,.127,.022],[.093,.165,.029],[.115,.183,.034],[.073,.126,.024],[.147,.204,.044],[.100,.153,.028]],
    ete:[[.062,.081,.017],[.022,.052,.010],[.036,.087,.013],[.057,.105,.018],[.076,.118,.021],[.043,.081,.015],[.091,.139,.028],[.064,.099,.020]],
    hiver:[[.064,.034,.016],[.071,.041,.021],[.087,.047,.021],[.114,.061,.024],[.143,.078,.028],[.103,.046,.017],[.185,.084,.025],[.071,.032,.014]]
  };
  // Les deux nappes d'une penne se rejoignent sur un contour commun, mais
  // gardent des normales distinctes au pli mince du bord (pas de faces doublées).
  function lentille(piece,bord,centre,n,epaisseur) {
    const haut=add(centre,mul(n,epaisseur)), bas=add(centre,mul(n,-epaisseur*.65));
    const N=bord.length;
    // Sens du contour vu du dessus. Le même ordre est conservé sur toute la penne.
    let signe=0;
    for(let i=0;i<N;i++) signe+=dot(cross(sub(bord[i],centre),sub(bord[(i+1)%N],centre)),n);
    if(signe<0) bord=bord.slice().reverse();
    for(const [pole,face] of [[haut,1],[bas,-1]]) {
      const normales=bord.map((p,i) => {
        const a=bord[(i+N-1)%N], b=bord[(i+1)%N];
        const u=unit(mul(cross(sub(pole,a),sub(p,a)),-face));
        const v=unit(mul(cross(sub(pole,p),sub(b,p)),-face));
        return unit(add(u,v));
      });
      const np=unit(mul(n,face));
      for(let i=0;i<N;i++) {
        const j=(i+1)%N;
        if(face===1) piece.tri.push([pole,bord[i],bord[j],np,normales[i],normales[j]]);
        else piece.tri.push([pole,bord[j],bord[i],np,normales[j],normales[i]]);
      }
    }
  }
  // Penne lointaine ou apicale : un tétraèdre très aplati, aux deux
  // nappes orientées et au pli légèrement relevé sur une seule épaule.
  function tetra(piece,base,d,w,n,longueur,largeur,r) {
    const p=[base,add(base,add(mul(d,longueur),mul(n,longueur*(r()-.5)*.11))),
      add(base,add(mul(d,longueur*.39),mul(w,largeur))),
      add(base,add(mul(d,longueur*.52),add(mul(w,-largeur*.79),mul(n,Math.max(.00025,largeur*.19)))))];
    const c=mul(p.reduce(add,[0,0,0]),.25);
    for(const f of [[0,1,2],[0,3,1],[0,2,3],[1,3,2]]) {
      let [a,b,z]=f.map(i=>p[i]); let fn=unit(cross(sub(b,a),sub(z,a)));
      if(dot(fn,sub(a,c))<0) { [b,z]=[z,b]; fn=mul(fn,-1); }
      const np=mul(n,dot(n,fn)>0?1:-1);
      const ns=[a,b,z].map(v=>unit(add(fn,mul(np,.22+dot(sub(v,c),d)*.6))));
      piece.tri.push([a,b,z,...ns]);
    }
  }
  // Tube effilé triangulaire : sections transportées le long du rachis.
  function rachis(piece,points,rayon) {
    const p=[], faces=[], N=points.length;
    for(let i=0;i<N;i++) {
      const tang=unit(sub(points[Math.min(N-1,i+1)],points[Math.max(0,i-1)]));
      const u=unit(cross(tang,Math.abs(tang[1])>.98?[1,0,0]:[0,1,0]));
      const v=i===0?cross([0,1,0],u):cross(tang,u);
      const a=i===0?unit(cross(v,[0,1,0])):u;
      const r=rayon*(1-.88*i/(N-1));
      for(let j=0;j<3;j++) {
        const t=TAU*j/3;
        p.push(add(points[i],add(mul(a,r*Math.cos(t)),mul(v,r*Math.sin(t)))));
      }
    }
    faces.push([0,2,1]);
    for(let i=0;i<N-1;i++) for(let j=0;j<3;j++) {
      const a=i*3+j,b=i*3+(j+1)%3,c=b+3,d=a+3;
      faces.push([a,b,c],[a,c,d]);
    }
    faces.push([3*N-3,3*N-2,3*N-1]);
    // u x v = tangente : les anneaux et les flancs sont orientés vers l’extérieur.
    const ns=p.map(()=>[0,0,0]);
    const fn=faces.map(f=>unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]))));
    faces.forEach((f,i)=>f.forEach(j=>{ns[j]=add(ns[j],fn[i]);}));
    faces.forEach((f,i)=>piece.tri.push([...f.map(j=>p[j]),...f.map(j=>{
      const n=unit(ns[j]); return dot(n,fn[i])>.08?n:fn[i];
    })]));
  }
  const silhouettes={
    moyenne:[[0,0],[.29,.83],[.67,.66],[1,0],[.43,-1]],
    decoupee:[[0,0],[.19,.82],[.34,.29],[.51,1],[1,0],[.62,-.95],[.41,-.26],[.24,-.79]]
  };
  function penne(piece,base,d,w,n,longueur,largeur,profil,r) {
    const sens=r()<.5?-1:1, torsion=(r()-.5)*.24;
    const cote=unit(add(w,mul(n,torsion)));
    const normale=unit(cross(d,cote));
    const courbe=(r()-.60)*longueur*.25;
    const point=(u,v) => add(base,add(mul(d,longueur*u),add(mul(cote,largeur*v*sens),mul(normale,courbe*u*u-.14*largeur*Math.abs(v)))));
    const bord=profil.map(([u,v],i)=>point(u,v*(i===0?1:.87+.24*r())));
    lentille(piece,bord,point(.45,0),normale,Math.max(.00016,largeur*.095));
  }
  // Angle, portée horizontale, hauteur aux deux contrôles, hauteur du bout.
  // Les frondes internes sont raides ; certaines externes retombent presque au sol.
  const architecture=[
    [0.03,.69,.76,.73,.19],[.48,.45,1.02,1.01,.57],[1.20,.74,.72,.69,.16],
    [1.92,.52,.89,.95,.42],[2.25,.32,1.04,1.02,.68],[2.93,.75,.70,.60,.13],
    [3.86,.57,.91,.80,.30],[4.32,.37,.98,1.03,.63],[4.92,.74,.66,.58,.10],
    [5.66,.61,.85,.77,.24]
  ];
  const placement={recul:[.45,2.1],pas:1.15,souplesse:.67,rayon:.94,raccord:0};
  B.poste[NOM]={placement,creer(options) {
    const o=options&&typeof options==='object'?options:{};
    const g=seed(o.graine), loin=o.niveau===1;
    const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const alea=rng(g), rotation=alea()*TAU;
    const pieces=[], registre=new Map();
    function piece(k) {
      if(!registre.has(k)) {
        const p={nom:'poste-'+NOM+'-'+noms[k],tri:[],mat:k===0?26:27,couleur:palettes[saison][k].slice(),groupe:NOM};
        registre.set(k,p); pieces.push(p);
      }
      return registre.get(k);
    }
    for(let i=0;i<architecture.length;i++) {
      const r=rng(g^Math.imul(i+1,0x9e3779b1));
      const [az,portee,h1,h2,hb]=architecture[i];
      const angle=az+rotation+(r()-.5)*.39;
      const avant=[Math.cos(angle),0,Math.sin(angle)], cote=[-avant[2],0,avant[0]];
      const hauteur=.9+.18*r(), reach=portee*(.87+.22*r());
      const base=add(mul(avant,.012+.025*r()),mul(cote,(r()-.5)*.035));
      const devers=(r()-.5)*.32, sinuosite=(r()-.5)*.16;
      const fleche= t => {
        const q=1-t;
        const x=reach*(3*q*q*t*.10+3*q*t*t*.63+t*t*t);
        const y=hauteur*(3*q*q*t*h1+3*q*t*t*h2+t*t*t*hb);
        return add(base,add(mul(avant,x),add(mul(cote,devers*t*t+sinuosite*Math.sin(Math.PI*t)),[.085*vent*t*t,y,.034*vent*t*t])));
      };
      const points=Array.from({length:7},(_,j)=>fleche(j/6));
      function axe(t) {
        const a=Math.min(5,Math.floor(t*6));
        return mix(points[a],points[a+1],t*6-a);
      }
      function repere(t) {
        const tang=unit(sub(axe(Math.min(1,t+.025)),axe(Math.max(0,t-.025))));
        const roulis=.32*Math.sin(i*1.7+t*4)+(r()-.5)*.30;
        const n=unit(cross(tang,cote));
        const lateral=unit(add(mul(cote,Math.cos(roulis)),mul(n,Math.sin(roulis))));
        return [tang,lateral,unit(cross(tang,lateral))];
      }
      const maturite=(r()-.5)*.19+(i%3===0?.04:0);
      function teinte(t) {
        const a=t+maturite+(r()-.5)*.17;
        if(a<.37) return 1+(r()<.48?1:0);
        if(a<.54) return 3;
        if(a<.70) return 4;
        if(a<.91) return r()<.53?5:6;
        return r()<.57?7:6;
      }
      if(loin) {
        const milieu=axe(.53), fin=axe(1);
        const tangent=unit(add(unit(sub(milieu,base)),unit(sub(fin,milieu))));
        const u=unit(cross(tangent,cote)), v=cross(tangent,u), bord=[];
        for(let j=0;j<3;j++) bord.push(add(milieu,add(mul(u,.0025*Math.cos(j*TAU/3)),mul(v,.0025*Math.sin(j*TAU/3)))));
        for(let j=0;j<3;j++) {
          const k=(j+1)%3, nj=unit(sub(bord[j],milieu)), nk=unit(sub(bord[k],milieu));
          piece(0).tri.push([fin,bord[j],bord[k],tangent,nj,nk],[base,bord[k],bord[j],mul(tangent,-1),nk,nj]);
        }
        const ligne=t=>t<=.53?mix(base,milieu,t/.53):mix(milieu,fin,(t-.53)/.47);
        for(let j=0;j<3;j++) for(const sens of [-1,1]) {
          const t=.28+j*.235+(sens>0?.033:0)+(r()-.5)*.025;
          const p=ligne(t), [tang,lat,n]=repere(t);
          const d=unit(add(mul(lat,sens),add(mul(tang,.32+.44*t),mul(n,(r()-.6)*.35))));
          const w=unit(cross(n,d));
          const l=(.235-.063*j)*(.75+.4*reach/.69)*(.87+.26*r());
          tetra(piece(teinte(t)),p,d,w,n,l,l*.29,r);
        }
        const [tang,lat,n]=repere(.94);
        tetra(piece(teinte(1)),ligne(.84),tang,lat,n,.12,.024,r);
        continue;
      }
      rachis(piece(0),points,.0044*(.84+.25*r()));
      for(let j=0;j<11;j++) for(const sens of [-1,1]) {
        const t=.15+j*.075+(sens===1?.018:-.008)+(r()-.5)*.016;
        const [tang,lat,n]=repere(t);
        const p=axe(t);
        const enveloppe=Math.pow(clamp((t-.09)/.24,0,1),.68)*Math.pow(clamp((1-t)/.66,0,1),.56);
        const longueur=(.185+.060*r())*enveloppe*(.75+.42*reach/.69)*(1+(r()-.5)*.22);
        const d=unit(add(mul(lat,sens),add(mul(tang,.13+.52*t+.26*r()),mul(n,(r()-.65)*.54))));
        const w=unit(cross(n,d));
        const profil=j===1||j===2||j===4?silhouettes.decoupee:silhouettes.moyenne;
        const largeur=longueur*(j<6?.177:.16)*(.84+.28*r());
        if(j<6) penne(piece(teinte(t)),p,d,w,n,longueur,largeur,profil,r);
        else tetra(piece(teinte(t)),p,d,w,n,longueur,largeur,r);
      }
      const [tang,lat,n]=repere(.94);
      tetra(piece(teinte(1)),axe(.92),tang,lat,n,.075*(.78+.22*r()),.012,r);
    }
    // Hauteur de référence stable pour le placement ; la sénescence couche la touffe.
    const cible={automne:.8,printemps:.67,ete:.78,hiver:.46}[saison];
    let haut=0;
    for(const p of pieces) for(const t of p.tri) for(let j=0;j<3;j++) haut=Math.max(haut,t[j][1]);
    const sy=cible/haut, deja=new Map(), normals=new Map();
    for(const p of pieces) for(const t of p.tri) for(let j=0;j<3;j++) {
      const a=t[j], n=t[j+3];
      if(!deja.has(a)) deja.set(a,[a[0],Math.max(0,a[1]*sy),a[2]]);
      if(!normals.has(n)) normals.set(n,unit([n[0],n[1]/sy,n[2]]));
      t[j]=deja.get(a); t[j+3]=normals.get(n);
    }
    for(const p of pieces) for(const t of p.tri) {
      const f=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
      for(let j=3;j<6;j++) if(dot(f,t[j])<.035) t[j]=unit(add(t[j],mul(f,.22-dot(f,t[j]))));
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
