(function(B){'use strict';B.poste=B.poste||{};
  // Séquoia côtier : fût monumental, cime irrégulière et rameaux aplatis.
  const TAU=2*Math.PI, OR=[0,1,0];
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 90;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function basis(w){const u=unit(cross(Math.abs(w[1])>.94?[1,0,0]:OR,w));return [u,cross(w,u)];}
  // Les indices suivent la surface extérieure ; normales surfaciques lissées.
  function mesh(piece,p,f){const ns=p.map(()=>[0,0,0]);const faces=f.map(t=>{
    const n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
    const d=unit(n);for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}return d;});
    const smooth=ns.map(unit);f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],faces[i])>1e-5?smooth[j]:faces[i])]));}
  // Anneaux dans un repère direct (u,v,axe) ; bouchons inclus.
  function tube(piece,nodes,radii,n,ring){const p=[],f=[];
    for(let k=0;k<nodes.length;k++){const w=unit(sub(nodes[Math.min(k+1,nodes.length-1)],nodes[Math.max(k-1,0)]));const [u,v]=basis(w);
      for(let j=0;j<n;j++){const a=j*TAU/n;p.push(ring?ring(k,j,a):add(nodes[k],add(mul(u,radii[k]*Math.cos(a)),mul(v,radii[k]*Math.sin(a)))));}}
    const last=(nodes.length-1)*n,bottom=p.length;p.push(nodes[0],nodes[nodes.length-1]);
    for(let j=0;j<n;j++){const q=(j+1)%n;f.push([bottom,q,j],[bottom+1,last+j,last+q]);for(let k=0;k<nodes.length-1;k++){const a=k*n+j,b=k*n+q;f.push([a,b,b+n],[a,b+n,a+n]);}}
    mesh(piece,p,f);
  }
  // Petit bouquet fuselé et aplati, axe vers l'extérieur, jamais un panneau.
  function spray(piece,a,b,wide,thick,roll,n){const w=unit(sub(b,a)),[u,v]=basis(w),p=[a,b],f=[];
    const U=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),V=cross(w,U),c=mix(a,b,.46);
    for(let i=0;i<n;i++){const t=i*TAU/n;const skew=n===5?.16*Math.cos(t*2+.6)+.10*Math.sin(t*3):0;
      p.push(add(add(c,mul(sub(b,a),skew)),add(mul(U,wide*Math.cos(t)),mul(V,thick*Math.sin(t)))));}
    for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;f.push([0,k,j],[1,j,k]);}mesh(piece,p,f);
  }
  const seasons={printemps:[[.032,.094,.035],[.061,.144,.052],[.086,.171,.061]],ete:[[.019,.063,.029],[.034,.095,.037],[.055,.128,.045]],automne:[[.022,.057,.024],[.042,.088,.034],[.073,.115,.038]],hiver:[[.019,.047,.027],[.032,.069,.035],[.049,.091,.042]]};
  B.poste.sequoia={placement:{recul:[11,34],pas:18,souplesse:.12,rayon:10.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},L=o.niveau===2?2:o.niveau===1?1:0,g=seed(o.graine),r=rng(g),season=Object.hasOwn(seasons,o.saison)?o.saison:'automne',vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-sequoia-'+nom,mat,couleur:couleur.slice(),groupe:'sequoia',tri:[]};pieces.push(a);return a;};
    const bark=p('tronc',26,[.184,.064,.029]),branch=p('branches',26,[.113,.040,.021]),dead=p('bois-mort',26,[.103,.079,.055]);
    const leaves=seasons[season].map((c,i)=>p('bouquets-'+i,27,c)),cones=p('cones',26,season==='printemps'?[.118,.103,.038]:[.143,.071,.032]);
    const phi=r()*TAU,lean=[.6*(r()-.5),0,.8*(r()-.5)];
    const center=y=>[lean[0]*(y/45)**1.5+.32*Math.sin(y*.19+phi)*(y/45)+vent*.34*(y/45)**3,y,lean[2]*(y/45)**1.5+.24*Math.sin(y*.23+phi)*(y/45)];
    const radius=y=>.075+1.48*(1-y/45)**.92+.445*Math.exp(-y/.94);
    const n=[48,24,12][L],rings=[23,12,7][L],nodes=[],rs=[];
    for(let k=0;k<rings;k++){const y=k===rings-1?45:44.72*(k/(rings-1))**1.32;nodes.push(center(y));rs.push(k===rings-1?.015:radius(y));}
    // Les cannelures spiralent peu et s'atténuent avec la hauteur. Base 4 m.
    tube(bark,nodes,rs,n,(k,j,a)=>{const y=nodes[k][1],q=nodes[k];const phase=a+phi+y*.015;
      const groove=(.115*Math.cos(12*phase)+.047*Math.cos(7*phase+.3)+.028*Math.sin(19*phase));
      const flare=(.07*Math.cos(5*phase)+.04*Math.sin(3*phase))*Math.exp(-y/1.6);
      const rr=rs[k]*(1+(groove+flare)*Math.min(1,y/.55)*(1-.68*y/45));
      return [q[0]+rr*Math.cos(a),y,q[2]-rr*Math.sin(a)];});
    // Racines contreforts enfouies sans géométrie sous le sol.
    if(L<2)for(let i=0;i<(L?4:8);i++){const a=i*TAU/(L?4:8)+phi,dir=[Math.cos(a),0,Math.sin(a)];
      spray(bark,add(mul(dir,1.0),[0,.62,0]),add(mul(dir,2.55+.45*r()),[0,.24,0]),.41,.20,.2,L?4:6);}
    // Quelques moignons anciens sur le long fût libre.
    for(let i=0;i<[6,3,1][L];i++){const a=phi+i*2.39996323,y=8+i*2.1,d=[Math.cos(a),0,Math.sin(a)],root=add(center(y),mul(d,radius(y)*.76));
      tube(dead,[root,add(root,add(mul(d,.85+.4*r()),[0,.35,0]))],[.17,.055],L?3:6);}
    // Même distribution des branches maîtresses à chaque LOD.
    const count=38,chosen=L===0?38:L===1?21:10;
    for(let j=0;j<chosen;j++){const i=Math.round(j*(count-1)/(chosen-1)),rr=rng(g^Math.imul(i+1,0x9e3779b1)),t=i/(count-1),y=20.8+22*t+1.05*(rr()-.5);
      const a=i*2.39996323+phi+.55*(rr()-.5),d=[Math.cos(a),0,Math.sin(a)],side=[-d[2],0,d[0]];
      const len=(1.1+5.25*Math.sin(Math.PI*(.18+.82*t))**.82)*(.59+.51*rr());
      const root=add(center(y),mul(d,radius(y)*.72)),tip=add(center(y),add(mul(d,len),[0,.43+.65*t,0]));
      const mid=add(mix(root,tip,.53),add(mul(side,.35*(rr()-.5)),[0,.55-.45*t,0]));
      const rad=.18*(1-.71*t);tube(branch,L===2?[root,tip]:[root,mid,tip],L===2?[rad,.018]:[rad,rad*.58,.018],L===0?6:L===1?4:3);
      const twigs=[4,3,2][L];
      for(let k=0;k<twigs;k++){const f=.21+.75*k/(twigs-1),base=f<.53?mix(root,mid,f/.53):mix(mid,tip,(f-.53)/.47),sign=k%2?-1:1;
        const spread=(1.42-.58*t)*(1.15-.28*f)*(.72+.56*rr());
        const end=add(base,add(mul(d,.65*spread),add(mul(side,sign*spread),[0,-.48+.38*t+.4*(rr()-.5),0])));
        if(L<2)tube(branch,[base,end],[.045*(1-.55*t),.012],L===0?4:3);
        const bunches=[4,2,1][L];
        for(let m=0;m<bunches;m++){const v=.25+.7*m/Math.max(1,bunches-1),anchor=mix(base,end,v),az=(m%2?1:-1)*(.46+.5*rr());
          const dir=unit(add(mul(d,.85),add(mul(side,sign*.55+az),[0,-.37+.79*rr(),0])));
          const size=(1.23+1.04*rr())*(1-.54*t)*(L===2?1.75:L===1?1.34:1);
          const target=add(anchor,mul(dir,size));target[1]=Math.min(44.18,target[1]);
          spray(leaves[(i+k+m)%3],anchor,target,size*(L===2?.62:.39),size*(L===2?.36:.19),1.4*(rr()-.5),L===0?5:4);
        }
        if(L===0&&k%2===0){const c=mix(base,end,.32);const d2=unit(add(mul(d,.65),add(mul(side,-sign*.8),[0,.38,0])));
          spray(leaves[(i+k+1)%3],c,add(c,mul(d2,1.12*(1-.4*t))),.26*(1-.4*t),.11,.8,4);}
        if(L===0&&k%3===0&&(season==='automne'||season==='hiver'||season==='printemps'&&i%3===0)){
          const c=mix(base,end,.85);spray(cones,c,add(c,[.035,-.095,0]),.027,.023,rr(),4);}
      }
    }
    // Cime vivante : petits bouquets rayonnants le long de la flèche.
    for(let i=0;i<[18,10,5][L];i++){const t=i/([18,10,5][L]-1),y=42.2+2.42*t,a=phi+i*2.39996323,base=center(y),s=.94-.68*t;
      spray(leaves[i%3],base,add(base,[s*Math.cos(a),.18+.13*(1-t),s*Math.sin(a)]),s*.36,s*.16,.18,L===0?5:4);}
    return pieces.filter(x=>x.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
