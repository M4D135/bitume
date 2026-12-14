(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palettes={
    printemps:[[.060,.145,.024],[.093,.204,.039],[.137,.245,.052]],
    ete:[[.035,.095,.015],[.061,.144,.024],[.094,.181,.036]],
    automne:[[.42,.022,.015],[.56,.055,.012],[.28,.018,.016]]
  };
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Primitives fermées, normales pondérées par angle, jamais entre organes.
  function mesh(p,pts,faces){
    const c=mul(pts.reduce(add,[0,0,0]),1/pts.length), ns=pts.map(()=>[0,0,0]);
    const fs=faces.map(f=>{
      let [i,j,k]=f, n=cross(sub(pts[j],pts[i]),sub(pts[k],pts[i]));
      if(dot(n,sub(pts[i],c))<0){[j,k]=[k,j];n=mul(n,-1);}
      const t=[i,j,k],d=unit(n);
      for(let q=0;q<3;q++){
        const a=t[q],u=sub(pts[t[(q+1)%3]],pts[a]),v=sub(pts[t[(q+2)%3]],pts[a]);
        ns[a]=add(ns[a],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
      return [t,d];
    });
    const nn=ns.map(unit);
    for(const [t,d] of fs)p.tri.push([...t.map(i=>pts[i]),...t.map(i=>dot(nn[i],d)>1e-8?nn[i]:d)]);
  }
  function bipyramide(p,ring,haut,bas){
    const n=ring.length, f=[];
    for(let i=0;i<n;i++)f.push([n,i,(i+1)%n],[n+1,(i+1)%n,i]);
    mesh(p,[...ring,haut,bas],f);
  }
  function tige(p,a,b,r,loin){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const pts=[],f=[];
    if(loin){for(let i=0;i<3;i++){const t=i*TAU/3;pts.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}mesh(p,[...pts,b],[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);return;}
    for(let j=0;j<2;j++)for(let i=0;i<3;i++){const t=i*TAU/3,R=r*(j?.45:1);pts.push(add(j?b:a,add(mul(u,R*Math.cos(t)),mul(v,R*Math.sin(t)))));}
    f.push([0,2,1],[3,4,5]);for(let i=0;i<3;i++){const j=(i+1)%3;f.push([i,j,j+3],[i,j+3,i+3]);}mesh(p,pts,f);
  }
  // Limbe ovale pointu et bombé : nervure centrale et flancs minces.
  function feuille(p,a,az,pente,L,l,roulis,simple){
    const u=unit([Math.cos(az),pente,Math.sin(az)]),v0=[-Math.sin(az),0,Math.cos(az)],w0=unit(cross(v0,u));
    const v=add(mul(v0,Math.cos(roulis)),mul(w0,Math.sin(roulis))),w=unit(cross(v,u));
    const pos=(x,y,z)=>add(a,add(mul(u,L*x),add(mul(v,l*y),mul(w,z))));
    const ring=simple?[pos(0,0,0),pos(.48,1,0),pos(1,0,-.004),pos(.48,-1,0)]:
      [pos(0,0,0),pos(.29,.83,0),pos(.70,1,-.002),pos(1,0,-.004),pos(.70,-1,-.002),pos(.29,-.83,0)];
    bipyramide(p,ring,pos(.52,0,.004),pos(.49,0,-.0015));
  }
  // À distance, les bouquets deviennent des volumes bas, pas des feuilles géantes.
  function bouquet(p,c,az,r){
    const ring=[];for(let i=0;i<3;i++){const a=az+i*TAU/3;ring.push(add(c,[r*Math.cos(a),0,r*Math.sin(a)]));}
    bipyramide(p,ring,add(c,[.012,.055,0]),add(c,[0,-.045,0]));
  }
  function fruit(p,c,r,phase,loin,fleur){
    const n=loin?4:6;
    if(loin){const ring=[];for(let i=0;i<n;i++){const t=phase+i*TAU/n;ring.push(add(c,[r*Math.cos(t),0,r*Math.sin(t)]));}bipyramide(p,ring,add(c,[0,r*.8,0]),add(c,[0,-r*.8,0]));return;}
    const pts=[],f=[];
    // Baie aplatie et petite dépression du calice au sommet ; corolle pendante au printemps.
    for(let j=0;j<2;j++)for(let i=0;i<n;i++){const t=phase+i*TAU/n,R=r*(fleur?(j?.65:1):(j?.85:.91));pts.push(add(c,[R*Math.cos(t),r*(j?.53:-.48),R*Math.sin(t)]));}
    pts.push(add(c,[0,r*(fleur?.95:.39),0]),add(c,[0,-r*(fleur?.35:.80),0]));
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n],[2*n,i+n,j+n],[2*n+1,j,i]);}mesh(p,pts,f);
  }
  B.poste.myrtillier={
    placement:{recul:[.4,8],pas:1.75,souplesse:.52,rayon:Math.hypot(1,.6),raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const hiver=saison==='hiver',fleur=saison==='printemps',r=rng(o.graine),pieces=[],par=Object.create(null);
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      function piece(nom,mat,couleur){if(!par[nom]){par[nom]={nom:'poste-myrtillier-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'myrtillier'};pieces.push(par[nom]);}return par[nom];}
      const bois=piece('rameaux',26,hiver?[.095,.055,.022]:[.052,.076,.018]);
      const feuilles=hiver?[]:palettes[saison].map((c,i)=>piece('feuille-'+i,27,c));
      const fruits=hiver?[]:(fleur?[[.58,.35,.32],[.70,.52,.45]]:[[.039,.065,.13],[.10,.15,.25]]).map((c,i)=>piece((fleur?'clochette-':'baie-')+i,27,c));
      for(let i=0;i<24;i++){
        const angle=i*2.39996323+.35*(r()-.5),dist=Math.sqrt((i+.45)/24);
        const rac=[.82*dist*Math.cos(angle)+.035*(r()-.5),.004,.45*dist*Math.sin(angle)+.025*(r()-.5)];
        const h=.13+.09*r(),phase=angle+TAU*r(),echelle=.85+.3*r();
        for(let j=0;j<2;j++){
          const az=phase+j*2.35,base=add(rac,[.057*Math.cos(az),0,.057*Math.sin(az)]);
          const bout=add(base,[.11*Math.cos(az)+.024*vent,h*(.78+.22*r()),.11*Math.sin(az)]);
          const tirages=Array.from({length:5},()=>[r(),r(),r(),r()]);
          const fAz=az+2.1*r(), fRad=.011+.004*r();
          if(loin&&j===1)continue;
          tige(bois,base,bout,.0035,loin);
          if(hiver){for(let k=0;k<(loin?1:2);k++){const p=mix(base,bout,.42+.23*k),a=az+2.5*k; tige(bois,p,add(p,[.071*Math.cos(a),.068,.071*Math.sin(a)]),.002,loin);}continue;}
          const nb=loin?(i%3===0?2:1):5;
          for(let k=0;k<nb;k++){
            const [q,s,t,u]=tirages[k],a=az+k*2.39996+.45*(q-.5),p=mix(base,bout,loin?.48+.34*k:.14+.19*k);
            const f=feuilles[(i+j+k)%3];
            if(loin)bouquet(f,add(p,[.045*Math.cos(a),.018,.045*Math.sin(a)]),a,.145*echelle);
            else feuille(f,p,a,-.15+.62*s,(.092+.048*t)*echelle,(.027+.015*u)*echelle,.55*(q-.5),k<3);
          }
          if((loin?i<7:(i*2+j)%5<2)){
            const c=add(mix(base,bout,.82),[.019*Math.cos(fAz),-.012,.019*Math.sin(fAz)]);
            fruit(fruits[(i+j)%2],c,fRad*(loin?1.18:1),fAz,loin,fleur);
          }
        }
      }
      // Ajustement d'encombrement continu sans socle artificiel ; transformation inverse des normales.
      const actives=pieces.filter(p=>p.tri.length),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      for(const p of actives)for(const t of p.tri)for(let k=0;k<3;k++)for(let a=0;a<3;a++){min[a]=Math.min(min[a],t[k][a]);max[a]=Math.max(max[a],t[k][a]);}
      const dim=[2,hiver?.29:.35,1.2],origine=[-1,0,-.6],s=dim.map((v,i)=>v/(max[i]-min[i]));
      for(const p of actives)p.tri=p.tri.map(t=>{
        const q=t.map((v,k)=>k<3?v.map((x,i)=>origine[i]+(x-min[i])*s[i]):unit(v.map((x,i)=>x/s[i])));
        const n=unit(cross(sub(q[1],q[0]),sub(q[2],q[0])));
        for(let i=3;i<6;i++)if(dot(q[i],n)<=1e-8)q[i]=n;
        return q;
      });
      return actives;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
