(function(B){'use strict';B.poste=B.poste||{};
  const NOM='jeune-arbre-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const polar=a=>[Math.cos(a),0,Math.sin(a)];
  const palette={
    printemps:[[.14,.28,.035],[.21,.36,.065],[.09,.19,.026],[.28,.39,.09]],
    ete:[[.062,.16,.026],[.10,.23,.033],[.033,.085,.014],[.15,.28,.045]],
    automne:[[.36,.21,.028],[.62,.36,.06],[.15,.096,.016],[.084,.104,.018]]
  };
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;}return 453;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Coques fermees : normales ponderees par angle, plis de bord conserves.
  function mesh(piece,p,faces,warp){
    p=p.map(warp);const ns=new Map(), normals=[];
    for(const f of faces){const [a,b,c,g=0]=f, n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));normals.push(n);
      for(let j=0;j<3;j++){const i=f[j],u=sub(p[f[(j+1)%3]],p[i]),v=sub(p[f[(j+2)%3]],p[i]);
        const k=i+':'+g,w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));ns.set(k,add(ns.get(k)||[0,0,0],mul(n,w)));}}
    for(let i=0;i<faces.length;i++){const f=faces[i], n=normals[i], ids=f.slice(0,3),g=f[3]||0;
      piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>{const a=ns.get(j+':'+g),v=Math.hypot(...a)>1e-12?unit(a):n;return dot(v,n)>.035?v:n;})]);}
  }
  // Tubes effiles, anneaux irreguliers, ecorce geometrique (pas de texture).
  function tube(piece,pts,rs,n,phase,detail,warp,sol=false){
    const p=[],f=[],w=unit(sub(pts.at(-1),pts[0]));
    const u=unit(cross(w,Math.abs(w[1])>.85?[1,0,0]:[0,1,0])),v=cross(w,u);
    for(let k=0;k<pts.length;k++)for(let j=0;j<n;j++){
      const a=j*TAU/n+phase,rr=rs[k]*(1+detail*(.55*Math.sin(a*3+phase)+.35*Math.cos(a*5+k*.8)));
      const q=add(pts[k],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));if(sol&&k===0)q[1]=0;p.push(q);
    }
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const b=p.length,t=b+1,last=(pts.length-1)*n;p.push(pts[0],pts.at(-1));
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([b,k,j,1],[t,last+j,last+k,2]);}mesh(piece,p,f,warp);
  }
  // Limbe ovale, nervure soulevee, bords ondules. Les deux faces ont leur
  // propre champ de normales au pli, mais partagent le contour ferme.
  function leaf(piece,base,dir,len,width,n,roll,r,warp){
    const u=unit(dir),s0=unit(cross([0,1,0],u)),n0=cross(u,s0);
    const s=add(mul(s0,Math.cos(roll)),mul(n0,Math.sin(roll))),up=cross(u,s);
    const contour=n===8?[[0,0],[.22,-.65],[.49,-1],[.77,-.58],[1,0],[.78,.53],[.48,1],[.20,.64]]:
      n===6?[[0,0],[.32,-.87],[.65,-.88],[1,0],[.65,.88],[.32,.87]]:[[0,0],[.45,-1],[1,0],[.45,1]];
    const p=[],f=[],asym=.82+.3*r(),bend=.06+.07*r();
    const point=(t,x,z)=>add(base,add(mul(u,t*len),add(mul(s,x*width),mul(up,z*len))));
    for(const [t,x] of contour){const wave=x===0?0:(r()-.5)*.035;
      p.push(point(t,x*(x<0?asym:1),-bend*t*t+wave));}
    p.push(point(.46,0,.065-bend*.21+.006),point(.46,0,.065-bend*.21-.006));
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([n,j,k,1],[n+1,k,j,2]);}mesh(piece,p,f,warp);
  }
  B.poste[NOM]={placement:{recul:[1.6,7],pas:3.1,souplesse:.72,rayon:1.75,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===2?2:o.niveau===1?1:0;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const warp=p=>[p[0]+vent*.17*(p[1]/4)**2,p[1],p[2]+vent*.055*(p[1]/4)**2];
      const tir=(a,b=0)=>rng(g^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      const pieces=[],by={};function piece(k,mat,couleur){if(!by[k]){by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[k]);}return by[k];}
      const tronc=piece('tronc',26,[.050,.036,.026]),ram=lod===2?tronc:piece('rameaux',26,[.071,.049,.029]);
      const rot=tir(0)()*TAU;
      // Trois axes issus du meme pied, hauteurs et inclinaisons differentes.
      for(let i=0;i<3;i++){
        const r=tir(1,i),az=rot+i*2.39996+.30*(r()-.5),d=polar(az),side=polar(az+Math.PI/2);
        const h=[3.96,3.54,3.25][i]+(i?.11*(r()-.5):0),base=mul(d,.065+.035*r()),lean=[.32,.59,.63][i]*(.88+.24*r());
        const phase=r()*TAU,rad=[.045,.032,.027][i];
        const stem=t=>add(base,add([0,h*t,0],add(mul(d,lean*t**1.45),mul(side,.18*Math.sin(t*4.8+phase)*t))));
        const ts=lod===0?[0,.035,.15,.35,.58,.79,1]:lod===1?[0,.10,.46,.78,1]:[0,.43,1];
        tube(tronc,ts.map(stem),ts.map(t=>rad*(.09+.91*(1-t)**.81)*(t===0?1.18:1)),[9,5,3][lod],phase,lod===0?.12:.03,warp,true);
        // Feuilles d'un petit bouquet, rayonnantes et rattachees aux rameaux.
        function bouquet(root,tip,out,count,scale,key){if(saison==='hiver')return;
          const q=tir(50+i,key),a0=Math.atan2(out[2],out[0]),colors=palette[saison];
          for(let l=0;l<count;l++){
            const a=a0+(l%2?1:-1)*(.35+1.15*q()),u=polar(a),t=count===1?.7:l/(count-1);
            const base=mix(root,tip,Math.max(0,Math.min(1,.08+.9*t+.065*(q()-.5))));
            const dir=add(u,[0,-1.05+1.85*q(),0]),len=(.090+.058*q())*scale;
            const c=q(),color=c<.32?0:c<.63?1:c<.88?2:3;
            leaf(piece('feuilles-'+color,27,colors[color]),base,dir,len,len*(.28+.07*q()),[8,6,4][lod],(q()-.5)*2.35,q,warp);
          }
        }
        for(let j=0;j<6;j++){
          if(lod===2&&j%2)continue;
          const q=tir(10+i,j),t=.29+j*.106+.075*(q()-.5),start=stem(t),a=az+j*2.39996+.7*(q()-.5),out=polar(a),lat=polar(a+Math.PI/2);
          const length=(.49+.32*Math.sin((j+.5)*Math.PI/6))*(.75+.46*q())*(i===0?1:.88);
          const mid=add(start,add(mul(out,length*.48),[0,.13+.07*q(),0]));
          const tip=add(start,add(mul(out,length),[0,.24+.17*q(),0]));
          const points=lod===2?[start,tip]:[start,mid,tip];
          tube(ram,points,lod===2?[.011,.0015]:[.015*(1-t),.006,.0017],[6,3,3][lod],a,lod===0?.06:0,warp);
          if(lod===2){bouquet(mix(start,tip,.65),tip,out,3,2.7,j);continue;}
          const twigs=lod===0?3:2;
          for(let k=0;k<twigs;k++){
            const tt=.43+k*.24,root=tt<.5?mix(start,mid,2*tt):mix(mid,tip,2*tt-1),sign=k===1?-1:1;
            const dir=unit(add(mul(out,.58),mul(lat,sign*(.65+.24*q()))));
            const end=add(root,add(mul(dir,.20+.16*q()),[0,.045+.13*q(),0]));
            tube(ram,[root,end],[.0042,.0012],lod===0?5:3,a+k,0,warp);
            bouquet(root,end,dir,lod===0?12:4,lod===0?1:1.7,j*3+k);
            if(k===0&&j%2===0&&(saison==='printemps'||saison==='automne')){
              const spring=saison==='printemps',p=piece(spring?'chatons':'fruits',spring?27:26,spring?[.26,.24,.055]:[.19,.13,.048]);
              const b=add(end,[0,-(spring?.055:.012),0]);
              tube(p,[end,b],[spring?.006:.009,spring?.002:.006],4,a,0,warp);
            }
          }
        }
        if(lod===0){const a=az+1.25,dir=polar(a),root=stem(.86),tip=add(root,add(mul(dir,.25),[0,.21,0]));
          tube(ram,[root,mix(root,tip,.45),tip],[.006,.003,.001],5,a,.06,warp);
          bouquet(root,tip,dir,8,1.08,101);}
        bouquet(stem(.88),stem(1),d,lod===0?12:lod===1?6:3,lod===0?.85:lod===1?1.25:1.8,99);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
