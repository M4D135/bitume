(function(B){'use strict';B.poste=B.poste||{};
  const NOM='fougere-rousse-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 552;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Teintes linéaires : le cuivre sec est réservé aux tissus sénescents.
  const palettes={
    printemps:[[.033,.069,.018],[.072,.125,.032],[.122,.205,.048],[.19,.25,.068],[.078,.086,.027],[.12,.098,.034]],
    ete:[[.024,.049,.012],[.049,.085,.019],[.081,.121,.026],[.126,.151,.039],[.070,.064,.021],[.103,.078,.024]],
    automne:[[.028,.047,.013],[.057,.069,.018],[.151,.092,.022],[.255,.115,.029],[.115,.046,.017],[.19,.075,.025]],
    hiver:[[.047,.042,.018],[.083,.062,.025],[.132,.074,.032],[.211,.117,.052],[.065,.032,.016],[.112,.048,.024]]
  };
  const keys=['coeur','olive','ocre','cuivre','necrose','sec'];
  function face(p,pts,f,norms){
    const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
    p.tri.push([...f.map(i=>pts[i]),...f.map(i=>dot(n,norms[i])>1e-5?norms[i]:n)]);
  }
  // Volumes fermés à orientation explicite ; lissage par demi-limbe pour
  // préserver le bord fin, et par anneau pour les rachis.
  function mesh(p,pts,faces){
    const n=pts.map(()=>[0,0,0]);
    for(const f of faces){const v=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(let j=0;j<3;j++){const i=f[j],a=sub(pts[f[(j+1)%3]],pts[i]),b=sub(pts[f[(j+2)%3]],pts[i]);n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const normals=n.map(unit);for(const f of faces)face(p,pts,f,normals);
  }
  function tube(p,curve,steps,r,lateral){
    const pts=[],faces=[],k=3;
    for(let i=0;i<=steps;i++){
      const t=i/steps,c=curve(t),axis=unit(sub(curve(Math.min(1,t+.001)),curve(Math.max(0,t-.001))));
      const u=unit(sub(lateral,mul(axis,dot(lateral,axis)))),v=cross(axis,u);
      for(let j=0;j<k;j++){const a=j*TAU/k;let q=add(c,add(mul(u,Math.cos(a)*r*(1-.80*t)),mul(v,Math.sin(a)*r*(1-.80*t))));if(i===0)q[1]=0;pts.push(q);}
    }
    faces.push([0,2,1]);for(let i=0;i<steps;i++)for(let j=0;j<k;j++){const a=i*k+j,b=i*k+(j+1)%k;faces.push([a,b,b+k],[a,b+k,a+k]);}
    faces.push([steps*k,steps*k+1,steps*k+2]);mesh(p,pts,faces);
  }
  function tetra(p,a,b,side,w,up,h){
    const c=mix(a,b,.38),pts=[a,b,add(c,add(mul(side,w),mul(up,h))),add(c,add(mul(side,-w),mul(up,-h*.35)))];
    const centre=mul(pts.reduce(add),.25),f=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
    for(const t of f)if(dot(cross(sub(pts[t[1]],pts[t[0]]),sub(pts[t[2]],pts[t[0]])),sub(pts[t[0]],centre))<0)[t[1],t[2]]=[t[2],t[1]];
    mesh(p,pts,f);
  }
  // Pennes à lobes dentés, asymétriques, avec pli de nervure et pointe sèche
  // recourbée. Deux peaux triangulées referment le volume sans carte plane.
  function penne(p,a,b,side,w,up,detail,roll,usure){
    const d=sub(b,a),outline=detail===8?[[0,0],[.22,-.95],[.42,-.34],[.61,-.77],[1,0],[.62,.76],[.43,.31],[.23,.90]]:
      detail===6?[[0,0],[.20,-.94],[.61,-.58],[1,0],[.66,.47],[.27,.85]]:[[0,0],[.29,-.88],[1,0],[.40,.92]];
    const pts=outline.map(([t,s],i)=>add(add(a,mul(d,t)),add(mul(side,s*w*(1-(i===3?usure:0))),mul(up,roll*t*t-.17*w*Math.abs(s)))));
    const center=add(mix(a,b,.43),mul(up,roll*.185+.10*w));
    pts.push(add(center,mul(up,.0012)),add(center,mul(up,-.0012)));
    const top=outline.length,bottom=top+1,ft=[],fb=[];
    for(let i=0;i<top;i++){
      const j=(i+1)%top;let f=[top,i,j];if(dot(cross(sub(pts[i],pts[top]),sub(pts[j],pts[top])),up)<0)f=[top,j,i];
      ft.push(f);fb.push([bottom,f[2],f[1]]);
    }
    for(const ff of [ft,fb]){
      const ns=pts.map(()=>[0,0,0]);for(const f of ff){const v=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));for(const i of f)ns[i]=add(ns[i],v);}
      const n=ns.map(v=>Math.hypot(...v)>1e-10?unit(v):up);for(const f of ff)face(p,pts,f,n);
    }
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne', palette=palettes[saison];
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const pieces=[],map=Object.create(null);
    const piece=i=>{const nom=i===6?'rachis':keys[i];if(!map[nom]){map[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat:i===6?26:27,couleur:(i===6?[.087,.052,.025]:palette[i]).slice(),groupe:NOM};pieces.push(map[nom]);}return map[nom];};
    const phase=rng(s^0x9e3779b9)()*TAU;
    for(let i=0;i<11;i++){
      const r=rng(s^Math.imul(i+1,0x85ebca6b)),inner=i>=7;
      const az=phase+(inner?(i-7)*TAU/4+.48:i*TAU/7)+.40*(r()-.5);
      const radial=[Math.cos(az),0,Math.sin(az)],lateral=[-radial[2],0,radial[0]],up=[0,1,0];
      const reach=(inner?.32:.61)+(inner?.20:.19)*r();
      const height=(inner?.81:.61)+(inner?.17:.18)*r(), droop=(inner?.50:.19)+.13*r();
      const bend=.10*(r()-.5),root=mul(radial,.012+.025*r());
      function curve(t){const u=1-t;return add(root,add(mul(radial,reach*(3*u*t*t*.55+t*t*t)),add(mul(lateral,bend*Math.sin(t*Math.PI)),[vent*.09*t*t,3*u*u*t*height+3*u*t*t*height+t*t*t*droop,vent*.035*t*t])));}
      const stem=piece(6);
      if(loin){for(let k=0;k<2;k++){const a=curve(k*.5),b=curve((k+1)*.5),d=unit(sub(b,a)),side=unit(cross(d,lateral));tetra(stem,a,b,lateral,.0035*(1-k*.5),side,.0028);}}
      else tube(stem,curve,5,.0045,lateral);
      const ts=loin?(inner||i===1||i===5?[.39,.72]:[.30,.53,.78]):[.22,.31,.40,.49,.58,.67,.76,.85];
      for(let j=0;j<ts.length;j++)for(const sign of [-1,1]){
        const t=ts[j]+(sign===1?.018:0)+.015*(r()-.5),a=curve(t),tangent=unit(sub(curve(t+.003),curve(t-.003)));
        const side=unit(cross(lateral,tangent)); // local lamina normal before roll
        const len=(inner?.135:.185)*Math.pow(Math.sin(Math.PI*(t-.12)/.88),.95)*( .78+.32*r());
        const shrivel=saison==='hiver'?.80:1, wear=r();
        const length=len*shrivel*(wear<.09?.68:1);
        const b=add(a,add(mul(lateral,sign*length),add(mul(tangent,length*(.32+.23*r())),[0,-length*(.06+.20*t),0])));
        const axis=unit(sub(b,a)),across=unit(cross(side,axis)),normal=unit(cross(axis,across));
        const w=length*(loin?.27:.25)*( .79+.33*r());
        let col=t<.43?(inner?0:1):t<.67?2:3;
        if(wear<.13&&t>.53)col=4;else if(wear>.87&&t>.55)col=5;else if(t<.68&&inner&&wear>.54)col=1;
        if(loin)tetra(piece(col),a,b,across,w,normal,.0025);
        else penne(piece(col),a,b,across,w,normal,j===2?8:j===1||j===3||j===4?6:4,-length*(.035+.13*r()),wear<.12?.45:0);
      }
      const a=curve(.88),b=curve(1),axis=unit(sub(b,a)),n=unit(cross(axis,lateral));
      if(loin)tetra(piece(3),a,b,lateral,.017,n,.002);else penne(piece(3),a,b,lateral,.018,n,6,-.003,0);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[.55,2.4],pas:1.15,souplesse:.76,rayon:.93,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
