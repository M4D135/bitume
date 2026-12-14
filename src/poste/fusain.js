(function(B){'use strict';B.poste=B.poste||{};
  // Euonymus europaeus : cépée aérée, rameaux opposés, capsules quadrilobées.
  const TAU=2*Math.PI, add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,t)=>a.map(x=>x*t), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 35;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(d){const u=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0]));return [u,cross(d,u)];}
  // Maillage fermé orienté depuis son intérieur, normales pondérées par angle.
  function mesh(p,v,f){const c=mul(v.reduce(add,[0,0,0]),1/v.length),ns=v.map(()=>[0,0,0]);const ff=f.map(a=>{let [i,j,k]=a;let n=cross(sub(v[j],v[i]),sub(v[k],v[i]));if(dot(n,sub(v[i],c))<0){[j,k]=[k,j];n=mul(n,-1);}n=unit(n);const ids=[i,j,k];ids.forEach((id,l)=>{const a=sub(v[ids[(l+1)%3]],v[id]),b=sub(v[ids[(l+2)%3]],v[id]);ns[id]=add(ns[id],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));});return [ids,n];});const smooth=ns.map(unit);for(const [ids,n] of ff)p.tri.push([...ids.map(i=>v[i]),...ids.map(i=>dot(smooth[i],n)>1e-8?smooth[i]:n)]);}
  function tube(p,a,b,r,s,n=3){const d=unit(sub(b,a)),[u,v]=frame(d),pts=[],f=[];for(let k=0;k<2;k++)for(let i=0;i<n;i++){const t=TAU*i/n;const pt=add(k?b:a,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),k?s:r));if(!k&&a[1]===0)pt[1]=0;if(k&&b[1]===2.5)pt[1]=2.5;pts.push(pt);}for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j],[i,n+j,n+i]);}for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);mesh(p,pts,f);}
  function tetra(p,a,b,w,h){const d=unit(sub(b,a)),[u,v]=frame(d);mesh(p,[b,add(a,mul(u,w)),add(a,add(mul(u,-w*.5),mul(v,h))),add(a,add(mul(u,-w*.5),mul(v,-h)))],[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]);}
  function leaf(p,a,d,l,w,roll,loin){const [u,v]=frame(d),side=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),up=cross(d,side);const pos=(x,y,z)=>add(a,add(mul(d,l*x),add(mul(side,w*y),mul(up,z))));if(loin){mesh(p,[a,pos(1,0,0),pos(.48,1,0),pos(.48,-1,0),pos(.5,0,w*.13),pos(.5,0,-w*.075)],[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[0,3,5],[3,1,5],[1,2,5],[2,0,5]]);return;}
    const vtx=[a,pos(.27,.79,0),pos(.64,1,0),pos(1,0,0),pos(.64,-.94,0),pos(.27,-.78,0),pos(.49,0,.0045)],f=[];for(let i=0;i<6;i++)f.push([i,(i+1)%6,6]);for(let i=1;i<5;i++)f.push([0,i+1,i]);mesh(p,vtx,f);}
  function oval(p,c,rx,ry,rz){mesh(p,[add(c,[rx,0,0]),add(c,[-rx,0,0]),add(c,[0,ry,0]),add(c,[0,-ry,0]),add(c,[0,0,rz]),add(c,[0,0,-rz])],[[2,0,4],[2,4,1],[2,1,5],[2,5,0],[3,4,0],[3,1,4],[3,5,1],[3,0,5]]);}
  B.poste.fusain={placement:{recul:[1.2,5],pas:2.1,souplesse:.52,rayon:1.55,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1,saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne',vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const palettes={printemps:[[.10,.23,.034],[.17,.30,.055],[.075,.16,.026],[.22,.34,.08]],ete:[[.055,.15,.022],[.093,.22,.035],[.041,.115,.019],[.13,.25,.047]],automne:[[.51,.055,.13],[.35,.032,.085],[.72,.125,.23],[.44,.095,.07]],hiver:[]};
    const pieces=[],by=Object.create(null),piece=(nom,mat,couleur)=>by[nom]||(pieces.push(by[nom]={nom:'poste-fusain-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'fusain'}),by[nom]);
    const bois=piece('tronc',26,[.10,.071,.044]),rameau=piece('rameaux',26,saison==='hiver'?[.095,.13,.06]:[.085,.115,.045]);
    const r=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const branches=[],sommets=[];const a0=r(1,0)()*TAU;
    for(let i=0;i<7;i++){const q=r(2,i),a=a0+i*2.39996323+.35*(q()-.5),h=i===0?2.5:i<3?2.15+.22*q():1.72+.49*q(),spread=i===0?.20:.50+.32*q(),dir=[Math.cos(a),0,Math.sin(a)];const root=mul(dir,.05+.07*q());const p1=add(mul(dir,spread*.24),[.05*Math.sin(a),h*.36,-.05*Math.cos(a)]),p2=add(mul(dir,spread*.75),[-.09*Math.sin(a),h*.72,.09*Math.cos(a)]),top=add(mul(dir,spread),[0,h,0]);
      sommets.push({i,top,p2,a});const radius=.012+.008*q();if(loin){tube(bois,root,p1,radius,radius*.65);tetra(rameau,p1,top,radius*.65,radius*.65);}else{tube(bois,root,p1,radius,radius*.72);tube(rameau,p1,p2,radius*.72,radius*.37);tube(rameau,p2,top,radius*.37,.0018);}
      for(let j=0;j<5;j++){const v=r(3,i*5+j),t=.25+j*.165+.04*(v()-.5),base=t<.36?mix(root,p1,t/.36):t<.72?mix(p1,p2,(t-.36)/.36):mix(p2,top,(t-.72)/.28),az=a+(j%2?1:-1)*(.42+1.30*v()),length=(.31+.25*v())*(1-.46*j/5);const tip=add(base,[length*Math.cos(az),.10+.18*v(),length*Math.sin(az)]);tip[1]=Math.min(2.38,tip[1]);branches.push({i,j,base,tip,az});if(loin){if(j%2===0)tetra(rameau,base,tip,.006,.006);}else tube(rameau,base,tip,.0065,.0016);}
    }
    for(const {i,j,base,tip,az} of branches){const q=r(4,i*5+j);if(saison!=='hiver'){
      if(loin){if(j%2===0){const c=mix(base,tip,.55);for(let k=0;k<2;k++){const a=az+(k?1:-1)*.78,d=unit([Math.cos(a),.28+.18*q(),Math.sin(a)]),p=piece('feuilles-'+(i+j+k)%4,27,palettes[saison][(i+j+k)%4]);tetra(p,c,add(c,mul(d,.23+.06*q())),.083,.044);}}}else for(let k=0;k<7;k++){const a=mix(base,tip,.15+.21*Math.floor(k/2)+.04*(k%2)),theta=az+(k%2?1:-1)*(.78+.85*q()),d=unit([Math.cos(theta),.10+1.15*(q()-.5),Math.sin(theta)]),len=.101+.043*q(),w=len*(.34+.08*q()),roll=(q()-.5)*2.9;const idx=Math.floor(q()*4);leaf(piece('feuilles-'+idx,27,palettes[saison][idx]),a,d,len,w,roll,false);}}
      const fructifie=loin?(i<3&&j===2):((i+j)%3===0||(i===1&&j===3)||(i===4&&j===3));if(!fructifie)continue;
      if(saison==='hiver'&&(i%3!==0))continue;
      const centre=add(mix(base,tip,.88),[0,-.054,0]);
      if(!loin)tetra(rameau,mix(base,tip,.88),centre,.0018,.0018);
      if(saison==='printemps'){const fleur=piece('fleurs',27,[.48,.57,.24]);for(let k=0;k<4;k++){const a=az+k*TAU/4,d=[Math.cos(a),-.15,Math.sin(a)];tetra(fleur,centre,add(centre,mul(d,.009)),.0035,.0018);}continue;}
      const immature=saison==='ete',caps=piece('capsules',27,immature?[.22,.32,.052]:[.70,.09,.24]),arilles=immature?null:piece('arilles',17,[.87,.22,.018]);
      for(let k=0;k<4;k++){const a=az+k*TAU/4,c=add(centre,[.0075*Math.cos(a),0,.0075*Math.sin(a)]);if(loin)tetra(caps,centre,add(c,[0,.007,0]),.005,.005);else oval(caps,c,.0075,.009,.0075);}
      if(arilles){const c=add(centre,[0,-.012,0]);if(loin)tetra(arilles,c,add(c,[0,-.009,0]),.005,.005);else{oval(arilles,add(c,[.004,0,.002]),.004,.007,.004);oval(arilles,add(c,[-.004,-.003,-.002]),.004,.006,.004);}}
    }
    if(!loin&&saison!=='hiver')for(const {i,top,p2,a} of sommets){const q=r(5,i);for(let k=0;k<3;k++){const az=a+k*2.1,d=unit([Math.cos(az),-.1-.4*q(),Math.sin(az)]),idx=(i+k)%4;leaf(piece('feuilles-'+idx,27,palettes[saison][idx]),mix(p2,top,.82+.07*k),d,.11,.041,(q()-.5)*2.6,true);}}
    // Déformation continue, nulle au sol ; recalcul des normales par Jacobien inverse.
    for(const p of pieces){for(const t of p.tri)for(let i=0;i<3;i++){const x=t[i],n=t[i+3].slice(),k=.12*vent*x[1]/6.25;n[1]-=k*n[0]+.35*k*n[2];t[i+3]=unit(n);}const points=new Set();for(const t of p.tri)for(let i=0;i<3;i++){const x=t[i];if(points.has(x))continue;points.add(x);const d=.06*vent*x[1]*x[1]/6.25;x[0]+=d;x[2]+=.35*d;}for(const t of p.tri){const n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let i=3;i<6;i++)if(dot(n,t[i])<=1e-8)t[i]=n.slice();}}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
