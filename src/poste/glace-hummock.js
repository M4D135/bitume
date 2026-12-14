(function(B){'use strict';B.poste=B.poste||{};
  // Chaos de pression lacustre : plaques minces, cassures bleues, neige de congère.
  // x avant, y haut, z droite. Couleurs linéaires ; réfraction simulée, sans alpha.
  const P={socle:[17,[.18,.34,.43]],profond:[1.125,[.021,.12,.21]],bleu:[1.125,[.055,.29,.43]],
    clair:[1.125,[.10,.42,.56]],lait:[17,[.27,.55,.65]],
    tranche:[17,[.48,.76,.81]],fissure:[17,[.60,.79,.84]],
    reflet:[17,[.22,.50,.61]],givre:[7,[.56,.69,.74]],neige:[7,[.83,.88,.92]],ombre:[7,[.58,.72,.81]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 147;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales interpolées, mais cassures volontairement dures : le plan local
  // domine le lissage aux arêtes de clivage. Chaque volume reste fermé.
  function mesh(piece,p,faces,soft){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length), ns=p.map(()=>[0,0,0]);
    const volume=faces.reduce((s,[a,b,d])=>s+dot(sub(p[a],c),cross(sub(p[b],c),sub(p[d],c))),0);
    const fs=faces.map(f=>{let [a,b,d]=f;if(volume<0)[b,d]=[d,b];
      const n=unit(cross(sub(p[b],p[a]),sub(p[d],p[a])));
      const ids=[a,b,d];for(let j=0;j<3;j++){const u=sub(p[ids[(j+1)%3]],p[ids[j]]),v=sub(p[ids[(j+2)%3]],p[ids[j]]);ns[ids[j]]=add(ns[ids[j]],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return [ids,n];});
    const smooth=ns.map(unit);
    for(const [ids,n] of fs){piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>unit(mix(n,smooth[i],soft)))]);}
  }
  function rings(piece,rs,soft){const n=rs[0].length,p=rs.flat(),f=[];
    for(let j=0;j<rs.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    for(let i=1;i<n-1;i++){f.push([0,i+1,i]);const a=(rs.length-1)*n;f.push([a,a+i,a+i+1]);}mesh(piece,p,f,soft);}
  // Plaque irrégulière extrudée : le biseau accroche la lumière sur le chant.
  function plaque(piece, r, x,z,w,h,t,az,tilt,base,detail){
    const u=[Math.cos(az),0,Math.sin(az)], v=[-Math.sin(az)*Math.sin(tilt),Math.cos(tilt),Math.cos(az)*Math.sin(tilt)], n=unit(cross(u,v));
    const profils=[[[ -.90,0],[.62,0],[1,.32],[.72,.80],[-.12,1],[-.94,.56]], [[-.82,0],[.76,0],[1,.40],[.28,1],[-.55,.76],[-1,.29]], [[-.96,0],[.74,0],[.98,.22],[.56,.63],[-.48,1],[-1,.48]], [[-.72,0],[.78,0],[1,.47],[.48,1],[-.35,.95],[-1,.23]]];
    const contour=profils[Math.floor(r()*profils.length)].map(([a,b])=>[a*w*.5*(.96+.04*r()),b*h]);
    const cx=contour.reduce((s,p)=>s+p[0],0)/6,cy=contour.reduce((s,p)=>s+p[1],0)/6;
    let shift=0;const at=(a,b,d)=>add([x,shift,z],add(mul(u,a),add(mul(v,b),mul(n,d))));
    const spec=detail?[[.965,-.5],[1,-.30],[1,.30],[.965,.5]]:[[1,-.5],[1,.5]];
    let rs=spec.map(([s,d])=>contour.map(([a,b])=>at(cx+(a-cx)*s,cy+(b-cy)*s,d*t)));
    shift=base-Math.min(...rs.flat().map(p=>p[1]));rs=rs.map(ring=>ring.map(p=>add(p,[0,shift,0])));
    rings(piece,rs,.27);
    return {at, contour,w,h,t};
  }
  // Lenticule de neige ou fragment aplati : silhouette effilée sous le vent.
  function drift(piece,r,x,z,rx,rz,h,az,n,base){const p=[[x,base+h,z],[x,base,z]],f=[];
    const co=Math.cos(az),si=Math.sin(az);
    for(let i=0;i<n;i++){const a=i*2*Math.PI/n,s=.90+.10*r(),u=Math.cos(a)*rx*s,v=Math.sin(a)*rz*s;
      p.push([x+co*u-si*v,base+h*(.12+.05*r()),z+si*u+co*v]);}
    for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;f.push([0,j,k],[1,k,j]);}mesh(piece,p,f,.64);}
  function interieur(q,p){const c=q.contour;return c.every((a,i)=>{const b=c[(i+1)%c.length];return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>.006*q.w*q.h;});}
  // Inclusions blanchies, microfissures et écailles optiques : minces volumes
  // sur les deux faces, dans le contour et jamais des décalques en lévitation.
  function ecaille(piece,q,poly,side,ep=.0015){if(!poly.every(p=>interieur(q,p)))return;
    rings(piece,[0,ep].map(e=>poly.map(([a,b])=>q.at(a,b,side*(q.t*.5+.0004+e)))),.12);}
  function veine(piece,q,a,b,width,side){const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),u=-dy*width/l,v=dx*width/l;
    ecaille(piece,q,[a,[a[0]+dx*.52+u,a[1]+dy*.52+v],b,[a[0]+dx*.45-u*.48,a[1]+dy*.45-v*.48]],side);}
  B.poste['glace-hummock']={placement:{recul:[1.4,8],pas:7,souplesse:0,rayon:2.6,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1,pieces=[],cache=Object.create(null);
      const piece=k=>{if(!cache[k]){const [mat,couleur]=P[k];cache[k]={nom:'poste-glace-hummock-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'glace-hummock'};pieces.push(cache[k]);}return cache[k];};
      const tir=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      // Socle de floe fracturé : diamètre longitudinal de 5 m, sans socle artificiel.
      const r0=tir(1,0),n=loin?10:24,rs=[[],[],[]];
      for(let i=0;i<n;i++){const a=i*2*Math.PI/n,s=i===0||i===n/2?1:.89+.11*r0();const x=2.5*Math.cos(a)*s,z=1.58*Math.sin(a)*s;
        rs[0].push([x,0,z]);rs[1].push([x,.022+.012*r0(),z]);rs[2].push([x*.96,.045+.012*r0(),z*.96]);}rings(piece('socle'),rs,.35);
      // Les mêmes grandes plaques existent aux deux niveaux. La hauteur centrale
      // et les inclinaisons divergentes évoquent une crête de compression.
      const plans=[[-1.60,-.12,1.08,.87,-.25],[-1.14,.40,1.18,1.20,.85],[-.77,-.44,1.30,1.62,1.75],[-.34,.14,1.37,2.02,.29],[.09,-.48,1.30,1.36,2.45],[.42,.39,1.18,1.78,-.92],[.91,-.21,1.17,1.43,.64],[1.35,.33,1.02,1.05,2.1],[1.71,-.34,.76,.70,-.35],[-.29,.83,1.06,1.15,.42],[.67,.88,.92,.82,1.8]];
      const colors=['bleu','clair','profond','bleu','clair','lait','bleu','profond','clair','lait','bleu'];
      plans.forEach(([x,z,w,h,az],i)=>{const r=tir(2,i);const q=plaque(piece(colors[i]),r,x+.09*(r()-.5),z+.12*(r()-.5),w,h*(.93+.09*r()),.075+.065*r(),az+.26*(r()-.5),(.28+.55*r())*(i%2?1:-1),.025,!loin);
        if(!loin){for(const side of [-1,1]){
          for(let j=0;j<3;j++){const y=h*(.16+j*.18),a=[-w*(.18+.08*r()),y],b=[w*(.02+.07*r()),y+h*(.12+.09*r())],c=[w*(.15+.07*r()),b[1]+h*(.06+.10*r())];
            veine(piece(j%2?'fissure':'tranche'),q,a,b,.012+.008*r(),side);veine(piece('fissure'),q,mix(b,c,.018),c,.006+.004*r(),side);}
          const x=w*(r()-.5)*.24,y=h*(.22+.18*r());
          ecaille(piece('reflet'),q,[[x-w*.12,y],[x+w*.15,y+h*.09],[x+w*.05,y+h*.31]],side,.0009);
        }}});
      // Plaques couchées en éventail et petites esquilles à la périphérie.
      for(let i=0;i<(loin?13:37);i++){const r=tir(3,i),a=i*2.39996323+.35*r(),d=.48+.50*r();
        const x=1.78*d*Math.cos(a),z=1.12*d*Math.sin(a),w=.26+.43*r(),h=.21+.63*r();
        plaque(piece(['clair','bleu','lait','profond'][i%4]),r,x,z,w,h,.025+.065*r(),a+1.6*r(),(i%2?1:-1)*(.64+.55*r()),.036,!loin);}
      // Neige soufflée, accumulée au pied des obstacles et non sur leurs sommets.
      for(let i=0;i<(loin?7:28);i++){const r=tir(4,i),a=i*2.39996323+.28*r(),d=i<7?.78+.12*r():.35+.59*r(),x=1.89*d*Math.cos(a),z=1.22*d*Math.sin(a);
        drift(piece(i%4?'neige':'ombre'),r,x,z,.38+.32*r(),.12+.15*r(),.018+.065*r(),.12+.22*r(),loin?5:12,.044);}
      if(!loin){for(let i=0;i<32;i++){const r=tir(5,i),a=i*2.39996323,d=.55+.35*r();const x=2.12*d*Math.cos(a),z=1.38*d*Math.sin(a);
        plaque(piece(i%3?'tranche':'givre'),r,x,z,.09+.13*r(),.06+.13*r(),.018+.025*r(),a,.60+.65*r(),.05,true);}}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
