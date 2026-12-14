(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={beton:[23,[.26,.24,.21]],chaperon:[23,[.42,.39,.33]],patine:[18.125,[.17,.152,.126]],
    acier:[17,[.075,.088,.083]],bois:[26,[.31,.19,.095]],alu:[1.125,[.49,.47,.42]],
    noir:[7.375,[.018,.021,.022]],cadran:[18.125,[.72,.69,.58]],aiguille:[17,[.45,.045,.018]],
    gomme:[7.25,[.033,.029,.025]],toileRouge:[29.125,[.35,.043,.028]],toileEcrue:[29.125,[.67,.57,.40]]};
  function rng(g){let s=2166136261; if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string')for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Primitives convexes : orientation depuis le centre, normales de plan aux plis.
  function poly(p,v,f,lisse=false){
    const c=mul(v.reduce(add,[0,0,0]),1/v.length), ns=v.map(()=>[0,0,0]), fs=[];
    for(const face of f){const t=face.slice();let n=cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]));
      if(dot(n,sub(v[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}n=unit(n);fs.push([t,n]);
      if(lisse)for(let i=0;i<3;i++){const j=t[i],u=sub(v[t[(i+1)%3]],v[j]),w=sub(v[t[(i+2)%3]],v[j]);ns[j]=add(ns[j],mul(n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}}
    for(const [t,n] of fs){const nn=t.map(i=>lisse?unit(ns[i]):n);p.tri.push([...t.map(i=>v[i]),...nn]);}}
  function quad(f,a,b,c,d){f.push([a,b,c],[a,c,d]);}
  function box(p,c,s,b=0){const [x,y,z]=s.map(v=>v/2),r=Math.min(b,x*.45,z*.45);const ring=r?[
      [-x+r,-z],[x-r,-z],[x,-z+r],[x,z-r],[x-r,z],[-x+r,z],[-x,z-r],[-x,-z+r]]:[[-x,-z],[x,-z],[x,z],[-x,z]];
    const n=ring.length,v=[],f=[];for(const h of [-y,y])for(const [a,d] of ring)v.push(add(c,[a,h,d]));
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(f,i,j,j+n,i+n);}for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i+1,n+i]);poly(p,v,f);}
  // Balayage à section circulaire : normales radiales continues et bouchons à plat.
  function tube(p,pts,r,n,rayons,guide){const rings=[],norms=[];for(let i=0;i<pts.length;i++){
      const w=unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(i-1,0)]));
      const u=unit(cross(guide||(Math.abs(w[2])<.9?[0,0,1]:[0,1,0]),w)),v=cross(w,u);
      // Eviter le changement de repère sur les arcs : ils restent dans un plan.
      const rr=rayons?rayons[i]:r;const row=[],nr=[];for(let j=0;j<n;j++){const a=TAU*j/n;const d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));row.push(add(pts[i],mul(d,rr)));nr.push(d);}rings.push(row);norms.push(nr);}
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const k=(j+1)%n,a=rings[i][j],b=rings[i][k],c=rings[i+1][k],d=rings[i+1][j],na=norms[i][j],nb=norms[i][k],nc=norms[i+1][k],nd=norms[i+1][j];
      p.tri.push([a,b,c,na,nb,nc],[a,c,d,na,nc,nd]);}
    for(const i of [0,pts.length-1]){const ncap=unit(sub(pts[i],pts[i===0?1:i-1]));for(let j=0;j<n;j++){
      const k=(j+1)%n,a=rings[i][j],b=rings[i][k];p.tri.push(i===0?[pts[i],b,a,ncap,ncap,ncap]:[pts[i],a,b,ncap,ncap,ncap]);}}}
  function rod(p,a,b,r,n){tube(p,[a,b],r,n);}
  B.poste['table-stand']={placement:{recul:[2.0,4.0],pas:7,souplesse:0,rayon:2.55,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],cache={};
    const P=k=>cache[k]||(pieces.push(cache[k]={nom:'poste-table-stand-'+k,tri:[],mat:palette[k][0],couleur:palette[k][1].slice(),groupe:'table-stand'}),cache[k]);
    const Bx=(k,c,s,b)=>box(P(k),c,s,loin?0:b||0), R=(k,a,b,rr,n)=>rod(P(k),a,b,rr,loin?3:n||10);
    // Muret côté piste (z négatif), chaperon débordant, table derrière.
    Bx('beton',[0,.47,-.59],[3.6,.94,.34],.035);Bx('chaperon',[0,.985,-.59],[3.69,.09,.43],.022);
    if(!loin){for(let i=0;i<26;i++){const x=-1.73+i*.136+(r()-.5)*.08,h=.06+.27*r(),y=.88-h/2,w=.009+.027*r();const v=[[x-w*.5,y+h/2,-.7605],[x+w*.5,y+h/2,-.7605],[x+(r()-.5)*w,y-h/2,-.7605]];poly(P('patine'),v.concat(v.map(q=>add(q,[0,0,-.003]))),[[0,1,2],[3,5,4],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);}
      for(let i=0;i<12;i++){const x=-1.66+i*.30+(r()-.5)*.1;Bx('patine',[x,.045+.09*r(),-.762],[.018+.055*r(),.02+.035*r(),.003]);}}
    Bx('bois',[-.27,1.055,.16],[2.67,.075,.68],.022);Bx('acier',[-.27,.99,.16],[2.61,.055,.61],.012);
    for(const x of [-1.46,.92])for(const z of [-.08,.40])Bx('acier',[x,.48,z],[.045,.96,.045],.006);
    if(!loin){for(const x of [-1.46,.92])R('acier',[x,.22,-.08],[x,.70,.40],.019,8);
      for(let i=0;i<11;i++){const x=-1.46+r()*2.38,z=-.13+r()*.58;Bx('patine',[x,1.0935,z],[.05+.19*r(),.002,.003+.004*r()]);}
      for(const z of [-.015,.33])Bx('patine',[-.27,1.093,z],[2.58,.001,.002]);
      for(const x of [-1.45,.91])for(const z of [-.10,.42])Bx('alu',[x,1.094,z],[.025,.003,.025],.003);}
    // Panneau de panneautage : quatre fenêtres vides, jamais de chiffres.
    Bx('acier',[-1.02,1.48,.46],[1.08,.49,.068],.015);Bx('noir',[-1.02,1.48,.419],[1.01,.41,.018],.008);
    for(const x of [-1.36,-1.02,-.68])Bx('acier',[x,1.48,.406],[.018,.36,.016],.002);
    for(const x of [-1.50,-.54])R('alu',[x,1.09,.34],[x,1.31,.46],.014,8);
    if(!loin){for(const x of [-1.50,-.54]){Bx('alu',[x,1.68,.407],[.023,.022,.009],.002);}}
    // Deux chronomètres analogiques, couronne moletée et aiguilles sans inscription.
    for(let i=0;i<2;i++){
      const x=-.82+i*.28+(r()-.5)*.025,z=-.055+(r()-.5)*.05,c=[x,1.155,z],axis=unit([0,1,-.38]);
      const at=t=>add(c,mul(axis,t)),n=loin?6:20;
      Bx('noir',[x,1.111,z+.012],[.107,.036,.10],.012);rod(P('alu'),at(0),at(.033),.071,n);rod(P('cadran'),at(.034),at(.039),.058,n);
      if(!loin){const u=[1,0,0],v=cross(axis,u),a=r()*TAU;
        for(let j=0;j<12;j++){const t=TAU*j/12,d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));R('noir',add(at(.040),mul(d,.048)),add(at(.040),mul(d,.054)),.0016,5);}
        const d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));R('aiguille',at(.041),add(at(.041),mul(d,.043)),.002,6);
        R('alu',add(at(.016),mul(v,.065)),add(at(.016),mul(v,.086)),.011,10);
        for(let j=0;j<12;j++){const t=TAU*j/12,d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));R('alu',add(at(.006),mul(d,.071)),add(at(.026),mul(d,.071)),.0018,4);}}
    }
    // Deux casques radio : arceau, oreillettes, mousse et micro articulé.
    for(let i=0;i<2;i++){const x=.04+i*.46+(r()-.5)*.025,z=.13+(r()-.5)*.06,y=1.177;
      const n=loin?3:12,seg=loin?3:12,pts=[];for(let j=0;j<=seg;j++){const t=Math.PI*j/seg;pts.push([x+.124*Math.cos(t),y+.134*Math.sin(t),z]);}
      tube(P('noir'),pts,.014,n);
      for(const s of [-1,1]){const a=[x+s*.119,y,z],b=[x+s*.156,y,z];rod(P('noir'),a,b,.055,loin?5:16);
        if(!loin)rod(P('gomme'),[x+s*.096,y,z],a,.052,16);}
      if(!loin){const a=[x+.153,y-.014,z],b=[x+.112,y-.022,z-.091],c=[x+.042,y-.021,z-.112];R('alu',a,b,.004,6);R('alu',b,c,.004,6);R('gomme',c,add(c,[-.025,0,0]),.010,8);
        const cable=[[x-.15,y-.035,z],[x-.17,1.099,z+.015]];for(let j=0;j<=7;j++){const a=j*Math.PI/7;cable.push([x-.20-.065*Math.sin(a),1.099,z+.045+.11*j/7]);}tube(P('gomme'),cable,.0035,5,null,[1,0,0]);}
    }
    // Parapluie : huit panneaux bombés, chacun fermé, sans texture ni marque.
    const cx=1.22,cz=.30,top=2.40,rad=.88,rot=(r()-.5)*.15;
    R('alu',[cx,0,cz],[cx,top+.035,cz],.019,14);Bx('acier',[cx,.06,cz],[.36,.12,.36],.025);
    R('alu',[cx,top-.008,cz],[cx,top+.035,cz],.026,10);
    const rim=(a,radius,y)=>[cx+radius*Math.cos(a),y,cz+radius*Math.sin(a)];
    for(let i=0;i<8;i++){const a=rot+i*TAU/8,b=a+TAU/8,m=(a+b)/2,k=i%2?'toileEcrue':'toileRouge';
      const sommet=rim(m,.006,top);const v=loin?[sommet,rim(a,rad,2.025),rim(b,rad,2.025)]:[sommet,rim(a,.46,2.31),rim(b,.46,2.31),rim(a,rad,2.025),rim(m,rad*.985,2.004),rim(b,rad,2.025)];
      const f=loin?[[0,2,1]]:[[0,2,1],[1,4,3],[1,2,4],[2,5,4]],N=v.length;
      // Une coque mince et fermée ; les plis entre lés sont conservés.
      const vv=v.concat(v.map(q=>add(q,[0,-.007,0]))),ff=f.concat(f.map(t=>t.map(j=>j+N).reverse()));
      const bord=loin?[0,1,2]:[0,1,3,4,5,2];for(let j=0;j<bord.length;j++){const a=bord[j],b=bord[(j+1)%bord.length];quad(ff,a,b,b+N,a+N);}for(const t of ff){const [a,b,c]=t.map(j=>vv[j]),n=unit(cross(sub(b,a),sub(c,a)));P(k).tri.push([a,b,c,n,n,n]);}
      if(!loin){R('alu',rim(a,.04,top-.025),rim(a,.46,2.285),.004,6);R('alu',rim(a,.46,2.285),rim(a,rad,2.009),.004,6);}}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
