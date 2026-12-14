(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'tronc-hetre-c', TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const gauss = x => Math.exp(-x*x);
  const ecart = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
  function entier(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 456;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h = Math.imul(h^g.charCodeAt(i),16777619);
    return h >>> 0;
  }
  function alea(g) {
    let s = g;
    return () => { s = (s+0x6d2b79f5)>>>0; let t = Math.imul(s^(s>>>15),1|s);
      t ^= t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  // Surfaces fermees, normales lissees par angle; pas de lissage entre volumes.
  function mesh(piece,p,f) {
    const accum = p.map(() => [0,0,0]);
    const faces = f.map(t => {
      const n = unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++) {
        const i=t[j], a=sub(p[t[(j+1)%3]],p[i]), b=sub(p[t[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let k=0;k<3;k++) accum[i][k]+=n[k]*w;
      }
      return n;
    });
    const smooth=accum.map(unit);
    f.forEach((t,i) => piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],faces[i])>0.02?smooth[j]:faces[i])]));
  }
  const mousses = {
    printemps:[[.049,.081,.027],[.083,.113,.039]],
    ete:[[.048,.065,.022],[.075,.086,.031]],
    automne:[[.052,.063,.029],[.071,.082,.037]],
    hiver:[[.033,.047,.021],[.055,.066,.027]]
  };
  B.poste[NOM] = {
    // Nord conventionnel = +x. Fût sans feuillage, fixe au sol.
    placement:{recul:[1.2,6],pas:5.5,souplesse:0,rayon:.48,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const r=alea(entier(o.graine)), phase=r()*TAU, phase2=r()*TAU;
      const saison=Object.hasOwn(mousses,o.saison)?o.saison:'automne';
      const pieces=[], registre=Object.create(null);
      const piece=(nom,mat,couleur)=>registre[nom]||(pieces.push(registre[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM}),registre[nom]);
      const tronc=piece('tronc',26,[.155,.145,.131]);
      // Les cicatrices de branches du hêtre se referment en yeux allongés.
      const yeux=[{a:.35+.30*r(),y:1.47,w:.43,h:.048},
        {a:2.6+.4*r(),y:2.78,w:.47,h:.065},{a:4.7+.35*r(),y:4.04,w:.36,h:.045}];
      const plis=[{a:yeux[0].a,y:1.47},{a:yeux[1].a,y:2.78},{a:yeux[2].a,y:4.04},
        {a:5.3,y:.51},{a:2.0,y:.24}];
      function centre(y) {
        return [.024*Math.sin(y*.75+phase)*y/5+.010*y/5, y, .025*Math.sin(y*.92+phase2)*y/5];
      }
      function surface(a,y,d=0) {
        const c=centre(y), base=.275-.035*Math.max(0,y-1.3)/3.7;
        let rayon=base + (.062+.034*Math.cos(5*a+phase)+.013*Math.sin(7*a+phase2))*Math.exp(-y*6.5);
        rayon += .006*Math.cos(3*a+phase+y*.31)+.0035*Math.sin(5*a-phase2+y*.55);
        rayon += .0035*Math.sin(11*a+phase+y*2.7)+.0023*Math.sin(17*a-y*4.4+phase2);
        rayon += .0028*Math.sin(7*a+phase+8.8*y)*Math.sin(4.3*y+phase2);
        for(const p of plis) {
          const da=ecart(a,p.a), dy=y-p.y-.027*Math.sin(da*2.4);
          rayon+=gauss(da/.87)*(.020*gauss((dy+.043)/.043)-.009*gauss((dy-.003)/.031)+.008*gauss((dy-.047)/.051));
        }
        for(const e of yeux) {
          const q=Math.hypot(ecart(a,e.a)/e.w,(y-e.y)/e.h);
          rayon+=.008*gauss((q-1)/.40)-.004*gauss(q/.62);
        }
        return [c[0]+(rayon+d)*Math.cos(a),y,c[2]+(rayon+d)*Math.sin(a)];
      }
      const ys=loin?[0,.08,.23,.55,1.3,1.47,2.1,2.78,3.4,4.04,4.65,5]:
        [0,.025,.065,.12,.19,.24,.31,.40,.48,.51,.56,.72,.92,1.12,1.3,1.42,1.47,1.52,1.73,1.98,2.24,2.50,2.73,2.78,2.83,3.05,3.28,3.52,3.76,3.99,4.04,4.09,4.36,4.68,5];
      const n=loin?10:26, p=[], f=[];
      for(const y of ys) for(let j=0;j<n;j++) p.push(surface(j*TAU/n,y));
      for(let k=0;k<ys.length-1;k++) for(let j=0;j<n;j++) {
        const a=k*n+j,b=k*n+(j+1)%n,c=a+n,d=b+n;
        f.push([a,c,d],[a,d,b]);
      }
      const bas=p.length, haut=bas+1, fin=(ys.length-1)*n;
      p.push(centre(0),centre(5));
      for(let j=0;j<n;j++){const k=(j+1)%n; f.push([bas,j,k],[haut,fin+k,fin+j]);}
      // Partage de la peau par pigments, sans couper les normales du volume.
      // Les plages restent cohérentes d'un triangle à l'autre et sans texture.
      mesh(tronc,p,f);
      const gris=piece('ecorce-grise',26,[.161,.153,.139]);
      const brun=piece('ecorce-brune',26,[.146,.135,.121]);
      const cendre=piece('ecorce-cendre',26,[.151,.146,.133]);
      const m=mousses[saison], moss=[piece('mousse-ombre',27,m[0]),piece('mousse-pointes',27,m[1])];
      function teinte(a,y) {
        const q=.55*Math.sin(3*a+phase+1.6*y)+.27*Math.sin(7*a-phase2-3*y)+.16*Math.sin(11*a+5*y+phase);
        const limite=.11+.14*(.5+.5*Math.sin(3*a+phase))+.18*gauss((a+.18)/.56);
        if(Math.abs(a)<1.02&&y<limite+.055*Math.sin(10*a+9*y+phase2)) return q>-.07?moss[0]:moss[1];
        return q>.35?gris:q<-.35?brun:q<-.1?cendre:tronc;
      }
      const original=tronc.tri; tronc.tri=[];
      original.forEach((tri,i)=>{
        if(i>=2*n*(ys.length-1)) {tronc.tri.push(tri);return;}
        const y=(tri[0][1]+tri[1][1]+tri[2][1])/3, c=centre(y);
        const a=Math.atan2((tri[0][2]+tri[1][2]+tri[2][2])/3-c[2],(tri[0][0]+tri[1][0]+tri[2][0])/3-c[0]);
        teinte(a,y).tri.push(tri);
      });
      // Coordonnées barycentriques sur le véritable fût triangulé : les placages
      // organiques épousent le support, même quand les anneaux sont simplifiés.
      function peau(a,y,d) {
        const u=((a%TAU+TAU)%TAU)*n/TAU, j=Math.floor(u)%n, t=u-Math.floor(u);
        let k=0; while(k<ys.length-2&&y>ys[k+1]) k++;
        const v=(y-ys[k])/(ys[k+1]-ys[k]);
        const A=p[k*n+j], D=p[(k+1)*n+(j+1)%n];
        const C=v>=t?p[(k+1)*n+j]:p[k*n+(j+1)%n];
        const w=Math.abs(v-t), z=Math.min(v,t), q=A.map((x,i)=>x*(1-w-z)+C[i]*w+D[i]*z);
        q[0]+=Math.cos(a)*d; q[2]+=Math.sin(a)*d; return q;
      }
      // Lentilles fermées, bords arrondis et épaisseur réelle. Deux couronnes
      // irrégulières et un centre; la fermeture arrière pénètre dans le bois.
      function plaque(piece,a,y,w,h,ep,nc,irreg) {
        const pp=[peau(a,y,ep),peau(a,y,-.022)], ff=[];
        const phi=r()*TAU, phi2=r()*TAU;
        for(let i=0;i<nc;i++) {
          const t=i*TAU/nc, v=1+irreg*(.65*Math.sin(3*t+phi)+.35*Math.cos(5*t+phi2));
          for(const [s,d] of [[.58,ep*.84],[1,.0005]]) {
            const da=w*s*v*Math.cos(t), dy=h*s*v*Math.sin(t)+.18*h*s*Math.cos(t);
            pp.push(peau(a+da,Math.max(.001,y+dy),d));
          }
        }
        for(let i=0;i<nc;i++) {
          const j=2+2*i,k=2+2*((i+1)%nc);
          ff.push([0,k,j],[j,k,k+1],[j,k+1,j+1],[1,j+1,k+1]);
        }
        mesh(piece,pp,ff);
      }
      const cicatrice=piece('cicatrices',26,[.105,.093,.081]);
      for(const e of yeux) plaque(cicatrice,e.a,e.y,e.w*.78,e.h*.60,.008,loin?5:10,.18);
      // Mousse en nappe asymétrique sur le quart nord, avec des trous de bois.
      const taches=[[-.88,.13,.27,.09],[-.53,.27,.30,.11],[-.23,.33,.25,.09],[.30,.26,.30,.10],
        [.81,.12,.26,.07],[-.65,.32,.19,.09],[.07,.41,.25,.10],[.54,.23,.19,.08],[-.12,.47,.12,.06],[.22,.065,.18,.05]];
      taches.forEach(([a,y,w,h],i)=>{
        const da=(r()-.5)*.12, dy=(r()-.5)*.020, ep=.003+.004*r();
        if(!loin||[0,1,3,6].includes(i)) plaque(moss[i%2],a+da,Math.max(y+dy,h*.90+.004),w*.68,h*.55,ep,loin?5:8,.37);
      });
      if(!loin){
        // Lichens gris argent en très faible relief, épars et non répétitifs.
        const lichens=piece('lichens',26,[.167,.165,.150]);
        for(let i=0;i<5;i++) plaque(lichens,phase+i*2.39996, .67+i*.82+.16*r(),.065+.085*r(),.018+.035*r(),.004,6,.42);
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
