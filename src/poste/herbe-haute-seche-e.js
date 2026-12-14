(function(B){'use strict';B.poste=B.poste||{};
  // Herbes sénescentes : chaumes, limbes pliés et panicules ajourées, en mètres.
  const NOM='herbe-haute-seche-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 649;
  }
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque composante est fermée ; les normales sont lissées par surface.
  function mesh(p,v,f){
    const n=v.map(()=>[0,0,0]), faces=f.map(t=>{const q=cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]));for(const j of t)n[j]=add(n[j],q);return unit(q);});
    const smooth=n.map(unit);
    f.forEach((t,i)=>p.tri.push([...t.map(j=>v[j]),...t.map(j=>dot(smooth[j],faces[i])>1e-8?smooth[j]:faces[i])]));
  }
  // Deux anneaux triangulaires et une extrémité effilée ; section au sol horizontale.
  function chaume(p,a,m,b,r,az,loin,casse){
    const v=[], f=[], rings=loin?[a]:[a,m];
    if(casse)rings.push(b);
    rings.forEach((c,k)=>{for(let j=0;j<3;j++){const t=az+j*TAU/3,rr=r*(casse&&k===rings.length-1?.48:k?.64:1);v.push([c[0]+rr*Math.cos(t),c[1],c[2]+rr*Math.sin(t)]);}});
    if(!casse)v.push(b);f.push([0,1,2]);
    for(let k=0;k<rings.length;k++)for(let j=0;j<3;j++){
      const a=k*3+j,c=k*3+(j+1)%3;
      if(k+1<rings.length)f.push([a,a+3,c+3],[a,c+3,c]);else if(!casse)f.push([a,v.length-1,c]);
    }
    if(casse){const k=v.length-3;f.push([k,k+2,k+1]);}
    mesh(p,v,f);
  }
  // Fuseau triangulaire aplati : deux pointes, trois sommets sur la section.
  function fuseau(p,a,b,r,e,az,t=.40){
    const w=unit(sub(b,a)), ref=Math.abs(w[1])<.9?[0,1,0]:[1,0,0];
    const u=unit(cross(w,ref)), v=cross(w,u);
    const U=add(mul(u,Math.cos(az)),mul(v,Math.sin(az))), V=cross(w,U),c=mix(a,b,t);
    const points=[a,b];for(let j=0;j<3;j++){const q=j*TAU/3;points.push(add(c,add(mul(U,r*Math.cos(q)),mul(V,e*Math.sin(q)))));}
    const f=[];for(let j=0;j<3;j++){const k=2+j,l=2+(j+1)%3;f.push([0,l,k],[1,k,l]);}mesh(p,points,f);
  }
  const palettes={
    printemps:[[.125,.139,.043],[.196,.224,.066],[.225,.195,.071],[.31,.29,.105],[.37,.32,.13]],
    ete:[[.205,.151,.066],[.29,.246,.086],[.36,.269,.108],[.48,.37,.17],[.57,.45,.22]],
    automne:[[.17,.105,.043],[.25,.182,.075],[.35,.245,.097],[.44,.32,.14],[.54,.41,.19]],
    hiver:[[.115,.086,.055],[.20,.157,.102],[.25,.198,.126],[.32,.258,.174],[.39,.32,.22]]
  };
  B.poste[NOM]={placement:{recul:[.18,1.35],pas:.68,souplesse:.86,rayon:.58,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const couleurs=palettes[saison], pieces=[], noms=['chaumes-sombres','chaumes-clairs','limbes','epillets-ombres','epillets-clairs'];
    function piece(k){if(!pieces[k])pieces[k]={nom:'poste-'+NOM+'-'+noms[k],tri:[],mat:k<2?18.125:27,couleur:couleurs[k].slice(),groupe:NOM};return pieces[k];}
    const tirage=i=>rng(s^Math.imul(i+1,0x9e3779b1));
    const phase=tirage(99)()*TAU;
    for(let i=0;i<22;i++){
      // Le LOD est un sous-ensemble des mêmes individus, non un nouveau semis.
      if(loin&&i%2!==0)continue;
      const r=tirage(i), az=phase+i*2.39996323+.55*(r()-.5), radial=Math.pow((i+.6)/22,.69);
      const a=[.255*radial*Math.cos(az)+.045*(r()-.5),0,.18*radial*Math.sin(az)+.04*(r()-.5)];
      const casse=i%5===4, h=casse?.24+.26*r():i===0?.9:.48+.39*r();
      const d=.045+.18*r(), phi=az+1.5*(r()-.5)+(i%4===0?1.9:0), dx=d*Math.cos(phi)+.085*vent,dz=d*Math.sin(phi);
      const b=add(a,[dx,h,dz]);
      const m=add(a,[dx*.34,h*.56,dz*.34]);
      const stem=piece(i%3===0?0:1), radius=.00165+.00065*r();
      chaume(stem,a,m,b,radius*(loin?1.5:1),az,loin,casse);
      if(casse){ // Petit éclat clair au sommet d'une paille brisée.
        if(!loin)fuseau(piece(4),mix(m,b,.92),add(b,[.004,-.012,.003]),.002,.0008,az); 
      }else{
        const longueur=(.078+.062*r())*(saison==='printemps'?.72:saison==='hiver'?.85:1);
        if(loin){
          const q=mix(a,b,1-longueur/h);
          fuseau(piece(i%4?3:4),q,b,.013,.008,az,.52);
        }else{
          for(let j=0;j<6;j++){
            const f=.08+j*.156+.028*r(), q=mix(m,b,1-longueur*(1-f)/(h*.44));
            const phi=az+j*2.39996323+.35*r(), l=(.010+.018*r())*(1-.38*f)*(i%3===0?1.32:.88);
            const end=add(q,[l*Math.cos(phi),Math.min(.020+.016*r(),b[1]-q[1]-.001),l*Math.sin(phi)]);
            const start=mix(q,end,.42);
            // Spikelet excentré, grain étroit et pointe dressée ; base connectée au rachis.
            fuseau(piece((j+i)%3?3:4),q,end,.0042*(1-.35*f),.0021,phi,.73);
            if(j===2){const tip=add(end,[.013*Math.cos(phi),.020,.013*Math.sin(phi)]);
              if(tip[1]>h)tip[1]=h;fuseau(piece(4),start,tip,.0008,.0005,phi,.36);}
          }
        }
      }
      // Lame sèche : une pliure longitudinale et une retombée, sans carte plane.
      if(!loin||i%4===0){
        const f=.11+.38*r(), q=loin?mix(a,b,f*.56):mix(a,m,f), phi=az+1.5*(r()-.5), len=.075+.105*r();
        const end=add(q,[len*Math.cos(phi),.015+.070*r(),len*Math.sin(phi)]);
        fuseau(piece(2),q,end,.004+.004*r(),.0012,phi,.38);
        if(!loin&&i%4===0){const t=add(end,[.063*Math.cos(phi+.16),-.04,.063*Math.sin(phi+.16)]);t[1]=Math.max(.006,t[1]);fuseau(piece(2),end,t,.003,.0008,phi,.34);}
      }
    }
    return pieces.filter(Boolean);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
