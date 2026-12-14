(function(B){'use strict';B.poste=B.poste||{};
  const NOM='camera-bord-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={
    alu:[1.125,[.19,.20,.205]], pieds:[7.25,[.035,.037,.039]],
    carbone:[7.125,[.035,.040,.045]], serrages:[7.375,[.048,.053,.058]],
    boitier:[17,[.075,.082,.087]], housse:[29.125,[.105,.121,.113]],
    coutures:[29.125,[.057,.069,.064]], capot:[7,[.033,.036,.041]],
    verre:[1.25,[.035,.073,.085]], reflet:[1.25,[.105,.145,.150]],
    cable:[7.25,[.021,.024,.027]], temoin:[16,[.32,.031,.018]]
  };
  function rng(g){
    let s=429;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Anneaux orientés : u × v = axe. Capuchons et intérieur du pare-soleil
  // sont de vrais volumes, pas des faces doubles ni des textures.
  function mesh(p,rings,ferme=false){
    const n=rings[0].length, m=rings.length, v=rings.flat(), f=[];
    for(let k=0;k<(ferme?m:m-1);k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%m)*n+(i+1)%n,d=((k+1)%m)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    if(!ferme)for(const k of [0,m-1]){
      const c=v.length;v.push(mul(rings[k].reduce(add,[0,0,0]),1/n));
      for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n;f.push(k?[c,a,b]:[c,b,a]);}
    }
    const ns=v.map(()=>[0,0,0]), fs=[];
    for(const t of f){
      const normal=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));fs.push(normal);
      for(let j=0;j<3;j++){
        const a=t[j],u=sub(v[t[(j+1)%3]],v[a]),w=sub(v[t[(j+2)%3]],v[a]);
        ns[a]=add(ns[a],mul(normal,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
    }
    const smooth=ns.map(unit);
    f.forEach((t,i)=>p.tri.push([...t.map(j=>v[j]),...t.map(j=>dot(smooth[j],fs[i])>1e-6?smooth[j]:fs[i])]));
  }
  function tube(p,pts,radii,n,ref){
    const rings=pts.map((c,k)=>{
      const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      const a=ref|| (Math.abs(w[1])<.85?[0,1,0]:[1,0,0]);
      const u=unit(cross(a,w)),v=cross(w,u);
      const r=Array.isArray(radii)?radii[k]:radii;
      return Array.from({length:n},(_,i)=>{const t=TAU*(i+.5)/n;return add(c,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t))));});
    });mesh(p,rings);
  }
  // Section à coins coupés, vue depuis l'avant (+x), sans symétrie imposée.
  function rect(x,y,z,h,w,n,coin=.22,pli){
    const q=n===4?[[1,1],[-1,1],[-1,-1],[1,-1]]:[[1-coin,1],[-1+coin,1],[-1,1-coin],[-1,-1+coin],[-1+coin,-1],[1-coin,-1],[1,-1+coin],[1,1-coin]];
    return q.map(([a,b],i)=>{const d=pli?pli(a,b,i):[0,0,0];return [x+d[0],y+a*h+d[1],z+b*w+d[2]];});
  }
  function boite(p,x0,x1,y,z,h,w,loin){
    const d=Math.min(.012,(x1-x0)*.20,h*.25,w*.25);
    const ring=(x,s)=>rect(x,y,z,h*s,w*s,loin?4:8);
    mesh(p,loin?[ring(x0,1),ring(x1,1)]:[ring(x0,.85),ring(x0+d,1),ring(x1-d,1),ring(x1,.85)]);
  }
  B.poste[NOM]={placement:{recul:[2.5,6],pas:75,souplesse:0,rayon:.94,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],par={};
    const p=k=>{if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];};
    const n=loin?4:12, q=loin?4:8, az=.12*(r()-.5);
    const pivot=[-.055,1.30,.006];
    // Trois pieds télescopiques, chacun réglé différemment, semelles au sol.
    const positions=[[.48,0,.26],[-.37,0,.47],[-.26,0,-.52]];
    for(let i=0;i<3;i++){
      const [x,,z]=positions[i],a=add(pivot,[.045*Math.cos(i*TAU/3),-.01*i,.045*Math.sin(i*TAU/3)]);
      const b=[x+.035*(r()-.5),.041,z+.045*(r()-.5)],c=mix(a,b,.60+.075*r());
      const pied=[b[0],0,b[2]];
      tube(p('pieds'),[pied,[b[0],.052,b[2]]],loin?.044:[.047,.041],q,[1,0,0]);
      if(loin)tube(p('carbone'),[b,c,a],[.018,.024,.032],n);
      else{
        tube(p('alu'),[b,add(c,mul(unit(sub(a,b)),.035))],[.017,.020],n);
        tube(p('carbone'),[c,a],[.028,.034],n);
        tube(p('serrages'),[mix(b,a,.36),mix(b,a,.42)],[.026,.028],q);
        tube(p('serrages'),[add(c,mul(unit(sub(b,a)),.029)),add(c,mul(unit(sub(a,b)),.032))],[.035,.036],n);
        const d=add(c,[.038*Math.cos(i*2.1),-.045,.038*Math.sin(i*2.1)]);
        tube(p('serrages'),[c,d],[.016,.013],q);
      }
      const e=mix(a,b,.42);
      tube(p('alu'),[[-.055,.66,.006],e],[.011,.010],loin?3:6);
    }
    tube(p('serrages'),[[-.055,1.24,.006],[-.055,1.365,.006]],[.071,.081],n);
    if(!loin){
      tube(p('alu'),[[-.055,.625,.006],[-.055,.695,.006]],[.027,.028],q);
      tube(p('alu'),[[-.055,1.365,.006],[-.055,1.40,.006]],[.058,.064],n);
      tube(p('serrages'),[[-.055,1.32,.075],[-.055,1.32,.117]],[.028,.035],q);
    }
    boite(p('boitier'),-.22,.13,1.407,.008,.025,.095,loin);
    // Bloc optique, arrière et batterie. La housse enveloppe le dessus, mais
    // laisse dégagés la monture, l'oculaire et les connecteurs arrière.
    boite(p('boitier'),-.39,.12,1.522,.008,.106,.094,loin);
    boite(p('serrages'),-.47,-.37,1.509,-.012,.075,.076,loin);
    tube(p('serrages'),[[.075,1.535,.008],[.225,1.535,.008]],[.083,.081],n,[0,0,1]);
    if(!loin){
      for(const x of [.135,.185,.217])tube(p('pieds'),[[x-.009,1.535,.008],[x+.009,1.535,.008]],[.088,.088],n,[0,0,1]);
      for(let j=0;j<11;j++){
        const t=j*TAU/11;
        tube(p('serrages'),[[.151,1.535+.086*Math.cos(t),.008+.086*Math.sin(t)],[.177,1.535+.086*Math.cos(t),.008+.086*Math.sin(t)]],.0035,4,[0,0,1]);
      }
    }
    // Visor creux : lèvre avancée en haut, biais discret d'un côté, optique en retrait.
    const hood=(x,h,w,s)=>rect(x,1.535,.008,h,w,q,.22,(a,b)=>[s*(.026*a+.008*b),.003*b,0]);
    mesh(p('capot'),[hood(.215,.096,.105,0),hood(.397,.123,.149,1),hood(.397,.112,.138,1),hood(.215,.086,.093,0)],true);
    tube(p('capot'),[[.226,1.535,.008],[.294,1.535,.008]],[.075,.075],n,[0,0,1]);
    tube(p('verre'),[[.294,1.535,.008],[.303,1.535,.008]],[.066,.064],loin?6:n,[0,0,1]);
    if(!loin)tube(p('reflet'),[[.302,1.535,.008],[.306,1.535,.008],[.309,1.535,.008]],[.057,.040,.014],n,[0,0,1]);
    // Toile imperméable anthracite-olive. Les plis suivent la longueur, avec
    // un pan plus bas à droite. Pas de motif en damier ni de bosses régulières.
    const plis=Array.from({length:12},()=>r()-.5);
    const sections=loin?[[-.405,.78],[-.24,1],[.018,1],[.115,.76]]:[[-.405,.78],[-.365,.93],[-.30,1],[-.237,.95],[-.164,1],[-.08,.96],[.018,1],[.075,.89],[.115,.76]];
    const toile=(x,s,k)=>{
      const pli=(a,b,i)=>{const t=plis[i]+.27*Math.sin(2.4*k+1.9*i+az),bas=a<0;
        return [(.007*t)*(k!==0&&k!==sections.length-1),(.007*t)-(bas&&b>0?.025*Math.abs(a*b):0),(.013*t)+(bas&&b>0?.013:0)];};
      if(loin)return rect(x,1.54,.014,.15*s,.125*s,8,.28,pli);
      return Array.from({length:12},(_,i)=>{const t=TAU*(i+.5)/12,shape=v=>Math.sign(v)*Math.pow(Math.abs(v),.48),a=shape(Math.cos(t)),b=shape(Math.sin(t)),d=pli(a,b,i);
        return [x+d[0],1.54+a*.15*s+d[1],.014+b*.125*s+d[2]];});
    };
    mesh(p('housse'),sections.map(([x,s],i)=>toile(x,s,i)));
    if(!loin){
      for(const i of [0,sections.length-1]){
        const [x,s]=sections[i],ring=toile(x,s,i);
        for(let j=0;j<ring.length;j++){
          const a=ring[j],b=ring[(j+1)%ring.length];tube(p('coutures'),[a,b],.0032,4);
        }
      }
      // Coutures et rabat latéral, fermeture sans inscription.
      const pan=sections.map(([x,s],k)=>add(toile(x,s,k)[2],[0,.001,.004]));
      tube(p('coutures'),pan,.0032,5,[0,1,0]);
      boite(p('coutures'),-.278,-.145,1.512,.141,.019,.005,false);
      boite(p('temoin'),.075,.104,1.638,-.047,.013,.024,false);
    }
    // Oculaire déporté à gauche et poignée de panoramique à l'arrière.
    boite(p('capot'),-.25,-.085,1.633,-.151,.035,.038,loin);
    if(!loin){
      tube(p('alu'),[[-.17,1.609,-.103],[-.17,1.634,-.151]],.012,q);
      tube(p('pieds'),[[-.28,1.633,-.151],[-.25,1.633,-.151]],[.035,.027],n,[0,0,1]);
    }
    const manche=[[-.055,1.315,.078],[-.33,1.195,.168],[-.60,1.095,.20]];
    tube(p('carbone'),loin?[manche[0],manche[2]]:manche,.013,q,[0,1,0]);
    if(!loin)tube(p('pieds'),[mix(manche[1],manche[2],.54),manche[2]],[.022,.019],q,[0,1,0]);
    // Câble de régie : sortie arrière, boucle souple, puis descente vers le sol.
    const z=.055+.010*r();
    const cable=[[-.465,1.49,z],[-.52,1.455,z+.014],[-.54,1.31,z+.042],[-.40,1.11,z+.06],[-.22,.96,z+.04],[-.11,.75,z+.005],[-.15,.47,z-.027],[-.25,.18,z-.06],[-.36,.026,z-.09],[-.55,.014,z-.15],[-.78,.009,z-.14]];
    if(!loin)tube(p('serrages'),[[-.46,1.49,z],[-.49,1.49,z]],[.018,.014],q,[0,0,1]);
    const courbe=[];
    for(let i=0;i<cable.length-1;i++){
      const a=cable[Math.max(0,i-1)],b=cable[i],c=cable[i+1],d=cable[Math.min(cable.length-1,i+2)];
      for(let j=0;j<3;j++){const t=j/3;const v=b.map((x,k)=>.5*((2*x)+(-a[k]+c[k])*t+(2*a[k]-5*x+4*c[k]-d[k])*t*t+(-a[k]+3*x-3*c[k]+d[k])*t*t*t));v[1]=Math.max(.009,v[1]);courbe.push(v);}
    }courbe.push(cable[cable.length-1]);
    tube(p('cable'),loin?cable:courbe,loin?.007:.0065,loin?4:8,[0,0,1]);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
