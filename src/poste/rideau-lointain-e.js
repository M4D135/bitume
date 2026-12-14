(function(B){'use strict';B.poste=B.poste||{};
  const NOM='rideau-lointain-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 652;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Primitives fermées et normales pondérées par angle, indépendantes par volume.
  function mesh(p,vs,fs){
    const c=mul(vs.reduce(add,[0,0,0]),1/vs.length), ns=vs.map(()=>[0,0,0]);
    for(const f of fs){let n=cross(sub(vs[f[1]],vs[f[0]]),sub(vs[f[2]],vs[f[0]]));
      if(dot(n,sub(vs[f[0]],c))<0){[f[1],f[2]]=[f[2],f[1]];n=mul(n,-1);}
      n=unit(n);for(let j=0;j<3;j++){const i=f[j],u=sub(vs[f[(j+1)%3]],vs[i]),v=sub(vs[f[(j+2)%3]],vs[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
    }
    const smooth=ns.map(unit);
    for(const f of fs){const n=unit(cross(sub(vs[f[1]],vs[f[0]]),sub(vs[f[2]],vs[f[0]])));
      p.tri.push([...f.map(i=>vs[i]),...f.map(i=>dot(smooth[i],n)>1e-7?smooth[i]:n)]);}
  }
  function wood(p,a,b,r,phase,far){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u);
    const vs=[],fs=[];
    for(let i=0;i<3;i++){const t=phase+i*TAU/3,dx=add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)));const q=add(a,dx);if(a[1]===0)q[1]=0;vs.push(q);}
    if(far){vs.push(b);fs.push([0,2,1]);for(let i=0;i<3;i++)fs.push([i,(i+1)%3,3]);}
    else{for(let i=0;i<3;i++){const t=phase+i*TAU/3;vs.push(add(b,add(mul(u,.22*r*Math.cos(t)),mul(v,.22*r*Math.sin(t)))));}
      fs.push([0,2,1],[3,4,5]);for(let i=0;i<3;i++){const j=(i+1)%3;fs.push([i,j,j+3],[i,j+3,i+3]);}}
    mesh(p,vs,fs);
  }
  // Petits volumes imbriqués et orientés différemment, sans panneau plat.
  function crown(p,x,y,z,rx,ry,rz,detail,r){
    x=Math.max(-14.65,Math.min(14.65,x));rx=Math.min(rx,15-Math.abs(x));
    const phase=r()*TAU, ca=Math.cos(phase),sa=Math.sin(phase), tilt=(r()-.5)*.8, ct=Math.cos(tilt),st=Math.sin(tilt);
    const base=detail===3?[[.18,.92,.07],[-.12,-.78,-.13],[1,.09,0],[.57,.14,.83],[-.46,-.08,.88],[-.91,.08,.04],[-.53,-.11,-.83],[.51,.06,-.88]]:detail===2?[[.18,.85,.10],[-.65,-.48,.5],[.8,-.25,.25],[-.1,-.28,-.85]]:[[.12,1,0],[-.18,-.8,0],[1,0,0],[0,.1,1],[-1,-.1,0],[0,-.1,-1]];
    const fs=detail===3?Array.from({length:6},(_,i)=>[[0,i+2,(i+1)%6+2],[1,(i+1)%6+2,i+2]]).flat():detail===2?[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]:[[0,2,3],[0,3,4],[0,4,5],[0,5,2],[1,3,2],[1,4,3],[1,5,4],[1,2,5]];
    const vs=base.map(v=>{const k=.83+.17*r(),q=v[0]*ct-v[1]*st,t=v[0]*st+v[1]*ct,u=q*ca-v[2]*sa,w=q*sa+v[2]*ca;
      return [Math.max(-15,Math.min(15,x+rx*k*u)),Math.min(14,y+ry*t*k),z+rz*k*w];});
    mesh(p,vs,fs);
  }
  const palettes={
    printemps:[[.025,.046,.010],[.066,.105,.023],[.14,.20,.041]],
    ete:[[.022,.031,.007],[.041,.062,.012],[.080,.112,.024]],
    automne:[[.022,.031,.007],[.070,.049,.015],[.150,.096,.016]],
    hiver:[[.038,.029,.019],[.064,.045,.026],[.115,.071,.034]]
  };
  B.poste[NOM]={placement:{recul:[65,95],pas:28,souplesse:.08,rayon:16.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), far=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne', winter=saison==='hiver';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[], index=Object.create(null);
    function piece(n,mat,couleur){if(!index[n]){index[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur,groupe:NOM};pieces.push(index[n]);}return index[n];}
    // Trois plans décalés, palette en profondeur : premier plan sombre,
    // masses derrière plus chaudes et moins contrastées, sans brouillard cuit.
    for(let row=0;row<3;row++){
      const woodp=piece('tronc-'+row,26,[[.050,.036,.026],[.063,.046,.034],[.079,.057,.042]][row].slice());
      const count=far?(row===1?6:7):10;
      function leaf(k){const c=palettes[saison][k].map((v,i)=>v*(1-row*.08)+row*[.011,.008,.004][i]);return piece('houppier-'+row+'-'+k,27,c);}
      for(let i=0;i<count;i++){
        const r=rng(s^Math.imul(row+1,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
        const step=28/count, x=-14+step*(i+.5)+step*.60*(r()-.5)+(row-1)*.27;
        const z=[-3.5,0,3.8][row]+1.2*(r()-.5);
        const h=(row===2&&i===Math.floor(count*.5))?14:9.1+4.65*r();
        const lean=.65*(r()-.5)+vent*.28, a=[x,0,z], b=[x+lean,h*(winter?.999:.86),z+.34*(r()-.5)];
        const radius=.10+.13*r();wood(woodp,a,b,radius,r()*TAU,far);
        const side=i%2?1:-1;
        if(winter){
          for(let j=0;j<(far?1:6);j++){const az=j*2.39996+r()*.65, y=h*(.38+j*.075), l=1.1+1.6*r();
            const base=[x+lean*y/h,y,z], end=[Math.max(-14.85,Math.min(14.85,base[0]+l*Math.cos(az))),Math.min(13.9,y+1.6+1.4*r()),base[2]+l*.70*Math.sin(az)];
            wood(woodp,base,end,radius*(.40-j*.035),az,true);
            if(!far)wood(woodp,end,[Math.max(-14.95,Math.min(14.95,end[0]+.65*Math.cos(az+1))),Math.min(14,end[1]+1),end[2]+.55*Math.sin(az+1)],.038,az,true);
          }continue;
        }
        if(!far){const t=.48, base=[x+lean*t,h*t,z];
          const end=[Math.max(-14.95,Math.min(14.95,base[0]+side*(1.2+.65*r()))),base[1]+1.3+r(),z+(.7-r())*1.6];wood(woodp,base,end,.065,r()*TAU,true);}
        const k=(i+row)%3===0?2:1, cx=x+lean*.7;
        if(far){crown(leaf(k),cx,h-3.4,z,3.0+.55*r(),3.4,1.8,false,r);continue;}
        crown(leaf(0),cx+side*.35,h-3.5,z,1.85+.45*r(),2.25,1.5+.35*r(),3,r);
        crown(leaf((i+row)%4===0?2:1),cx-side*.40,h-1.6,z+.13,1.35+.40*r(),1.6,1.15,false,r);
        crown(leaf(k),cx-side*.95,h-3.3-r()*1.25,z-.32,1.55+.45*r(),1.7+.65*r(),1.35,false,r);
        crown(leaf((i+row)%3===0?2:1),cx+side*1.14,h-5.8-r()*1.8-(row===0?.45:0),z+.34,1.35+.48*r(),1.65+.55*r(),1.1,false,r);
        for(let j=0;j<2;j++){
          const az=j*2.39996+r()*1.5, d=1.35+.63*r(), cy=h-1.45-j*2.15-r()*.9;
          crown(leaf(j===0&&i%3===0?2:j%2),cx+d*Math.cos(az),cy,z+d*.68*Math.sin(az),.67+.55*r(),.65+.65*r(),.6+.34*r(),2,r);
        }
      }
    }return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
