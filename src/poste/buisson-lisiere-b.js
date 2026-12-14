(function(B){'use strict';B.poste=B.poste||{};
  const NOM='buisson-lisiere-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(x){if(Number.isFinite(x))return x>>>0;if(typeof x!=='string')return 365;
    let h=2166136261;for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);return h>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])>.94?[0,0,1]:[0,1,0],w));return [u,cross(w,u)];}
  // Normales par angle de sommet, sans mélange entre organes indépendants.
  function mesh(p,v,f){const n=v.map(()=>[0,0,0]), fn=[];
    for(const t of f){const face=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));fn.push(face);
      for(let j=0;j<3;j++){const k=t[j],a=sub(v[t[(j+1)%3]],v[k]),b=sub(v[t[(j+2)%3]],v[k]);n[k]=add(n[k],mul(face,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=n.map(unit);f.forEach((t,i)=>p.tri.push([...t.map(k=>v[k]),...t.map(k=>dot(smooth[k],fn[i])>1e-6?smooth[k]:fn[i])]));}
  // Tube effilé fermé, sections orthogonales à la tangente locale ; pied horizontal.
  function tube(p,points,radii,sides,phase,sol=false){const v=[],f=[];let old;
    for(let k=0;k<points.length;k++){const w=sol&&k===0?[0,1,0]:unit(sub(points[Math.min(k+1,points.length-1)],points[Math.max(0,k-1)]));
      const u=old?unit(sub(old,mul(w,dot(old,w)))):frame(w)[0],b=cross(w,u);old=u;
      for(let j=0;j<sides;j++){const a=phase+j*TAU/sides;v.push(add(points[k],mul(add(mul(u,Math.cos(a)),mul(b,Math.sin(a))),radii[k])));}
      if(k)for(let j=0;j<sides;j++){const a=(k-1)*sides+j,b=(k-1)*sides+(j+1)%sides;f.push([a,b,b+sides],[a,b+sides,a+sides]);}}
    const first=v.push(points[0])-1,last=v.push(points.at(-1))-1,k=(points.length-1)*sides;
    for(let j=0;j<sides;j++){const b=(j+1)%sides;f.push([first,b,j],[last,k+j,k+b]);}mesh(p,v,f);}
  function cone(p,a,b,r,phase){const w=unit(sub(b,a)),[u,v]=frame(w),pts=[a,b];for(let j=0;j<3;j++){const t=phase+j*TAU/3;pts.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    mesh(p,pts,[[0,3,2],[0,4,3],[0,2,4],[1,2,3],[1,3,4],[1,4,2]]);}
  // Limbe asymétrique à nervure bombée et bord gauchi, fermé et non billboard.
  function leaf(p,a,d,L,W,roll,r,far,round=false){const u=unit(d),[b,c]=frame(u),v=add(mul(b,Math.cos(roll)),mul(c,Math.sin(roll))),w=cross(u,v);
    const point=(x,y,z)=>add(a,add(mul(u,L*x),add(mul(v,W*y),mul(w,L*z))));
    const bias=.78+.44*r(),curl=.08*(r()-.5),twist=.12*(r()-.5);
    if(far){const pts=[a,point(.43,-.50*bias,-.015),point(.57,.50/bias,.055),point(1,.08,curl)];
      // Tétrahèdre mince, conserve le limbe et sa crête à distance.
      mesh(p,[pts[0],pts[1],pts[2],pts[3]],[[0,2,1],[0,1,3],[0,3,2],[1,2,3]].map(t=>{const v=[pts[0],pts[1],pts[2],pts[3]],k=[0,1,2,3].find(i=>!t.includes(i));return dot(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])),sub(v[k],v[t[0]]))>0?[t[0],t[2],t[1]]:t;}));return;}
    const pts=[a,point(.24,-.39*bias,-.015),point(.64,-.50*bias,twist),point(1,.045,curl),point(.66,.48/bias,-twist)];
    if(round)pts.push(point(.27,.34/bias,.01));
    const m=pts.length,f=[];pts.push(point(.46,.018,.058),point(.49,.012,-.030));
    for(let j=0;j<m;j++){const k=(j+1)%m;f.push([m,j,k],[m+1,k,j]);}mesh(p,pts,f);}
  function berry(p,a,r){const v=[add(a,[0,r,0]),add(a,[0,-r,0]),add(a,[r,0,0]),add(a,[0,0,-r]),add(a,[-r,0,0]),add(a,[0,0,r])],f=[];
    for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;f.push([0,j,k],[1,k,j]);}mesh(p,v,f);}
  // Chaque tige a son propre axe, son propre port et ses propres intervalles.
  const axes=[[-.16,-.05,-.76,1.10,-.18],[-.07,.10,-.40,1.47,.24],[.07,.03,.03,1.56,-.16],[.15,-.07,.51,1.20,-.52],[.24,.11,.89,.91,.20],[-.13,-.14,-.26,1.14,-.64],[.08,.22,.36,1.36,.63],[-.24,.17,-.63,.88,.57],[.28,-.15,.78,1.44,.05]];
  const colors={printemps:[[.032,.071,.016],[.053,.111,.022],[.088,.151,.033],[.131,.194,.044],[.192,.243,.059]],ete:[[.022,.031,.007],[.034,.063,.014],[.056,.087,.018],[.081,.117,.026],[.115,.143,.032]],automne:[[.022,.031,.007],[.045,.055,.013],[.088,.069,.021],[.144,.088,.027],[.218,.124,.038]],hiver:[[.054,.035,.016],[.079,.047,.021],[.110,.063,.026],[.146,.079,.031],[.184,.101,.038]]};
  B.poste[NOM]={placement:{recul:[.6,3.8],pas:2.1,souplesse:.52,rayon:1.55,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},s=seed(o.graine),far=o.niveau===1;
    const saison=Object.hasOwn(colors,o.saison)?o.saison:'automne',winter=saison==='hiver';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[],parts=Object.create(null),part=(key,mat,couleur)=>parts[key]||(pieces.push(parts[key]={nom:'poste-'+NOM+'-'+key,tri:[],mat,couleur:couleur.slice(),groupe:NOM}),parts[key]);
    const wood=i=>part('tiges-'+i,26,i?[.069,.046,.027]:[.050,.036,.026]);
    const foliage=i=>part('limbes-'+i,27,colors[saison][i]);
    const tir=(i,j)=>rng(s^Math.imul(i+1,0x9e3779b1)^Math.imul(j+17,0x85ebca6b));
    const shift=p=>[p[0]+vent*.09*p[1]*p[1]/2.56,p[1],p[2]+vent*.04*p[1]*p[1]/2.56];
    for(let i=0;i<axes.length;i++){
      const r=tir(i,0),[x,z,X,Y,Z]=axes[i],a=[x+.06*(r()-.5),0,z+.06*(r()-.5)],b=[X+.16*(r()-.5),Y+.07*(r()-.5),Z+.15*(r()-.5)];
      const bend=[.25*(r()-.5),0,.26*(r()-.5)],rad=.007+.010*r(),phase=TAU*r(),lean=.04+.23*r(),arc=.07+.14*r();
      const stem=t=>shift(add(mix(a,b,t),add(mul(bend,Math.sin(Math.PI*t)),[(a[0]-b[0])*lean*Math.sin(Math.PI*t),arc*Math.sin(Math.PI*t),(a[2]-b[2])*lean*Math.sin(Math.PI*t)])));
      const knots=far?[0,.52,1]:[0,.34,.69,1],centers=knots.map(stem);
      const anchor=t=>{let k=knots.findIndex(x=>x>=t);if(k<1)return centers[0];return mix(centers[k-1],centers[k],(t-knots[k-1])/(knots[k]-knots[k-1]));};
      tube(wood(i%2),centers,far?[rad,rad*.58,.0022]:[rad,rad*.72,rad*.37,.0018],far?3:4,phase,true);
      for(let j=0;j<3;j++){
        const q=tir(i,j+1),t=.35+j*.25+.16*(q()-.5)+.055*Math.sin(i*2.7+j),p=anchor(t),az=Math.atan2(b[2]-a[2],b[0]-a[0])+ (j%2?1:-1)*(.68+q()*1.08)+.6*(q()-.5);
        const reach=(.39-.066*j)*(.70+.68*q()),rise=-.025+.26*q()-.065*j;
        const end=add(p,[reach*Math.cos(az),rise,reach*Math.sin(az)]),mid=add(mix(p,end,.50),[.055*(q()-.5),.045+.045*q(),.055*(q()-.5)]);
        if(far&&j===1)continue;
        const path=k=>far||j===2?mix(p,end,k):k<=.5?mix(p,mid,2*k):mix(mid,end,2*k-1);
        if(far||j===2)cone(wood((i+j)%2),p,end,far?.006:.005,phase+j);else tube(wood((i+j)%2),[p,mid,end],[.0065-.001*j,.0038,.0012],3,phase+j);
        const dir=unit(sub(end,p));
        for(let k=0;k<9;k++){
          const l=tir(i,10+j*9+k),f=.18+.100*k+.055*(l()-.5),base=path(f),angle=az+(k%2?1:-1)*(.54+1.04*l())+.35*(l()-.5),dy=-.52+1.02*l(),d=unit(add([Math.cos(angle),dy,Math.sin(angle)],mul(dir,.25)));
          const L=(.13+.095*l())*(1-.18*k/8),W=L*(.47+.23*l()),roll=2.45*(l()-.5),shade=Math.min(4,Math.floor(4.99*(.72*l()+.28*(.5+.5*Math.sin(i*2.31+j*1.77)))));
          const keep=l();if((far&&![0,4,8].includes(k))||(winter&&keep>.23))continue;
          leaf(foliage(shade),base,d,L*(far?1.38:1),W*(far?1.48:1),roll,l,far,(i+j+k)%5===0);
        }
        if(!far&&j===2&&i<6&&!winter&&saison!=='ete')for(let k=0;k<1;k++){
          const f=tir(i,40+k),pos=add(end,[.006*(f()-.5),-.006+.009*f(),.006*(f()-.5)]);
          berry(part(saison==='printemps'?'boutons':'baies',27,saison==='printemps'?[.54,.48,.31]:[.029,.022,.035]),pos,saison==='printemps'?.008:.009);}
      }
      if(!far&&!winter)for(let k=0;k<2;k++){const q=tir(i,50+k),az=phase+.8+k*2.7;leaf(foliage(i%5),anchor(.90+.08*k),[Math.cos(az),.1+.2*q(),Math.sin(az)],.14+.05*q(),.08,1.3*(q()-.5),q,false,true);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
