(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,k) => a.map(v => v*k);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const palette = {
    zinc: [1.125,[.44,.46,.47]], zincClair: [1.125,[.51,.53,.54]],
    embase: [1.125,[.30,.32,.33]], pivot: [1.125,[.34,.36,.37]],
    cerceau: [1.125,[.47,.49,.50]],
    rouge: [29.125,[.64,.025,.018]], blanc: [29.125,[.83,.80,.74]],
    rougeInterieur: [29.125,[.45,.018,.014]], blancInterieur: [29.125,[.65,.62,.56]]
  };
  function phaseGraine(g) {
    let h = 2166136261;
    if (typeof g !== 'string' && !(typeof g === 'number' && Number.isFinite(g))) g = 6;
    for (const c of String(g)) h = Math.imul(h ^ c.charCodeAt(0),16777619);
    return (h>>>0)/4294967296*TAU;
  }
  // Normales lissées avant séparation des bandes de couleur. Les bords francs
  // (ourlets, extrémités métalliques) disposent de leurs propres normales.
  function maillage(p,f,sortie) {
    const n = p.map(() => [0,0,0]);
    for (const [a,b,c] of f) {
      const u = unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      for (const [i,j,k] of [[a,b,c],[b,c,a],[c,a,b]]) {
        const v = sub(p[j],p[i]), w = sub(p[k],p[i]);
        n[i] = add(n[i],mul(u,Math.atan2(Math.hypot(...cross(v,w)),dot(v,w))));
      }
    }
    const l = n.map(unit);
    for (const [a,b,c,mat] of f) {
      const u = unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      // À un pli très serré, ne jamais éclairer une face depuis son envers.
      sortie(mat).tri.push([p[a],p[b],p[c],... [a,b,c].map(i => dot(l[i],u)>1e-6 ? l[i] : u)]);
    }
  }
  function triangle(piece,a,b,c) {
    const n=unit(cross(sub(b,a),sub(c,a)));
    piece.tri.push([a,b,c,n,n,n]);
  }
  function tube(sortie,mat,a,b,r0,r1,N,nuances=false) {
    const w=unit(sub(b,a)), u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w)), v=cross(w,u);
    const p=[], f=[];
    for(let k=0;k<2;k++) for(let j=0;j<N;j++) {
      const t=TAU*j/N;
      p.push(add(k?b:a,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),k?r1:r0)));
    }
    for(let j=0;j<N;j++) {
      const k=(j+1)%N, m=nuances && j%5===1?'zincClair':mat;
      f.push([j,k,k+N,m],[j,k+N,j+N,m]);
      triangle(sortie(mat),a,p[k],p[j]);
      triangle(sortie(mat),b,p[j+N],p[k+N]);
    }
    maillage(p,f,sortie);
  }
  function anneau(sortie,centre,R,r,N,M) {
    const p=[],f=[];
    for(let i=0;i<N;i++) for(let j=0;j<M;j++) {
      const a=TAU*i/N,b=TAU*j/M, rayon=R+r*Math.cos(b);
      p.push(add(centre,[r*Math.sin(b),rayon*Math.cos(a),rayon*Math.sin(a)]));
    }
    for(let i=0;i<N;i++) for(let j=0;j<M;j++) {
      const a=i*M+j,b=((i+1)%N)*M+j,c=((i+1)%N)*M+(j+1)%M,d=i*M+(j+1)%M;
      f.push([a,b,c,'cerceau'],[a,c,d,'cerceau']);
    }
    maillage(p,f,sortie);
  }
  B.poste['manche-air'] = {
    placement: { recul:[4,9], pas:120, souplesse:.9, rayon:2.9, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const vent=Number.isFinite(o.vent)?clamp(o.vent,0,1):.45, loin=o.niveau===1;
      const phase=phaseGraine(o.graine), pieces=[], index=Object.create(null);
      const piece=nom=>{
        if(!index[nom]) { const [mat,couleur]=palette[nom];
          pieces.push(index[nom]={nom:'poste-manche-air-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'manche-air'}); }
        return index[nom];
      };
      // Mât tronconique, embase et palier. Le sommet est à 6 m exactement.
      const C=[.46,5.63,0], R=.34, L=2.20;
      tube(piece,'zinc',[0,0,0],[0,6,0],.067,.041,loin?8:16,true);
      if(loin) tube(piece,'embase',[0,0,0],[0,.16,0],.16,.11,6);
      else {
        tube(piece,'embase',[0,0,0],[0,.035,0],.16,.16,12);
        tube(piece,'embase',[0,.035,0],[0,.16,0],.093,.082,12);
        for(let i=0;i<3;i++) {
          const a=TAU*i/3+Math.PI/6,x=.124*Math.cos(a),z=.124*Math.sin(a);
          tube(piece,'pivot',[x,.035,z],[x,.066,z],.016,.016,6);
        }
      }
      tube(piece,'pivot',[0,5.19,0],[0,5.39,0],.066,.066,loin?5:12);
      tube(piece,'pivot',[0,5.29,0],[.46,5.29,0],.025,.018,loin?5:12);
      const N=loin?10:24, K=loin?5:20;
      anneau(piece,C,R,.012,N,loin?3:5);
      // Courbe de longueur constante : la pente augmente rapidement à vent nul.
      // Le cerceau reste vertical ; la section se dégonfle derrière son ancrage.
      const angle=s=>1.50*Math.pow(1-vent,1.35)*(1-Math.exp(-3.9*s))+.12*vent*s;
      const centres=[C];
      let centre=C;
      // Même intégration dans les deux LOD, sans déplacement des limites de bandes.
      for(let i=1;i<=100;i++) {
        const t=angle((i-.5)/100);
        centre=add(centre,[L/100*Math.cos(t),-L/100*Math.sin(t),
          .025*(1-.5*vent)*(Math.sin(phase+8*i/100)-Math.sin(phase+8*(i-1)/100))]);
        if(i%(100/K)===0) centres.push(centre);
      }
      const p=[],f=[], anneaux=(K+1)*N;
      for(let couche=0;couche<2;couche++) for(let i=0;i<=K;i++) {
        const s=i/K,t=i===0?0:angle(s), centre=centres[i];
        const chute=1-Math.exp(-12*s), gonfle=.19+.81*vent;
        const r=R*(1-.64*s), repli=(1-vent)*chute;
        const nervure=loin?0:.007*Math.pow(Math.cos(Math.PI*5*s),12)*chute
          +.005*Math.exp(-32*(1-s));
        for(let j=0;j<N;j++) {
          const a=TAU*j/N;
          const pli=chute*(.018+.13*(1-vent))*Math.cos((loin?3:6)*a+phase+5*s)
            +chute*(.035+.045*(1-vent))*Math.sin(3*a-phase+11*s);
          const rayon=r*(1+pli)+nervure-(couche?.003:0);
          const h=rayon*Math.cos(a)*(1-.18*repli), z=rayon*Math.sin(a)*(1-(1-gonfle)*chute);
          p.push(add(centre,[Math.sin(t)*h,Math.cos(t)*h,z]));
        }
      }
      for(let i=0;i<K;i++) for(let j=0;j<N;j++) {
        const a=i*N+j,b=i*N+(j+1)%N,c=(i+1)*N+(j+1)%N,d=(i+1)*N+j;
        const mat=Math.floor(i*5/K)%2?'blanc':'rouge';
        f.push([a,b,c,mat],[a,c,d,mat]);
        const k=anneaux,m=mat+'Interieur';
        f.push([a+k,c+k,b+k,m],[a+k,d+k,c+k,m]);
      }
      maillage(p,f,piece);
      // Deux lèvres ouvertes et ourlées : fermeture de l'épaisseur, pas du conduit.
      for(let j=0;j<N;j++) {
        const k=(j+1)%N;
        triangle(piece('rouge'),p[j],p[j+anneaux],p[k+anneaux]);
        triangle(piece('rouge'),p[j],p[k+anneaux],p[k]);
        const a=K*N+j,b=K*N+k;
        triangle(piece('rouge'),p[a],p[b],p[b+anneaux]);
        triangle(piece('rouge'),p[a],p[b+anneaux],p[a+anneaux]);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
