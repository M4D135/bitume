(function(B){
  'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 80;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const frame=d=>{const w=unit(d),u=unit(cross(Math.abs(w[1])>.93?[1,0,0]:[0,1,0],w));return [u,cross(w,u),w];};
  // Normales par angle de sommet ; aux plis aigus, garder le demi-espace de la face.
  function mesh(p,vs,fs){
    const ns=vs.map(()=>[0,0,0]), fn=[];
    for(const f of fs){
      const n=unit(cross(sub(vs[f[1]],vs[f[0]]),sub(vs[f[2]],vs[f[0]])));fn.push(n);
      for(let j=0;j<3;j++){
        const i=f[j],a=sub(vs[f[(j+1)%3]],vs[i]),b=sub(vs[f[(j+2)%3]],vs[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const sm=ns.map(unit);
    fs.forEach((f,i)=>p.tri.push([...f.map(j=>vs[j]),...f.map(j=>dot(sm[j],fn[i])>1e-7?sm[j]:fn[i])]));
  }
  // Anneaux continus, orientation explicite ; rayon et écorce varient sans fissures.
  function tube(p,cs,rs,n,phase,rug=0,vertical=false){
    const [u,v]=frame(vertical?[0,1,0]:sub(cs.at(-1),cs[0])),vs=[],fs=[];
    for(let k=0;k<cs.length;k++)for(let j=0;j<n;j++){
      const a=phase+j*TAU/n, r=rs[k]*(1+rug*(.62*Math.sin(j*2.7+phase)+.38*Math.cos(j*4.3+k*1.9)));
      vs.push(add(cs[k],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));
    }
    for(let k=0;k<cs.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n;fs.push([a,b,b+n],[a,b+n,a+n]);
    }
    const a=vs.push(cs[0])-1,b=vs.push(cs.at(-1))-1,last=(cs.length-1)*n;
    for(let j=0;j<n;j++){const k=(j+1)%n;fs.push([a,k,j],[b,last+j,last+k]);}
    mesh(p,vs,fs);
  }
  // Aiguille volumique effilée : trois arêtes fines, pas de billboard ni de texture.
  function needle(p,a,b,w,h,ang){
    const [u,v]=frame(sub(b,a)),m=a,vs=[b];
    for(let j=0;j<3;j++){const t=ang+j*TAU/3;vs.push(add(m,add(mul(u,w*Math.cos(t)),mul(v,h*Math.sin(t)))));}
    // La base triangulaire est perpendiculaire à la pousse, pointant vers l'extérieur.
    mesh(p,vs,[[1,3,2],[0,1,2],[0,2,3],[0,3,1]]);
  }
  // Petit cône ovoïde dressé : deux anneaux décalés évoquent les écailles.
  function cone(p,a,axis,l,n,loin){
    const d=unit(axis),b=add(a,mul(d,l));
    if(loin)tube(p,[a,b],[l*.29,l*.12],n,.3,.11);
    else tube(p,[a,mix(a,b,.38),mix(a,b,.76),b],[l*.17,l*.32,l*.26,l*.07],n,.3,.16);
  }
  B.poste.meleze={
    placement:{recul:[6,15],pas:7.5,souplesse:.52,rayon:5.9,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine);
      const lod=o.niveau===1?1:o.niveau===2?2:0;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const rand=(a,b=0)=>rng(s^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      const palette={tronc:[26,[.125,.079,.045]],branches:[26,[.125,.086,.051]],rameaux:[26,[.178,.113,.064]],cones:[26,[.155,.076,.035]],'tronc-eclats':[26,[.180,.105,.061]],'tronc-fissures':[26,[.079,.044,.026]]};
      palette['cones-jeunes']=[26,saison==='printemps'?[.172,.092,.068]:saison==='ete'?[.096,.152,.036]:[.169,.087,.038]];
      const couleurs={printemps:[[.090,.211,.028],[.150,.318,.040],[.215,.375,.068]],ete:[[.041,.123,.022],[.070,.186,.033],[.109,.240,.043]],automne:[[.315,.166,.019],[.534,.308,.030],[.694,.438,.065]]};
      if(saison!=='hiver')couleurs[saison].forEach((c,i)=>palette['aiguilles'+i]=[27,c]);
      const pieces=[],by=Object.create(null);
      const piece=k=>{if(!by[k]){const [mat,couleur]=palette[k];by[k]={nom:'poste-meleze-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'meleze'};pieces.push(by[k]);}return by[k];};
      const r0=rand(900), phase=r0()*TAU, flex=.22+.20*r0();
      const centre=y=>{const t=y/20;return [flex*t*t*Math.cos(phase)+vent*.32*t*t*t,y,flex*t*t*Math.sin(phase)+.10*Math.sin(t*5)*t];};
      const rad=y=>.36*Math.pow(Math.max(.004,1-y/20),1.04)+.009;
      const ys=lod===0?[0,.22,.62,1.15,2,3,4.4,6,8,10,12,14,16,18,19.3,20]:lod===1?[0,.5,2,5,9,13,16.5,19,20]:[0,1,7,13,17,20];
      tube(piece('tronc'),ys.map(centre),ys.map(y=>y===0?.52:y===20?.006:rad(y)+(y<1?.09*(1-y):0)),[12,7,5][lod],phase,lod===0?.19:.09,true);
      // Écailles longitudinales et fissures de l'écorce basse, en relief discret.
      if(lod===0)for(let k=0;k<52;k++){
        const r=rand(920,k),h=.14+5.0*r(),a=k*2.39996323+phase+.22*r();
        const d=[Math.cos(a),0,Math.sin(a)],fin=h+.16+.47*r();
        const p=add(centre(h),mul(d,rad(h)*.98)),q=add(centre(fin),mul(d,rad(fin)*1.03));
        needle(piece(k%3?'tronc-eclats':'tronc-fissures'),p,q,.023+.026*r(),.011,a);
      }
      // Verticilles irréguliers : les étages inférieurs sont longs et retombants,
      // le sommet est étroit et relevé. Chaque branche garde sa graine à chaque LOD.
      for(let i=0;i<12;i++){
        const wr=rand(i), y=3.55+i*1.37+.64*(wr()-.5), az=phase+i*2.39996323+.35*wr();
        for(let j=0;j<(lod===0?5:lod===1?3:2);j++){
          const slot=lod===0?j:lod===1?[0,2,4][j]:[0,3][j],r=rand(i,slot),a=az+slot*TAU/5+.40*(r()-.5);
          const h=Math.min(18.9,y+1.02*(r()-.5)),t=h/20,d=[Math.cos(a),0,Math.sin(a)],side=[-d[2],0,d[0]];
          const L=(4.05*Math.pow(1-t,.74)+.15)*(.74+.40*r());
          const start=centre(h);
          const end=add(start,add(mul(d,L),add(mul(side,L*.16*(r()-.5)),[0,L*(-.25+.52*t),0])));
          const mid=lod===2?mix(start,end,.47):add(start,add(mul(d,L*.47),[0,L*(-.18+.31*t),0]));
          const baseR=(.085*(1-t)+.014)*(.75+.4*r());
          const cs=lod===2?[start,end]:[start,mid,end];
          if(lod===2)needle(piece('branches'),start,end,baseR,baseR,a);
          else tube(piece('branches'),cs,cs.map((_,k)=>baseR*(1-.88*k/(cs.length-1))),lod===0?4:3,a,.07);
          function bouquet(a0,b0,index,large){
            if(saison==='hiver')return;
            const q=rand(300+i*5+slot,index),[u,v,w]=frame(sub(b0,a0)),count=lod===0?3:lod===1?2:1;
            const P=piece('aiguilles'+Math.floor(q()*3));
            for(let k=0;k<count;k++){
              const f=q()*.85+k*TAU/count,root=mix(a0,b0,.12+.66*q());
              const spread=large*(.44+.46*q()),forward=large*(.40+.44*q());
              const tip=add(root,add(mul(w,forward),add(mul(u,spread*Math.cos(f)),mul(v,spread*Math.sin(f)))));
              // Une petite couronne de lames, longue dans le sens de croissance.
              needle(P,root,tip,large*(lod===0?.105:lod===1?.19:.22),large*(lod===0?.050:lod===1?.10:.12),f);
            }
          }
          const nTwig=lod===0?4:lod===1?1:0;
          for(let k=0;k<nTwig;k++){
            const kr=rand(100+i*5+slot,k),f=.22+.19*k,root=f<.47?mix(start,mid,f/.47):mix(mid,end,(f-.47)/.53);
            const sign=(k+slot)%2?1:-1;
            const tip=add(root,add(mul(d,L*(.22+.12*kr())),add(mul(side,sign*L*(.23+.20*kr())),[0,L*(-.26+.23*t+.10*kr()),0])));
            tube(piece('rameaux'),[root,tip],[baseR*.36,baseR*.045],3,a+k,.04);
            bouquet(root,mix(root,tip,.60),k*3,L*.18);
            bouquet(mix(root,tip,.43),tip,k*3+1,L*.23);
          }
          bouquet(mid,end,20,L*(lod===2?.54:lod===1?.32:.21));
          bouquet(mix(mid,end,.57),end,21,L*(lod===2?.47:lod===1?.28:.19));
          bouquet(mix(start,mid,.40),mid,22,L*(lod===2?.49:lod===1?.28:.17));
          if(lod===1&&(i+slot)%2===0)bouquet(mix(mid,end,.24),mix(mid,end,.76),23,L*.30);
          if(lod===2?slot===0&&i%3===0:(i+slot)%3===0){
            const p=mix(mid,end,.56),l=.044+.020*r();
            cone(piece(i%2?'cones-jeunes':'cones'),p,[.15*d[0],1,.15*d[2]],lod===2?l*1.6:l,lod===0?4:3,lod!==0);
            if(lod===0&&i%3===0)cone(piece('cones-jeunes'),mix(mid,end,.75),[.25*d[0],1,.25*d[2]],l*.85,4,false);
          }
        }
      }
      // Pousse terminale et vieux chicots sous la couronne ; les cônes restent en hiver.
      for(let i=0;i<(lod===0?6:lod===1?3:2);i++){
        const r=rand(800,i),h=.9+i*.36,a=phase+i*2.4,root=centre(h),tip=add(root,[.45*Math.cos(a),.02+.18*r(),.45*Math.sin(a)]);
        if(lod===2)needle(piece('branches'),root,tip,.045,.045,a);
        else tube(piece('branches'),[root,tip],[.045,.007],3,a,.08);
      }
      if(lod!==2&&saison!=='hiver')for(let i=0;i<(lod===0?14:7);i++){
        const r=rand(700,i),h=18.5+1.1*r(),a=i*2.4+phase,root=centre(h),tip=add(root,[.20*Math.cos(a),.23+.12*r(),.20*Math.sin(a)]);
        needle(piece('aiguilles'+i%3),root,tip,.045,.013,a);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
