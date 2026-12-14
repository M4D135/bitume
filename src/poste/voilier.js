(function(B){'use strict';B.poste=B.poste||{};
  // Sloop de croisière de 9 m. x étrave, y haut, z tribord ; flottaison à 1,42 m.
  const T=2*Math.PI,W=1.42;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={coque:[17,[.72,.69,.58]],carene:[18.125,[.25,.047,.025]],filet:[16,[.018,.046,.078]],pont:[17,[.49,.47,.39]],teck:[26,[.27,.155,.077]],rouf:[17,[.79,.76,.66]],vitres:[16,[.024,.049,.063]],inox:[1.125,[.50,.52,.52]],voiles:[29.125,[.065,.105,.17]],toile:[29.125,[.58,.53,.42]],cordage:[29.125,[.23,.20,.14]],parebattage:[7.375,[.12,.15,.17]],bouee:[17,[.66,.25,.035]],antiderapant:[7.375,[.40,.38,.32]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 137;}
  // Une composante fermée par primitive ; orientation globale par volume signé.
  function mesh(p,pts,faces,smooth=true){
    let vol=0;const origin=pts[0];for(const [a,b,c] of faces)vol+=dot(sub(pts[a],origin),cross(sub(pts[b],origin),sub(pts[c],origin)));
    if(vol<0)faces=faces.map(([a,b,c])=>[a,c,b]);
    const normals=pts.map(()=>[]), fn=[];
    for(const f of faces){const [a,b,c]=f.map(i=>pts[i]);const n=unit(cross(sub(b,a),sub(c,a)));fn.push(n);
      if(smooth)for(let k=0;k<3;k++){const i=f[k],u=sub(pts[f[(k+1)%3]],pts[i]),v=sub(pts[f[(k+2)%3]],pts[i]);normals[i].push([n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);}}
    faces.forEach((f,j)=>p.tri.push([...f.map(i=>pts[i]),...f.map(i=>smooth?unit(normals[i].reduce((a,[n,w])=>dot(n,fn[j])>.66?add(a,mul(n,w)):a,[0,0,0])):fn[j])]));
  }
  function loft(p,rings,smooth=true){const n=rings[0].length,pts=rings.flat(),f=[];for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}const end=(rings.length-1)*n;for(let i=1;i<n-1;i++)f.push([0,i+1,i],[end,end+i,end+i+1]);mesh(p,pts,f,smooth);}
  function tube(p,a,b,r,s,n=6){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);loft(p,[a,b].map((c,k)=>Array.from({length:n},(_,i)=>add(c,add(mul(u,(k?s:r)*Math.cos(T*i/n)),mul(v,(k?s:r)*Math.sin(T*i/n)))))));}
  function box(p,x,y,z,l,h,w){loft(p,[-1,1].map(s=>[[x+s*l/2,y-h/2,z-w/2],[x+s*l/2,y+h/2,z-w/2],[x+s*l/2,y+h/2,z+w/2],[x+s*l/2,y-h/2,z+w/2]]),false);}
  function ell(p,c,r,n,m){const rings=[];for(let j=1;j<m;j++){const a=-Math.PI/2+Math.PI*j/m;rings.push(Array.from({length:n},(_,i)=>[c[0]+r[0]*Math.cos(a)*Math.cos(T*i/n),c[1]+r[1]*Math.sin(a),c[2]+r[2]*Math.cos(a)*Math.sin(T*i/n)]));}const pts=rings.flat(),f=[];for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}const bot=pts.length,top=bot+1;pts.push(add(c,[0,-r[1],0]),add(c,[0,r[1],0]));for(let i=0;i<n;i++){const j=(i+1)%n,k=(rings.length-1)*n;f.push([bot,j,i],[top,k+i,k+j]);}mesh(p,pts,f);}
  // x à la flottaison, x à la livet, demi-largeur flottaison/livet, profondeur, franc-bord.
  const sections=[[-4.28,-4.5,.76,1.03,.15,.70],[-3.65,-3.70,1.04,1.29,.35,.64],[-2.65,-2.65,1.26,1.46,.48,.60],[-1.3,-1.3,1.34,1.53,.59,.56],[.2,.2,1.32,1.51,.64,.55],[1.65,1.65,1.12,1.33,.58,.61],[2.9,3.00,.72,.92,.43,.75],[3.75,3.95,.32,.49,.25,.88],[4.18,4.50,.028,.045,.095,1.01]];
  function section(t){const j=Math.min(sections.length-2,Math.floor(t)),u=t-j;return sections[j].map((a,k)=>{const b=sections[j+1][k],m=(b-sections[Math.max(0,j-1)][k])*.5,n=(sections[Math.min(sections.length-1,j+2)][k]-a)*.5;return a+(m+(3*(b-a)-2*m-n+(2*(a-b)+m+n)*u)*u)*u;});}
  B.poste['voilier']={placement:{recul:[8,35],pas:18,souplesse:0,rayon:6,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},lo=o.niveau===1,g=seed(o.graine),roll=Number.isFinite(o.roulis)?Math.max(-.35,Math.min(.35,o.roulis)):0;
    const pieces=[],by=Object.create(null),p=k=>{if(!by[k]){const [mat,couleur]=palette[k];by[k]={nom:'poste-voilier-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'voilier'};pieces.push(by[k]);}return by[k];};
    const line=(k,a,b,r=.012,s=r,n=lo?3:6)=>tube(p(k),a,b,r,s,n);
    const bx=(k,...a)=>box(p(k),...a), oval=(k,c,r,n=lo?6:14,m=lo?3:8)=>ell(p(k),c,r,n,m);
    const q=lo?1:4,ss=Array.from({length:8*q+1},(_,i)=>section(i/q));
    loft(p('carene'),ss.map(([x,xx,w,b,d,h])=>Array.from({length:(lo?4:14)+1},(_,i)=>{const a=-Math.PI/2+Math.PI*i/(lo?4:14);return [x,W-d*Math.pow(Math.max(0,Math.cos(a)),.85),w*Math.sin(a)];})));
    // Bande de flottaison intégrée, raccord sans marche avec la coque.
    const ring=(s,t)=>{const [x,xx,w,b,d,h]=s;const a=x+(xx-x)*t,y=W+h*t,z=w+(b-w)*t;return [[a,y,-z],[a,y,z]];};
    const hull=(k,a,b)=>loft(p(k),ss.map(s=>[...ring(s,a),...ring(s,b).reverse()]));
    hull('filet',0,.085);hull('coque',.085,1);
    loft(p('pont'),ss.map(s=>{const [x,xx,w,b,d,h]=s,y=W+h;return [[xx,y-.025,-b],[xx,y-.025,b],...Array.from({length:lo?3:9},(_,i)=>{const z=1-2*i/((lo?3:9)-1);return [xx,y+.045+.045*(1-z*z),b*z];})];}));
    // Quille en aileron et safran indépendant, sans hélice apparente.
    loft(p('carene'),[[-1.05,.14,.025],[-.65,0,.105],[.5,0,.145],[1.04,.38,.022]].map(([x,y,w])=>[[x,y,-w*.45],[x,y,w*.45],[x,.94,w],[x,.94,-w]]));
    loft(p('carene'),[[-3.83,.48,.035],[-3.36,.40,.09],[-3.0,.78,.045]].map(([x,y,w])=>[[x,y,-w*.4],[x,y,w*.4],[x,1.51,w],[x,1.51,-w]]));
    // Rouf fuselé, vitrages en relief, hiloires et banquettes du cockpit.
    const cabin=[[-1.62,.75,2.51],[-1.2,.94,2.65],[.9,.86,2.63],[2.14,.47,2.32]];
    loft(p('rouf'),cabin.map(([x,w,y])=>[[x,1.94,-w],[x,1.94,w],[x,y-.13,w*.91],[x,y,w*.66],[x,y,-w*.66],[x,y-.13,-w*.91]]));
    const vitre=(s,a,b,j)=>loft(p('vitres'),[a,b].map(x=>{const [x0,w0,y0]=cabin[j],[x1,w1,y1]=cabin[j+1],t=(x-x0)/(x1-x0),w=w0+(w1-w0)*t,y=y0+(y1-y0)*t;const h=y-.31;const z=v=>s*w*(1-.09*(v-1.94)/(y-.13-1.94));return [[x,h,z(h)],[x,h,z(h)+s*.026],[x,h+.15,z(h+.15)+s*.026],[x,h+.15,z(h+.15)]];}),false);
    for(const s of [-1,1]){vitre(s,-1.13,-.34,1);vitre(s,-.18,.76,1);vitre(s,1.0,1.82,2);
      bx('rouf',-2.85,2.13,s*.93,2.38,.29,.45);bx('teck',-2.85,2.30,s*.93,2.27,.045,.39);}
    bx('vitres',-1.65,2.25,0,.055,.46,.54);if(lo)bx('teck',-2.7,2.18,0,1.70,.035,.62);else for(let j=0;j<9;j++)bx('teck',-2.7,2.18,(j-4)*.068,1.70,.035,.064);
    loft(p('teck'),[1.20,1.68].map(x=>{const y=2.63+(2.32-2.63)*(x-.9)/1.24;return [[x,y-.012,-.24],[x,y-.012,.24],[x,y+.042,.24],[x,y+.042,-.24]];}));
    const mast=[.54,2.60,0],head=[.35,11.38,0],boom=[.53,3.08,0],aft=[-2.84,3.13,0],bow=[4.20,2.44,0];
    line('inox',mast,head,.085,.043,lo?5:12);line('inox',boom,aft,.082,.046,lo?4:10);
    // Grand-voile dans sa housse, génois roulé sur l'étai. Sections irrégulières et rabans.
    const clot=(k,a,b,r,n,m)=>{const w=unit(sub(b,a)),u=unit(cross(w,[0,0,1])),v=cross(w,u);loft(p(k),Array.from({length:m},(_,j)=>{const t=j/(m-1),c=mix(a,b,t),rr=r*(.65+.35*Math.sin(Math.PI*t));return Array.from({length:n},(_,i)=>{const h=T*i/n,rad=rr*(1+.085*Math.cos(3*h+5*t+(g%101)*.07));return add(c,add(mul(u,rad*Math.cos(h)),mul(v,rad*Math.sin(h))));});}));};
    clot('voiles',[-2.73,3.22,0],[.40,3.24,0],.145,lo?5:12,lo?3:16);
    clot('toile',mix(bow,head,.055),mix(bow,head,.96),.085,lo?4:10,lo?4:22);
    line('cordage',head,[-4.20,2.17,0],.012);line('inox',bow,head,.011);
    for(const s of [-1,1]){const spread=[.44,7.17,s*.89];line('inox',[.44,7.17,s*.025],spread,.037,.023);line('inox',head,spread,.010);line('inox',spread,[.04,2.04,s*1.40],.012);if(!lo)line('inox',[.49,6.65,0],[-.62,2.04,s*1.40],.012);}
    line('cordage',aft,head,.010);line('cordage',aft,[-2.13,2.05,0],.018);
    // Balcons, chandeliers et filières ; extrémités suivent le livet du pont.
    const rail=[[-4.17,2.11,.88],[-2.8,2.05,1.38],[-.5,2.02,1.47],[1.9,2.10,1.15],[3.7,2.31,.45]];
    for(const s of [-1,1]){const list=(lo?[rail[0],rail[2],rail[4]]:rail).map(([x,y,z])=>[x,y,s*z]);for(let i=0;i<list.length;i++){const a=list[i],b=add(a,[0,.56,0]);line('inox',a,b,.024,.021);if(i){const c=list[i-1];line('inox',add(c,[0,.56,0]),b,.014);if(!lo)line('inox',add(c,[0,.27,0]),add(a,[0,.27,0]),.010);}}}
    if(!lo){
      // Plages antidérapantes délimitées, suivent la tonture et le bouge.
      for(const s of [-1,1])loft(p('antiderapant'),ss.slice(23,30).map(([x,xx,w,b,d,h],j)=>{const a=.18+.035*Math.abs(j-3),c=.72-.036*Math.abs(j-3),y=t=>W+h+.045+.045*(1-t*t);return [[xx,y(a)-.006,s*b*a],[xx,y(c)-.006,s*b*c],[xx,y(c)+.012,s*b*c],[xx,y(a)+.012,s*b*a]];}));
      // Liston en bois continu ; détails de mouillage et accastillage du cockpit.
      for(const s of [-1,1])loft(p('teck'),ss.map(([x,xx,w,b,d,h])=>{const z=s*b*.985,y=W+h+.045;return [[xx,y-.015,z-s*.026],[xx,y-.015,z+s*.012],[xx,y+.025,z+s*.012],[xx,y+.025,z-s*.026]];}));
      for(const s of [-1,1]){line('inox',[-4.17,2.67,s*.88],[-4.37,2.74,s*.45],.025);line('inox',[-4.37,2.74,s*.45],[-4.38,2.73,s*.20],.025);line('inox',[-4.31,2.16,s*.45],[-4.37,2.74,s*.45],.025);}
      for(const s of [-1,1])line('inox',[-4.45,1.82,s*.18],[-4.43,2.42,s*.18],.021);
      for(let j=0;j<3;j++)line('inox',[-4.45,1.87+j*.20,-.18],[-4.45,1.87+j*.20,.18],.020);
      bx('inox',4.26,2.47,0,.32,.045,.15);line('inox',[4.20,2.51,-.08],[4.20,2.51,.08],.038,.038,10);
      for(const s of [-1,1]){line('inox',[-1.88,2.26,s*1.04],[-1.88,2.42,s*1.04],.097,.075,12);line('inox',[-1.88,2.42,s*1.04],[-1.88,2.45,s*1.04],.10,.10,12);}
      for(const s of [-1,1]){for(const x of [-2.18,-.42]){const y=2.15,z=s*(x< -1?1.50:1.55);oval('parebattage',[x,y-.33,z],[.12,.32,.12],12,7);line('cordage',[x,y+.39,z*.92],[x,y,z],.013);}line('inox',[3.7,2.87,s*.45],[4.25,2.94,0],.024);}
      for(let i=0;i<6;i++){const x=-2.56+i*.46;line('cordage',[x,3.08,-.13],[x,3.34,-.13],.013);line('cordage',[x,3.34,-.13],[x,3.34,.13],.013);line('cordage',[x,3.34,.13],[x,3.08,.13],.013);}
      for(const s of [-1,1]){for(const x of [-3.35,-1.8,2.95]){line('inox',[x,2.16,s*.68],[x,2.23,s*.68],.07,.062,10);line('inox',[x-.12,2.24,s*.68],[x+.12,2.24,s*.68],.025);}
        for(let i=0;i<7;i++)bx('teck',-2.85,2.327,s*(.76+i*.055),2.2,.009,.041);}
      line('inox',[-3.55,2.05,0],[-3.55,2.85,0],.034);line('teck',[-3.55,2.85,0],[-2.52,2.78,0],.047,.031,8);
      oval('inox',[.35,11.44,0],[.042,.075,.042],8,4);
      line('inox',[.54,2.61,0],[.54,2.69,0],.15,.12,12);
      line('inox',mix(bow,head,.035),mix(bow,head,.063),.071,.056,10);
      for(const s of [-1,1]){const c=[-1.99,2.31,s*.91];for(let j=0;j<9;j++){const a=T*j/9,b=T*(j+1)/9;line('cordage',add(c,[.11*Math.cos(a),0,.085*Math.sin(a)]),add(c,[.11*Math.cos(b),.006,.085*Math.sin(b)]),.012,.012,4);}}

    }
    // Rotation rigide autour de l'axe longitudinal à la flottaison. La bouée ne roule pas avec le bateau.
    const cs=Math.cos(roll),sn=Math.sin(roll),rot=(v,n)=>[v[0],(v[1]-(n?0:W))*cs-v[2]*sn+(n?0:W),(v[1]-(n?0:W))*sn+v[2]*cs];
    for(const a of pieces)a.tri=a.tri.map(t=>t.map((v,i)=>rot(v,i>=3)));
    const anchor=[4.35,W+.05,1.85],start=rot([4.25,2.47,.05],false),end=add(anchor,[0,.25,0]);
    const steps=lo?3:12;let prev=start;for(let i=1;i<=steps;i++){const t=i/steps,next=mix(start,end,t);next[1]-=.33*4*t*(1-t);line('cordage',prev,next,.025,.025,lo?3:5);prev=next;}
    oval('bouee',anchor,[.27,.24,.27],lo?6:16,lo?3:8);line('inox',add(anchor,[0,.19,0]),end,.04,.025,lo?3:8);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
