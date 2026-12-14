(function(B){'use strict';B.poste=B.poste||{};
  // Lisière feuillue, port en cépée évasée : x avant, y haut, z droite.
  // Pas de cartes ni de masses sphériques : rameaux et limbes fermés.
  const TAU=2*Math.PI, nom='buisson-lisiere-c';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const UP=[0,1,0];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 458;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const couleurs={
    automne:[[.022,.031,.007],[.055,.061,.014],[.102,.085,.023],[.182,.112,.021],[.132,.063,.024]],
    ete:[[.020,.037,.008],[.036,.068,.015],[.055,.092,.023],[.077,.116,.030],[.043,.056,.013]],
    printemps:[[.038,.063,.012],[.064,.105,.021],[.091,.139,.032],[.122,.164,.040],[.175,.133,.037]],
    hiver:[[.052,.033,.014],[.073,.043,.018],[.099,.057,.020],[.128,.074,.025],[.103,.046,.017]]
  };
  // Normales d'angle : joint continu sur chaque solide, pas de lissage entre feuilles.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    const fn=f.map(t=>{
      const a=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(a,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }return a;
    });
    const smooth=n.map(unit);
    f.forEach((t,k)=>piece.tri.push(t.map(i=>p[i]).concat(t.map(i=>{
      const a=smooth[i],d=dot(a,fn[k]);
      // Les plis très serrés gardent une normale dans l'hémisphère de la face.
      return d>.025?a:unit(add(a,mul(fn[k],.035-d)));
    }))));
  }
  function tube(piece,axes,radii,cotes,phase,sol){
    const p=[],f=[],w=unit(sub(axes[axes.length-1],axes[0]));
    const u=unit(cross(Math.abs(w[1])>.93?[1,0,0]:UP,w)),v=cross(w,u);
    axes.forEach((c,j)=>{
      for(let k=0;k<cotes;k++){
        const a=phase+TAU*k/cotes,r=radii[j]*(1+.10*Math.sin(3*a+phase));
        let d=add(mul(u,Math.cos(a)*r),mul(v,Math.sin(a)*r));
        if(sol&&j===0)d=[d[0],0,d[2]];
        p.push(add(c,d));
      }
    });
    for(let j=0;j<axes.length-1;j++)for(let k=0;k<cotes;k++){
      const a=j*cotes+k,b=j*cotes+(k+1)%cotes,c=b+cotes,d=a+cotes;
      f.push([a,b,c],[a,c,d]);
    }
    // Les bouchons utilisent un sommet central ; section et côtés restent fermés.
    const last=(axes.length-1)*cotes;
    if(cotes===3)f.push([0,2,1],[last,last+1,last+2]);
    else{const base=p.push(axes[0])-1,tip=p.push(axes[axes.length-1])-1;
      for(let k=0;k<cotes;k++){const next=(k+1)%cotes;f.push([base,next,k],[tip,last+k,last+next]);}}
    mesh(piece,p,f);
  }
  function leaf(piece,base,d,normal,L,W,r,loin,bud){
    const side=unit(cross(normal,d)),up=unit(cross(d,side));
    const fold=L*(.040+.060*r()),twist=(r()-.5)*L*.12,camber=L*(.045+.050*r());
    const q=(t,s,h)=>add(base,add(mul(d,L*t),add(mul(side,W*s),mul(up,h))));
    // Bord non planaire, épaules arrondies, pointe infléchie, nervure bombée.
    const p=loin?[q(0,0,0),q(.44,-1,-fold-twist),q(1,0,-camber),q(.52,1,-fold+twist)]:[
      q(0,0,0),q(.30,-.90,-fold-twist*.65),q(.66,-.81,-fold*.8-twist),
      q(1,0,-camber),q(.68,.75,-fold*.8+twist),q(.31,.93,-fold+twist*.65)
    ];
    const count=p.length,haut=p.push(q(.43,0,camber*.36+(bud?L*.13:L*.016)))-1;
    const bas=p.push(q(.43,0,camber*.36-(bud?L*.13:L*.016)))-1;
    const f=[];
    for(let k=0;k<count;k++){const j=(k+1)%count;f.push([haut,k,j],[bas,j,k]);}
    mesh(piece,p,f);
  }
  B.poste[nom]={placement:{recul:[.65,2.4],pas:2.1,souplesse:.52,rayon:1.15,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const saison=typeof o.saison==='string'&&Object.hasOwn(couleurs,o.saison)?o.saison:'automne',palette=couleurs[saison];
      const pieces=[],by=Object.create(null);
      function piece(n,mat,couleur){if(!by[n]){by[n]={nom:'poste-'+nom+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:nom};pieces.push(by[n]);}return by[n];}
      const wood=piece('tiges',26,[.050,.036,.026]);
      const twig=piece('rameaux',26,[.069,.046,.027]);
      const pick=(a,b)=>rng(g^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      // Sept jets, un côté haut, un creux devant, deux jets obliques bas.
      // La racine, la fourche et les extrémités sont stables entre LOD/saisons.
      const jets=[[-.62,.24,1.47],[-.34,-.53,1.28],[.09,.22,1.53],[.58,.34,1.09],[.56,-.39,.83],[-.69,-.22,.95],[.10,-.62,1.22]];
      for(let i=0;i<jets.length;i++){
        const r=pick(0,i),[x,z,h]=jets[i],base=[x*.20+(r()-.5)*.065,0,z*.20+(r()-.5)*.065];
        const end=[x+(r()-.5)*.13,h+(r()-.5)*.065,z+(r()-.5)*.12];
        const knee=[x*.37+(r()-.5)*.21,h*.46,z*.34+(r()-.5)*.19];
        const rad=.008+.006*r(),phase=r()*TAU;
        tube(wood,loin?[base,end]:[base,knee,end],loin?[rad,.0018]:[rad,rad*.66,.0018],loin?3:5,phase,true);
        for(let j=0;j<3;j++){
          if(loin&&j===1)continue;
          const s=pick(i+1,j),t=[.42,.72,.90][j]+(s()-.5)*.14;
          const surTige=u=>loin?mix(base,end,u):u<.46?mix(base,knee,u/.46):mix(knee,end,(u-.46)/.54);
          const a=surTige(t);
          const az=Math.atan2(z,x)+(j===0?-.92:j===1?1.18:.25)+(s()-.5)*1.25;
          const spread=(j===0?.42:j===1?.40:.23)*(.70+.55*s());
          const b=add(a,[Math.cos(az)*spread,.07+.25*s(),Math.sin(az)*spread]);
          // Cime irrégulière et rameaux retombants sur le bord, sans bas fermé.
          b[1]=Math.min(b[1],1.50-.045*s());
          const courbe=.025+.035*s();
          const m=add(mix(a,b,.51),[courbe*Math.cos(az+.8),.035+.035*s(),courbe*Math.sin(az+.8)]);
          const rr=.0028+.0022*s();
          tube(twig,loin?[a,b]:[a,m,b],loin?[rr,.0007]:[rr,rr*.55,.0007],loin?3:4,s()*TAU,false);
          for(let k=0;k<11;k++){
            if(loin&&k!==1&&k!==5&&k!==9)continue;
            if(loin&&j===0&&i<2&&k===5)continue; // 40 limbes maximum au LOD1
            const l=pick(30+i*3+j,k);
            const persistance=l();if(saison==='hiver'&&persistance>.14)continue;
            const f=.10+.105*(k%9)+(l()-.5)*.09;
            const u=Math.min(.99,t+.04+.10*l());
            const p=k>=9?surTige(u):loin?mix(a,b,f):f<.51?mix(a,m,f/.51):mix(m,b,(f-.51)/.49);
            const angle=az+(k%2?1:-1)*(.64+.93*l())+(l()-.5)*1.2;
            const d=unit([Math.cos(angle),.40-1.10*l(),Math.sin(angle)]);
            const roll=(l()-.5)*1.8;
            const ref=unit(add(UP,[roll*Math.cos(angle+1.57),-.23,roll*Math.sin(angle+1.57)]));
            const indice=Math.floor(l()*5),bud=saison==='printemps'&&k===10&&j===0&&i%2===0;
            const L=(.087+.088*l())*(saison==='printemps'?.76:saison==='hiver'?.72:1)*(loin?1.26:1);
            const W=L*(.28+.17*l());
            const c=bud?piece('bourgeons',27,[.175,.133,.037]):piece('limbes-'+indice,27,palette[indice]);
            leaf(c,p,d,ref,bud?L*.53:L,bud?W*.32:W,l,loin,bud);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
