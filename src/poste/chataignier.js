(function(B){'use strict';B.poste=B.poste||{};
  const T=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 86;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={printemps:[[.073,.156,.025],[.12,.214,.037],[.19,.28,.052],[.042,.095,.019]],ete:[[.037,.101,.017],[.067,.151,.025],[.105,.195,.037],[.024,.061,.012]],automne:[[.32,.17,.028],[.43,.27,.043],[.27,.13,.024],[.135,.19,.028]]};
  // Triangles indexés, normales moyennées par angle, plis aigus protégés.
  function mesh(piece,p,f){const ns=p.map(()=>[0,0,0]), fs=[];
    for(const ids of f){const a=p[ids[0]],b=p[ids[1]],c=p[ids[2]],n=unit(cross(sub(b,a),sub(c,a)));fs.push(n);
      for(let j=0;j<3;j++){const k=ids[j],u=sub(p[ids[(j+1)%3]],p[k]),v=sub(p[ids[(j+2)%3]],p[k]);ns[k]=add(ns[k],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    f.forEach((ids,i)=>piece.tri.push([...ids.map(k=>p[k]),...ids.map(k=>dot(smooth[k],fs[i])>1e-6?smooth[k]:fs[i])]));}
  function tube(piece,path,rad,n,phase,furrow=0,ground=false){const p=[],f=[],main=unit(sub(path[path.length-1],path[0])),ref=Math.abs(main[1])>.8?[0,0,1]:[0,1,0];
    path.forEach((c,j)=>{const axis=ground&&j===0?[0,1,0]:unit(sub(path[Math.min(j+1,path.length-1)],path[Math.max(0,j-1)]));
      const u=unit(cross(ref,axis)),v=cross(axis,u);
      for(let i=0;i<n;i++){const a=i*T/n+phase,rr=rad[j]*(1+furrow*(.65*Math.cos(a*5+j*.7)+.35*Math.sin(a*3-j*.9)));
        p.push(add(c,add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));}});
    for(let j=0;j<path.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const k=p.length,last=k-n;p.push(path[0],path[path.length-1]);for(let i=0;i<n;i++){const j=(i+1)%n;f.push([k,j,i],[k+1,last+i,last+j]);}mesh(piece,p,f);}
  // Limbe lancéolé denté, fermé par deux nappes autour de la nervure bombée.
  function leaf(piece,c,d,len,width,roll,detail){const axis=unit(d),u0=unit(cross(Math.abs(axis[1])>.94?[1,0,0]:[0,1,0],axis)),v0=cross(axis,u0);
    const u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(axis,u),p=[],f=[];
    const edge=detail===0?[[.18,.68],[.35,1],[.48,.65],[.62,.92],[.77,.48]]:detail===1?[[.32,1],[.69,.75]]:[[.45,1]];
    function pos(t,w){return add(c,add(mul(axis,(t-.48)*len),add(mul(u,w*width),mul(v,-.065*len*Math.abs(w)+.055*len*Math.sin(t*Math.PI)))));}
    p.push(pos(0,0));for(const [t,w] of edge)p.push(pos(t,w));p.push(pos(1,0));for(let i=edge.length-1;i>=0;i--)p.push(pos(edge[i][0],-edge[i][1]));
    const n=p.length;p.push(add(pos(.48,0),mul(v,.023*len)),add(pos(.48,0),mul(v,-.027*len)));
    // axe longitudinal et u définissent v; contour parcouru dans le sens horaire.
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([n,j,i],[n+1,i,j]);}mesh(piece,p,f);}
  function burr(piece,spikes,c,r,phase,lod){const p=[add(c,[0,-r,0]),add(c,[0,r,0])],f=[],n=lod===0?8:5;
    for(let i=0;i<n;i++){const a=i*T/n+phase;p.push(add(c,[r*Math.cos(a),r*.12*Math.sin(a*3),r*Math.sin(a)]));}
    for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;f.push([0,j,k],[1,k,j]);}mesh(piece,p,f);
    const count=lod===0?8:3;for(let i=0;i<count;i++){const y=1-2*(i+.5)/count,a=phase+i*2.39996323,h=Math.sqrt(1-y*y),d=[h*Math.cos(a),y,h*Math.sin(a)];
      tube(spikes,[add(c,mul(d,r*.81)),add(c,mul(d,r*1.53))],[r*.14,r*.018],3,a);}}
  B.poste.chataignier={placement:{recul:[4.5,15],pas:17,souplesse:.32,rayon:8.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},s=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const r=rng(s),phase=r()*T,pieces=[],dict=Object.create(null);
    function piece(n,mat,couleur){if(!dict[n]){dict[n]={nom:'poste-chataignier-'+n,tri:[],mat,couleur:couleur.slice(),groupe:'chataignier'};pieces.push(dict[n]);}return dict[n];}
    const trunk=piece('tronc',26,[.083,.062,.047]),wood=piece('rameaux',26,[.116,.085,.054]);
    const bend=(r()-.5)*.8,twist=.5+r()*.5;
    function center(y){const t=y/15;return [bend*t+.38*Math.sin(t*5+phase)*t+.27*t*t*wind,y,.42*Math.sin(t*4.2+phase+1)*t+.16*t*t*wind];}
    const ys=lod===0?[0,.35,1.1,2.1,3.3,4.7,6.1,7.8,9.5,11.3,12.9,14.55]:lod===1?[0,.5,2,4,7,10,12.5,14.55]:[0,2,6,10,14.55];
    const radius=y=>.026+.63*Math.pow(1-y/15,1.32)+.23*Math.exp(-y*2.8);
    tube(trunk,ys.map(center),ys.map(radius),[18,9,5][lod],phase,.14,true);
    if(lod<2){const n=lod===0?6:3;for(let i=0;i<n;i++){const a=phase+i*T/n+.25*r(),d=[Math.cos(a),0,Math.sin(a)],l=1.15+.4*r();
      tube(trunk,[add(center(.48),mul(d,.43)),[d[0]*.91,.24,d[2]*.91],[d[0]*l,.055,d[2]*l]],[.25,.16,.022],lod===0?6:4,a);}}
    // Crêtes hélicoïdales discrètes de l'écorce vrillée, ancrées dans le fût.
    if(lod===0){const bark=piece('tronc-cretes',26,[.128,.099,.075]);for(let i=0;i<7;i++){const path=[],rad=[];for(let j=0;j<7;j++){const y=.15+j*.64,a=phase+i*T/7+twist*y*.37,rr=radius(y)*.99;
      path.push(add(center(y),[rr*Math.cos(a),0,rr*Math.sin(a)]));rad.push(.045*(1-y/6));}tube(bark,path,rad,4,phase);}}
    const bundles=[];const nBranch=13;
    for(let i=0;i<nBranch;i++){const q=rng(s^Math.imul(i+1,0x9e3779b1)),t=i/(nBranch-1),a=phase+i*2.39996323+(q()-.5)*.38;
      const y=3.9+t*8.15+.24*(q()-.5),base=center(y),d=[Math.cos(a),0,Math.sin(a)],side=[-d[2],0,d[0]];
      const reach=(1.0+4.0*Math.sin(Math.PI*(.18+.79*t)))*(.88+.16*q()),rise=Math.min(14.55-y,2.5+1.25*q());
      const at=k=>add(base,add(mul(d,reach*k),add(mul(side,Math.sin(k*2.6)*(.25+.35*q())*k),[wind*.18*k*k,rise*(.42*k+.58*k*k),wind*.11*k*k])));
      const path=[base,at(.32),at(.68),at(1)],br=.25*(1-t)+.058;
      tube(wood,lod===2?[base,path[3]]:path,lod===2?[br,.024]:[br,br*.7,br*.39,.024],[7,4,3][lod],a,.07);
      for(let j=0;j<3;j++){const b=j===0?path[1]:j===1?path[2]:path[3],sign=j%2?1:-1;
        const e=add(b,add(mul(side,sign*(.55+.72*q())*(1-.38*t)),add(mul(d,.28+.44*q()),[0,Math.min(14.55-b[1],.62+.95*q()),0])));
        if(lod===0)tube(wood,[b,mix(b,e,.55),e],[br*.30,.055*(1-.5*t),.013],4,a+j);
        bundles.push({c:e,d:unit(add(d,mul(side,sign*.55))),id:i*3+j});
        bundles.push({c:add(mix(b,e,.44),add(mul(d,-.38),[0,.25,0])),d:unit(add(d,mul(side,-sign*.65))),id:39+i*3+j});}}
    for(let i=0;i<5;i++){const a=phase+i*T/5;bundles.push({c:add(center(14.15),[.48*Math.cos(a),.14+.24*Math.cos(a*2),.48*Math.sin(a)]),d:[Math.cos(a),.36,Math.sin(a)],id:78+i});}
    if(saison!=='hiver'){
      const pal=palettes[saison];for(const b of bundles){if(lod===2&&!(b.id<39?b.id%3!==0:b.id<78?(b.id-39)%6===1:b.id<81))continue;const q=rng(s^Math.imul(b.id+83,0x85ebca6b));
        const count=[11,3,1][lod];for(let j=0;j<count;j++){const a=Math.atan2(b.d[2],b.d[0])+(j-(count-1)/2)*.49+(q()-.5)*.45;
          const d=[Math.cos(a),-.42+1.15*q(),Math.sin(a)],c=add(b.c,[.33*Math.cos(a)+1.28*(q()-.5),1.45*(q()-.5),.33*Math.sin(a)+1.28*(q()-.5)]);
          c[1]=Math.min(14.62-.115*Math.hypot(c[0],c[2]),c[1]);const detail=lod===0?(j===0?0:j<6?1:2):2;const l=(detail===0?.48:detail===1?.86:[1.26,1.91,2.45][lod])*(.78+.44*q()),w=l*(detail===0?.14+.045*q():detail===1?.18+.06*q():.21+.09*q());
          const shade=(b.id+j+(q()>.67?1:0))%4;leaf(piece('feuilles-'+shade,27,pal[shade]),c,d,l,w,(q()-.5)*2.65,detail);}
      }
      if(saison==='automne'&&lod<2){const fruit=piece('bogues',27,[.24,.185,.049]),sp=piece('bogues-piquants',27,[.38,.29,.074]);
        for(let i=0;i<bundles.length;i+=lod===0?11:22){const b=bundles[i],q=rng(s^Math.imul(i+123,0xc2b2ae35));burr(fruit,sp,add(b.c,[.08*(q()-.5),-.24,.08*(q()-.5)]),.078+.027*q(),q()*T,lod);}}
      if(saison==='printemps'&&lod<2){const fl=piece('chatons',27,[.42,.42,.13]);for(let i=0;i<bundles.length;i+=lod===0?5:15){const b=bundles[i],q=rng(s^Math.imul(i+234,0x27d4eb2d));const c=add(b.c,[0,-.12,0]),e=add(c,[.11,-.21-.11*q(),.04]);tube(fl,[c,mix(c,e,.55),e],[.028,.033,.007],4,q()*T);}}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
