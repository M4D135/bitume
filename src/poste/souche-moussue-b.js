(function(B){'use strict';B.poste=B.poste||{};
  // Souche forestière vieillie : unités SI, x avant, y haut, z droite.
  const NOM='souche-moussue-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palette={
    ecorce:[26,[.069,.047,.031]], creux:[26,[.032,.021,.014]],
    ecailles:[26,[.102,.074,.050]], liber:[26,[.132,.087,.047]],
    bois:[26,[.33,.221,.121]], aubier:[26,[.43,.318,.183]],
    cernes:[26,[.255,.167,.089]], fente:[26,[.039,.023,.013]],
    mousse:[27,[.066,.090,.024]], mousseClaire:[27,[.112,.144,.038]],
    mousseOmbre:[27,[.032,.049,.012]]
  };
  B.poste[NOM]={placement:{recul:[1.2,8],pas:18,souplesse:0,rayon:.57,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const r=rng(s), phase=TAU*r(), p2=TAU*r(), p3=TAU*r();
      const pieces=[], index=Object.create(null);
      function piece(k){if(!index[k]){const [mat,c]=palette[k];let couleur=c.slice();
          if(k.startsWith('mousse')){const f={printemps:[.85,1.22,.84],ete:[1.12,.93,.72],automne:[1,1,1],hiver:[.75,.78,.85]}[saison];couleur=c.map((v,i)=>v*f[i]);}
          index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur,groupe:NOM};pieces.push(index[k]);}return index[k];}
      // Faces orientées explicitement. Les groupes de lissage séparent le bois
      // de bout et le flanc ; repli sur la face aux plis concaves très vifs.
      function mesh(p,f){const normals=p.map(()=>[0,0,0]), faces=[];
        for(const [a,b,c,k] of f){const n=cross(sub(p[b],p[a]),sub(p[c],p[a]));const u=unit(n);faces.push(u);
          for(const [i,j,l] of [[a,b,c],[b,c,a],[c,a,b]]){const v=sub(p[j],p[i]),w=sub(p[l],p[i]);
            normals[i]=add(normals[i],mul(u,Math.atan2(Math.hypot(...cross(v,w)),dot(v,w))));}}
        const ns=normals.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
        f.forEach(([a,b,c,k],i)=>{const u=faces[i];const n=j=>dot(ns[j],u)>.04?ns[j]:u;
          piece(k).tri.push([p[a],p[b],p[c],n(a),n(b),n(c)]);});}
      // Racines non équidistantes, continuité du volume et de sa silhouette.
      const racines=Array.from({length:5},(_,i)=>({a:phase+i*TAU/5+(r()-.5)*.8,h:.07+.10*r(),l:.08+.13*r(),w:.13+.12*r()}));
      const dist=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
      const racine=(a,t)=>racines.reduce((v,q)=>v+q.l*Math.exp(-Math.pow(dist(a,q.a)/q.w,2))*Math.pow(1-t,4),0);
      const haut=a=>.574+.024*Math.sin(a+p2)+.012*Math.sin(3*a+p3)+.009*Math.sin(7*a+phase)-.024*Math.exp(-Math.pow(dist(a,phase)/.07,2));
      const ond=(a,t)=>.015*Math.sin(3*a+p2)+.009*Math.sin(5*a+p3)+.014*Math.sin(13*a+phase+1.1*t)+.007*Math.sin(23*a+p2-2*t)+.007*Math.sin(8*a+p3+4*t);
      const bord=(a,t)=>{const rad=.255+.035*Math.pow(1-t,3)+ond(a,t)+racine(a,t);
        return [.035*t+rad*Math.cos(a),t*haut(a),-.023*t+.92*rad*Math.sin(a)];};
      // Un azimut de fracture est commun à tous les LOD. Le maillage concentre
      // ses sommets le long du trait, au lieu de peindre une ligne noire.
      const angles=(loin?[-.12,0,.12,.65,1.27,1.91,2.52,3.04,3.15,3.27,4.2,5.25]:
        [-.11,-.045,0,.048,.12,.27,.48,.72,.95,1.18,1.41,1.65,1.88,2.10,2.36,2.60,2.84,3.02,3.10,3.16,3.23,3.36,3.58,3.82,4.06,4.31,4.56,4.83,5.10,5.37,5.66,5.95]).map(a=>a+phase);
      const n=angles.length, next=i=>(i+1)%n;
      const levels=loin?[0,.22,.65,1]:[0,.065,.16,.29,.45,.65,.83,1];
      const p=[],f=[];for(const t of levels)for(const a of angles)p.push(bord(a,t));
      function cellule(a){a=angles[0]+((a-angles[0])%TAU+TAU)%TAU;let i=n-1;
        for(let j=0;j<n-1;j++)if(a<angles[j+1]){i=j;break;}
        return [i,(a-angles[i])/((i===n-1?angles[0]+TAU:angles[i+1])-angles[i])];}
      // Projection sur le triangle réel du LOD : les écailles et la mousse
      // ne flottent pas entre deux sillons ou deux empattements.
      function surface(a,t){const [i,u]=cellule(a);let j=0;while(j<levels.length-2&&t>levels[j+1])j++;
        const v=(t-levels[j])/(levels[j+1]-levels[j]), A=p[j*n+i], B=p[j*n+next(i)], C=p[(j+1)*n+next(i)], D=p[(j+1)*n+i];
        return v>u?add(A,add(mul(sub(C,D),u),mul(sub(D,A),v))):add(A,add(mul(sub(B,A),u),mul(sub(C,B),v)));}

      for(let j=0;j<levels.length-1;j++)for(let i=0;i<n;i++){
        const a=j*n+i,b=j*n+next(i),c=b+n,d=a+n;
        const wave=Math.sin(13*angles[i]+phase+levels[j])+ .28*Math.sin(7*angles[i]+levels[j]*9+p3);
        const k=wave<-.63?'creux':wave>.86?'ecailles':'ecorce';f.push([a,d,c,k],[a,c,b,k]);}
      // Fond plat fermé, avec normales de lissage indépendantes.
      mesh(p,f);const bas=angles.map(a=>bord(a,0));bas.push([0,0,0]);
      mesh(bas,angles.map((_,i)=>[n,i,next(i),'ecorce']));
      // Coupe légèrement oblique, cœur décentré, cernes en relief mesurable.
      const coeur=[.006,haut(phase)-.015,-.055];
      function crack(a,t){const d=dist(a,phase+.025*Math.sin(t*8));const e=dist(a,phase+Math.PI+.018*Math.sin(t*9));
        return .057*Math.exp(-Math.pow(d/.055,2))*(.36+.64*t)+.026*Math.exp(-Math.pow(e/.07,2))*Math.max(0,(t-.22)/.78);}
      const bands=loin?[.18,.40,.65,.86,1]:[.12,.23,.265,.37,.407,.53,.564,.67,.709,.81,.843,.925,.952,1];
      const cuts=[], cf=[];
      for(let j=0;j<bands.length;j++){const t=bands[j];for(const a of angles){const q=bord(a,1),k=dist(a,phase);
          const ripple=t*(1-t)*(.092*Math.sin(3*a+p2+2*t)+.049*Math.sin(7*a+p3-3*t));
          const u=t+ripple;const v=mix(coeur,q,u);
          const relief=loin?(.002*(j%2)):(j%2===0?.0035:0);
          v[1]=mix(coeur,q,t)[1]+(1-t)*relief-crack(a,t)*(1-t*t*t*t)+.002*Math.sin(a*9+t*19+p2)*Math.sin(Math.PI*t);
          cuts.push(t===1?q:v);}}
      cuts.push([coeur[0],coeur[1]-.019,coeur[2]]);const cidx=cuts.length-1;
      for(let i=0;i<n;i++)cf.push([cidx,next(i),i,'bois']);
      for(let j=0;j<bands.length-1;j++)for(let i=0;i<n;i++){
        const a=j*n+i,b=j*n+next(i),c=b+n,d=a+n;
        const t=bands[j],a0=angles[i],a1=angles[next(i)];
        const profond=crack(a0,t)>.025&&crack(a1,t)>.010||crack(a1,t)>.025&&crack(a0,t)>.010;
        const k=(profond||(loin&&j<bands.length-2&&(Math.abs(dist(a0,phase))<.03||Math.abs(dist(a1,phase))<.03)))?'fente':j===bands.length-2?'liber':loin?(j%2===0?'cernes':'aubier'):(j%2===1?'cernes':j>8?'aubier':'bois');
        cf.push([a,b,c,k],[a,c,d,k]);}
      mesh(cuts,cf);
      // Ecailles soulevées : solides minces à l'extérieur des flancs. Pas de
      // motifs copiés, chaque lambeau a son propre profil longitudinal.
      const rp=rng(s^0x9e3779b1);for(let i=0;i<(loin?3:12);i++){
        const a=phase+i*2.399963+(rp()-.5)*.6,w=.035+.07*rp();
        const t=.08+.59*rp(), h=Math.min(.97,t+.14+.20*rp());
        const pts=[];for(let j=0;j<2;j++)for(const [da,tt] of [[-w,t],[w*.82,t+.024],[w*.58,h],[-w*.57,h-.045]]){
          const q=surface(a+da,tt),e=j?(.005+.013*(tt-t)/(h-t)):.001;
          pts.push(add(q,[e*Math.cos(a+da),0,e*Math.sin(a+da)]));}
        const fs=[[0,1,2,'liber'],[0,2,3,'liber'],[4,6,5,'ecailles'],[4,7,6,'ecailles']];
        for(let j=0;j<4;j++){const k=(j+1)%4;fs.push([j,j+4,k+4,'ecorce'],[j,k+4,k,'ecorce']);}
        mesh(pts,fs);
      }
      // Mousse en nappes aplaties irrégulières, croissant humide à la base
      // et îlots sur l'aubier, avec relief plutôt que sphères de feuillage.
      const rm=rng(s^0x85ebca6b);function coussin(c,u,v,w,rx,rz,h,m,k){
        const pp=[add(c,mul(w,h)),add(c,mul(w,-h*.35))],ff=[];
        for(let j=0;j<m;j++){const a=j*TAU/m, rr=.65+.35*rm();pp.push(add(c,add(mul(u,rx*Math.cos(a)*rr),mul(v,rz*Math.sin(a)*rr))));}
        for(let j=0;j<m;j++){const a=2+j,b=2+(j+1)%m;ff.push([0,a,b,k],[1,b,a,k]);}mesh(pp,ff);
      }
      // Petites esquilles disjointes, fil du bois visible sous l'écorce rompue.
      if(!loin)for(let i=0;i<8;i++){
        const a=phase+i*2.399963+(rp()-.5)*.8,t=.21+.57*rp(),da=.016+.019*rp(),dt=.035+.071*rp();
        const lift=(aa,tt,e)=>add(surface(aa,tt),[e*Math.cos(aa),0,e*Math.sin(aa)]);
        const pp=[lift(a,t,.012),lift(a,t,-.001),lift(a-da,t-.5*dt,.001),lift(a+.5*da,t-dt,.002),lift(a+da,t+.4*dt,.002),lift(a-.45*da,t+dt,.003)];
        const ff=[];for(let j=0;j<4;j++){const b=2+j,c=2+(j+1)%4;ff.push([0,c,b,'liber'],[1,b,c,'liber']);}mesh(pp,ff);
      }
      const humide=p2;for(let i=0;i<(loin?13:43);i++){
        const a=humide+(rm()-.5)*3.55, t=.025+.25*Math.pow(rm(),1.7);
        const rx=.09+.16*rm(),rz=Math.min(.065+.083*rm(),t*.88), h=.004+.009*rm();
        const k=i%5===0?'mousseClaire':i%4===0?'mousseOmbre':'mousse';
        const proj=(aa,tt,e)=>add(surface(aa,tt),[e*Math.cos(aa),0,e*Math.sin(aa)]);
        const m=loin?3:6, pp=[proj(a,t,h),proj(a,t,-.0015)],ff=[];
        for(let j=0;j<m;j++){const az=j*TAU/m, rr=.65+.35*rm();
          pp.push(proj(a-rx*Math.cos(az)*rr,t+rz*Math.sin(az)*rr,.001+.0025*rm()));}
        for(let j=0;j<m;j++){const b=2+j,c=2+(j+1)%m;ff.push([0,b,c,k],[1,c,b,k]);}
        mesh(pp,ff);
      }
      for(let i=0;i<(loin?4:11);i++){
        const a=humide+(rm()-.5)*2.1,t=.79+.13*rm();const [idx,u]=cellule(a);
        let j=0;while(j<bands.length-2&&t>bands[j+1])j++;
        const v=clamp((t-bands[j])/(bands[j+1]-bands[j]),0,1), A=cuts[j*n+idx],B=cuts[j*n+next(idx)],C=cuts[(j+1)*n+next(idx)],D=cuts[(j+1)*n+idx];
        const q=u>v?add(A,add(mul(sub(B,A),u),mul(sub(C,B),v))):add(A,add(mul(sub(D,A),v),mul(sub(C,D),u)));
        q[1]+=.003; coussin(q,[1,0,0],[0,0,-1],[0,1,0],.017+.018*rm(),.013+.018*rm(),.006+.008*rm(),loin?3:6,i%3===0?'mousseClaire':'mousse');}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
