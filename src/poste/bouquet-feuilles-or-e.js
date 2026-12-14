(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='bouquet-feuilles-or-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const UP=[0,1,0];
  const palettes={
    automne:[[.150,.096,.016],[.34,.192,.030],[.62,.36,.06],[.022,.031,.007]],
    printemps:[[.10,.19,.025],[.17,.29,.045],[.29,.40,.076],[.034,.073,.014]],
    ete:[[.036,.084,.013],[.057,.132,.020],[.105,.195,.030],[.022,.031,.007]]
  };
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Moyenne angulaire par nappe : la tranche mince ne rabat pas les normales
  // du limbe. Une arête géométrique est commune aux deux faces opposées.
  function emit(piece,p,faces){
    const n=p.map(()=>[0,0,0]);
    const fn=faces.map(f=>unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]))));
    faces.forEach((f,i)=>f.forEach((k,j)=>{
      const a=sub(p[f[(j+1)%3]],p[k]), b=sub(p[f[(j+2)%3]],p[k]);
      n[k]=add(n[k],mul(fn[i],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
    }));
    const smooth=n.map(v=>Math.hypot(...v)>1e-12?unit(v):UP);
    faces.forEach((f,i)=>piece.tri.push([...f.map(k=>p[k]),...f.map(k=>dot(smooth[k],fn[i])>1e-7?smooth[k]:fn[i])]));
  }
  function rameau(piece,base,mid,end,sol,loin,r){
    const axis=unit(sub(end,base)), u=unit(cross(UP,axis)), v=cross(axis,u), v0=sol?cross(UP,u):v;
    const p=[],f=[[0,2,1]];
    for(let i=0;i<3;i++){
      const a=TAU*i/3; p.push(add(base,add(mul(u,r*Math.cos(a)),mul(v0,r*Math.sin(a)))));
    }
    if(loin){p.push(end);for(let i=0;i<3;i++)f.push([i,(i+1)%3,3]);}
    else{
      for(let i=0;i<3;i++){
        const a=TAU*i/3;p.push(add(mid,add(mul(u,r*.56*Math.cos(a)),mul(v,r*.56*Math.sin(a)))));
      }
      p.push(end);
      for(let i=0;i<3;i++){const j=(i+1)%3;f.push([i,j,j+3],[i,j+3,i+3],[i+3,j+3,6]);}
    }
    emit(piece,p,f);
  }
  function limbe(piece,base,d,roll,L,W,courbe,asym,detail){
    const s0=unit(cross(UP,d)), n0=cross(d,s0);
    const s=add(mul(s0,Math.cos(roll)),mul(n0,Math.sin(roll))), n=cross(d,s);
    // Contour asymétrique, pointe infléchie, nervure bombée. Le dessous
    // est un second éventail très proche : volume fermé, pas une carte.
    const forme=detail===6?[[0,0],[.29,.87],[.65,.71],[1,0],[.62,-.77],[.27,-.94]]:
      detail===5?[[0,0],[.38,.98],[1,0],[.63,-.69],[.27,-.88]]:[[0,0],[.43,1],[1,0],[.43,-1]];
    const point=(t,w,h)=>add(base,add(mul(d,L*t),add(mul(s,W*w),mul(n,h))));
    const p=forme.map(([t,w])=>point(t,w*(1+asym*w),-L*(courbe*t*t+.105*Math.abs(w)+asym*w*.20)));
    const k=p.length, t=.43, h=L*(.082-courbe*t*t);
    p.push(point(t,asym*.12,h),point(t,asym*.12,h-.0011));
    const dessus=[],dessous=[];
    for(let i=0;i<k;i++){const j=(i+1)%k;dessus.push([k,j,i]);dessous.push([k+1,i,j]);}
    emit(piece,p,dessus);emit(piece,p,dessous);
  }
  B.poste[NOM]={
    placement:{recul:[2,12],pas:.76,souplesse:.86,rayon:.46,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), loin=o.niveau===1;
      const hiver=o.saison==='hiver', palette=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?palettes[o.saison]:palettes.automne;
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[], bois={nom:'poste-'+NOM+'-rameaux',tri:[],mat:26,couleur:[.050,.036,.026],groupe:NOM};
      pieces.push(bois);
      const feuilles=palette.map((couleur,i)=>({nom:'poste-'+NOM+'-limbes-'+i,tri:[],mat:27,couleur:couleur.slice(),groupe:NOM}));
      const r0=rng(g), phase=TAU*r0();
      const racine=[0,0,0], axe=[.052*Math.cos(phase),.153,.052*Math.sin(phase)];
      rameau(bois,racine,mul(axe,.52),axe,true,loin,.005);
      for(let k=0;k<6;k++){
        const r=rng(g^Math.imul(k+1,0x9e3779b1));
        const az=phase+k*TAU/6+.30*(r()-.5), dir=[Math.cos(az),0,Math.sin(az)], lat=[-dir[2],0,dir[0]];
        const rayon=.34+.031*r(), haut=.19+.18*r()+(k%3===0?.075:0);
        const end=add(mul(dir,rayon),[vent*.018,haut,0]);
        const pied=mul(axe,.28+.69*(k+.3)/6);
        const mid=add(mix(pied,end,.48),add(mul(lat,.031*(2*r()-1)),[0,.026,0]));
        rameau(bois,pied,mid,end,false,loin,.0026+.0013*r());
        const bif=mix(mid,end,.12), side=k%2?1:-1;
        const branche=add(mix(mid,end,.65),add(mul(lat,side*(.10+.035*r())),[0,.045*(2*r()-1),0]));
        if(!loin)rameau(bois,bif,bif,branche,false,true,.0017);
        if(hiver)continue;
        for(let j=0;j<10;j++){
          const q=rng(g^Math.imul(k+1,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
          const t=.10+.86*((j%5)+.12+.78*q())/5;
          const u=.30+.70*t;
          const b=loin?mix(pied,end,u):j<5?(u<.48?mix(pied,mid,u/.48):mix(mid,end,(u-.48)/.52)):mix(bif,branche,t);
          const signe=j%2?1:-1;
          const dehors=unit([b[0],0,b[2]]), cote=[-dehors[2],0,dehors[0]];
          const d=unit(add(mul(dehors,.60+.42*q()),add(mul(cote,signe*(.45+.73*q())),[0,.93*q()-.48,0])));
          const L=.063+.023*q(), W=L*(.24+.12*q()), roll=(q()-.5)*2.5;
          const courbe=.10+.19*q(), asym=(q()-.5)*.42;
          const teinte=(j+k*3)%10, i=teinte<3?0:teinte<6?1:teinte<9?2:3;
          if(loin&&j!==1&&j!==4)continue;
          limbe(feuilles[i],b,d,roll,L,W,courbe,asym,loin?4:(j===2&&k<3)?6:5);
        }
      }
      return pieces.concat(feuilles.filter(p=>p.tri.length));
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
