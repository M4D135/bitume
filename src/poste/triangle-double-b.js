(function(B){'use strict';B.poste=B.poste||{};
  // Un côté de train avant : x avant, y haut, z vers la roue. Cotes en m.
  const NOM='triangle-double-b', TAU=2*Math.PI;
  const palette={
    superieur:[17,[.024,.025,.027]], inferieur:[17,[.030,.031,.033]],
    poussee:[17,[.038,.039,.041]], manchons:[7,[.034,.035,.037]],
    soudures:[7,[.050,.047,.044]], rotules:[7,[.065,.064,.061]],
    axes:[1.125,[.19,.18,.16]], ecrous:[1.125,[.12,.115,.105]],
    pivot:[7,[.056,.059,.063]], moyeu:[1.125,[.115,.12,.128]],
    bagues:[7.25,[.025,.027,.030]], usure:[7,[.086,.081,.074]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Profils fermés, sections elliptiques, lissage angulaire des flancs.
  // Les plans d'extrémité gardent des normales dures (arêtes usinées).
  function tube(p,a,b,profil,n,phase=0,forme=1){
    const w=unit(sub(b,a)), u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])), v=cross(w,u);
    const pts=[], faces=[], normes=[];
    for(const [t,ru,rv] of profil)for(let j=0;j<n;j++){
      const th=phase+j*TAU/n;
      const c=Math.cos(th),s=Math.sin(th), arrondi=x=>Math.sign(x)*Math.pow(Math.abs(x),forme);
      pts.push(add(mix(a,b,t),add(mul(u,ru*arrondi(c)),mul(v,rv*arrondi(s)))));normes.push([0,0,0]);
    }
    for(let k=0;k<profil.length-1;k++)for(let j=0;j<n;j++){
      const i=k*n+j,l=k*n+(j+1)%n;faces.push([i,l,l+n],[i,l+n,i+n]);
    }
    for(const f of faces){
      const q=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(let j=0;j<3;j++){
        const i=f[j],s=sub(pts[f[(j+1)%3]],pts[i]),t=sub(pts[f[(j+2)%3]],pts[i]);
        normes[i]=add(normes[i],mul(q,Math.atan2(Math.hypot(...cross(s,t)),dot(s,t))));
      }
    }
    const ns=normes.map(unit);
    for(const f of faces)p.tri.push([...f.map(i=>pts[i]),...f.map(i=>ns[i])]);
    const k=(profil.length-1)*n, nw=mul(w,-1);
    for(let j=0;j<n;j++){
      const l=(j+1)%n;
      p.tri.push([a,pts[l],pts[j],nw,nw,nw],[b,pts[k+j],pts[k+l],w,w,w]);
    }
  }
  const cyl=(p,a,b,r,n,phase=0)=>tube(p,a,b,[[0,r,r],[1,r,r]],n,phase);
  B.poste[NOM]={placement:{recul:[0,0],pas:1,souplesse:0,rayon:.46,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, bas=o.niveau===1, r=rng(seed(o.graine));
      const pieces=[], index=Object.create(null), n=bas?6:12;
      const part=k=>{if(!index[k]){const [mat,couleur]=palette[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];};
      const jitter=s=>(r()-.5)*s;
      const haut=[.020+jitter(.006),.243+jitter(.004),.287], basExt=[.010+jitter(.006),.048+jitter(.004),.298];
      // Quatre ancrages décalés : chasse, anti-plongée et asymétrie de fabrication.
      const ancrages=[
        [[.194+jitter(.014),.258+jitter(.004),-.347],[-.211+jitter(.015),.273+jitter(.005),-.341]],
        [[.238+jitter(.013),.075+jitter(.006),-.342],[-.235+jitter(.013),.088+jitter(.006),-.344]]
      ];
      for(let k=0;k<2;k++)for(let j=0;j<2;j++){
        const a=ancrages[k][j], ext=k?basExt:haut, b=add(ext,[j?-.009:.011,j?.001:-.001,-.012]);
        const p=part(k?'inferieur':'superieur'), largeur=(k?.0195:.0155)+jitter(.0018), ep=(k?.011:.0087)+jitter(.0011);
        const prof=bas?[[0,largeur,ep],[1,largeur*.75,ep*.92]]:
          [[0,.013,.011],[.055,largeur*.96,ep],[.28,largeur,ep],[.72,largeur*.95,ep*.95],[.94,largeur*.80,ep*.94],[1,.0105,.009]];
        tube(p,a,b,prof,n,jitter(.07));
        // Silentbloc et douille de pivot longitudinal, au ras du châssis.
        const x1=add(a,[-.024,0,0]),x2=add(a,[.024,0,0]);
        const rr=k?.0255:(j?.026:.028);
        tube(part('manchons'),x1,x2,bas?[[0,rr,rr],[1,rr,rr]]:[[0,rr*.83,rr*.83],[.12,rr,rr],[.85,rr,rr],[1,rr*.85,rr*.85]],n);
        if(!bas){
          for(const s of [-1,1]){
            const d=add(a,[s*.025,0,0]),e=add(a,[s*.030,0,0]);
            cyl(part('bagues'),d,e,.020,8);
            cyl(part('axes'),e,add(a,[s*.034,0,0]),.013,8);
          }
          // Cordons fins aux jonctions; pas de bosses arbitraires sur les tubes.
          const c=mix(a,b,.055),d=mix(a,b,.074);
          tube(part('soudures'),c,d,[[0,largeur*.98,ep*1.12],[.45,largeur*1.07,ep*1.21],[1,largeur,ep*1.08]],10,jitter(.04));
          tube(part('soudures'),mix(a,b,.928),mix(a,b,.945),[[0,largeur*.87,ep*1.08],[1,largeur*.86,ep*1.10]],8);
        }
      }
      // Porte-moyeu forgé, légèrement déporté dans le sens longitudinal.
      const pa=[.018,0,.316],pb=[.018,.291,.316];
      tube(part('pivot'),pa,pb,bas?[[0,.017,.020],[.46,.036,.034],[1,.017,.020]]:
        [[0,.014,.017],[.11,.025,.028],[.20,.025,.029],[.32,.021,.027],[.45,.034,.038],[.60,.033,.038],[.73,.019,.025],[.84,.025,.028],[.92,.025,.027],[1,.015,.018]],bas?8:16,0,.68);
      for(const [c,rr] of [[haut,.0225],[basExt,.026]]){
        const a=add(c,[0,-rr*.74,0]),b=add(c,[0,rr*.74,0]);
        tube(part('rotules'),a,b,bas?[[0,rr*.87,rr*.87],[1,rr*.87,rr*.87]]:[[0,rr*.55,rr*.55],[.19,rr*.88,rr*.88],[.48,rr,rr],[.81,rr*.88,rr*.88],[1,rr*.55,rr*.55]],n);
        if(!bas){
          cyl(part('axes'),add(c,[0,-rr*.95,0]),add(c,[0,rr*.95,0]),rr*.48,8);
          cyl(part('ecrous'),add(c,[0,rr*.95,0]),add(c,[0,rr*1.20,0]),rr*.55,6,jitter(.6));
        }
      }
      // Tirant de poussée oblique, réglable et articulé près du triangle inférieur.
      const rp=rng(seed(o.graine)^0x295a4c17);
      const a=[-.094+(rp()-.5)*.010,.354+(rp()-.5)*.008,-.294],b=add(basExt,[-.047,.015,-.054]);
      tube(part('poussee'),a,b,bas?[[0,.009,.009],[1,.009,.009]]:[[0,.009,.009],[.09,.010,.009],[.16,.009,.008],[.85,.009,.008],[.94,.010,.009],[1,.008,.008]],n);
      for(const c of [a,b]){
        const d=add(c,[-.012,0,0]),e=add(c,[.012,0,0]);
        tube(part('rotules'),d,e,bas?[[0,.012,.012],[1,.012,.012]]:[[0,.010,.010],[.25,.016,.016],[.75,.016,.016],[1,.010,.010]],n);
        if(!bas)cyl(part('axes'),add(d,[-.004,0,0]),add(e,[.004,0,0]),.0065,8);
      }
      if(!bas)for(const t of [.09,.88]){
        cyl(part('ecrous'),mix(a,b,t),mix(a,b,t+.027),.013,6,jitter(.6));
        for(let j=0;j<3;j++)cyl(part('axes'),mix(a,b,t+.031+j*.005),mix(a,b,t+.033+j*.005),.0095,6);
      }
      // Flasque de roulement et fusée tournée ; la dernière face fixe z=.375.
      const ha=[.018,.151,.304], hb=[.018,.151,.375];
      tube(part('moyeu'),ha,hb,bas?[[0,.048,.048],[.48,.052,.052],[1,.023,.023]]:
        [[0,.030,.030],[.29,.032,.032],[.38,.043,.043],[.49,.051,.051],[.58,.051,.051],[.64,.027,.027],[.71,.026,.026],[.78,.024,.024],[.95,.024,.024],[1,.022,.022]],bas?10:20);
      if(!bas){
        cyl(part('bagues'),[.018,.151,.353],[.018,.151,.358],.028,16);
        for(let j=0;j<4;j++){
          const th=.32+j*TAU/4, x=.018+.035*Math.cos(th),y=.151+.035*Math.sin(th);
          cyl(part('ecrous'),[x,y,.345],[x,y,.353],.007,6,jitter(.55));
        }
        // Traces de frottement irrégulières sur la partie visible des quatre bras.
        for(let k=0;k<2;k++)for(let j=0;j<2;j++){
          const f=ancrages[k][j], e=add(k?basExt:haut,[j?-.009:.011,j?.001:-.001,-.012]);
          const w=unit(sub(e,f));
          for(let l=0;l<2;l++){
            const t=.12+r()*.13,c=add(mix(f,e,t),[0,k?.0107:.0087,0]);
            cyl(part('usure'),c,add(c,mul(w,.004+r()*.007)),.00045+r()*.00022,4);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
