(function(B){'use strict';B.poste=B.poste||{};
  // Betula pendula : axe sinueux, fourches ascendantes, retombées capillaires.
  const N='bouleau-or-b', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), dir=a=>[Math.cos(a),0,Math.sin(a)];
  function rng(g,f,i){let s=(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b))>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 361;}
  const palettes={automne:[[.105,.075,.014],[.150,.096,.016],[.30,.185,.025],[.48,.275,.035],[.62,.36,.06],[.24,.115,.019]],ete:[[.022,.031,.007],[.035,.059,.011],[.055,.084,.013],[.087,.13,.021],[.14,.20,.035],[.046,.072,.013]],printemps:[[.032,.062,.010],[.058,.096,.016],[.088,.14,.018],[.15,.22,.025],[.21,.29,.041],[.10,.14,.021]]};
  // Maillage d'un tube par anneaux : repère parallèle et normales moyennées.
  function tube(piece,pts,rs,n,phase,r,pointed=false){const p=[],f=[],norm=[];let u;
    const rings=pts.length-(pointed?1:0);
    for(let k=0;k<rings;k++){const w=(pts[k][1]===0||pts[k][1]===13)?[0,1,0]:unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      u=u?unit(sub(u,mul(w,dot(u,w)))):unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w));const v=cross(w,u);
      for(let j=0;j<n;j++){const a=phase+j*T/n,rad=rs[k]*(.94+.12*r());p.push(add(pts[k],add(mul(u,rad*Math.cos(a)),mul(v,rad*Math.sin(a)))));norm.push([0,0,0]);}}
    for(let k=0;k<rings-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,a+n],[b,b+n,a+n]);}
    for(let j=1;j<n-1;j++)f.push([0,j+1,j]);const e=(rings-1)*n;if(pointed){const apex=p.length;p.push(pts[pts.length-1]);norm.push([0,0,0]);for(let j=0;j<n;j++)f.push([e+j,e+(j+1)%n,apex]);}else for(let j=1;j<n-1;j++)f.push([e,e+j,e+j+1]);
    // Les anneaux ont une orientation directe u,v,w ; normales des flancs lissées.
    for(const t of f){const fn=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));for(const i of t)norm[i]=add(norm[i],fn);}
    for(const t of f){const fn=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));piece.tri.push([...t.map(i=>p[i]),...t.map(i=>{const s=unit(norm[i]);return dot(s,fn)>.04?s:fn;})]);}
    return p;
  }
  // Petite feuille en losange irrégulier, nervure bombée, deux faces réellement orientées.
  function leaf(piece,c,d,len,width,roll,r){d=unit(d);let u=unit(cross(d,Math.abs(d[1])>.94?[1,0,0]:[0,1,0]));let v=cross(d,u);u=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll)));v=cross(d,u);
    const p=[add(c,mul(d,-len*.46)),add(c,add(mul(d,-len*.18),mul(u,width*(.8+.2*r())))),add(c,mul(d,len*.54)),add(c,add(mul(d,-len*.11),mul(u,-width*(.78+.22*r())))),add(c,mul(v,len*.055))];
    const excess=Math.max(0,...p.map(x=>x[1]-13));if(excess)for(const x of p)x[1]-=excess;
    // Nervure diagonale : six faces pour un limbe triangulaire en pointe.
    const f=[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,2,1],[0,3,2]];
    for(const ids of f){let [a,b,e]=ids;let fn=unit(cross(sub(p[b],p[a]),sub(p[e],p[a]))),normal=ids.includes(4)?v:mul(v,-1);if(dot(fn,normal)<0){[b,e]=[e,b];fn=mul(fn,-1);}piece.tri.push([p[a],p[b],p[e],...([a,b,e].map(i=>unit(add(fn,mul(normal,i===4?1.5:.65))))) ]);}
  }
  // Lenticelles sombres : interpolation sur les deux vraies faces du tronc.
  function lenticelle(piece,a,b,c,d,r,big){const n=unit(cross(sub(b,a),sub(c,a))),u=.19+.62*r(),v=.12+.76*r(),w=(.20+.28*r())*(big?1.35:1),h=Math.min(.18,(big?.013+.022*r():.006+.012*r())/Math.hypot(...sub(c,a)));
    function at(x,y){x=Math.max(.012,Math.min(.988,x));y=Math.max(.012,Math.min(.988,y));return x+y<1?add(a,add(mul(sub(b,a),x),mul(sub(c,a),y))):add(d,add(mul(sub(c,d),1-x),mul(sub(b,d),1-y)));}
    const p=[at(u-w,v),at(u+.13*w,v+h),at(u+w*.78,v+h*.12),at(u-.25*w,v-h*.76)],q=add(at(u,v),mul(n,.005+.008*r()));
    for(let j=0;j<4;j++){let b=p[j],e=p[(j+1)%4],fn=unit(cross(sub(e,b),sub(q,b)));if(dot(fn,n)<0){[b,e]=[e,b];fn=mul(fn,-1);}piece.tri.push([b,e,q,fn,fn,unit(add(fn,n))]);}
  }
  B.poste[N]={placement:{recul:[2.8,15],pas:7.3,souplesse:.62,rayon:6,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),l=o.niveau===2?2:o.niveau===1?1:0,s=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const result=[],parts={};function part(n,mat,c){return parts[n]||(result.push(parts[n]={nom:'poste-'+N+'-'+n,tri:[],mat,couleur:c.slice(),groupe:N}),parts[n]);}
    const trunk=part('tronc-blanc',26,[.52,.49,.43]),root=part('tronc-pied',26,[.18,.15,.115]),wood=part('rameaux',26,[.100,.067,.041]),scar=part('tronc-lenticelles',26,[.032,.025,.021]);
    const rr=rng(g,1,0),phase=rr()*T,lean=.3+.65*rr(),wave=rr()*T;
    function axis(y){const t=y/13;return [lean*t*t*Math.cos(phase)+.28*t*Math.sin(6.7*t+wave),y,lean*t*t*Math.sin(phase)+.21*t*Math.sin(9*t+wave)];}
    const rad=y=>.238*Math.pow(Math.max(.004,1-y/13),.83)+.115*Math.exp(-y*3);
    const ys=l===0?[0,.16,.42,.8,1.3,2,2.9,3.8,4.7,5.7,6.8,8,9.3,10.5,11.7,12.5,13]:l===1?[0,.4,1.3,2.9,4.7,6.8,9.3,11.7,13]:[0,.65,3.1,6.8,10.3,13];
    const sides=l===0?12:l===1?7:4, skin=tube(trunk,ys.map(axis),ys.map(rad),sides,phase,rng(g,2,0));
    if(l<2){const r=rng(g,3,0);for(let i=0;i<(l===0?6:3);i++){const d=dir(i*2.39996+r()*.9),a=axis(.14+r()*.10),b=add(mul(d,.43+r()*.13),[0,.024,0]);tube(root,[a,mix(a,b,.65),b],[.08,.044,.010],l===0?5:3,r()*T,r);}
      // Les plaques suivent la surface polygonale, à des hauteurs non périodiques.
      for(let i=0;i<(l===0?130:25);i++){const r=rng(g,4,i),k=Math.min(ys.length-2,Math.floor(Math.pow(r(),1.35)*(ys.length-1))),j=Math.floor(r()*sides),a=k*sides+j,b=k*sides+(j+1)%sides;lenticelle(scar,skin[a],skin[b],skin[a+sides],skin[b+sides],r,k<3);}}
    const gold=palettes[s];
    const catkin=s==='printemps'?[.27,.20,.048]:[.16,.11,.041];
    // La même charpente pour tous les LOD et toutes les saisons, tirages indépendants.
    for(let i=0;i<15;i++){const r=rng(g,5,i),t=(i+.12+.76*r())/15,y=3.7+8.2*t,a=phase+i*2.399963+(r()-.5)*2.1,d=dir(a),side=dir(a+Math.PI/2),base=axis(y);
      const span=(.85+2.65*Math.sin(Math.PI*(.13+.83*t)))*(.66+.51*r()),rise=Math.min(.45+1.45*r(),(12.48-y)*.85),skew=(r()-.5)*1.2;
      function limb(q){return add(base,add(mul(d,span*q),add(mul(side,skew*q*q),[0,rise*Math.sin(q*1.72)-.32*q*q,0])));}
      if(l===2&&i%2)continue;
      const ps=l===0?[0,.23,.55,.81,1]:l===1?[0,.45,1]:[0,1],rs=ps.map(q=>.078*(1-.64*t)*Math.pow(1-q,.8)+.0045);
      tube(wood,ps.map(limb),rs,l===0?4:3,r()*T,rng(g,6,i));
      const count=l===2?2:5;
      for(let j=0;j<count;j++){const jj=l===2?j*3+1:j,h=rng(g,7,i*7+jj),q=.11+.80*(jj+.15+.7*h())/5,start=limb(q),sign=jj%2?1:-1,az=a+sign*(.60+1.75*h()),sd=dir(az),len=(.45+.90*h())*(1-.38*t),up=Math.min(.16+.72*h(),Math.max(.09,12.58-start[1]));
        const elbow=add(start,add(mul(sd,len*.57),[0,up,0])),end=add(start,add(mul(sd,len),[0,up*.55-.12*h(),0]));
        if(l===0)tube(wood,[start,elbow,end],[.014*(1-.45*t),.008,.003],3,h()*T,rng(g,8,i*7+jj),true);else tube(wood,[start,end],[.011,.003],3,h()*T,rng(g,8,i*7+jj),l===2);
        for(let k=0;k<(l===0?3:l===1?2:1);k++){const kk=l===1?k*2:k,z=rng(g,9,i*21+jj*3+kk),attach=mix(elbow,end,.15+.4*kk),az2=az+(z()-.5)*2.1,td=dir(az2),droop=.30+.82*z(),reach=.19+.48*z();
          const mid=add(attach,add(mul(td,reach*.70),[wind*.035,-droop*.24,0])),tip=add(attach,add(mul(td,reach),[wind*.12,-droop,0]));
          if(l===0)tube(wood,[attach,mid,tip],[.0042,.0027,.0011],3,z()*T,rng(g,10,i*21+jj*3+kk),true);
          if(l===0&&jj===2&&kk===0&&(s==='printemps'||s==='ete')){const cr=rng(g,13,i),ca=mix(attach,mid,.26),cb=add(ca,[.026*(cr()-.5),-.09-.05*cr(),.015]);tube(part('chatons',27,catkin),[ca,cb],[.012,.007],3,cr()*T,cr);}
          if(s==='hiver')continue;
          const n=l===0?(jj%3===0?6:7):l===1?2:3;
          for(let m=0;m<n;m++){const v=rng(g,11,i*160+jj*30+kk*10+m),p=(m+.2+.65*v())/n,origin=p<.48?mix(attach,mid,p/.48):mix(mid,tip,(p-.48)/.52),az3=az2+(m%2?1:-1)*(.5+1.7*v()),out=dir(az3),leafdir=add(out,[0,-.25-.8*v(),0]);
            const length=(l===0?.15+.18*v():l===1?.35+.28*v():.84+.54*v())*(s==='printemps'?.74:1),width=length*(l===2?.48+.18*v():.35+.14*v());
            const c=add(origin,mul(out,length*(.25+.49*v()))),shade=Math.min(5,Math.floor(v()*6));leaf(part('feuille-'+shade,27,gold[shade]),c,leafdir,length,width,(v()-.5)*2.2,v);}
        }
      }
    }
    // Flèche terminale : bouquet dissymétrique, pas de couronne sphérique.
    if(s!=='hiver'){const n=l===0?45:l===1?13:3;for(let i=0;i<n;i++){const r=rng(g,12,i),y=11.5+1.15*r(),a=r()*T,d=dir(a),len=l===0?.14+.08*r():l===1?.38:.86;leaf(part('feuille-'+i%6,27,gold[i%6]),add(axis(y),add(mul(d,(13-y)*.51*r()),[0,-.08,0])),add(d,[0,-.5*r(),0]),len,len*.31,r()*2,r);}}
    return result.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
