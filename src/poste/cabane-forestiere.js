(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'cabane-forestiere', TAU = 2 * Math.PI;
  // Gris argenté du bois non peint, ardoises humides et bois de chauffe frais.
  // RGB linéaires ; toutes les dimensions sont en mètres.
  const PALETTE = {
    pierre: [23, [.115, .121, .113]],
    gris: [26, [.225, .231, .214]],
    clair: [26, [.251, .252, .230]],
    sombre: [26, [.184, .190, .176]],
    menuiserie: [26, [.095, .077, .056]],
    ardoise: [23, [.066, .078, .083]],
    ardoiseClaire: [23, [.089, .100, .105]],
    brique: [23, [.181, .116, .085]],
    vitre: [17, [.037, .058, .061]],
    fer: [7, [.047, .043, .036]],
    lampe: [17, [.92, .57, .19]],
    ecorce: [26, [.103, .066, .038]],
    coupe: [26, [.46, .315, .167]],
    cerne: [26, [.265, .155, .077]]
  };
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 110;
  }
  function rng(s) {
    return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  // Prismes convexes fermés. Les plis de charpente restent francs ; les
  // courbes des cylindres sont lissées radialement, avec bouchons indépendants.
  const F = [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];
  function poly(p,v,faces) {
    const c=mul(v.reduce(add,[0,0,0]),1/v.length);
    for(const f of faces) {
      for(let i=1;i<f.length-1;i++) {
        let a=v[f[0]], b=v[f[i]], d=v[f[i+1]], n=cross(sub(b,a),sub(d,a));
        if(dot(n,sub(a,c))<0) { [b,d]=[d,b]; n=mul(n,-1); }
        n=unit(n); p.tri.push([a,b,d,n,n,n]);
      }
    }
  }
  function box(p,x0,x1,y0,y1,z0,z1) {
    poly(p,[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],
      [x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],F);
  }
  function prism(p,x0,x1,yz) {
    const n=yz.length,v=[...yz.map(q=>[x0,...q]),...yz.map(q=>[x1,...q])];
    const f=[Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>n+i)];
    for(let i=0;i<n;i++){let j=(i+1)%n;f.push([i,j,j+n,i+n]);}
    poly(p,v,f);
  }
  function tube(p,a,b,ra,rb,n,phase,fac) {
    const w=unit(sub(b,a)), u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])), v=cross(w,u);
    const q=[],r=[],ns=[];
    for(let i=0;i<n;i++) {
      const t=phase+i*TAU/n, d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t))), k=fac?fac[i]:1;
      q.push(add(a,mul(d,ra*k))); r.push(add(b,mul(d,rb*k)));
      ns.push(unit(add(d,mul(w,(ra-rb)*k/Math.hypot(...sub(b,a))))));
    }
    const tri=(x,y,z,nx,ny,nz)=>p.tri.push([x,y,z,nx,ny,nz]);
    for(let i=0;i<n;i++) {const j=(i+1)%n;
      tri(q[i],q[j],r[j],ns[i],ns[j],ns[j]); tri(q[i],r[j],r[i],ns[i],ns[j],ns[i]);
      // Les capots ont leur normale axiale, pas celle de la tranche d'écorce.
      tri(a,q[j],q[i],mul(w,-1),mul(w,-1),mul(w,-1)); tri(b,r[i],r[j],w,w,w);
    }
  }
  B.poste[NOM] = {
    placement: { recul:[4.5,13], pas:120, souplesse:0, rayon:3.85, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, g=seed(o.graine);
      const random=rng(g), pieces=[], index=Object.create(null);
      const P=k=>{
        if(!index[k]) {const [mat,couleur]=PALETTE[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}
        return index[k];
      };
      const gris=()=>{const r=random();return P(r<.20?'clair':r<.40?'sombre':'gris');};
      const toit=()=>P(random()<.25?'ardoiseClaire':'ardoise');
      const trim=P('menuiserie');
      // Corps de 5 x 4, assise à y=0. Le bardage recouvre l'ossature sombre.
      box(P('pierre'),-2.5,2.5,0,.225,-2,2);
      box(trim,-2.425,2.425,.225,2.59,-1.925,1.925);
      prism(P('sombre'),-2.425,2.425,[[2.59,-1.925],[2.59,1.925],[3.64,0]]);
      // Façades : u horizontal, d profondeur dirigée vers l'extérieur.
      const murs=[
        {axe:0,s:1,b:2.5,l:1.955,ouv:[[-.98,.82,1.02,1.79,'fen'],[.60,.91,.235,2.19,'porte']]},
        {axe:0,s:-1,b:2.5,l:1.955,ouv:[[-.55,.76,1.08,1.79,'fen']]},
        {axe:2,s:1,b:2,l:2.455,ouv:[[-.69,.99,1.02,1.79,'fen'],[1.18,.67,1.10,1.79,'fen']]},
        {axe:2,s:-1,b:2,l:2.455,ouv:[[-.92,.91,1.02,1.79,'fen']]}
      ];
      const pos=(m,u,y,d)=>m.axe===0?[m.s*(m.b+d),y,u]:[u,y,m.s*(m.b+d)];
      function panel(p,m,u0,u1,y0,y1,d0,d1,haut=d1) {
        poly(p,[pos(m,u0,y0,d0),pos(m,u1,y0,d0),pos(m,u1,y1,d0),pos(m,u0,y1,d0),
          pos(m,u0,y0,d1),pos(m,u1,y0,d1),pos(m,u1,y1,haut),pos(m,u0,y1,haut)],F);
      }
      let fentes=0;
      for(const m of murs) {
        const n=loin?2:13, pas=(2.59-.23)/n;
        for(let i=0;i<n;i++) {
          const y0=.23+i*pas+.008,y1=.23+(i+1)*pas-.008;
          // Les vraies ouvertures restent en retrait ; la rangée est débitée
          // sur leurs montants avant de répartir les joints verticaux.
          let segments=[[-m.l,m.l]];
          for(const [u,w,bas,haut] of m.ouv) if(!loin&&y0<haut&&y1>bas) {
            const a=u-w/2,b=u+w/2,next=[];
            for(const [l,r] of segments){if(l<a)next.push([l,Math.min(r,a)]);if(r>b)next.push([Math.max(l,b),r]);}
            segments=next.filter(([l,r])=>r-l>.025);
          }
          for(const [a,b] of segments) {
            const count=loin?1:Math.max(1,Math.ceil((b-a)/2.9));
            let start=a;
            for(let j=0;j<count;j++) {
              const end=j===count-1?b:a+(b-a)*(j+1+(random()-.5)*.25)/count;
              const ep=.023+.006*random();
              panel(gris(),m,start+.003,end-.003,y0,y1,-.074,ep,-.028);
              if(!loin&&fentes<18&&end-start>.45&&random()<.40) {
                const u=start+.07+(end-start-.24)*random(), len=.13+.33*random(), yy=y0+.019+.055*random();
                const d=ep+(-.028-ep)*(yy-y0)/(y1-y0);
                fentes++;
                // Fentes de séchage, affleurantes et parallèles au fil du bois.
                panel(P('sombre'),m,u,Math.min(end-.025,u+len),yy,yy+.004,d-.002,d+.001,d-.0001);
              }
              start=end;
            }
          }
        }
        // Encadrements sombres, appuis avec débord et vitrages reculés.
        for(const [u,w,y0,y1,kind] of m.ouv) {
          const a=u-w/2,b=u+w/2,t=.058;
          panel(trim,m,a-.04,b+.04,y0-.035,y1+.035,-.066,loin?.025:-.025);
          panel(P(kind==='fen'?'vitre':'gris'),m,a+t,b-t,y0+t,y1-t,-.024,loin?.029:-.008);
          if(!loin||kind==='porte') {
          panel(trim,m,a-t,a+t,y0-.04,y1+.05,-.015,.043);
          panel(trim,m,b-t,b+t,y0-.04,y1+.05,-.015,.043);
          panel(trim,m,a+t+.004,b-t-.004,y1-t,y1+.045,-.012,.045);
          }
          if(kind==='fen') {
            panel(trim,m,a-.09,b+.09,y0-.07,y0+t-.004,-.01,.087);
            if(!loin) {
              panel(trim,m,u-.019,u+.019,y0+t+.005,y1-t-.005,-.006,.017);
              const y=(y0+y1)/2;
              panel(trim,m,a+t+.006,b-t-.006,y-.019,y+.019,-.005,.019);
            }
          } else {
            if(!loin) {
              for(let j=1;j<5;j++){const v=a+t+(w-2*t)*j/5;panel(P('sombre'),m,v-.004,v+.004,y0+.065,y1-.065,-.007,.001);}
              panel(trim,m,a+.07,b-.07,y0+.29,y0+.37,-.006,.026);
              panel(trim,m,a+.07,b-.07,y1-.33,y1-.25,-.006,.026);
            }
            panel(P('fer'),m,b-.16,b-.085,1.18,1.235,.008,.058);
          }
        }
        // Les pignons ont aussi leurs clins, jusqu'à la panne faîtière.
        if(m.axe===0&&!loin) for(let j=0;j<7;j++) {
          const y0=2.59+j*.145+.004,y1=y0+.135;
          const a=1.925*(3.64-y0)/1.05,b=1.925*(3.64-y1)/1.05;
          if(b<=.025)continue;
          const q=[[-a,y0],[a,y0],[b,y1],[-b,y1]];
          poly(gris(),[...q.map(t=>pos(m,...t,-.08)),...q.map(t=>pos(m,...t,.004))],F);
        }
      }
      for(const x of [-2.47,2.47])for(const z of [-1.97,1.97])box(trim,x-.068,x+.068,.225,2.58,z-.068,z+.068);
      if(!loin) {
        // Blocage du soubassement et joints irréguliers en relief.
        for(const s of [-1,1])for(let i=0;i<9;i++){
          const x=-2.44+i*.542, w=.45+.06*random();
          box(i%3?P('pierre'):P('brique'),x,x+w,.035,.16+.04*random(),s>0?1.986:-2.018,s>0?2.018:-1.986);
        }
      }
      // Toit à deux versants, pente 29°, larmiers et faîtière ; ardoises
      // décalées de demi-module. Le toit déborde du corps de 18 à 20 cm.
      for(const s of [-1,1]) {
        const y=z=>3.77-.54*z;
        const slab=(p,x0,x1,a,b,h,t)=>prism(p,x0,x1,[[y(a)+h,s*a],[y(b)+h,s*b],
          [y(b)+h+t,s*b],[y(a)+h+t,s*a]]);
        slab(P('ardoise'),-2.68,2.68,0,2.20,-.085,.082);
        slab(trim,-2.72,2.72,2.17,2.23,-.13,.14);
        if(!loin) {
          const rows=5, cols=8;
          for(let row=0;row<rows;row++) {
            const a=row*2.2/rows+.005,b=(row+1)*2.2/rows-.002;
            for(let col=0;col<cols+(row%2);col++) {
              const d=5.34/cols, x0=Math.max(-2.67,-2.67+(col-(row%2)*.5)*d)+.006;
              const x1=Math.min(2.67,-2.67+(col+1-(row%2)*.5)*d)-.006;
              if(x1-x0>.035)slab(toit(),x0,x1,a,b,.002,.023+.007*random());
            }
          }
          for(const x of [-2.67,2.67])slab(trim,x-.034,x+.034,.02,2.2,-.12,.126);
          for(let i=0;i<9;i++) {
            const x=-2.35+i*.5875;
            box(trim,x-.028,x+.028,2.51,2.61,s>0?1.95:-2.15,s>0?2.15:-1.95);
          }
        }
      }
      prism(P('ardoiseClaire'),-2.70,2.70,[[3.733,-.14],[3.82,0],[3.733,.14]]);
      // Cheminée maçonnée au tiers arrière, chapeau saillant, conduit sombre.
      box(P('brique'),-1.55,-.91,2.99,4.27,.46,1.00);
      box(P('pierre'),-1.61,-.85,4.27,4.34,.40,1.06);
      box(P('fer'),-1.46,-1.00,4.34,4.355,.54,.92);
      if(!loin) {
        box(P('pierre'),-1.61,-.85,4.341,4.405,.40,.54);
        box(P('pierre'),-1.61,-.85,4.342,4.405,.92,1.06);
        box(P('pierre'),-1.61,-1.46,4.343,4.405,.541,.919);
        box(P('pierre'),-1.00,-.85,4.344,4.405,.541,.919);
      }
      if(!loin)for(let i=0;i<7;i++) {
        const y=3.24+i*.143;
        for(const s of [-1,1]){
          const x=s>0?-.909:-1.551;
          box(P('pierre'),x-.002,x+.002,y,y+.009,.466,.994);
        }
        const z=1.001;
        box(P('pierre'),-1.548,-.912,y,y+.009,z-.002,z+.002);
        if(i<6) {
          const x=-1.55+(i%2?.24:.42);
          box(P('pierre'),x-.004,x+.004,y+.012,y+.139,z-.001,z+.002);
        }
      }
      // Seuil, lampe de garde en verre ambré protégée par un capot de fer.
      box(P('pierre'),2.499,2.79,0,.14,.03,1.19);
      box(P('pierre'),2.50,2.66,.14,.225,.10,1.12);
      box(P('fer'),2.501,2.56,1.99,2.24,-.14,-.035);
      box(P('fer'),2.54,2.73,2.19,2.23,-.116,-.06);
      const lampC=[2.71,2.10,-.09];
      tube(P('lampe'),[lampC[0],1.96,lampC[2]],[lampC[0],2.16,lampC[2]],.075,.09,loin?6:10,0);
      tube(P('fer'),[2.71,2.161,-.09],[2.71,2.23,-.09],.105,.035,loin?5:10,0);
      if(!loin) {
        tube(P('fer'),[2.71,1.94,-.09],[2.71,1.96,-.09],.086,.081,10,0);
        for(let i=0;i<4;i++){const a=i*TAU/4, x=2.71+.083*Math.cos(a),z=-.09+.083*Math.sin(a);tube(P('fer'),[x,1.96,z],[x,2.16,z],.005,.005,4,0);}
      }
      // Bûches en quinconce, face de coupe tournée vers la route (+x).
      // Les disques minces successifs figurent les cernes en relief discret.
      box(trim,2.52,3.10,0,.085,-1.86,-1.78);
      box(trim,2.52,3.10,0,.085,-.79,-.71);
      const rows=loin?[3,2,1]:[5,4,4,3], step=loin?.30:.215;
      for(let row=0;row<rows.length;row++)for(let j=0;j<rows[row];j++) {
        const n=loin?5:7, radius=step*(.49+.035*random()), y=.085+step*(.52+row*.88),
          z=-1.29+(j-(rows[row]-1)/2)*step+.016*(random()-.5),
          start=2.53+.035*random(), end=3.03+.16*random(), phase=random()*TAU;
        const fac=Array.from({length:n},()=>.89+.15*random());
        const a=[start,y,z], b=[end,y+.015*(random()-.5),z+.025*(random()-.5)];
        tube(P('ecorce'),a,b,radius,radius*.98,n,phase,fac);
        const c=[end+.0015,b[1],b[2]];
        tube(P('coupe'),[end-.002,b[1],b[2]],c,radius*.86,radius*.86,n,phase,fac);
        if(!loin) {
          const e=[0,.011*(random()-.5),.012*(random()-.5)];
          for(let k=0;k<2;k++) {
            const r=radius*(.67-k*.11),x=end+.0022+k*.0012;
            tube(P(k%2?'coupe':'cerne'),[x-.0008,c[1]+e[1],c[2]+e[2]],[x,c[1]+e[1],c[2]+e[2]],r,r,n,phase+.1,fac);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
