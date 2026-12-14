(function(B){'use strict';B.poste=B.poste||{};
  // Gant gauche, prise a 10 h. u = tangente de jante, v = interieur,
  // w = vers le pilote. La jante (rayon 13 mm) est un vide, pas une piece.
  const NOM='gant-gauche-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const monde=([u,v,w])=>[-w,.94*u-.341174442*v,.341174442*u+.94*v];
  const palette={paume:[28,[.50,.36,.24]],doigts:[28,[.48,.337,.222]],pouce:[28,[.50,.36,.24]],
    bande:[28,[.34,.039,.025]],coutures:[29.125,[.58,.44,.30]],jonctions:[28,[.25,.155,.091]],
    filrouge:[29.125,[.39,.075,.045]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function interp(k,t){const p=Math.max(0,Math.min(k.length-1,t*(k.length-1))),i=Math.min(k.length-2,Math.floor(p)),s=p-i;
    const a=k[Math.max(0,i-1)],b=k[i],c=k[i+1],d=k[Math.min(k.length-1,i+2)];
    return b.map((v,j)=>.5*((2*v)+(-a[j]+c[j])*s+(2*a[j]-5*v+4*c[j]-d[j])*s*s+(-a[j]+3*v-3*c[j]+d[j])*s*s*s));}
  // Construction indexee, orientation par la topologie du balayage (valable
  // pour un doigt courbe), normales ponderees par angle et non par aire.
  function mesh(piece,p,f){p=p.map(monde);const ns=p.map(()=>[0,0,0]);
    for(const t of f){[t[1],t[2]]=[t[2],t[1]];const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const normals=ns.map(unit);
    for(const t of f){const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      piece.tri.push([...t.map(i=>p[i]),...t.map(i=>dot(n,normals[i])>1e-6?normals[i]:n)]);}}
  function surface(k,ref,relief){return (t,a,offset=0)=>{const q=interp(k,t),p=q.slice(0,3);
    const tang=unit(sub(interp(k,t+1e-4).slice(0,3),interp(k,t-1e-4).slice(0,3)));
    const U=unit(sub(ref,mul(tang,dot(ref,tang)))),V=cross(tang,U);
    const e=relief?relief(t,a):0;
    return add(p,add(mul(U,(Math.max(0,q[3])+e+offset)*Math.cos(a)),mul(V,(Math.max(0,q[4])+e+offset)*Math.sin(a))));};}
  function sweep(piece,k,steps,sides,ref,relief,t0=0,t1=1,offset=0){const s=surface(k,ref,relief),p=[],f=[],rings=[];
    for(let i=0;i<=steps;i++){const t=t0+(t1-t0)*i/steps;const q=interp(k,t);let a=[];
      if(Math.max(q[3],q[4])+offset<1e-7){a=[p.length];p.push(q.slice(0,3));}
      else for(let j=0;j<sides;j++){a.push(p.length);p.push(s(t,j*TAU/sides,offset));}rings.push(a);}
    for(let i=0;i<steps;i++){const a=rings[i],b=rings[i+1];for(let j=0;j<sides;j++){const l=(j+1)%sides;
      if(a.length===1)f.push([a[0],b[l],b[j]]);else if(b.length===1)f.push([a[j],a[l],b[0]]);
      else f.push([a[j],a[l],b[l]],[a[j],b[l],b[j]]);}}
    for(const [a,t,rev] of [[rings[0],t0,true],[rings[steps],t1,false]])if(a.length>1){const c=p.length;p.push(interp(k,t).slice(0,3));for(let j=0;j<sides;j++){const l=(j+1)%sides;f.push(rev?[c,a[l],a[j]]:[c,a[j],a[l]]);}}
    mesh(piece,p,f);return s;}
  // Cordon souple de couture, ferme aux extremites. Suit exactement le cuir.
  function couture(piece,s,t0,t1,angle,r,steps,sides,ref){const k=[];for(let i=0;i<=steps;i++){const t=t0+(t1-t0)*i/steps;
    k.push([...s(t,angle(t),r*.48),r,r]);}sweep(piece,k,steps,sides,ref,null);}
  B.poste[NOM]={placement:{recul:[0,0],pas:.22,souplesse:0,rayon:.15,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),phase=((Math.imul(g^0x9e3779b9,0x85ebca6b)>>>0)/4294967296)*TAU;
    const pieces=[],par={};const piece=n=>par[n]||(pieces.push(par[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat:palette[n][0],couleur:palette[n][1].slice(),groupe:NOM}),par[n]);
    const W=[0,0,1],U=[1,0,0];
    // La paume s'elargit au bord des phalanges, le poignet est oblique.
    const p=[[-.104,-.061,.017,.021,.037],[-.086,-.058,.020,.021,.036],[-.069,-.052,.023,.018,.031],
      [-.049,-.045,.027,.017,.029],[-.028,-.036,.030,.019,.031],[-.006,-.028,.027,.019,.031],
      [.015,-.026,.024,.018,.027],[.033,-.024,.019,.015,.021],[.045,-.022,.015,.010,.012],[.051,-.021,.010,0,0]];
    // Creux de compression et plis obliques sur le dos, de faible amplitude.
    const pli=(t,a)=>{if(loin)return .00023*Math.sin(t*19+a*2+phase);const dos=Math.pow(Math.max(0,Math.cos(a)),1.5);
      const x=t+.026*Math.sin(a*2)+.012*Math.sin(a*5+phase);
      return dos*(.00155*Math.sin(70*x)*Math.exp(-((x-.33)**2)/.023)+.00125*Math.sin(94*x)*Math.exp(-((x-.72)**2)/.018))+.00018*Math.sin(t*132+a*17+phase);};
    const s=sweep(piece('paume'),p,loin?10:29,loin?10:24,W,pli);
    // Bande rouge patinee du poignet, avec une tranche legerement surelevee.
    sweep(piece('bande'),p,loin?2:6,loin?10:24,W,pli,.045,.155,.00085);
    // Quatre doigts distincts : axe tangent, arc autour du cylindre vide.
    for(let i=0;i<4;i++){const u=.034-i*.0195,rad=.0241-i*.00023, k=[], debut=-1.05+i*.045,fin=3.90-i*.12;
      for(let j=0;j<=12;j++){const t=j/12,a=debut+(fin-debut)*t;
        const r=rad+.0045*Math.exp(-((t-.05)**2)/.027)+.0015*Math.sin(Math.PI*t);
        const ep=(.0101-i*.00065)*(1-.11*t),large=(.0117-i*.00045)*(1-.08*t);
        const cap=j===12?0:j===11?.70:j===0?.85:1;
        const along=u+.0035*Math.sin(t*Math.PI)-.004*t;
        const courbe=.15-Math.sqrt(.15*.15-along*along);
        k.push([along,courbe-r*Math.cos(a),-r*Math.sin(a),large*cap,ep*cap]);}
      const fr=(t,a)=>loin?0:.00105*Math.cos(t*45+i*.7)*Math.sin(a)**2*Math.sin(Math.PI*t)+.00012*Math.sin(a*15+t*118+phase);
      const sd=sweep(piece('doigts'),k,loin?7:22,loin?8:16,U,fr);
      // Couture laterale de chaque doigt, discrete et decalee des plis.
      if(!loin)couture(piece('coutures'),sd,.20,.78,t=>.32+.10*Math.sin(t*7+i),.00032,8,3,W);
    }
    // Pouce gauche en opposition : de la base du thenar vers l'interieur
    // de la roue. Large racine, articulation charnue, extremite arrondie.
    const pouce=[[-.048,-.043,.020,.005,.008],[-.032,-.033,.031,.011,.014],[-.016,-.016,.034,.014,.015],
      [.000,.003,.027,.012,.013],[.012,.022,.023,.011,.012],[.012,.030,.014,.008,.008],[.007,.031,.008,0,0]];
    const tp=(t,a)=>loin?0:.0013*Math.sin(t*45+Math.sin(a)*.7)*Math.exp(-((t-.57)**2)/.045)+.00015*Math.sin(t*120+a*13+phase);
    const st=sweep(piece('pouce'),pouce,loin?8:23,loin?10:20,W,tp);
    if(!loin){
      // Doubles coutures fines qui suivent le contour du panneau dorsal.
      for(const a of [-.90,.82]){
        couture(piece('jonctions'),s,.17,.91,t=>a+.12*Math.sin(t*6),.00051,23,5,U);
        couture(piece('coutures'),s,.18,.89,t=>a+Math.sign(a)*.11+.12*Math.sin(t*6),.00036,22,4,U);
      }
      couture(piece('coutures'),st,.12,.87,t=>-.91+.23*Math.sin(t*4),.00049,18,5,U);
      // Deux lignes fines a la jonction de la bande, sur tout le tour.
      for(const t of [.045,.155]){const k=[];for(let j=0;j<=16;j++){const a=j*TAU/16;k.push([...s(t,a,.001),.00037,.00037]);}
        // Le cordon fait presque un tour ; ses deux bouts se rejoignent dans le cuir.
        k.pop();sweep(piece('filrouge'),k,15,3,U,null);}
    }else couture(piece('coutures'),s,.19,.86,t=>-.85+.12*Math.sin(t*6),.00068,7,3,U);
    // Ancrage au sol : translation unique, sans modification de normales.
    let min=Infinity;const vus=new Set();for(const q of pieces)for(const tr of q.tri)for(let i=0;i<3;i++){min=Math.min(min,tr[i][1]);vus.add(tr[i]);}
    for(const v of vus)v[1]-=min;
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
