(function(B){'use strict';B.poste=B.poste||{};
  // Massettes (Typha), mètres, x avant / y haut / z droite. RGB linéaire.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 63;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Balayage à sections orientées. Anneaux CCW autour de l'axe, bouchons
  // et pointe fermés. Normales pondérées par angle, pli dur si nécessaire.
  function loft(piece,rings,start,end){
    const n=rings[0].length,p=[start,...rings.flat(),end],f=[],last=p.length-1;
    for(let j=0;j<n;j++){
      const k=(j+1)%n;f.push([0,1+k,1+j]);
      for(let i=0;i<rings.length-1;i++){
        const a=1+i*n+j,b=1+i*n+k;f.push([a,b,b+n],[a,b+n,a+n]);
      }
      const a=1+(rings.length-1)*n;f.push([last,a+j,a+k]);
    }
    const normals=p.map(()=>[0,0,0]),faces=f.map(ids=>{
      const normal=unit(cross(sub(p[ids[1]],p[ids[0]]),sub(p[ids[2]],p[ids[0]])));
      ids.forEach((id,j)=>{const u=sub(p[ids[(j+1)%3]],p[id]),v=sub(p[ids[(j+2)%3]],p[id]);normals[id]=add(normals[id],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));});
      return normal;
    });
    const ns=normals.map(v=>Math.hypot(...v)>1e-14?unit(v):[0,1,0]);
    f.forEach((ids,i)=>piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(ns[j],faces[i])>1e-7?ns[j]:faces[i])]));
  }
  function ring(c,w,az,twist,rx,rz,n,rough,r){
    w=unit(w);const u0=[Math.cos(az),0,Math.sin(az)];
    const u=unit(sub(u0,mul(w,dot(w,u0)))),v=cross(w,u);
    const a=add(mul(u,Math.cos(twist)),mul(v,Math.sin(twist))),b=cross(w,a);
    return Array.from({length:n},(_,i)=>{const t=TAU*i/n,k=1+rough*(2*r()-1);return add(c,add(mul(a,k*rx*Math.cos(t)),mul(b,k*rz*Math.sin(t))));});
  }
  const palettes={
    printemps:[[.068,.145,.026],[.105,.195,.037],[.16,.245,.052],[.09,.135,.027],[.12,.15,.043],[.36,.29,.12],[.46,.39,.22]],
    ete:[[.036,.088,.013],[.057,.128,.021],[.095,.167,.031],[.053,.091,.018],[.105,.047,.017],[.23,.14,.048],[.47,.37,.20]],
    automne:[[.075,.109,.024],[.16,.155,.037],[.28,.205,.068],[.16,.126,.041],[.087,.036,.014],[.18,.099,.037],[.50,.40,.25]],
    hiver:[[.135,.103,.049],[.23,.166,.079],[.33,.25,.123],[.19,.137,.067],[.067,.035,.019],[.19,.12,.064],[.58,.48,.32]]
  };
  B.poste['massettes']={placement:{recul:[1.2,4.2],pas:1.55,souplesse:.62,rayon:1.4,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne',palette=palettes[saison];
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],table={};
      const teintes=['lame-sombre','lame-moyenne','lame-claire','tiges','quenouille','axe-sec','duvet','quenouille-fauve'];
      const piece=i=>table[i]||(table[i]={nom:'poste-massettes-'+teintes[i],tri:[],mat:i===4||i===7?18.125:27,couleur:i===7?palette[4].map(v=>v*1.35):palette[i].slice(),groupe:'massettes'},pieces.push(table[i]),table[i]);
      const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      for(const i of loin?[0,4,7]:[0,1,2,3,4,5,6,7]){
        const r=tirage(1,i),az=i*2.39996323+.38*(r()-.5),dist=.10+.40*Math.sqrt(i/7);
        const x=dist*Math.cos(az)+.065*(r()-.5),z=.75*dist*Math.sin(az)+.055*(r()-.5);
        const h=i===0?2:1.57+.39*r(),dx=.075*(r()-.5)+.095*vent,dz=.105*(r()-.5),phase=TAU*r();
        const axe=y=>[x+dx*(y/h)**2,y,z+dz*(y/h)**2];
        const tang=y=>[2*dx*y/(h*h),1,2*dz*y/(h*h)];
        const tube=(p,ys,rs,n,rough)=>loft(p,ys.map((y,j)=>ring(axe(y),tang(y),phase,0,rs[j],rs[j],n,rough,r)),axe(ys[0]),axe(ys.at(-1)));
        const femH=.23+.07*r(),gap=.022+.017*r(),maleH=.09+.055*r(),b=h-maleH-gap-femH,t=b+femH;
        const radius=(.017+.005*r())*(saison==='printemps'?.62:1),stem=.0052+.0015*r();
        tube(piece(3),loin?[0,h]:[0,b*.44,b*.84,h],[stem,...(loin?[]:[stem*.88,stem*.72]),stem*.32],loin?3:4,0);
        const ts=loin?[0,.48,1]:[0,.13,.48,.87,1],rs=loin?[.48,1,.48]:[.48,.93,1,.9,.42];
        tube(piece(i%3===2?7:4),ts.map(u=>b+u*femH),rs.map(v=>v*radius),loin?4:8,loin?0:.075);
        tube(piece(5),[t+gap,h],[radius*(saison==='printemps'||saison==='ete'?.35:.17),.0014],loin?3:4,.04);
        // Lames longues, à section losangique, vrillage progressif de chaque lame.
        for(let j=0;j<(loin?2:4);j++){
          const q=tirage(2,i*4+j),a=phase+j*2.39996323+.5*(q()-.5);
          const L=(j===3?1.13:1.56)+.37*q(),arc=(j===2||j===3?.45:.22)+.38*q(),chute=(j===3?.55:j===2?.41:.16)+.29*q()+(saison==='hiver'?.11:0),tw=(q()-.5)*2.65;
          const w=.016+.011*q(),base=[x+.014*Math.cos(a),0,z+.014*Math.sin(a)];
          const path=u=>add(base,[Math.cos(a)*arc*u*u+.09*vent*u*u,L*u-chute*u*u*u,Math.sin(a)*arc*u*u]);
          const tangent=u=>[2*u*(Math.cos(a)*arc+.09*vent),L-3*chute*u*u,2*u*Math.sin(a)*arc];
          const us=loin?[0,.36,.78]:[0,.19,.40,.65,.85];
          const rings=us.map(u=>{const width=w*(.44+.78*Math.sin(Math.PI*(.09+.87*u)))*(1-.65*u**3);return ring(path(u),tangent(u),a+Math.PI/2,tw*u*(loin?.32:1),width,Math.max(.0008,width*(loin?.23:.12)),loin?3:4,0,q);});
          loft(piece((i+j)%3),rings,base,path(1));
        }
        // Duvet en petits fuseaux radiaux, jamais en sphère blanche uniforme.
        const frange=saison==='hiver'?i!==2&&i!==5:saison==='automne'?i%3===1:false;
        if(frange){
          const q=tirage(3,i),n=loin?1:12;
          for(let j=0;j<n;j++){
            const a=phase+(j%4)*1.59+.56*q(),y=b+femH*(.56+.25*q());
            const radial=[Math.cos(a),0,Math.sin(a)],root=add(axe(y),mul(radial,radius*.93));
            const end=add(root,add(mul(radial,.012+.019*q()),[0,-.004+.014*q(),0]));
            const middle=mix(root,end,.48),w=.006+.006*q();
            loft(piece(6),[ring(middle,sub(end,root),a+Math.PI/2,0,w,w*.94,3,0,q)],root,end);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
