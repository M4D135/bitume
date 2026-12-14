(function(B){'use strict';B.poste=B.poste||{};
  // Cirses de lisière : cinq pieds et trois capitules latéraux, en mètres.
  const TAU=2*Math.PI, add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]),
    mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 69;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function basis(w){const u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Surfaces fermées, orientation par volume signé, normales pondérées par angle.
  function mesh(piece,p,f){
    const o=p[0];let vol=0;
    for(const [a,b,c] of f)vol+=dot(sub(p[a],o),cross(sub(p[b],o),sub(p[c],o)));
    if(vol<0)f=f.map(([a,b,c])=>[a,c,b]);
    const ns=p.map(()=>[0,0,0]), normals=[];
    for(const ids of f){const [a,b,c]=ids.map(i=>p[i]), n=unit(cross(sub(b,a),sub(c,a)));normals.push(n);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    f.forEach((ids,k)=>piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(smooth[i],normals[k])>1e-5?smooth[i]:normals[k])]));
  }
  function tube(piece,centres,rs,n,phase){
    const p=[],f=[];centres.forEach((c,j)=>{for(let k=0;k<n;k++){const a=phase+TAU*k/n;p.push(add(c,[rs[j]*Math.cos(a),0,rs[j]*Math.sin(a)]));}});
    for(let j=0;j<centres.length-1;j++)for(let k=0;k<n;k++){const a=j*n+k,b=j*n+(k+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const h=(centres.length-1)*n;for(let k=1;k<n-1;k++)f.push([0,k+1,k],[h,h+k,h+k+1]);mesh(piece,p,f);
  }
  function spindle(piece,a,b,rings,n,phase){
    const w=unit(sub(b,a)),[u,v]=basis(w),p=[a,b],f=[];
    for(const [t,r] of rings)for(let k=0;k<n;k++){const ang=phase+TAU*k/n;p.push(add(mix(a,b,t),add(mul(u,r*Math.cos(ang)),mul(v,r*Math.sin(ang)))));}
    const end=2+(rings.length-1)*n;
    for(let k=0;k<n;k++){const j=(k+1)%n;f.push([0,2+j,2+k],[1,end+k,end+j]);
      for(let q=0;q<rings.length-1;q++){const l=2+q*n;f.push([l+k,l+j,l+j+n],[l+k,l+j+n,l+k+n]);}}
    mesh(piece,p,f);
  }
  function thorn(piece,a,b,r,phase){
    const w=unit(sub(b,a)),[u,v]=basis(w),p=[b];for(let k=0;k<3;k++){const ang=phase+k*TAU/3;p.push(add(a,add(mul(u,r*Math.cos(ang)),mul(v,r*Math.sin(ang)))));}
    mesh(piece,p,[[1,3,2],[0,2,3],[0,3,1],[0,1,2]]);
  }
  // Limbe lobé à pointes triangulaires, nervure soulevée et dessous concave.
  function leaf(piece,a,az,l,width,lift,roll,loin){
    const d=[Math.cos(az),0,Math.sin(az)],s=[-d[2]*Math.cos(roll),Math.sin(roll),d[0]*Math.cos(roll)];
    const pos=(t,w)=>add(a,add(mul(d,l*t),add(mul(s,width*w),[0,l*(lift*t+.13*Math.sin(Math.PI*t)),0])));
    const outline=loin?[[0,0],[.43,.95],[1,0],[.43,-.95]]:[[0,0],[.20,.36],[.16,.83],[.33,.43],[.37,1],[.49,.47],[.61,.80],[.72,.29],[1,0],[.72,-.29],[.59,-.84],[.48,-.44],[.35,-1],[.31,-.42],[.15,-.79],[.18,-.34]];
    const centre=pos(.47,0),up=unit(cross(s,d)),p=[add(centre,mul(up,width*.10)),add(centre,mul(up,-width*.032)),...outline.map(([t,w])=>pos(t,w))],f=[];
    for(let k=0;k<outline.length;k++){const i=k+2,j=2+(k+1)%outline.length;f.push([0,i,j],[1,j,i]);}mesh(piece,p,f);
  }
  const couleurs={
    printemps:{tige:[.105,.18,.052],feuille0:[.073,.155,.037],feuille1:[.107,.197,.061],bractee:[.085,.137,.037],tete:[.079,.115,.033],violet0:[.34,.056,.235],violet1:[.50,.105,.34]},
    ete:{tige:[.085,.135,.041],feuille0:[.046,.10,.026],feuille1:[.08,.14,.045],bractee:[.094,.12,.037],tete:[.078,.09,.028],violet0:[.43,.064,.30],violet1:[.58,.13,.43]},
    automne:{tige:[.16,.136,.072],feuille0:[.145,.142,.065],feuille1:[.196,.155,.074],bractee:[.148,.104,.052],tete:[.12,.071,.032],violet0:[.25,.056,.16],violet1:[.37,.103,.25]},
    hiver:{tige:[.20,.19,.168],feuille0:[.19,.15,.105],feuille1:[.26,.22,.16],bractee:[.19,.16,.12],tete:[.138,.108,.073],violet0:[.25,.056,.16],violet1:[.37,.103,.25]}
  };
  B.poste['chardons']={placement:{recul:[.4,2.6],pas:1.75,souplesse:.52,rayon:.94,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(couleurs,o.saison)?o.saison:'automne';
      const palette=couleurs[saison],hiver=saison==='hiver',automne=saison==='automne',vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],m=Object.create(null),extra={duvet0:[.52,.48,.39],duvet1:[.79,.76,.66],sec:[.22,.19,.15]};
      function piece(n){if(!m[n]){m[n]={nom:'poste-chardons-'+n,tri:[],mat:n==='tige'&&hiver||n==='sec'?7:27,couleur:(palette[n]||extra[n]).slice(),groupe:'chardons'};pieces.push(m[n]);}return m[n];}
      function capitule(c,w,r,phase,floraison){
        const [u,v]=basis(w),p=(x,y,z)=>add(c,add(mul(u,x),add(mul(w,y),mul(v,z))));
        const a=p(0,-.045,0),b=p(0,.024,0);
        spindle(piece('tete'),a,b,loin?[[.59,.033]]:[[.29,.025],[.69,.034]],loin?4:8,phase);
        const duvet=floraison==='duvet',sec=floraison==='sec',bouton=floraison==='bouton';
        if(loin){const nom=duvet?'duvet1':sec?'sec':bouton?'bractee':'violet0';spindle(piece(nom),p(0,.012,0),p(0,duvet?.083:sec?.048:bouton?.043:.071,0),[[.51,duvet?.047:.036]],4,phase+.2);return;}
        // Deux étages de bractées imbriquées à apex saillant.
        for(let row=0;row<2;row++){const n=row?8:4;for(let j=0;j<n;j++){const az=phase+j*TAU/n+row*.34,ca=Math.cos(az),sa=Math.sin(az),rad=row?.027:.019;
          const debut=p(rad*ca,row?-.013:-.034,rad*sa),fin=p((row?.043:.036)*ca,row?.017:-.005,(row?.043:.036)*sa);
          spindle(piece('bractee'),debut,fin,[[.43,row?.006:.005]],3,az);}}
        // Masse de fleurons au cœur, sous les terminaisons libres.
        if(bouton){spindle(piece('bractee'),p(0,.007,0),p(0,.048,0),[[.46,.024]],6,phase);return;}
        if(!sec)spindle(piece(duvet?'duvet0':'violet0'),p(0,.009,0),p(0,duvet?.060:.048,0),[[.55,duvet?.039:.031]],6,phase);
        // Fleurons tubulaires violets ou soies du pappus partant d'un réceptacle serré.
        const n=duvet||sec?24:18;for(let j=0;j<n;j++){const az=phase+j*2.39996323+.20*(r()-.5),t=Math.sqrt((j+.4)/n),ca=Math.cos(az),sa=Math.sin(az),rr=.027*t;
          const pied=p(rr*ca,.013+.006*(1-t),rr*sa),ray=sec?.026*t:duvet?.059*t:.046*t,
            haut=sec?.029+.010*r():duvet?.041+.034*(1-t)+.018*r():.041+.024*(1-t)+.007*r();
          const bout=p(ray*ca,haut,ray*sa);
          if(duvet||sec)thorn(piece(sec?'sec':'duvet'+j%2),pied,bout,sec?.0014:.0021,az);
          else spindle(piece('violet'+j%2),pied,bout,[[.72,.0048]],3,az);}
      }
      for(let i=0;i<5;i++){
        const r=rng(g^Math.imul(i+1,0x9e3779b1)),az=i*2.39996323+.45*(r()-.5),rad=i===0?.025:.19+.07*i;
        const root=[rad*Math.cos(az),0,rad*Math.sin(az)],h=i===0?1.31:.87+.32*r(),phase=r()*TAU;
        const lean=[.08*Math.cos(phase)+.045*vent,0,.08*Math.sin(phase)],curve=t=>add(root,[lean[0]*t*t,h*t,lean[2]*t*t]);
        const fin=curve(1),w=unit(add(mul(lean,1.3),[0,h,0])),stem=piece('tige');
        const ts=loin?[0,.55,1]:[0,.25,.5,.75,1];tube(stem,ts.map(curve),ts.map(t=>.0065*(1-.45*t)),loin?3:5,phase);
        const n=hiver?(loin?1:2):loin?2:5;
        for(let j=0;j<n;j++){const t=loin?.11+j*.40:.065+j*.163,phi=phase+j*2.39996323+.18*(r()-.5),l=(.37-.25*t)*(.85+.25*r())*(hiver?.65:1),wid=l*(.24+.05*r());
          leaf(piece('feuille'+j%2),curve(t),phi,l,wid,hiver?-.22:.10-.42*t,.45*(r()-.5),loin);}
        const fleur=(j)=>hiver?(i===0||j===1?'duvet':'sec'):automne?(i===1&&!j?'violet':'duvet'):saison==='printemps'&&(i>1||j===1)?'bouton':'violet';
        capitule(fin,w,r,phase,fleur(0));
        if(i<3){const t=.55+.05*r(),a=curve(t),ang=phase+1.6,b=add(a,[.17*Math.cos(ang)+.02*vent,h*(.32+.035*r()),.17*Math.sin(ang)]),ww=unit(sub(b,a));
          tube(stem,[a,b],[.0039,.0026],loin?3:5,phase+.2);
          if(!loin&&!hiver)leaf(piece('feuille1'),mix(a,b,.38),ang+1.3,.16,.038,-.05,.2,false);
          capitule(b,ww,r,phase+1.1,fleur(1));}
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
