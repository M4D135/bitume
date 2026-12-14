(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='flaque-creux-b', TAU=2*Math.PI;
  const palette={eau:[16,[.036,.033,.030]],rive:[17,[.044,.037,.032]],humide:[7,[.068,.056,.049]],enrobe:[7,[.075,.062,.055]],silex:[23,[.164,.145,.119]],schiste:[23,[.103,.097,.088]],basalte:[23,[.052,.045,.040]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 388;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const UP=[0,1,0], DOWN=[0,-1,0];
  function tri(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,(na||n).slice(),(nb||n).slice(),(nc||n).slice()]);
  }
  // Couronne radiale, normale haute continue et fond horizontal. Les
  // jonctions entre matières ont exactement les mêmes sommets de surface.
  function bande(p,inter,exter,ni,ne){
    const n=inter.length, y=-.004;
    const basI=inter.map(v=>[v[0],y,v[2]]),basE=exter.map(v=>[v[0],y,v[2]]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=inter[i],b=inter[j],c=exter[i],d=exter[j],ai=basI[i],bi=basI[j],ce=basE[i],de=basE[j];
      tri(p,a,b,c,ni[i],ni[j],ne[i]);tri(p,b,d,c,ni[j],ne[j],ne[i]);
      tri(p,ai,ce,bi,DOWN,DOWN,DOWN);tri(p,bi,ce,de,DOWN,DOWN,DOWN);
      tri(p,a,ai,b);tri(p,b,ai,bi);
      tri(p,c,d,ce);tri(p,d,de,ce);
    }
  }
  function disque(p,r){
    const n=r.length, haut=[0,r[0][1],0],bas=[0,.0005,0], b=r.map(v=>[v[0],bas[1],v[2]]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      tri(p,haut,r[j],r[i],UP,UP,UP);tri(p,bas,b[i],b[j],DOWN,DOWN,DOWN);
      tri(p,r[i],r[j],b[i]);tri(p,r[j],b[j],b[i]);
    }
  }
  // Octaèdres irréguliers : arêtes encore lisibles, interpolation modérée
  // aux sommets plutôt que des cristaux parfaitement symétriques.
  function granulat(p,centre,rx,rz,h,r){
    const az=r()*TAU, sommet=[centre[0]+rx*(r()-.5)*.8,centre[1]+h,centre[2]+rz*(r()-.5)*.8];
    const fond=[centre[0],centre[1]-.003,centre[2]], v=[sommet,fond];
    for(let i=0;i<4;i++){
      const a=az+(i+.30*(r()-.5))*TAU/4,rr=.75+.25*r();
      v.push([centre[0]+rx*Math.cos(a)*rr,centre[1]+h*(.05+.28*r()),centre[2]+rz*Math.sin(a)*rr]);
    }
    const f=[], sommes=v.map(()=>[0,0,0]);
    for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;f.push([0,k,j],[1,j,k]);}
    for(const ids of f){
      const n=unit(cross(sub(v[ids[1]],v[ids[0]]),sub(v[ids[2]],v[ids[0]])));
      for(const i of ids)for(let k=0;k<3;k++)sommes[i][k]+=n[k];
    }
    const lisses=sommes.map(unit);
    for(const ids of f){
      const [a,b,c]=ids.map(i=>v[i]), n=unit(cross(sub(b,a),sub(c,a)));
      const ns=ids.map(i=>unit(mix(n,lisses[i],.38)));
      tri(p,a,b,c,...ns);
    }
  }
  B.poste[NOM]={
    placement:{recul:[.08,.65],pas:7,souplesse:0,rayon:1.12,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const r=rng(s), phases=Array.from({length:5},()=>r()*TAU), n=loin?12:48;
      const pieces=[], parNom=Object.create(null);
      function piece(k){if(!parNom[k]){const [mat,couleur]=palette[k];parNom[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[k]);}return parNom[k];}
      // Contour continu multi-échelle, deux anses dissymétriques et de
      // petites dents d'usure. Les deux extrêmes x fixent 1,60 m aux deux LOD.
      function profil(a){
        const s=Math.sin(a), c=Math.cos(a);
        const q=1+s*s*(.18*Math.sin(3*a+phases[0])+.105*Math.sin(5*a+phases[1])+.045*Math.sin(11*a+phases[2])+.020*Math.sin(19*a+phases[3])+.060*Math.sin(2*a+phases[4]));
        return [.8*c*q,.004,(.46*s+.045*c)*q];
      }
      const anneaux=[[],[],[],[]];
      for(let i=0;i<n;i++){
        const a=i*TAU/n,w=profil(a),c=Math.cos(a),z=.575*Math.sin(a)+.05625*c;
        const k=.5+.5*Math.sin(4*a+phases[2]), j=.5+.5*Math.sin(7*a+phases[3]);
        const d1=.005+.023*k+.009*j, d2=d1+.016+.045*j, d3=d2+.055+.090*k;
        const point=(d,y)=>[w[0]+d*c,y,w[2]+d*z];
        anneaux[0].push(w);
        anneaux[1].push(point(d1,.008+.005*j));
        anneaux[2].push(point(d2,.012+.004*k));
        anneaux[3].push(point(d3,0));
      }
      // Normales par aire sur le dessus uniquement. Au raccord du plan
      // d'eau la normale reste verticale, la rive n'incline pas le miroir.
      const normales=anneaux.map(a=>a.map(()=>[0,0,0]));
      function acc(k,i,n){for(let a=0;a<3;a++)normales[k][i][a]+=n[a];}
      for(let k=0;k<3;k++)for(let i=0;i<n;i++){
        const j=(i+1)%n,a=anneaux[k][i],b=anneaux[k][j],c=anneaux[k+1][i],d=anneaux[k+1][j];
        const u=cross(sub(b,a),sub(c,a)),v=cross(sub(d,b),sub(c,b));
        acc(k,i,u);acc(k,j,u);acc(k+1,i,u);acc(k,j,v);acc(k+1,j,v);acc(k+1,i,v);
      }
      const ns=normales.map(a=>a.map(unit));
      ns[3]=anneaux[3].map(()=>UP);
      disque(piece('eau'),anneaux[0]);
      if(loin){bande(piece('rive'),anneaux[0],anneaux[2],ns[0],ns[2]);bande(piece('enrobe'),anneaux[2],anneaux[3],ns[2],ns[3]);}
      else{bande(piece('rive'),anneaux[0],anneaux[1],ns[0],ns[1]);bande(piece('humide'),anneaux[1],anneaux[2],ns[1],ns[2]);bande(piece('enrobe'),anneaux[2],anneaux[3],ns[2],ns[3]);}
      // Pierres ancrées dans les triangles réels, certaines mordent sur
      // l'eau sans déformer sa normale. Tirages indépendants par caillou.
      const nb=loin?7:72, teintes=['schiste','silex','basalte','schiste','basalte'];
      for(let i=0;i<nb;i++){
        const q=rng(s^Math.imul(i+1,0x9e3779b1)), t=q()*n, a=Math.floor(t), b=(a+1)%n, u=t-a;
        const rive=i%5<3, bandeI=rive?0:2, bandeE=rive?(loin?2:1):3;
        const v=rive?(.08+.68*q()):(.12+.78*q());
        const A=anneaux[bandeI][a], B=anneaux[bandeI][b], C=anneaux[bandeE][a], D=anneaux[bandeE][b];
        let pos=u+v<=1?mix(mix(A,B,u/(1-v)),C,v):mix(mix(D,C,(1-u)/v),B,1-v);
        if(i%5===0)pos=mix(mix(anneaux[0][a],anneaux[0][b],u),[0,.004,0],.004+.010*q());
        const rayon=.004+.012*q()**1.8, h=.003+.005*q();
        const ancrage=[pos[0],pos[1]-.001,pos[2]];
        granulat(piece(teintes[Math.floor(q()*teintes.length)]),ancrage,rayon,rayon*(.62+.38*q()),h,q);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
