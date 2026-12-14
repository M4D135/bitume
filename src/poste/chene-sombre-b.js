(function(B){'use strict';B.poste=B.poste||{};
  const NOM='chene-sombre-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 357;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const cadre=w=>{let u=unit(cross(Math.abs(w[1])>.94?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];};
  // Normales partagées à l'intérieur d'une primitive, orientation explicite.
  function mesh(piece,p,f){const ns=p.map(()=>[0,0,0]);const fn=f.map(t=>{
    const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
    for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}return n;});
    const normals=ns.map(unit);f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(normals[j],fn[i])>1e-5?normals[j]:fn[i])]));}
  function tube(piece,path,radii,n,r,sol=false){const p=[],f=[],phase=r()*TAU;
    const profil=Array.from({length:n},()=>sol?.74+.46*r():.84+.32*r());
    let ancien;
    path.forEach((c,k)=>{let w=unit(sub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)]));
      if(sol&&k===0)w=[0,1,0];
      let u=ancien?unit(sub(ancien,mul(w,dot(ancien,w)))):cadre(w)[0];if(Math.hypot(...u)<.5)u=cadre(w)[0];ancien=u;
      const v=cross(w,u);for(let j=0;j<n;j++){const a=phase+j*TAU/n,rr=radii[k]*profil[j]*(.94+.12*r());
        const q=add(c,add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));if(sol&&k===0)q[1]=0;p.push(q);}
    });
    for(let k=0;k<path.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const i=p.length,last=(path.length-1)*n;p.push(path[0],path[path.length-1]);for(let j=0;j<n;j++){const k=(j+1)%n;f.push([i,k,j],[i+1,last+j,last+k]);}mesh(piece,p,f);}
  // Foliole pliée à contour lobé, biconvexe et fermée, jamais carte plate.
  function feuille(piece,c,d,l,w,r,detail,lod){const u=unit(d),v0=cadre(u)[0],v1=cross(u,v0),ang=r()*TAU;
    const v=add(mul(v0,Math.cos(ang)),mul(v1,Math.sin(ang))),n=cross(u,v);
    const ring=detail?[[-.5,0],[-.27,-.67],[-.01,-.44],[.19,-.75],[.5,0],[.12,.73],[-.09,.45],[-.32,.62]]:lod===0?[[-.5,0],[-.22,-.64],[.23,-.60],[.5,0],[.22,.62],[-.20,.67]]:[[-.5,0],[-.06,-.8],[.5,0],[.10,.8]];
    const p=ring.map(([a,b])=>add(c,add(mul(u,a*l*(.94+.12*r())),add(mul(v,b*w*(.83+.34*r())),mul(n,(-.09*a*a+.045*(r()-.5))*l)))));
    p.push(add(c,mul(n,.065*l)),add(c,mul(n,-.035*l)));const f=[],k=ring.length;
    for(let j=0;j<k;j++){const h=(j+1)%k;f.push([k,j,h],[k+1,h,j]);}mesh(piece,p,f);}
  const saisons={
    printemps:[[.038,.074,.018],[.071,.112,.027],[.115,.155,.037],[.16,.19,.05]],
    ete:[[.018,.032,.006],[.028,.051,.011],[.045,.076,.019],[.073,.099,.026]],
    automne:[[.022,.031,.007],[.044,.045,.009],[.085,.047,.015],[.15,.096,.016]],
    hiver:[[.055,.028,.011],[.082,.041,.014],[.115,.060,.020],[.15,.084,.028]]};
  B.poste[NOM]={placement:{recul:[3,9],pas:12,souplesse:.20,rayon:11,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
    const saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne',pal=saisons[saison],pieces=[],index={};
    function piece(k,mat,couleur){if(!index[k]){index[k]={nom:'poste-'+NOM+'-'+k,mat,couleur:couleur.slice(),groupe:NOM,tri:[]};pieces.push(index[k]);}return index[k];}
    const R=(a,b=0)=>rng(g^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
    const r=R(0),phase=r()*TAU, rot=([x,y,z])=>[x*Math.cos(phase)-z*Math.sin(phase),y,x*Math.sin(phase)+z*Math.cos(phase)];
    const arbre=[[0,0,0],[.025,.65,.02],[.13,2.1,-.04],[.10,3.8,.19],[-.32,5.6,.36],[-.38,7.6,.32],[.27,9.5,.07],[.10,11.8,-.40],[-.57,14.4,-.25],[-.72,15.72,.03]].map(([x,y,z],i)=>rot([x+(i? .28*(r()-.5):0),y,z+(i?.28*(r()-.5):0)]));
    const bois=piece('tronc',26,[.025,.018,.013]),branches=piece('charpente',26,[.032,.024,.016]);
    const tr=[.44,.35,.32,.295,.27,.22,.15,.09,.04,.011];
    const indices=lod===2?[0,2,4,6,8,9]:lod===1?[0,1,2,4,6,8,9]:arbre.map((_,i)=>i);
    tube(bois,indices.map(i=>arbre[i]),indices.map(i=>tr[i]),[18,8,5][lod],R(1),true);
    if(lod<2){for(let i=0;i<(lod===0?6:3);i++){const t=R(2,i),a=i*TAU/6+t()*.45;
      const d=rot([Math.cos(a),0,Math.sin(a)]),p=add(mul(d,.28),[0,.62,0]),q=add(mul(d,.62),[0,.14,0]),b=add(mul(d,.96+.25*t()),[0,.052,0]);tube(bois,[p,q,b],[.15,.11,.027],lod===0?5:3,R(3,i));}}
    if(lod===0){const ecorce=piece('cretes-ecorce',26,[.039,.028,.019]);for(let i=0;i<8;i++){const t=R(14,i),a=i*TAU/8+.4*t(),h=1.5+2.9*t(),d=rot([Math.cos(a),0,Math.sin(a)]),q=[];for(let j=0;j<4;j++){const y=.12+h*j/3,k=arbre.findIndex(p=>p[1]>=y),f=(y-arbre[k-1][1])/(arbre[k][1]-arbre[k-1][1]);q.push(add(mix(arbre[k-1],arbre[k],f),mul(d,tr[k-1]*(1-f)+tr[k]*f-.015)));}tube(ecorce,q,[.025,.036,.022,.005],3,R(15,i));}}
    // Charpentières étagées : port latéral, coudes, fourches non opposées.
    const boughs=[[4.6,.15,5.1,1.8],[5.6,2.13,5.2,3.1],[7.1,3.48,5.4,2.4],[7.6,5.05,4.9,3.0],[9,.93,4.8,3.1],[9.5,2.85,4.3,3.0],[10.5,4.1,4.5,2.5],[11.8,5.5,3.7,2.3],[12.6,.2,3.2,2.1]];
    const bouquets=[];const radial=(a)=>rot([Math.cos(a),0,Math.sin(a)]);
    function bouquet(c,d,s,id){bouquets.push({c,d:unit(d),s,id});}
    for(let i=0;i<boughs.length;i++){const t=R(4,i),[y,az,len,rise]=boughs[i],a=az+.27*(t()-.5),d=radial(a),side=radial(a+Math.PI/2),L=len*(.86+.25*t());
      const k0=arbre.findIndex(q=>q[1]>=y),p=mix(arbre[k0-1],arbre[k0],(y-arbre[k0-1][1])/(arbre[k0][1]-arbre[k0-1][1])),q=add(p,add(mul(d,L*.35),add(mul(side,(t()-.5)*.8),[0,.14+.39*t(),0]))),m=add(p,add(mul(d,L*.70),add(mul(side,(t()-.5)*1.1),[0,rise*(.20+.36*t()),0]))),b=add(p,add(mul(d,L),add(mul(side,(t()-.5)*1.5),[0,rise,0])));
      const rr=[.235,.205,.178,.148,.133,.115,.092,.078,.065][i];tube(branches,lod===2?[p,m,b]:[p,q,m,b],lod===2?[rr,rr*.46,.018]:[rr,rr*.74,rr*.46,.018],[8,4,3][lod],R(5,i));
      for(let j=0;j<4;j++){const k=i*4+j,s=R(6,k),start=j===0?mix(q,m,.25):j===1?mix(q,m,.8):j===2?mix(m,b,.53):b;
        const angle=a+(j===0?-1.03:j===1?.96:j===2?-.68:.25)+.38*(s()-.5),dir=radial(angle),l=(1.15+1.25*s())*(i>3?.78:1);
        const mid=add(start,add(mul(dir,l*.56),[0,.38+.38*s(),0])),end=add(start,add(mul(dir,l),[0,.6+1.0*s(),0]));end[1]=Math.min(15.45,end[1]);mid[1]=Math.min(end[1]-.1,mid[1]);
        if(lod<2||(j===3&&i%4===0))tube(branches,lod===2?[start,end]:[start,mid,end],lod===2?[rr*.26,.012]:[rr*.28,rr*.13,.008],[4,3,3][lod],R(7,k));
        for(let h=0;h<3;h++){const id=k*3+h,v=R(8,id),a2=angle+(h-1)*1.08+.5*(v()-.5),out=radial(a2),origin=h===0?mid:mix(mid,end,.55+.45*v());
          const tip=add(origin,add(mul(out,.37+.54*v()),[0,.19+.42*v(),0]));tip[1]=Math.min(15.65,tip[1]);
          if(lod===0)tube(branches,[origin,tip],[.017,.004],3,R(9,id));bouquet(tip,add(out,[0,.15+.55*v(),0]),.94+.54*v(),id);}
      }
    }
    for(let i=0;i<5;i++){const s=R(10,i),a=2.39*i+.5*s(),d=radial(a),c=add(arbre[8],add(mul(d,.75+1.05*s()),[0,.16+.55*s(),0]));bouquet(c,add(d,[0,.5,0]),1.04+.26*s(),108+i);}
    // Même implantation des bouquets à tous les LOD ; hiver marcescent localisé.
    for(const {c,d,s,id} of bouquets){const r=R(11,id);if(saison==='hiver'&&r()>.19)continue;
      const count=lod===0?7:lod===1?2:(id%4===0?1:0);
      for(let j=0;j<count;j++){const t=R(12,id*16+j),a=t()*TAU,z=2*t()-1,dir=[Math.cos(a)*Math.sqrt(1-z*z),z,Math.sin(a)*Math.sqrt(1-z*z)];
        const delta=mul(dir,(.08+.54*t())*s),centre=add(c,delta);centre[1]=Math.min([15.65,15.42,15.0][lod],centre[1]);
        const out=unit(add(add(d,mul(dir,1.3)),[0,-.24,0])),size=(lod===0?.36+.40*t():lod===1?.89+.4*t():1.55+.6*t())*s;
        const tone=t(),teinte=saison==='automne'?(tone<.37?0:tone<.68?1:tone<.92?2:3):Math.min(3,Math.floor(tone*4));
        feuille(piece('feuilles-'+teinte,27,pal[teinte]),centre,out,size,size*(.50+.15*t()),t,lod===0&&j<2,lod);
      }
    }
    // Chatons pendants au printemps, glands discrets en automne, jamais de fruits hivernaux.
    if(lod===0&&(saison==='printemps'||saison==='automne')){const fruit=piece(saison==='automne'?'glands':'chatons',27,saison==='automne'?[.105,.056,.018]:[.16,.135,.031]);for(let i=0;i<6;i++){const c=bouquets[i*3+1].c,t=R(16,i),d=saison==='automne'?.065:.105;const p=add(c,[.035*(t()-.5),-.01,.035*(t()-.5)]);tube(fruit,[p,add(p,[.006,-d*.35,.003]),add(p,[.009,-d,0])],saison==='automne'?[.016,.025,.009]:[.007,.013,.003],3,t);}}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
