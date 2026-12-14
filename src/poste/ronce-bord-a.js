(function(B){'use strict';B.poste=B.poste||{};
  const NOM='ronce-bord-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 278;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  const frame=d=>{const u=unit(cross(Math.abs(d[1])>.92?[1,0,0]:[0,1,0],d));return [u,cross(d,u)];};
  // Faces construites orientées; normales pondérées par angle, repli local aux plis aigus.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){const a=p[t[0]],b=p[t[1]],c=p[t[2]],v=unit(cross(sub(b,a),sub(c,a)));fn.push(v);
      for(let j=0;j<3;j++){const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),w=sub(p[t[(j+2)%3]],p[i]);n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}}
    const nn=n.map(unit);
    f.forEach((t,i)=>{const v=fn[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(nn[j],v)>.015?nn[j]:unit(add(nn[j],mul(v,1.05))))]);});
  }
  // Tube effilé fermé, sections dans le plan orthogonal à la tangente.
  function tube(piece,pts,r0,r1,k){const p=[],f=[],m=pts.length,delta=sub(pts[m-1],pts[0]),reference=unit([-delta[2],0,delta[0]]);
    for(let i=0;i<m;i++){const d=unit(sub(pts[Math.min(m-1,i+1)],pts[Math.max(0,i-1)])),u=unit(cross(d,reference)),v=cross(d,u),r=r0+(r1-r0)*i/(m-1);
      for(let j=0;j<k;j++){const a=j*TAU/k;p.push(add(pts[i],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}}
    for(let i=0;i<m-1;i++)for(let j=0;j<k;j++){const a=i*k+j,b=i*k+(j+1)%k;f.push([a,b,b+k],[a,b+k,a+k]);}
    for(let j=1;j<k-1;j++)f.push([0,j+1,j],[(m-1)*k,(m-1)*k+j,(m-1)*k+j+1]);mesh(piece,p,f);}
  // Pointe quadrangulaire fine en volume (aiguillon crochu, pétioles LOD).
  function spike(piece,a,b,r){const d=unit(sub(b,a)),[u,v]=frame(d),p=[];
    for(let i=0;i<3;i++){const t=i*TAU/3;p.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}p.push(b);
    mesh(piece,p,[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);}
  // Foliole ovale-acuminée, dentelée, nervure médiane bombée et revers fermé.
  function leaf(piece,a,d,len,w,twist,far){const [u,v]=frame(d),side=add(mul(u,Math.cos(twist)),mul(v,Math.sin(twist))),up=cross(d,side);
    const outline=far?[[0,0],[.46,-1],[1,0],[.46,1]]:[[0,0],[.18,-.67],[.30,-.76],[.41,-1],[.56,-.78],[.70,-.82],[1,0],[.70,.85],[.56,.81],[.41,1],[.30,.78],[.18,.69]];
    const p=outline.map(([t,s])=>add(a,add(mul(d,len*t),add(mul(side,w*s),mul(up,len*(-.12*t*t+.025*Math.abs(s)))))));
    const mid=add(a,add(mul(d,len*.43),mul(up,len*.035)));p.push(add(mid,mul(up,len*.055)),add(mid,mul(up,-len*.016)));
    const k=outline.length,f=[];for(let j=0;j<k;j++){const h=(j+1)%k;f.push([j,h,k],[h,j,k+1]);}mesh(piece,p,f);}
  // Drupe arrondie, petites sphères facettées lissées autour du réceptacle.
  function drupe(piece,c,r){const p=[add(c,[0,r,0]),add(c,[0,-r,0])],f=[];
    for(let j=0;j<4;j++){const a=j*TAU/4;p.push(add(c,[r*Math.cos(a),0,r*Math.sin(a)]));}
    for(let j=0;j<4;j++){const a=2+j,b=2+(j+1)%4;f.push([0,b,a],[1,a,b]);}mesh(piece,p,f);}
  const bez=(p,t)=>{const s=1-t;return add(add(mul(p[0],s*s*s),mul(p[1],3*s*s*t)),add(mul(p[2],3*s*t*t),mul(p[3],t*t*t)));};
  const PAL={
    printemps:[[.034,.079,.014],[.054,.112,.022],[.084,.144,.032]],
    ete:[[.022,.047,.009],[.037,.075,.014],[.059,.099,.021]],
    automne:[[.022,.031,.007],[.045,.060,.014],[.100,.067,.020]],
    hiver:[[.035,.030,.013],[.063,.043,.018],[.091,.055,.022]]
  };
  B.poste[NOM]={placement:{recul:[.22,1.6],pas:1.55,souplesse:.52,rayon:.82,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),far=o.niveau===1;
    const season=Object.hasOwn(PAL,o.saison)?o.saison:'automne';
    const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[],map=Object.create(null),R=(i,j)=>rng(g^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
    const piece=(key,mat,col)=>map[key]||(pieces.push(map[key]={nom:'poste-'+NOM+'-'+key,tri:[],mat,couleur:col.slice(),groupe:NOM}),map[key]);
    const bois=piece('cannes',26,[.050,.036,.026]),jeune=piece('jeunes-cannes',26,[.065,.038,.025]),epine=piece('aiguillons',26,[.089,.046,.026]);
    const angles=[1.49,-1.47,.24,2.77,-2.36,-.63],rad=[.62,.65,.49,.48,.48,.44];
    // Les deux longues cannes latérales conservent les ancrages à tous les LOD.
    for(let i=0;i<(far?4:6);i++){const r=R(i,0),az=angles[i]+.16*(r()-.5),h=[.60,.53,.46,.39,.33,.28][i]*(.88+.23*r()),l=rad[i],dx=Math.cos(az),dz=Math.sin(az);
      const p=[[.13*(r()-.5),.004,.15*(r()-.5)],[dx*.12,h*.96,dz*.12],[dx*l*.72+.05*wind,h*1.05,dz*l*.81],[dx*l+.025*wind,.075+.10*r(),dz*l]];
      const m=far?4:8,pts=Array.from({length:m},(_,j)=>bez(p,j/(m-1)));
      tube(i%2?jeune:bois,pts,.0075,.002,far?3:5);
      for(let j=0;j<(far?2:5);j++){const t=.15+j*(far?.55:.174),a=bez(p,t),d=unit(sub(bez(p,t+.025),a)),[u,v]=frame(d),phi=r()*TAU;
        const q=add(mul(u,Math.cos(phi)),mul(v,Math.sin(phi)));
        spike(epine,add(a,mul(q,.004)),add(a,add(mul(q,.014+.008*r()),mul(d,-.010))),.0035);}
      // Feuilles trifoliolées alternées, pétioles distincts, pas de cartes de houppier.
      const count=far?2:4;
      for(let j=0;j<count;j++){const rr=R(i,j+1),t=far?[.30,.72][j]:[.24,.43,.64,.83][j];
        if(season==='hiver'&&(i+j)%3!==0)continue;
        const a=bez(p,t),sign=(i+j)%2?1:-1,beta=az+sign*(.72+.65*rr()),out=[Math.cos(beta),0,Math.sin(beta)];
        const d=unit(add(out,[.05,.10-.40*rr(),.05])),b=add(a,mul(d,.047+.025*rr()));
        spike(jeune,a,b,.0022);
        for(let k=0;k<3;k++){const a2=beta+(k===0?0:(k===1?-1:1)*(1.02+.27*rr())),d2=unit([Math.cos(a2),-.09-.30*rr(),Math.sin(a2)]);
          const len=(k===0?.141:.108)*(.82+.34*rr()),width=len*(.29+.045*rr());
          const q=k===0?add(b,mul(d,.004)):b;
          const tone=(i+2*j+(j%3===0?k:0))%3;leaf(piece('folioles-'+tone,27,PAL[season][tone]),q,d2,len,width,(rr()-.5)*1.8,far);}
      }
      // Fleurs de printemps ou grappes de mûres, portées sur de petits pédoncules.
      if(i< (far?1:3)&&season!=='hiver'){
        const t=.61+.09*r(),a=bez(p,t),c=add(a,[.020*Math.cos(az),-.030,.020*Math.sin(az)]);
        spike(jeune,a,c,.002);
        if(season==='printemps'){
          const pet=piece('fleurs',27,[.67,.53,.49]),coeur=piece('coeurs',27,[.36,.24,.055]);drupe(coeur,c,.005);
          for(let k=0;k<5;k++){const f=k*TAU/5;leaf(pet,c,[Math.cos(f),.0,Math.sin(f)],.017,.006,0,true);}
        }else{
          const ripe=piece('mures',27,season==='ete'?[.145,.019,.017]:[.019,.009,.021]);
          const raw=piece('drupes',27,season==='ete'?[.072,.043,.013]:[.055,.018,.022]);
          if(far)drupe(ripe,c,.014);else for(let k=0;k<7;k++){const f=k*TAU/6;
            drupe(k===2?raw:ripe,add(c,k===6?[0,-.010,0]:[.009*Math.cos(f),.001,.009*Math.sin(f)]),.0072);}
        }
      }
    }
    // Recentrage horizontal et normalisation de la largeur z à 1,4 m.
    let lo=Infinity,hi=-Infinity,ground=Infinity;for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++){lo=Math.min(lo,t[k][2]);hi=Math.max(hi,t[k][2]);ground=Math.min(ground,t[k][1]);}
    const s=1.4/(hi-lo),mid=(hi+lo)/2,seen=new Set();
    for(const p of pieces)for(const t of p.tri){for(let k=0;k<3;k++){const v=t[k];if(seen.has(v))continue;seen.add(v);v[0]*=s;v[1]=(v[1]-ground)*s;v[2]=(v[2]-mid)*s;}}
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
