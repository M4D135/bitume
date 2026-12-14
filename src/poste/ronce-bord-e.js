(function(B){'use strict';B.poste=B.poste||{};
  const NOM='ronce-bord-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 650;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={printemps:[[.039,.078,.015],[.081,.143,.025],[.13,.19,.042]],ete:[[.023,.049,.008],[.041,.081,.013],[.076,.12,.021]],automne:[[.022,.031,.007],[.077,.069,.014],[.15,.096,.016]],hiver:[[.041,.035,.012],[.086,.053,.014],[.128,.074,.022]]};
  // Polyèdre fermé : normale pondérée par angle, pli de la feuille séparé.
  function mesh(p,V,F,split=0){
    const normal=V.map(()=>[0,0,0]), back=V.map(()=>[0,0,0]), faces=[];
    for(let i=0;i<F.length;i++){const f=F[i],a=V[f[0]],b=V[f[1]],c=V[f[2]],n=unit(cross(sub(b,a),sub(c,a))),N=split&&i>=split?back:normal;
      for(let j=0;j<3;j++){const k=f[j],u=sub(V[f[(j+1)%3]],V[k]),v=sub(V[f[(j+2)%3]],V[k]);N[k]=add(N[k],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}faces.push(n);}
    for(let i=0;i<F.length;i++){const f=F[i],N=split&&i>=split?back:normal,n=faces[i];p.tri.push([...f.map(k=>V[k]),...f.map(k=>{const a=unit(N[k]);return dot(a,n)>1e-7?a:n;})]);}
  }
  function convex(p,V,F,split=0){const c=mul(V.reduce(add,[0,0,0]),1/V.length);mesh(p,V,F.map(f=>dot(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]])),sub(V[f[0]],c))>0?f:[f[0],f[2],f[1]]),split);}
  function basis(d){const u=unit(cross(d,Math.abs(d[1])<.9?[0,1,0]:[1,0,0]));return [u,cross(d,u)];}
  function cane(p,P,r,c){const V=[],F=[],n=P.length;
    for(let i=0;i<n;i++){const d=unit(sub(P[Math.min(i+1,n-1)],P[Math.max(0,i-1)])),u=unit(cross(d,c)),v=cross(d,u),R=r*(1-.82*i/(n-1));for(let j=0;j<3;j++){const a=j*TAU/3;V.push(add(P[i],add(mul(u,R*Math.cos(a)),mul(v,R*Math.sin(a)))));}}
    const low=Math.min(...V.slice(0,3).map(a=>a[1]));for(let j=0;j<3;j++)V[j][1]-=low;
    F.push([0,2,1]);for(let i=0;i<n-1;i++)for(let j=0;j<3;j++){const a=i*3+j,b=i*3+(j+1)%3;F.push([a,b,b+3],[a,b+3,a+3]);}F.push([3*n-3,3*n-2,3*n-1]);mesh(p,V,F);
  }
  function spike(p,a,b,r){const d=unit(sub(b,a)),[u,v]=basis(d),V=[b];for(let j=0;j<3;j++){const t=j*TAU/3;V.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}convex(p,V,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);}
  // Limbe dentelé, nervure bombée, face inférieure distincte. Détails lisibles sans texture.
  function leaf(p,a,d,L,W,tilt,lo){const u=unit(d),v0=unit(cross(u,[0,1,0])),n0=cross(v0,u),v=add(mul(v0,Math.cos(tilt)),mul(n0,Math.sin(tilt))),n=cross(v,u);
    const at=(t,w,h)=>add(a,add(mul(u,L*t),add(mul(v,W*w),mul(n,L*h))));
    if(lo){const V=[at(0,0,0),at(.46,-1,.008),at(1,0,-.10),at(.46,1,.035),at(.48,0,.07)];convex(p,V,[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,2,1],[0,3,2]],4);return;}
    const ring=[[0,0,0],[.22,-.72,.005],[.36,-.69,.018],[.55,-1,-.015],[1,0,-.10],[.57,.97,-.028],[.38,.68,.03],[.22,.72,.01]];
    const V=ring.map(q=>at(...q)),top=V.length;V.push(at(.47,0,.085),at(.47,0,.047));const F=[];
    for(let j=0;j<top;j++)F.push([top,(j+1)%top,j]);for(let j=0;j<top;j++)F.push([top+1,j,(j+1)%top]);mesh(p,V,F,top);
  }
  function berry(p,a,r){const V=[add(a,[0,r,0]),add(a,[0,-r,0]),add(a,[r,0,0]),add(a,[0,0,r]),add(a,[-r,0,0]),add(a,[0,0,-r])],F=[];for(let j=0;j<4;j++)F.push([0,2+j,2+(j+1)%4],[1,2+(j+1)%4,2+j]);convex(p,V,F);}
  B.poste[NOM]={placement:{recul:[.18,1.3],pas:1.75,souplesse:.52,rayon:1.0,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},lo=o.niveau===1,g=seed(o.graine),s=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne',vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[],by=Object.create(null),palette=palettes[s];
    function piece(k,mat,couleur){if(!by[k]){by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[k]);}return by[k];}
    const bois=piece('cannes',26,[.054,.031,.019]), epines=piece('epines',26,[.094,.050,.025]);
    const directions=[0,2.38,4.76,1.19,3.55,5.50];
    for(let i=0;i<(lo?4:6);i++){const r=rng(g^Math.imul(i+1,0x9e3779b1)),az=directions[i]+.22*(r()-.5),h=.29+.35*r(),R=.43+.075*r(),d=[Math.cos(az),0,Math.sin(az)],c=[-d[2],0,d[0]],offset=.13*(r()-.5);
      function path(t){return add(add(mul(d,.065+R*t),mul(c,offset+.15*Math.sin(Math.PI*t)*Math.sin(az*2))),[.045*vent*t*t,.009+(h*Math.sin(Math.PI*t*.83))-.085*t*t,0]);}
      const segments=lo?2:(i<2?5:4),P=Array.from({length:segments+1},(_,j)=>path(j/segments));P[0][1]=.004;cane(bois,P,.0048+.0016*r(),c);
      const att=t=>{const k=Math.min(segments-1,Math.floor(t*segments));return mix(P[k],P[k+1],t*segments-k);};
      for(let j=0;j<(lo?1:3);j++){const t=.23+j*.17,a=att(t),side=j%2?1:-1;spike(epines,a,add(a,add(mul(c,side*.014),add(mul(d,-.014),[0,.012,0]))),.0035);}
      const count=lo?(i===0?2:1):3;
      for(let j=0;j<count;j++){const garde=s!=='hiver'||(i+j)%3===0,t=lo?.48+j*.39:.25+j*.34,a=att(t),ang=az+(j%2?1:-1)*(.32+.86*r()),L=.137+.042*r(),W=L*.32,dir=[Math.cos(ang),0,Math.sin(ang)],hub=add(a,add(mul(dir,.032),[0,.028+.014*r(),0]));if(garde)spike(bois,a,hub,.0018);
        for(let k=0;k<3;k++){const a2=k===0?ang:ang+(k===1?-1:1)*(1.02+.32*r()),u=[Math.cos(a2),.18+.88*(r()-.5),Math.sin(a2)],l=L*(k===0?1:.76),w=W*(k===0?1:.86),teinte=(i+2*j+(k===0&&i%3===0?1:0))%3,tilt=(r()-.5)*1.5;if(garde)leaf(piece('folioles-'+teinte,27,palette[teinte]),hub,u,l,w,tilt,lo);}
      }
      if((s==='ete'||s==='automne')&&i<2){const a=att(.72),b=add(a,add(mul(c,i?-.041:.041),[0,-.046,0]));const p=piece(i?'mures-rouges':'mures-noires',17,i?[.13,.022,.033]:[.014,.009,.018]);if(lo)berry(p,b,.016);else{spike(bois,a,b,.0018);berry(p,add(b,[0,-.006,0]),.008);for(let j=0;j<6;j++){const t=j*TAU/6;berry(p,add(b,[.010*Math.cos(t),.004,.010*Math.sin(t)]),.008);}}}
      if(s==='printemps'&&i<2){const a=att(.74),p=piece('fleurs',27,[.67,.51,.49]);for(let j=0;j<(lo?1:5);j++){const t=j*TAU/5;leaf(p,a,[Math.cos(t),.24,Math.sin(t)],.026,.009,0,true);}}
    }
    // Calibrage de l'emprise horizontale ; les normales suivent l'inverse transposée.
    const min=[Infinity,Infinity],max=[-Infinity,-Infinity];
    for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)for(let j=0;j<2;j++){min[j]=Math.min(min[j],t[k][2*j]);max[j]=Math.max(max[j],t[k][2*j]);}
    const scale=1.4/Math.max(max[0]-min[0],max[1]-min[1]);
    const cx=(min[0]+max[0])/2,cz=(min[1]+max[1])/2;
    for(const p of pieces)p.tri=p.tri.map(t=>{const q=t.map((v,k)=>k<3?[(v[0]-cx)*scale,v[1],(v[2]-cz)*scale]:unit([v[0]/scale,v[1],v[2]/scale]));const n=unit(cross(sub(q[1],q[0]),sub(q[2],q[0])));for(let k=3;k<6;k++)if(dot(q[k],n)<.015)q[k]=n;return q;});
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
