(function(B){'use strict';B.poste=B.poste||{};
  const T=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 41;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function axes(w){const u=unit(cross(Math.abs(w[1])<.95?[0,1,0]:[1,0,0],w));return [u,cross(w,u)];}
  // Chaque composante est fermée ; normales pondérées par angle, indépendantes des voisines.
  function mesh(p,P,F){const N=P.map(()=>[0,0,0]);for(const f of F){const a=P[f[0]],b=P[f[1]],c=P[f[2]],n=unit(cross(sub(b,a),sub(c,a)));for(let j=0;j<3;j++){const i=f[j],u=sub(P[f[(j+1)%3]],P[i]),v=sub(P[f[(j+2)%3]],P[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const S=N.map(unit);for(const f of F){const v=f.map(i=>P[i]),n=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));p.tri.push([...v,...f.map(i=>dot(S[i],n)>1e-8?S[i]:n)]);}}
  function stem(p,a,b,r,n=3,sol=false){const w=unit(sub(b,a)),[u,v]=sol?[[1,0,0],[0,0,-1]]:axes(w),P=[],F=[];for(let k=0;k<2;k++)for(let i=0;i<n;i++){const t=i*T/n;P.push(add(k?b:a,add(mul(u,r*(k?.58:1)*Math.cos(t)),mul(v,r*(k?.58:1)*Math.sin(t)))));}
    for(let i=0;i<n;i++){const j=(i+1)%n;F.push([i,j,n+j],[i,n+j,n+i]);}for(let i=1;i<n-1;i++)F.push([0,i+1,i],[n,n+i,n+i+1]);mesh(p,P,F);}
  function hull(p,c,u,v,w,rx,ry,rz,n=4){const P=[add(c,mul(w,rz)),add(c,mul(w,-rz))],F=[];for(let i=0;i<n;i++){const t=i*T/n;P.push(add(c,add(mul(u,rx*Math.cos(t)),mul(v,ry*Math.sin(t)))));}for(let i=0;i<n;i++){const a=2+i,b=2+(i+1)%n;F.push([0,a,b],[1,b,a]);}mesh(p,P,F);}
  // Limbe trilobé, nervure centrale bombée, deux faces et tranche fermée par leur contour commun.
  function leaf(p,a,d,l,b,tilt){const w=unit(d),[u0,v0]=axes(w),u=add(mul(u0,Math.cos(tilt)),mul(v0,Math.sin(tilt))),v=cross(w,u);const outline=[[0,0],[.22,-.38],[.59,-.57],[.60,-.33],[1,0],[.60,.33],[.59,.57],[.22,.38]];
    // Contour positif dans le plan (w,u), dont la normale est v.
    const P=outline.map(([x,z])=>add(a,add(mul(w,l*x),add(mul(u,b*z),mul(v,-.12*l*x*x)))));const c=add(a,add(mul(w,.42*l),mul(v,-.012*l))),n=P.length;P.push(add(c,mul(v,.065*l)),add(c,mul(v,-.035*l)));const F=[];for(let i=0;i<n;i++){const j=(i+1)%n;F.push([n,i,j],[n+1,j,i]);}mesh(p,P,F);}
  const palettes={printemps:[[.052,.124,.025],[.086,.20,.040],[.15,.29,.069]],ete:[[.027,.082,.016],[.045,.133,.026],[.09,.19,.04]],automne:[[.36,.065,.016],[.48,.21,.038],[.14,.19,.035]]};
  B.poste['viorne']={placement:{recul:[1.2,3.8],pas:3.1,souplesse:.52,rayon:1.9,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine),far=o.niveau===1, saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne', winter=saison==='hiver';
    const pieces=[],m=new Map(),piece=(nom,mat,couleur)=>{if(!m.has(nom)){const p={nom:'poste-viorne-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'viorne'};m.set(nom,p);pieces.push(p);}return m.get(nom);};
    const r0=rng(s^0x9e3779b9),phase=r0()*T,wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const wood=piece('bois',26,[.083,.055,.033]);
    const bend=p=>[p[0]+.10*wind*(p[1]/3)**2,p[1],p[2]];
    const leaves=(i)=>piece('feuille-'+i,27,palettes[saison][i]);
    function bouquet(a,r,az){const spring=saison==='printemps';if(!spring&&saison!=='automne')return;const c=add(a,[(far?.045:.015)*Math.cos(az),spring?(far?.065:.045):(far?-.085:-.045),(far?.045:.015)*Math.sin(az)]);if(far&&spring)c[1]=Math.min(c[1],2.96-.10);const n=far?1:4;
      for(let j=0;j<n;j++){const t=(j-1)*T/3+az,rr=j===0?0:(spring?.068:.039);const pos=add(c,[rr*Math.cos(t),j===0?(spring?.047:.005):(spring?.008:-.016-.028*r()),rr*Math.sin(t)]);const rad=far?(spring?.125:.085):(spring?.075+.009*r():.022+.006*r());
        const p=spring?piece('fleur-'+(j%2),27,j%2?[.79,.81,.65]:[.94,.94,.85]):piece('baie-'+(j%2),16,j%2?[.49,.018,.012]:[.72,.035,.02]);
        hull(p,pos,[1,0,0],[0,0,-1],[0,1,0],rad,rad,rad*(spring?.86:1.08),far?4:5);}}
    for(let i=0;i<7;i++){const r=rng(s^Math.imul(i+1,0x85ebca6b)),az=phase+i*2.39996323+.35*(r()-.5),out=[Math.cos(az),0,Math.sin(az)],side=[-out[2],0,out[0]],central=i===0;
      const a=[.12*out[0],0,.12*out[2]],h=central?2.91:2.05+.68*r(),spread=central?.19:.84+.20*r(),b=bend(add(mul(out,spread*.53),[0,h*.53,0])),c=bend(add(mul(out,spread),[0,h,0]));
      // Ancrage horizontal exact : les sections inclinées sont relevées au-dessus du sol.
      const root=add(a,[0,.027,0]);if(far)stem(wood,a,c,.026,3,true);else{stem(wood,root,b,.027,4);stem(wood,b,c,.016,4);}
      // Une courte base à sol horizontal ferme chaque départ sans traverser le terrain.
      if(!far)stem(wood,a,root,.027,3);
      const count=far?2:4;for(let j=0;j<count;j++){const r=rng(s^Math.imul(i*4+(far?j*2+1:j)+11,0x27d4eb2d));const t=far?.47+j*.42:.26+j*.21,base=far?mix(a,c,t):t<.53?mix(root,b,t/.53):mix(b,c,(t-.53)/.47),a2=az+(j%2?1:-1)*(.72+.55*r()),dir=[Math.cos(a2),0,Math.sin(a2)],len=(central?.74:.72)*(.81+.38*r())*(1-.35*t),end=add(base,add(mul(dir,len),[0,.21+.24*r(),0]));end[1]=Math.min(2.84,end[1]);stem(wood,base,end,.009*(1-.3*t),3);
        if(!winter&&far){for(let k=0;k<2;k++){const a3=a2+k*1.9,ctr=add(mix(base,end,.43+.49*k),[.07*Math.cos(a3),-.04+.04*k,.07*Math.sin(a3)]),w=unit([.25*Math.cos(a3),1,.25*Math.sin(a3)]),[u,v]=axes(w);ctr[1]=Math.min(2.78,ctr[1]);hull(leaves((i+j+k)%3),ctr,u,v,w,.28+.06*r(),.23+.05*r(),.17+.05*r());}}
        if(!winter&&!far){const n=6;for(let k=0;k<n;k++){const a3=a2+k*2.39996323+.35*r(),pos=mix(base,end,.25+.75*(k+1)/n),d=[Math.cos(a3),.05+1.35*(r()-.5),Math.sin(a3)],l=.21+.11*r();pos[1]=Math.min(pos[1],2.96-l*.4);leaf(leaves((i+j+k)%3),pos,d,l,l*1.18,1.0+1.8*(r()-.5));}}
        if((far?j===1:j>=2)&&!winter)bouquet(end,rng(s^Math.imul(i*4+j+1,0xc2b2ae35)),a2);
        if(winter&&!far){for(let k=0;k<2;k++){const a3=a2+(k?1:-1)*1.12,pos=mix(base,end,.60+.25*k),tip=add(pos,[.18*Math.cos(a3),.19,.18*Math.sin(a3)]);tip[1]=Math.min(tip[1],2.91);stem(wood,pos,tip,.004,3);}}
      }
      if(!winter&&!far)for(let k=0;k<2;k++){const a3=az+k*Math.PI;leaf(leaves((i+k)%3),mix(b,c,.91+.045*k),[Math.cos(a3),-.22,Math.sin(a3)],.25,.29,1.15*(k?1:-1));}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
