(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='herbe-haute-seche-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 277;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Couronnes ordonnées autour de la tangente : normales pondérées par angle,
  // uniquement à l'intérieur d'un même brin. Les plis très aigus restent francs.
  function mesh(p,pts,faces){
    const ns=pts.map(()=>[0,0,0]), fn=[];
    for(const f of faces){
      const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));fn.push(n);
      for(let j=0;j<3;j++){
        const a=sub(pts[f[(j+1)%3]],pts[f[j]]),b=sub(pts[f[(j+2)%3]],pts[f[j]]);
        ns[f[j]]=add(ns[f[j]],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const smooth=ns.map(unit);
    faces.forEach((f,i)=>p.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(smooth[j],fn[i])>1e-7?smooth[j]:fn[i])]));
  }
  function frame(t,az){
    const ref=[Math.cos(az),0,Math.sin(az)];
    const ref2=Math.abs(dot(t,ref))>.95?[0,1,0]:ref;
    const u=unit(sub(ref2,mul(t,dot(t,ref2))));
    return [u,cross(t,u)];
  }
  function ring(pts,c,t,w,d,n,az){
    const [u,v]=frame(t,az);
    for(let i=0;i<n;i++){const a=i*TAU/n;pts.push(add(c,add(mul(u,w*Math.cos(a)),mul(v,d*Math.sin(a)))));}
  }
  function join(f,a,b,n){for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a+i,a+j,b+j],[a+i,b+j,b+i]);}}
  function culm(p,centres,r,n,az){
    const pts=[],f=[],last=centres.length-1;
    centres.forEach((c,i)=>ring(pts,c,i===0?[0,1,0]:unit(sub(centres[Math.min(i+1,last)],centres[i-1])),r[i],r[i],n,az));
    for(let i=0;i<last;i++)join(f,i*n,(i+1)*n,n);
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[last*n,last*n+j,last*n+j+1]);
    mesh(p,pts,f);
  }
  // Aucune carte : glumes et limbes ont une section pleine, effilée en deux pointes.
  function spindle(p,centres,widths,depths,n,az){
    const pts=[centres[0]],f=[],k=widths.length;
    for(let i=0;i<k;i++)ring(pts,centres[i+1],unit(sub(centres[i+2],centres[i])),widths[i],depths[i],n,az);
    const end=pts.length;pts.push(centres[k+1]);
    for(let j=0;j<n;j++){const h=(j+1)%n;f.push([0,1+h,1+j],[end,1+(k-1)*n+j,1+(k-1)*n+h]);}
    for(let i=0;i<k-1;i++)join(f,1+i*n,1+(i+1)*n,n);
    mesh(p,pts,f);
  }
  // Couleurs linéaires, paille non saturée, base olive ombrée des maquettes.
  const palettes={
    printemps:[[.048,.070,.023],[.105,.133,.037],[.19,.24,.079],[.24,.27,.11],[.32,.34,.16],[.09,.075,.039]],
    ete:[[.075,.083,.024],[.17,.155,.05],[.27,.25,.083],[.36,.30,.126],[.46,.39,.19],[.13,.09,.04]],
    automne:[[.061,.058,.021],[.155,.109,.047],[.34,.245,.111],[.37,.268,.124],[.55,.427,.214],[.115,.075,.032]],
    hiver:[[.046,.043,.027],[.125,.091,.044],[.21,.16,.085],[.30,.235,.14],[.38,.32,.20],[.085,.06,.034]]
  };
  B.poste[NOM]={
    placement:{recul:[.25,2.1],pas:.68,souplesse:.86,rayon:.64,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[], by=Object.create(null), colors=palettes[saison];
      const names=['base-olive','chaumes-roux','chaumes-paille','epis-ocre','epis-clairs','brisures'];
      function piece(i){if(!by[i]){by[i]={nom:'poste-'+NOM+'-'+names[i],tri:[],mat:27,couleur:colors[i].slice(),groupe:NOM};pieces.push(by[i]);}return by[i];}
      // Trois petits pieds séparés, sans socle ni anneau régulier de tiges.
      const pieds=[[-.13,-.09],[.13,.05],[-.015,.145]];
      for(let i=0;i<26;i++){
        const broken=i%7===5||i===24, r=rng(s^Math.imul(i+1,0x9e3779b1));
        const a=i*2.39996323+.65*(r()-.5), rad=.027+.105*Math.sqrt(r()), c=pieds[i%3];
        const root=[c[0]+rad*Math.cos(a),0,c[1]+rad*Math.sin(a)];
        const h=broken?.23+.24*r():i===0?.94:.43+.43*Math.pow(r(),.71);
        const lean=.035+.17*r(), d=[Math.cos(a),0,Math.sin(a)], az=a+.4*r();
        const phase=r()*TAU, rr=.0017+.00085*r();
        function at(t){
          const flex=t*t, sway=.016*Math.sin(phase+t*2.5)*t*(1-t);
          return add(root,[d[0]*lean*flex+vent*.095*flex+sway,h*t*(1-.055*flex),d[2]*lean*flex+.018*Math.sin(phase)*flex]);
        }
        // Les onze représentants conservent les pieds des chaumes détaillés.
        if(loin&&i>=11)continue;
        const centres=loin?[at(0),at(.59),at(1)]:[at(0),at(.37),at(.74),at(1)];
        if(broken){centres[centres.length-1]=add(centres.at(-1),[.063*d[0],-.035,.063*d[2]]);}
        culm(piece(broken?5:1+i%2),centres,loin?[rr*1.35,rr*.95,rr*.58]:[rr,rr*.93,rr*.72,rr*.47],loin?3:4,az);
        if(!broken){
          const taille=saison==='printemps'?.76:saison==='hiver'?.72:1;
          if(loin){
            const b=at(.88), e=add(at(1),[.006*d[0],.035*taille,.006*d[2]]);
            spindle(piece(3+i%2),[b,mix(b,e,.63),e],[.007*taille],[.0042*taille],3,az);
          }else{
            // Panicule étroite : pédicelles obliques et glumes fuselées alternées.
            for(let j=0;j<7;j++){
              const start=.825+.037*Math.sin(phase)**2, t=start+j*(.99-start)/6+(r()-.5)*.006, b=at(t), p=phase+j*2.39996323;
              const side=[Math.cos(p),0,Math.sin(p)], l=(.013+.021*r())*taille*(1-j*.075)*(.83+.25*Math.sin(phase)**2);
              const e=add(b,add(mul(side,l*(.40+.48*r())),[0,l*(.85+.22*r()),0]));
              const m=mix(b,e,.62), w=(.0026+.0013*r())*taille;
              spindle(piece(3+(i+j)%2),[b,m,e],[w],[w*.67],3,p);
            }
          }
        }
        // Limbe étroit, dressé à sa naissance puis retombant, à nervure en relief.
        const nLeaves=loin?1:1+(i%3===0?1:0);
        for(let j=0;j<nLeaves;j++){
          const b=at(.12+j*.2+.05*r()), theta=a+j*2.3+.8*(r()-.5), u=[Math.cos(theta),0,Math.sin(theta)];
          const l=.115+.16*r(), arch=.055+.065*r(), w=.003+.0025*r();
          const mid=add(b,add(mul(u,l*.43),[0,arch,0]));
          const e=add(b,add(mul(u,l),[0,-Math.min(b[1]*.6,.035+.06*r()),0]));
          const p=piece(j===0&&i%3!==1?0:1);
          if(loin)spindle(p,[b,mid,e],[w*1.1],[.0014],3,theta+Math.PI/2);
          else if(i%3===0)spindle(p,[b,add(b,add(mul(u,l*.14),[0,arch*.64,0])),mid,add(b,add(mul(u,l*.77),[0,arch*.53,0])),e],[w*.73,w,w*.52],[.001,.00075,.0005],4,theta+Math.PI/2);
          else spindle(p,[b,add(b,add(mul(u,l*.17),[0,arch*.68,0])),mid,e],[w*.76,w],[.001,.0007],4,theta+Math.PI/2);
        }
        if(!loin&&i%7===0){
          const b=at(.035), theta=a+1.85, u=[Math.cos(theta),0,Math.sin(theta)];
          const mid=add(b,add(mul(u,.057),[0,.084,0]));
          const e=add(b,add(mul(u,.168),[0,.035,0]));
          spindle(piece(i%2?1:0),[b,mid,e],[.0047],[.0011],4,theta+Math.PI/2);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
