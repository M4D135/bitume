(function(B){'use strict';B.poste=B.poste||{};
  const NOM='gant-droit-d', TAU=2*Math.PI;
  const palette={cuir:[28,[.50,.36,.24]],doigts:[28,[.46,.325,.215]],
    paume:[28,[.335,.226,.139]],bord:[28,[.40,.275,.172]],
    fil:[29.125,[.62,.455,.306]],creux:[28,[.292,.188,.112]],
    rouge:[28,[.31,.046,.031]],rougeFil:[29.125,[.48,.105,.065]],
    patine:[28,[.475,.341,.224]],poli:[28,[.524,.379,.25]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function spline(c,t){const q=clamp(t,0,1)*(c.length-1),i=Math.min(c.length-2,Math.floor(q)),u=q-i;
    const a=c[Math.max(0,i-1)],b=c[i],d=c[i+1],e=c[Math.min(c.length-1,i+2)];
    return b.map((v,j)=>.5*((2*v)+(-a[j]+d[j])*u+(2*a[j]-5*v+4*d[j]-e[j])*u*u+(-a[j]+3*v-3*d[j]+e[j])*u*u*u));}
  // Orienter par volume signé (les doigts recourbés ne sont pas étoilés).
  function mesh(piece,p,f){let volume=0;const origin=p[0];for(const [a,b,c] of f)volume+=dot(sub(p[a],origin),cross(sub(p[b],origin),sub(p[c],origin)));
    if(volume<0)f=f.map(([a,b,c])=>[a,c,b]);
    const n=p.map(()=>[0,0,0]),faces=f.map(ids=>{const [a,b,c]=ids.map(i=>p[i]),v=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]);n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return v;});
    const smooth=n.map(unit);f.forEach((ids,k)=>piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(smooth[i],faces[k])>1e-5?smooth[i]:faces[k])]));
  }
  // Anneaux fermés, avec des pointes de capuchon distinctes.
  function loft(piece,rows,cols,surface){const p=[],f=[];for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++)p.push(surface(i/rows,j*TAU/cols));
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*cols+j,b=i*cols+(j+1)%cols;f.push([a,b,b+cols],[a,b+cols,a+cols]);}
    for(const k of [0,rows]){const off=k*cols,center=mul(p.slice(off,off+cols).reduce(add,[0,0,0]),1/cols),id=p.push(center)-1;
      for(let j=0;j<cols;j++)f.push(k?[id,off+j,off+(j+1)%cols]:[id,off+(j+1)%cols,off+j]);}mesh(piece,p,f);}
  function tubeSurface(path,ref,texture){return(t,a)=>{const s=spline(path,t),d=unit(sub(spline(path,t+.0001).slice(0,3),spline(path,t-.0001).slice(0,3))),u=unit(sub(ref,mul(d,dot(ref,d)))),v=cross(d,u);
    const r=texture?texture(t,a):1;return add(s.slice(0,3),add(mul(u,Math.cos(a)*s[3]*r),mul(v,Math.sin(a)*s[4]*r)));};}
  function cord(piece,path,rows,cols,r,ref=[0,1,0]){const c=path.map(p=>[...p,r,r]);loft(piece,rows,cols,tubeSurface(c,ref));}
  // Petit panneau bombé, son revers rentre sous la surface du cuir.
  function patch(piece,surface,t0,a0,dt,da,rows,cols,h){const p=[surface(t0,a0,h)],f=[];
    for(let k=1;k<=rows;k++)for(let j=0;j<cols;j++){const a=j*TAU/cols,r=k/rows;p.push(surface(t0+dt*r*Math.cos(a),a0+da*r*Math.sin(a),h*(1-.65*r*r)));}
    const back=p.push(surface(t0,a0,-.0006))-1;
    for(let j=0;j<cols;j++){const l=(j+1)%cols;f.push([0,1+j,1+l]);for(let k=1;k<rows;k++){const a=1+(k-1)*cols+j,b=1+(k-1)*cols+l;f.push([a,a+cols,b+cols],[a,b+cols,b]);}
      f.push([back,1+(rows-1)*cols+l,1+(rows-1)*cols+j]);}mesh(piece,p,f);}
  B.poste[NOM]={placement:{recul:[0,0],pas:.20,souplesse:0,rayon:.14,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),phase=r()*TAU;
      const pieces=[],by=Object.create(null),piece=k=>{if(!by[k]){const [mat,couleur]=palette[k];pieces.push(by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM});}return by[k];};
      // Main droite au volant : y monte le long de la jante, z vers la droite.
      // Centre du cylindre de prise (non livré) : x=.023, z=.003 ; rayon .013.
      // Poignet en bas (y=0), dos du gant visible depuis x négatif.
      const palm=[[-.049,0,.052,.022,.030],[-.046,.016,.051,.023,.032],[-.039,.034,.048,.024,.033],[-.024,.054,.041,.023,.034],[-.014,.077,.032,.021,.033],[-.008,.100,.032,.020,.030],[-.006,.122,.034,.018,.024],[-.003,.134,.032,.012,.014],[-.002,.139,.030,.003,.006]];
      const skin=(t,a,off=0)=>{const [x,y,z,rx,rz]=spline(palm,t),c=Math.cos(a),s=Math.sin(a),dors=Math.max(0,-c);
        const wrinkle=(loin?.0011:.0026)*dors*Math.exp(-((t-.24)**2)/.035)*(Math.sin(t*48+2.8*s)+.33*Math.sin(t*91+phase+3*s));
        const ripple=loin?0:.00028*Math.sin(13*a+21*t+phase)*Math.sin(37*t-5*a);
        const d=off+wrinkle+ripple+(loin?0:.0014*dors*Math.exp(-((t-.72)**2)/.036)*Math.sin(t*34+3*s));return[x+(rx+d)*c,y,z-(rz+d)*s];};
      loft(piece('cuir'),loin?8:27,loin?10:24,skin);
      // Quatre doigts, chacune des phalanges possède un profil individuel.
      const doigts=[];
      for(let i=0;i<4;i++){const y=.124-i*.0205,scale=[1,.98,.92,.79][i],w=.0103*scale,dy=(r()-.5)*.0015;
        const path=[[-.006,y,.045,w*.90,w*.91],[.012,y+.001,.043,w,w],
          [.034,y-.001,.032,w*.98,w*.98],[.047,y-.003,.014,w*.93,w*.9],
          [.046,y-.005,-.004,w*.89,w*.88],[.034,y-.006,-.018,w*.78,w*.76],
          [.020,y-.008+dy,-.020,w*.46,w*.49],[.016,y-.008+dy,-.018,w*.17,w*.19]];
        const surf=tubeSurface(path,[0,1,0],(t,a)=>1+(loin?.018:.047)*Math.cos(35*t+1.1*Math.sin(a)+phase+i)*Math.exp(-((t-.50)**2)/.15));
        doigts.push(surf);loft(piece('doigts'),loin?7:17,loin?6:12,surf);
      }
      // Pouce opposable, épais à la base et aplati par la pression sur le cuir.
      const thumb=tubeSurface([[-.008,.062,.025,.010,.010],[-.023,.080,.004,.0145,.014],[-.024,.094,-.016,.013,.012],[-.015,.104,-.028,.011,.010],[-.004,.112,-.030,.0095,.009], [.005,.116,-.024,.006,.007],[.008,.116,-.019,.002,.003]], [0,1,0],(t,a)=>1+(loin?.035:.09)*Math.sin(34*t+phase+1.6*a)*Math.exp(-((t-.40)**2)/.10));
      loft(piece('cuir'),loin?8:18,loin?8:14,thumb);
      // Renfort en cuir plus foncé sur le côté en contact avec la jante.
      patch(piece('paume'),skin,.55,.72,.28,.66,loin?2:4,loin?8:20,.0014);
      // Bande rouge de poignet, suit les plis et n'est pas un cylindre flottant.
      loft(piece('rouge'),loin?3:7,loin?10:24,(t,a)=>skin(.035+.145*t,a,.0021));
      if(!loin){for(const t of [.038,.178])loft(piece('rougeFil'),1,24,(u,a)=>skin(t+(u-.5)*.014,a,.0027));}
      // Doubles coutures, courbes et espacées, visibles sur le dos.
      for(const delta of [-.047,.047]){const seam=t=>skin(.19+.70*t,Math.PI+.36*Math.sin(2.5*t)-.39+delta,.00095);
        const points=Array.from({length:loin?6:15},(_,j)=>seam(j/(loin?5:14)));
        cord(piece('bord'),points,loin?5:17,loin?4:5,.00062,[0,0,1]);
        if(!loin)for(let k=0;k<13;k++){const t=(k+.22)/13;cord(piece('fil'),[seam(t),seam(t+.022)],1,4,.00046,[0,0,1]);}}
      if(!loin){
        // Piqûre périphérique du panneau de paume et du pouce.
        for(const t of [.48,.67]){const path=Array.from({length:7},(_,j)=>skin(t+.012*Math.sin(j/6*Math.PI),0.37+j*.22,.0012));cord(piece('creux'),path,8,5,.00046,[0,1,0]);}
        for(let i=0;i<4;i++){
          const sf=doigts[i];for(const t of [.39,.64]){const pts=Array.from({length:6},(_,j)=>sf(t+.017*Math.sin(j*.5),.40+j*.42));cord(piece('creux'),pts,5,4,.00038,[1,0,0]);}
          const pts=Array.from({length:8},(_,j)=>sf(.10+j*.115,2.1));cord(piece('bord'),pts,8,4,.00055,[0,1,0]);
        }
        // Salissures à fleur du cuir : petites pellicules triangulaires arrondies
        // sur le maillage même, sans pastilles saillantes. Normales du support.
        const support=piece('cuir').tri.slice();
        let marques=0;
        for(const tri of support){const [a,b,c,na,nb,nc]=tri;
          if(marques>=30||a[1]<.033||a[1]>.124||na[0]>-.63||nb[0]>-.63||nc[0]>-.63||r()>.095)continue;
          const mid=mul(add(add(a,b),c),1/3),n=unit(add(add(na,nb),nc)),q=[];
          const scale=.32+.38*r();
          for(const [u,v] of [[a,b],[b,c],[c,a]])for(const t of [.19,.76])q.push(add(mid,mul(sub(add(mul(u,1-t),mul(v,t)),mid),scale)));
          const p=q.map(v=>add(v,mul(n,.000075))).concat(q.map(v=>add(v,mul(n,-.00017)))),f=[];
          for(let j=1;j<5;j++)f.push([0,j,j+1],[6,7+j,6+j]);
          for(let j=0;j<6;j++){const k=(j+1)%6;f.push([j,j+6,k+6],[j,k+6,k]);}
          mesh(piece(marques%5===0?'poli':'patine'),p,f);marques++;
        }
        // Le gousset du pouce suit la traction de la couture longitudinale.
        for(const a of [4.1,4.23]){const pts=Array.from({length:11},(_,j)=>thumb(.14+j*.073,a));cord(piece('bord'),pts,10,5,.00048,[0,1,0]);}
        for(let i=0;i<5;i++){const t=.32+.095*i;const pts=Array.from({length:5},(_,j)=>thumb(t+.025*Math.sin(j*.8),2.25+j*.37));cord(piece('bord'),pts,4,4,.00034,[0,1,0]);}
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
