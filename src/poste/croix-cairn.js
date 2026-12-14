(function(B){'use strict';B.poste=B.poste||{};
  // Cairn de col en schiste, indicateur de mélèze sans inscription.
  const T=2*Math.PI, P={
    gris:[23,[.205,.218,.221]], sombre:[23,[.105,.121,.133]],
    ocre:[23,[.195,.172,.143]], clair:[23,[.254,.258,.242]],
    bois:[26,[.205,.144,.084]], tranche:[26,[.117,.083,.045]],
    fer:[1.125,[.18,.19,.19]], neige:[7,[.82,.88,.92]],
    neigevieille:[7,[.58,.65,.69]], lichen:[18.125,[.23,.25,.12]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]),
    mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function mesh(p,v,f){
    const n=v.map(()=>[0,0,0]), normals=[];
    for(const ids of f){const a=v[ids[0]],b=v[ids[1]],c=v[ids[2]], d=unit(cross(sub(b,a),sub(c,a)));normals.push(d);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(v[ids[(j+1)%3]],v[i]),w=sub(v[ids[(j+2)%3]],v[i]);n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}}
    const smooth=n.map(unit);
    f.forEach((ids,i)=>{const d=normals[i];p.tri.push([...ids.map(j=>v[j]),...ids.map(j=>dot(smooth[j],d)>.035?smooth[j]:d)]);});
  }
  // Anneaux parcourus de +x vers +z, calottes fermées, normale extérieure.
  function rings(p,bottom,top,rows){const n=rows[0].length,v=[bottom,...rows.flat(),top], f=[], k=rows.length;
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([0,1+i,1+j]);
      for(let r=0;r<k-1;r++){const a=1+r*n+i,b=1+r*n+j;f.push([a,a+n,b],[b,a+n,b+n]);}
      f.push([v.length-1,1+(k-1)*n+j,1+(k-1)*n+i]);}
    mesh(p,v,f);
  }
  function stone(p,x,y,z,rx,h,rz,angle,r,low){const n=low?5:8, rows=[], a0=r()*T, skew=.12*(r()-.5), tilt=.16*(r()-.5);
    const wobble=Array.from({length:18},()=>.71+.37*r());
    const spec=low?[[.46,1]]:[[.06,.82],[.24,1],[.76,.94],[.93,.78]];
    for(const [fy,scale] of spec){const row=[];for(let j=0;j<n;j++){const a=a0+T*j/n, w=wobble[Math.floor(j*18/n)],u=rx*scale*w*Math.cos(a),v=rz*scale*w*Math.sin(a);
      row.push([x+u*Math.cos(angle)-v*Math.sin(angle)+skew*rx*fy,y+h*(fy+tilt*Math.cos(a)*Math.sin(Math.PI*fy)+.04*Math.sin(2*a)*Math.sin(Math.PI*fy)),z+u*Math.sin(angle)+v*Math.cos(angle)]);}rows.push(row);}
    rings(p,[x,y,z],[x+skew*rx,y+h,z],rows);
  }
  function drift(p,x,z,rx,rz,h,r,low,mini=false){const n=mini?4:low?8:28, rows=[], a0=.13+r()*.3;
    const w=Array.from({length:n},()=>.87+.18*r());
    for(const [scale,fy] of (low?[[1,0],[.49,.62]]:[[1,0],[.84,.13],[.58,.52],[.26,.78]])){
      const row=[];for(let i=0;i<n;i++){const a=a0+i*T/n, v=w[i]*scale, s=Math.sin(a), c=Math.cos(a);
        row.push([x+rx*c*v+.26*rx*(1-scale),h*fy*(1+.23*s+.07*Math.sin(3*a)),z+rz*s*v+.12*rz*(1-scale)]);}rows.push(row);}
    // Bord et dessous au sol ; sommet excentré sous le vent.
    rings(p,[x,0,z],[x+.30*rx,h,z+.13*rz],rows);
  }
  function post(p,x,z,low){const n=low?6:12, rows=[];for(const [y,rad] of [[0,.087],[.09,.083],[1.68,.068],[1.76,.051]]){
    if(low&&(y===.09||y===1.68))continue; const row=[];for(let i=0;i<n;i++){const a=T*i/n+.19;row.push([x+.035*y+rad*Math.cos(a),y,z-.022*y+rad*Math.sin(a)]);}rows.push(row);}
    rings(p,[x,0,z],[x+.035*1.785,1.785,z-.022*1.785],rows);
  }
  // Planche fléchée convexe, bord biseauté en L0, sans peinture ni texte.
  function arrow(p,x,y,z,angle,length,low){const xy=[[-.20,-.095],[length-.20,-.095],[length,0],[length-.20,.095],[-.20,.095]],v=[],f=[];
    const cs=Math.cos(angle),sn=Math.sin(angle), mid=(length-.20)/2;
    const world=(u,w,d)=>[x+u*cs-d*sn,y+w,z+u*sn+d*cs];
    const depths=low?[[-.029,1],[.029,1]]:[[-.034,.92],[-.025,1],[.025,1],[.034,.92]];
    for(const [d,s] of depths)for(const [u,w] of xy)v.push(world(mid+(u-mid)*s,w*s,d));
    const N=xy.length,last=(depths.length-1)*N;
    for(let i=1;i<N-1;i++)f.push([0,i+1,i],[last,last+i,last+i+1]);
    for(let k=0;k<depths.length-1;k++)for(let i=0;i<N;i++){const a=k*N+i,b=k*N+(i+1)%N;f.push([a,b,a+N],[b,b+N,a+N]);}
    mesh(p,v,f);
  }
  function creer(options){const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), low=o.niveau===1;
    const season=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const rs=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const out=[],by=Object.create(null),piece=k=>{if(!by[k]){const [mat,couleur]=P[k];by[k]={nom:'poste-croix-cairn-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'croix-cairn'};out.push(by[k]);}return by[k];};
    const snow={ete:[.82,.43,.115],printemps:[1.14,.59,.22],automne:[1.19,.67,.29],hiver:[1.57,.91,.46]}[season];
    drift(piece(season==='ete'?'neigevieille':'neige'),.03,-.31,snow[0],snow[1],snow[2],rs(1,0),low);
    // Assises horizontales irrégulières et pierres traversantes, jamais une pyramide monolithique.
    const layers=[[6,.49,.34,.24,.0],[5,.39,.31,.22,.21],[4,.28,.26,.20,.40],[3,.19,.22,.18,.57],[2,.10,.19,.16,.72],[1,0,.19,.135,.86]];
    let index=0;
    for(let l=0;l<layers.length;l++){const [count,spread,rad,height,y]=layers[l];for(let j=0;j<count;j++,index++){
      const r=rs(2,index), a=T*j/count+l*1.13+.28*(r()-.5), x=-.53+spread*Math.cos(a)+.045*l/5,z=.13+spread*Math.sin(a)*.8;
      const rx=rad*(.88+.23*r()),rz=rad*(.63+.29*r()),h=height*(.93+.12*r());
      const key=['gris','sombre','ocre','clair'][(index+Math.floor(r()*3))%4];
      stone(piece(key),x,y,z,rx,h,rz,a+.7*r(),r,low);
      // Plaques de lichen discrètes sur le flanc exposé, volumes fins encastrés.
      if(!low&&index%3===0&&l>0){const r2=rs(3,index);stone(piece('lichen'),x+rx*.36,y+h*.89,z-rz*.17,rx*.30,h*.12,rz*.32,a,r2,true);}
    }}
    if(!low){
      stone(piece('sombre'),-.53,0,.13,.43,.245,.35,.37,rs(7,0),false);
      stone(piece('gris'),-.51,.20,.13,.33,.23,.29,1.1,rs(7,1),false);
      if(season==='hiver')stone(piece('neigevieille'),-.64,.79,.18,.16,.035,.13,.3,rs(7,2),false);
    }
    const rubble=low?3:12;
    for(let j=0;j<rubble;j++){const r=rs(4,j),a=2.39996323*j+.4*r(),d=.69+.23*r(),x=-.53+d*Math.cos(a),z=.13+d*.84*Math.sin(a),rx=.045+.095*r();
      stone(piece(j%2?'gris':'sombre'),x,0,z,rx,.055+.065*r(),rx*.73,a,r,low);}
    if(season!=='ete')drift(piece('neigevieille'),-.76,.37,.45,.32,season==='hiver'?.16:.075,rs(1,1),true,low);
    const x=.66,z=.18;post(piece('bois'),x,z,low);
    if(!low)for(let j=0;j<3;j++){const a=.65+j*2.15,y=.30+j*.25,r=rs(8,j);
      stone(piece('tranche'),x+.035*y+.077*Math.cos(a),y,z-.022*y+.077*Math.sin(a),.004,.38+.1*r(),.003,a,r,true);}
    const boards=[[1.60,.19,.62],[1.34,2.77,.54]];
    for(const [y,a,len] of boards){const bx=x+.035*y-.045*Math.sin(a),bz=z-.022*y+.045*Math.cos(a);arrow(piece('bois'),bx,y,bz,a,len,low);
      if(!low){for(let j=0;j<2;j++){const u=-.11+j*.15,xx=bx+u*Math.cos(a)-.039*Math.sin(a),zz=bz+u*Math.sin(a)+.039*Math.cos(a);
        stone(piece('fer'),xx,y-.022,zz,.017,.028,.009,a,rs(5,j),true);}
        // Fente de séchage : veine mince, irrégulière, alignée dans le bois.
        for(let j=0;j<2;j++){const r=rs(6,j),u=.12+j*.12;stone(piece('tranche'),bx+u*Math.cos(a)-.037*Math.sin(a),y+.043-.08*j,bz+u*Math.sin(a)+.037*Math.cos(a),.045+.02*r(),.003,.0025,a,r,true);}
      }}
    return out;
  }
  B.poste['croix-cairn']={placement:{recul:[2,7],pas:120,souplesse:0,rayon:2.1,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
