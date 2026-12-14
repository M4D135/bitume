(function(B){'use strict';B.poste=B.poste||{};
  // Souche forestière vieillie : bois de bout, fentes de retrait, rhytidome
  // et mousses. Mètres, x avant, y haut, z droite. RGB linéaire.
  const NOM='souche-moussue-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const dist=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Faces orientées explicitement ; normales pondérées par angle, pli dur
  // seulement lorsqu'une normale interpolée traverserait la face concave.
  function mesh(piece,p,f){
    const origine=p[0];
    const volume=f.reduce((s,t)=>s+dot(sub(p[t[0]],origine),cross(sub(p[t[1]],origine),sub(p[t[2]],origine))),0);
    if(volume<0)f=f.map(([a,b,c])=>[a,c,b]);
    const ns=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));fn.push(n);
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const smooth=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],fn[i])>(piece.nom.endsWith('-ecorce')?.78:.08)?smooth[j]:fn[i])]));
  }
  function band(f,a,b,n){for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a+i,b+i,b+j],[a+i,b+j,a+j]);}}
  function cap(f,c,a,n,up){for(let i=0;i<n;i++){const j=(i+1)%n;f.push(up?[c,a+j,a+i]:[c,a+i,a+j]);}}
  // Anneau à section triangulaire (trois rangées) ou ruban interrompu, fermé.
  function tube(piece,rows,closed){
    const p=rows.flat(),f=[],n=rows.length;
    for(let i=0;i<(closed?n:n-1);i++)for(let j=0;j<3;j++){
      const a=i*3+j,b=i*3+(j+1)%3,c=((i+1)%n)*3+j,d=((i+1)%n)*3+(j+1)%3;
      f.push([a,b,d],[a,d,c]);
    }
    if(!closed)f.push([0,2,1],[(n-1)*3,(n-1)*3+1,(n-1)*3+2]);
    mesh(piece,p,f);
  }
  // Plaque moussue plaquée sur la surface : bord légèrement enterré,
  // coussin irrégulier en relief, volume fermé et sans flottement.
  function moss(piece,surface,a,t,da,dt,w,h,r,n){
    const c=surface(a,t),p=[add(c,mul(w,h)),add(c,mul(w,-h*.5))],f=[];
    const a0=r()*TAU;
    for(let i=0;i<n;i++){
      const th=a0+i*TAU/n,k=.72+.28*r();
      p.push(add(surface(a+da*k*Math.cos(th),t+dt*k*Math.sin(th)),mul(w,-.0015)));
    }
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([0,2+i,2+j],[1,2+j,2+i]);}
    mesh(piece,p,f);
  }
  const placement={recul:[1.2,6],pas:18,souplesse:0,rayon:.46,raccord:0};
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const r=rng(s),phase=r()*TAU, ph=r()*TAU, off=.015*(r()-.5);
    const pieces=[],par=Object.create(null);
    const palette={ecorce:[26,[.050,.036,.026]],lambeaux:[26,[.077,.052,.033]],ombre:[26,[.025,.016,.010]],
      bois:[26,[.234,.145,.077]],cernes:[26,[.114,.061,.027]],fentes:[26,[.037,.023,.013]],
      mousse0:[27,[.022,.031,.007]],mousse1:[27,[.049,.067,.017]],mousse2:[27,[.082,.104,.026]]};
    const coef={printemps:[.93,1.22,1.05],ete:[1.05,1.05,.90],automne:[1,1,1],hiver:[.79,.81,.76]}[saison];
    const piece=k=>{if(!par[k]){const [mat,col]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:col.map((v,i)=>k.startsWith('mousse')?v*coef[i]:v),groupe:NOM};pieces.push(par[k]);}return par[k];};
    // Deux fentes radiales asymétriques ; échantillons resserrés sur leurs lèvres.
    const base=loin?10:28, pas=TAU/base, f1=phase, f2=phase+Math.floor(base*.39)*pas;
    const angles=[];
    for(let i=0;i<base;i++){
      const a=phase+i*pas;
      if(i===0||(!loin&&i===Math.floor(base*.39)))angles.push(a-pas*.16,a,a+pas*.16);else angles.push(a);
    }
    const n=angles.length, fiss=(a,f,w)=>Math.max(0,1-dist(a,f)/w);
    const racines=Array.from({length:5},(_,i)=>phase+i*TAU/5+.34*(r()-.5));
    function rayon(a,t){
      const lobes=racines.reduce((m,b)=>Math.max(m,Math.exp(-Math.pow(dist(a,b)/.27,2))),0);
      const cote=.244+off+.018*Math.sin(3*a+ph)+.010*Math.sin(5*a-phase);
      const strie=.017*Math.sin(13*(a-phase)+.75*Math.sin(t*5+ph))+.009*Math.sin(23*(a-phase)+ph-1.6*t);
      return cote*(1-.055*t)+strie+(.018+.123*lobes)*Math.pow(1-t,4);
    }
    function top(a,q){
      const rr=rayon(a,1)*.92, k=1+.016*Math.sin(3*a+q*3+ph)*(1-q);
      const crack=(.054*fiss(a,f1,pas*.15)*clamp((q-.16)/.40,0,1))+
        .034*fiss(a,f2,pas*.15)*clamp((q-.41)/.4,0,1);
      const y=.580+.006*q*Math.sin(3*a+ph)+.004*q*Math.cos(7*a-phase)-.006*q*q+
        .0017*Math.cos(q*TAU*5+Math.sin(a*3+ph)*.4)*q-crack;
      return [.015+rr*q*k*Math.cos(a),y,-.009+rr*q*k*.91*Math.sin(a)];
    }
    function bark(a,t){
      const radius=rayon(a,t), e=top(a,1);
      const y=t*(e[1]+.006+.004*Math.sin(9*a+ph));
      return [.015*t+radius*Math.cos(a),y,-.009*t+radius*.91*Math.sin(a)];
    }
    // Pied évasé à cinq départs de racines ; stries verticales non régulières.
    const layers=loin?[0,.23,1]:[0,.11,.29,.60,1];
    const bp=layers.flatMap(t=>angles.map(a=>bark(a,t))),bf=[];
    for(let i=0;i<layers.length-1;i++)band(bf,i*n,(i+1)*n,n);
    // Le rebord d’écorce rejoint le bois sans recouvrir sa face de coupe.
    bp.push(...angles.map(a=>{const p=top(a,1);p[1]-=.002;return p;}));
    band(bf,(layers.length-1)*n,layers.length*n,n);
    bp.push([0,0,0],[.015,.47,-.009]);cap(bf,bp.length-2,0,n,false);cap(bf,bp.length-1,layers.length*n,n,true);
    mesh(piece('ecorce'),bp,bf);
    function echantillon(a,t){
      a=angles[0]+((a-angles[0])%TAU+TAU)%TAU;
      let i=angles.findIndex(v=>v>a)-1;if(i<0)i=n-1;
      const a0=angles[i],a1=i===n-1?angles[0]+TAU:angles[i+1];
      const u=clamp((a-a0)/(a1-a0),0,1),j=(i+1)%n;
      let k=layers.findIndex(v=>v>=t);if(k<1)k=1;
      const v=clamp((t-layers[k-1])/(layers[k]-layers[k-1]),0,1);
      const A=bp[(k-1)*n+i],C=bp[k*n+j];
      return u<=v?add(add(mul(A,1-v),mul(bp[k*n+i],v-u)),mul(C,u)):
        add(add(mul(A,1-u),mul(C,v)),mul(bp[(k-1)*n+j],u-v));
    }
    // Bois de bout : surface continue, relief des cernes et creux des fentes.
    const radii=loin?[.25,.62,1]:[.12,.23,.32,.43,.53,.64,.75,.85,1];
    const wp=angles.map(a=>{const p=top(a,1);p[1]=.49;return p;}),wf=[];
    for(const q of radii.slice().reverse())wp.push(...angles.map(a=>top(a,q)));
    for(let i=0;i<radii.length;i++)band(wf,i*n,(i+1)*n,n);
    wp.push([.015,.49,-.009],[.015,.581,-.009]);cap(wf,wp.length-2,0,n,false);cap(wf,wp.length-1,radii.length*n,n,true);
    mesh(piece('bois'),wp,wf);
    function sol(a,q){
      let j=radii.findIndex(v=>v>=q);if(j<0)j=radii.length-1;
      const hi=radii[j],lo=j?radii[j-1]:0;
      return mix(j?top(a,lo):[.015,.581,-.009],top(a,hi),clamp((q-lo)/(hi-lo),0,1));
    }
    function surfaceCoupe(a,q){
      a=angles[0]+((a-angles[0])%TAU+TAU)%TAU;
      let i=angles.findIndex(v=>v>a)-1;if(i<0)i=n-1;
      const a0=angles[i],a1=i===n-1?angles[0]+TAU:angles[i+1];
      const u=clamp((a-a0)/(a1-a0),0,1),j=(i+1)%n;
      let k=radii.findIndex(v=>v>=q);if(k<0)k=radii.length-1;
      const hi=radii[k],lo=k?radii[k-1]:0,v=clamp((hi-q)/(hi-lo),0,1);
      const A=top(angles[i],hi),B=top(angles[j],hi),C=k?top(angles[j],lo):[.015,.581,-.009],D=k?top(angles[i],lo):C;
      return u<=v?add(add(mul(A,1-v),mul(D,v-u)),mul(C,u)):
        add(add(mul(A,1-u),mul(C,v)),mul(B,u-v));
    }
    // Bois tardif plus sombre, fin bourrelet triangulaire ; ne traverse pas les fentes.
    const ringR=loin?[.62]:[.23,.53,.85];
    for(let k=0;k<ringR.length;k++){
      const q=ringR[k],rows=[];
      for(const a of angles){
        const w=.011+.004*(.5+.5*Math.sin(5*a+k+ph));
        const p=sol(a,q-w),m=sol(a,q),b=sol(a,q+w);
        p[1]-=.0011;m[1]+=.0020;b[1]-=.0011;
        rows.push([p,m,b]);
      }
      // Section parcourue du bord intérieur vers la crête et le bord extérieur.
      if(loin)tube(piece('cernes'),rows,true);
      else {
        // Interrompre les bandes de bois tardif au droit des fentes.
        const segments=[],courant=[];
        for(let i=0;i<n;i++){
          const a=angles[i];
          if((q>.16&&dist(a,f1)<pas*.20)||(q>.41&&dist(a,f2)<pas*.20)){
            if(courant.length)segments.push(courant.splice(0));
          }else courant.push(rows[i]);
        }
        if(courant.length)segments.push(courant);
        for(const segment of segments)if(segment.length>1)tube(piece('cernes'),segment,false);
      }
    }
    if(!loin){
      // Fond noirci, étroit et irrégulier, des deux fentes de séchage.
      for(const [a,q0] of [[f1,.23],[f2,.53]]){
        const rows=radii.filter(q=>q>=q0).map((q,i)=>{
          const p=top(a,q),w=.0015+.0018*q, v=[-Math.sin(a),0,Math.cos(a)];
          const l=add(p,mul(v,w)),rr=add(p,mul(v,-w));l[1]+=.0017;rr[1]+=.0017;p[1]-=.003;
          return [l,rr,p];
        });
        tube(piece('fentes'),rows,false);
      }
    }
    // Écailles décollées : plaquettes longitudinales, épaisses à la base,
    // soulevées vers le haut, dont le bord fracturé laisse voir l'ombre.
    for(let i=0;i<(loin?1:5);i++){
      const a=phase+.45+i*1.29+.17*r(), t0=.16+.18*r(), span=.33+.22*r();
      const p=[],f=[], m=loin?2:4;
      for(let j=0;j<m;j++){
        const u=j/(m-1),t=t0+u*span, w=(.025+.085*Math.sin(Math.PI*(u*.95+.035)))*(.83+.17*r());
        for(const [sg,outer] of [[-1,false],[-1,true],[1,true],[1,false]]){
          const az=a+sg*w+.035*Math.sin(u*5+i),v=echantillon(az,t), lift=outer?.004+.026*u*u+.005*r():-.007;
          p.push(add(v,[lift*Math.cos(az),0,lift*Math.sin(az)]));
        }
      }
      for(let j=0;j<m-1;j++)for(let k=0;k<4;k++){
        const a=j*4+k,b=j*4+(k+1)%4,c=(j+1)*4+k,d=(j+1)*4+(k+1)%4;
        f.push([a,b,d],[a,d,c]);
      }
      f.push([0,2,1],[0,3,2]);const e=(m-1)*4;f.push([e,e+1,e+2],[e,e+2,e+3]);
      mesh(piece(i%3===2?'ombre':'lambeaux'),p,f);
    }
    // Sillons noirs, étroits et légèrement sinueux, inscrits dans le rhytidome.
    if(!loin)for(let i=0;i<5;i++){
      const a=phase+.24+i*1.21,rows=[];
      for(let j=0;j<4;j++){
        const t=.12+.21*j+.03*Math.sin(i),az=a+.027*Math.sin(j*1.8+i),c=echantillon(az,t);
        const l=echantillon(az-.012,t),rr=echantillon(az+.012,t),out=[Math.cos(az),0,Math.sin(az)];
        rows.push([add(l,mul(out,.001)),add(rr,mul(out,.001)),add(c,mul(out,-.003))]);
      }
      tube(piece('ombre'),rows,false);
    }
    // Mousse en nappes discontinues : au pied, sur une face humide et sur
    // la lèvre du bois de bout. Pas de sphères isolées ni de tapis régulier.
    const mr=rng(s^0x9e3779b9), humide=phase+1.15;
    const total=loin?4:30;
    for(let i=0;i<total;i++){
      const auSommet=i>=(loin?3:23), auPied=i<(loin?2:15);
      const a=humide+(auPied?(i%3-1)*.86:auSommet?.15:(i%2-.5)*.8)+(mr()-.5)*(auPied?.60:.48),
        t=auPied?.025+.08*mr():.20+.13*(i%2)+.10*mr();
      const p=piece('mousse'+(i%3)), h=.004+.008*mr();
      if(auSommet){
        moss(p,surfaceCoupe,a,.79+.09*mr(),.12+.09*mr(),.045+.035*mr(),[0,1,0],h,mr,loin?3:6);
      }else{
        const w=unit([Math.cos(a),auPied?.48:.12,Math.sin(a)]),tt=auPied?.066+.035*mr():t;
        moss(p,echantillon,a,tt,.10+.09*mr(),auPied?.032+.022*mr():.044+.025*mr(),w,h,mr,loin?3:6);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
