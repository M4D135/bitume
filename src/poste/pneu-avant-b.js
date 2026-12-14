(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='pneu-avant-b', TAU=2*Math.PI;
  // Méridienne fermée (z, rayon). Axe de roue z, ouverture pour jante 360 mm.
  // La bande est presque plate, mais les épaules et les flancs restent bombés.
  const PROFIL=[[-.139,.180],[-.154,.183],[-.164,.194],[-.161,.211],
    [-.168,.238],[-.170,.263],[-.166,.281],[-.155,.298],[-.137,.305],
    [-.111,.309],[-.062,.310],[-.009,.310],[.045,.3095],[.098,.3085],
    [.135,.305],[.154,.298],[.166,.282],[.170,.263],[.167,.238],
    [.161,.211],[.163,.194],[.152,.183],[.139,.180],[.131,.193],
    [.118,.224],[.090,.253],[-.083,.252],[-.115,.222],[-.130,.193]];
  const LOD=[0,2,4,5,7,9,10,12,14,16,17,19,21,22,25,27];
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 398;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales angle-pondérées; le raccord de révolution partage ses sommets.
  function lisser(p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let k=0;k<3;k++){
        const i=t[k],u=sub(p[t[(k+1)%3]],p[i]),v=sub(p[t[(k+2)%3]],p[i]);
        n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    return n.map(unit);
  }
  function emettre(piece,p,f,n){for(const [a,b,c] of f)piece.tri.push([p[a],p[b],p[c],n[a],n[b],n[c]]);}
  // Micro-lentilles de gomme : volume fermé, irrégulier, majoritairement noyé.
  function depot(piece,p,n,u,v,l,w,h,r,cotes){
    const pts=[add(p,mul(n,-.00075)),add(p,mul(n,h))],f=[];
    const phase=r()*TAU;
    for(let k=0;k<cotes;k++){
      const a=phase+TAU*k/cotes+(r()-.5)*.24, s=.73+.27*r();
      pts.push(add(p,add(add(mul(u,l*s*Math.cos(a)),mul(v,w*s*Math.sin(a))),mul(n,.00004+r()*.00009))));
    }
    for(let k=0;k<cotes;k++){
      const a=2+k,b=2+(k+1)%cotes;
      f.push([0,b,a],[1,a,b]);
    }
    // Les lentilles très plates ont un dessous et un dessus à lissage indépendant.
    // Normales de face au bord inférieur, et normales lissées sur le dessus.
    const ns=lisser(pts,f);
    for(const [a,b,c] of f){
      const d=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));
      const normale=i=>a===0||dot(ns[i],d)<.05?d:ns[i];
      piece.tri.push([pts[a],pts[b],pts[c],normale(a),normale(b),normale(c)]);
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.70,souplesse:0,rayon:.36,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const r=rng(seed(o.graine)), phase=Array.from({length:6},()=>TAU*r());
      const pieces=[], dictionnaire=Object.create(null);
      function piece(nom,couleur){
        if(!dictionnaire[nom]){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat:7.25,couleur,groupe:NOM};dictionnaire[nom]=p;pieces.push(p);}
        return dictionnaire[nom];
      }
      const ids=loin?LOD:PROFIL.map((_,i)=>i), M=ids.length,N=loin?24:72;
      const p=[],f=[],idx=(i,j)=>(i%N)*M+(j%M);
      for(let i=0;i<N;i++){
        const a=TAU*i/N,ca=Math.cos(a),sa=Math.sin(a);
        for(const j of ids){
          const [z0,r0]=PROFIL[j];
          // Ondulations submillimétriques corrélées, sans répétition sectorielle.
          const ond=.53*Math.sin(3*a+phase[0]+j*.13)+.29*Math.sin(7*a+phase[1]-j*.21)+.18*Math.sin(13*a+phase[2]+j*.36);
          const ax=.65*Math.sin(2*a+phase[3]+j*.10)+.35*Math.sin(9*a+phase[4]-j*.22);
          const bord=j>=9&&j<=13;
          const grain=loin?0:Math.sin(23*a+phase[5]+j*1.41)*Math.sin(17*a-phase[2]+j*.91);
          const rr=Math.min(.310,r0+(.00038+(bord?.00030:0))*ond+(bord?.00036:.00013)*grain);
          const z=Math.max(-.170,Math.min(.170,z0+.00052*ax));
          const y=.310+rr*sa;
          p.push([rr*ca,Math.max(0,y-.0016*Math.max(0,1-y/.007)),z]);
        }
      }
      for(let i=0;i<N;i++)for(let j=0;j<M;j++){
        const a=idx(i,j),b=idx(i+1,j),c=idx(i+1,j+1),d=idx(i,j+1);
        f.push([a,b,c],[a,c,d]);
      }
      const ns=lisser(p,f);
      emettre(piece('carcasse',[.041,.043,.047]),p,f,ns);
      // Échantillonnage barycentrique sur les triangles RÉELS, même au LOD.
      // Les dépôts ne flottent donc pas au-dessus des cordes de révolution.
      const zones=[],epaules=[],flancs=[];
      for(let j=0;j<M-1;j++){
        if(ids[j]>=7&&ids[j+1]<=15)zones.push(j);
        if((ids[j]>=6&&ids[j+1]<=9)||(ids[j]>=13&&ids[j+1]<=16))epaules.push(j);
        if((ids[j]>=3&&ids[j+1]<=6)||(ids[j]>=16&&ids[j+1]<=19))flancs.push(j);
      }
      function poser(k,usure){
        let i,j,t,a,b,c,po,no;
        do{
          i=Math.floor(r()*N);
          const choix=usure&&k%6===0&&flancs.length?flancs:!usure&&k%5===0&&epaules.length?epaules:zones;
          j=choix[Math.floor(r()*choix.length)];t=f[2*(i*M+j)+(r()<.5?0:1)];
          let u=r(),v=r();if(u+v>1){u=1-u;v=1-v;}[a,b,c]=t;
          po=add(add(mul(p[a],1-u-v),mul(p[b],u)),mul(p[c],v));
          no=unit(add(add(mul(ns[a],1-u-v),mul(ns[b],u)),mul(ns[c],v)));
        }while(po[1]<.016);
        const tangent=unit([-po[1]+.310,po[0],0]);
        const travers=unit(cross(no,tangent)),long=unit(cross(travers,no));
        const angle=usure?(r()-.5)*.92:TAU*r();
        const u=add(mul(long,Math.cos(angle)),mul(travers,Math.sin(angle)));
        const v=cross(no,u);
        if(usure){
          depot(piece('usure',[.060,.061,.063]),po,no,u,v,.005+r()*.010,.00048+r()*.00065,.00025+r()*.00024,r,4);
        }else{
          const sombre=k%4===0, couleur=sombre?[.034,.036,.039]:k%3===0?[.080,.072,.062]:[.059,.057,.053];
          depot(piece(sombre?'gomme-sombre':k%3===0?'gomme-poussiere':'gomme-recollee',couleur),po,no,u,v,
            .0017+r()*.0041,.0011+r()*.0032,.00052+r()*.00085,r,loin||k%15!==0?4:6);
        }
      }
      for(let k=0;k<(loin?8:120);k++)poser(k,false);
      for(let k=0;k<(loin?4:34);k++)poser(k,true);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
