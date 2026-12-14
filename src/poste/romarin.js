(function(B){'use strict';B.poste=B.poste||{};
  // Garrigue : deux romarins ligneux et un thym rampant, en mètres.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const polar=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 47;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(a,b,rot){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    return [add(mul(u,Math.cos(rot)),mul(v,Math.sin(rot))),add(mul(v,Math.cos(rot)),mul(u,-Math.sin(rot)))];}
  // Volumes convexes fermés. Normales pondérées par angle, indépendantes par feuille.
  function mesh(p,vs,fs){const c=mul(vs.reduce(add,[0,0,0]),1/vs.length),ns=vs.map(()=>[0,0,0]);
    const faces=fs.map(f=>{let [i,j,k]=f;let n=cross(sub(vs[j],vs[i]),sub(vs[k],vs[i]));
      if(dot(n,sub(vs[i],c))<0){[j,k]=[k,j];n=mul(n,-1);}n=unit(n);const ids=[i,j,k];
      ids.forEach((v,l)=>{const a=sub(vs[ids[(l+1)%3]],vs[v]),b=sub(vs[ids[(l+2)%3]],vs[v]);ns[v]=add(ns[v],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));});return [ids,n];});
    const smooth=ns.map(unit);for(const [ids,n] of faces)p.tri.push([...ids.map(i=>vs[i]),...ids.map(i=>dot(smooth[i],n)>1e-7?smooth[i]:n)]);}
  const tetra=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
  function leaf(p,a,b,w,h,rot){const [u,v]=frame(a,b,rot),m=mix(a,b,.38);
    mesh(p,[a,b,add(m,add(mul(u,w),mul(v,h))),add(m,add(mul(u,-w),mul(v,h)))],tetra);}
  function stem(p,a,b,w,rot){const [u,v]=frame(a,b,rot),m=mix(a,b,.13),vs=[a,b];for(let i=0;i<3;i++){let t=i*TAU/3;vs.push(add(m,add(mul(u,w*Math.cos(t)),mul(v,w*Math.sin(t)))));}
    mesh(p,vs,[[0,2,3],[0,3,4],[0,4,2],[1,3,2],[1,4,3],[1,2,4]]);}
  const palette={bois:[26,[.10,.075,.047]],rameau:[26,[.15,.135,.085]],
    romarin0:[27,[.078,.124,.091]],romarin1:[27,[.120,.176,.138]],romarin2:[27,[.184,.229,.193]],
    thym0:[27,[.085,.121,.062]],thym1:[27,[.151,.183,.105]],
    fleur0:[27,[.36,.45,.75]],fleur1:[27,[.56,.63,.83]],fleurThym:[27,[.49,.38,.55]]};
  const touffes=[[-.56,-.11,1.16,.38,11],[.51,-.08,.80,.36,10],[.03,.62,.35,.34,9]];
  B.poste.romarin={placement:{recul:[.5,4],pas:2.5,souplesse:.32,rayon:1.25,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[],mats=Object.create(null),teintes={printemps:[.96,1.12,.98],ete:[1.15,1.03,.96],automne:[1,1,1],hiver:[.86,.90,.96]}[saison];
    const piece=n=>{if(!mats[n]){const [mat,col]=palette[n],couleur=mat===27&&!n.startsWith('fleur')?col.map((v,i)=>v*teintes[i]):col.slice();
      mats[n]={nom:'poste-romarin-'+n,tri:[],mat,couleur,groupe:'romarin'};pieces.push(mats[n]);}return mats[n];};
    const pousse=(p,h)=>add(p,[vent*.06*h*h,0,0]);
    function fleur(a,az,thym,r){const p=piece(thym?'fleurThym':r()<.55?'fleur0':'fleur1'),l=thym?.014:.023;
      const b=add(a,polar(az,l,.008));leaf(p,a,b,l*.37,l*.14,az);leaf(p,a,add(a,polar(az+.85,l*.78,.013)),l*.29,l*.12,az+.8);}
    touffes.forEach(([x,z,H,R,N],j)=>{const thym=j===2,n=loin?5:N;
      for(let i=0;i<n;i++){const r=rng(g^Math.imul(j+1,0x9e3779b1)^Math.imul(i+1,0x85ebca6b)),az=i*2.39996323+r()*.65+j;
        const rad=i===0?.045:R*(.40+.60*r()),h=H*(i===0?1:.96-.48*rad/R+.20*r());
        const a=add([x,0,z],polar(az,.065+.12*r(),0)),b=pousse(add([x,0,z],polar(az,rad*.80,h*.32)),h*.32);
        const c=pousse(add([x,0,z],polar(az,rad,h)),h),direction=unit(sub(c,b));
        const feu=k=>piece(thym?'thym'+k%2:'romarin'+k%3);
        if(loin){leaf(piece('bois'),a,c,.007,.004,az);for(let k=0;k<4;k++){
            const base=mix(a,c,.32+k*.21),phi=az+(k%2?1:-1)*(.48+.62*r());
            const fin=add(base,polar(phi,thym?.20:.23,(thym?.065:.15)*(1-.18*k)));
            leaf(feu(i+k),base,fin,thym?.060:.065,thym?.025:.031,phi+.4*r());}
          if((saison==='printemps'||saison==='ete'&&thym||saison==='automne'&&!thym&&i===0)&&i===0)fleur(c,az,thym,r);continue;}
        stem(piece('bois'),a,b,thym?.004:.007,az);stem(piece('rameau'),b,c,thym?.0025:.0035,az);
        const bas=mix(a,b,.72),azBas=az+1.55;leaf(feu(i+1),bas,add(bas,polar(azBas,thym?.09:.14,.055)),thym?.016:.014,.003,azBas);
        for(let k=0;k<4;k++){const t=.015+.29*k+(k>0&&k<3?.12*(r()-.5):0),base=mix(b,c,t),phi=az+(k%2?1:-1)*(.48+1.10*r())+(r()-.5)*.85;
          const L=(thym?.18:.22)*(.78+.36*r())*(1-.105*k),tip=add(base,add(polar(phi,L*.88,L*.25),mul(direction,L*.32)));
          leaf(feu(i+k+1),mix(base,tip,.15),add(tip,polar(phi,thym?.032:.055,.012)),thym?.014:.015,thym?.003:.0028,phi);
          for(let l=0;l<2;l++)for(const signe of [-1,1]){const pos=mix(base,tip,.18+l*.43),ang=phi+signe*(.83+.48*r());
            const len=(thym?.061:.105)*(.70+.43*r())*(1-.12*l),fin=add(pos,polar(ang,len,.017+len*.22));
            leaf(feu(i+k+l+(signe>0?1:0)),pos,fin,thym?.018:.013,thym?.003:.0025,ang+.45*(r()-.5));}
          const floraison=saison==='printemps'||saison==='ete'&&thym||saison==='automne'&&!thym&&i%3===0;
          if(floraison&&k===3){fleur(tip,phi,thym,r);if(saison==='printemps'&&i%4===0)fleur(mix(base,tip,.78),phi+2,thym,r);}
        }
      }
    });return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
