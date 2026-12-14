(function(B){'use strict';B.poste=B.poste||{};
  const NOM='feuillu-miniature-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 514;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={
    printemps:[[.033,.067,.012],[.064,.125,.019],[.155,.245,.037],[.235,.32,.052]],
    ete:[[.022,.031,.007],[.041,.068,.011],[.087,.133,.022],[.145,.19,.034]],
    automne:[[.022,.031,.007],[.064,.066,.012],[.150,.096,.016],[.34,.182,.027]],
    hiver:[[.034,.025,.014],[.060,.040,.021],[.110,.060,.024],[.16,.09,.027]]
  };
  function repere(w){const u=unit(cross(Math.abs(w[1])>.92?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Deux pôles et des anneaux : topologie fermée, sans doublons ni coutures.
  function faces(n,k){const f=[];for(let j=0;j<n;j++){
    const q=(j+1)%n;f.push([0,1+j,1+q]);
    for(let i=0;i<k-1;i++){const a=1+i*n+j,b=1+i*n+q;f.push([a,a+n,b],[b,a+n,b+n]);}
    f.push([1+k*n,1+(k-1)*n+q,1+(k-1)*n+j]);
  }return f;}
  B.poste[NOM]={placement:{recul:[.55,5],pas:1.05,souplesse:.20,rayon:.48,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne', nu=saison==='hiver';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const r=rng(s), phase=r()*TAU, c=Math.cos(phase), d=Math.sin(phase);
    const orient=p=>[p[0]*c-p[2]*d,p[1],p[0]*d+p[2]*c];
    const groupes=[], table=Object.create(null), volumes=[];
    function piece(n,mat,couleur){if(!table[n]){table[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};groupes.push(table[n]);}return table[n];}
    const bois=piece('tronc',26,[.050,.036,.026]);
    const ec=piece('ramures',26,[.037,.028,.019]);
    const teinte=i=>piece(['olive','ocre','or-ombre','or-clair'][i],27,palettes[saison][i]);
    function volume(p,pts,n,k){volumes.push({p,pts:pts.map(orient),f:faces(n,k)});}
    function tube(p,centres,rayons,n,a,vertical=false){
      const debut=centres[0],fin=centres[centres.length-1],w=unit(sub(fin,debut));
      const [u,v]=vertical?[[1,0,0],[0,0,-1]]:repere(w);
      const pts=[debut];
      for(let k=0;k<centres.length;k++)for(let j=0;j<n;j++){
        const t=a+j*TAU/n, rr=rayons[k]*(1+.085*Math.cos(3*t+a));
        pts.push(add(centres[k],add(mul(u,rr*Math.cos(t)),mul(v,rr*Math.sin(t)))));
      }pts.push(fin);volume(p,pts,n,centres.length);
    }
    function bouquet(p,centre,rad,w,n,k,a,jitter){
      w=unit(w);const [u,v]=repere(w), pts=[add(centre,mul(w,-rad[1]))];
      for(let i=0;i<k;i++){
        const lat=-Math.PI/2+(i+1)*Math.PI/(k+1), h=Math.sin(lat), rr=Math.cos(lat);
        for(let j=0;j<n;j++){
          const t=a+(j+.12*(i%2))*TAU/n, q=1+jitter*(2*r()-1);
          pts.push(add(centre,add(mul(w,rad[1]*h),add(mul(u,rad[0]*rr*q*Math.cos(t)),mul(v,rad[2]*rr*q*Math.sin(t))))));
        }
      }pts.push(add(centre,mul(w,rad[1])));volume(p,pts,n,k);
    }
    const tige=[[0,0,0],[.008,.095,-.004],[.012,.29,.012],[.035,.52,.008],[.018,.81,-.042]];
    const sommet=[.015,.885,-.066];
    const coeurs=[[-.163,.58,.022],[.164,.674,.075],[-.018,.805,-.083]];
    const tailles=[[.182,.169,.151],[.175,.166,.151],[.154,.159,.149]];
    for(let i=0;i<3;i++){coeurs[i][0]+=(r()-.5)*.045;coeurs[i][2]+=(r()-.5)*.045;coeurs[i][1]+=(r()-.5)*.022;}
    const centres=loin?[tige[0],tige[2],tige[4]]:[tige[0],tige[1],tige[2],tige[3],tige[4]];
    tube(bois,centres,loin?[.033,.020,.008]:[.037,.026,.021,.015,.007],loin?4:6,.25,true);
    for(let i=0;i<3;i++){
      const centre=coeurs[i], base=i===2?tige[3]:[.024,.39+i*.06,.006];
      const bout=add(centre,[0,.025,0]), milieu=add(mul(base,.47),mul(bout,.53));milieu[1]-=.025;
      if(loin){const w=unit(sub(bout,base)),[u,v]=repere(w),ring=add(base,mul(sub(bout,base),.22));const p=[base];for(let j=0;j<3;j++){const a=j*TAU/3+i;p.push(add(ring,add(mul(u,.014*Math.cos(a)),mul(v,.014*Math.sin(a)))));}p.push(bout);volume(ec,p,3,1);}
      else tube(ec,[base,milieu,bout],[.015,.009,.0035],3,.23+i);
    }
    if(!loin)for(let i=0;i<3;i++){
      const t=i*TAU/3+.3, a=[.062*Math.cos(t),0,.062*Math.sin(t)], b=[0,.081,0];
      // Contreforts courts, posés au sol, sans socle.
      tube(bois,[a,b],[.008,.012],3,t,true);
    }
    if(nu){
      tube(ec,loin?[tige[4],[.023,.99,-.085]]:[tige[4],sommet,[.023,.99,-.085]],loin?[.007,.0015]:[.007,.004,.0015],loin?3:4,.19);
      for(let i=0;i<3;i++)for(let j=0;j<(loin?2:6);j++){
        const a=j*2.399963+i*1.7, h=.03+.12*r(), q=coeurs[i], attache=i===2?tige[3]:[.024,.39+i*.06,.006];
        const base=add(mul(attache,.23+.08*(j%3)),mul(add(q,[0,.025,0]),.77-.08*(j%3)));
        const fin=add(q,[.15*Math.cos(a),h,.14*Math.sin(a)]), mid=add(mul(base,.4),mul(fin,.6));
        tube(ec,loin?[base,fin]:[base,mid,fin],loin?[.005,.0015]:[.006,.0035,.0013],3,a);
      }
    }else{
      for(let i=0;i<3;i++){
        const q=coeurs[i],rad=tailles[i], axe=unit([.12*(i-1),1,-.12]);
        bouquet(teinte(loin?(i===2?2:i===1?1:0):i===2?1:0),q,rad,axe,loin?6:7,3,i*.71,.20);
        if(loin)continue;
        for(let j=0;j<19;j++){
          // Bouquets en spirale : les petits terminaux cassent le contour des trois masses.
          const fin=j>=13, a=j*2.399963+i*1.27+.36*(r()-.5), h=-.79+1.75*((j+.5)/19);
          const rr=Math.sqrt(1-h*h), dir=[rr*Math.cos(a),h,rr*Math.sin(a)];
          const pos=add(q,[dir[0]*rad[0]*.91,dir[1]*rad[1]*(fin?.94:.91),dir[2]*rad[2]*.91]);
          const taille=(fin?.027:.048)+.026*r(), tir=r(), k=h>.22&&tir>.55?3:h>-.34&&tir>.24?2:tir>.35?1:0;
          bouquet(teinte(k),pos,[taille*1.20,taille*(.60+.40*r()),taille*.92],dir,fin?4:6,1,a,.22);
        }
      }
    }
    // Même hauteur nominale à toutes saisons et LOD, flexion avant les normales.
    let haut=0;for(const m of volumes)for(const p of m.pts)haut=Math.max(haut,p[1]);
    for(const m of volumes){
      const pts=m.pts.map(p=>{const y=p[1]/haut;return [p[0]/haut+.033*vent*y*y,y,p[2]/haut+.013*vent*y*y];});
      const f=m.f;let v=0;for(const [a,b,c] of f)v+=dot(pts[a],cross(pts[b],pts[c]));
      if(v<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
      const normals=pts.map(()=>[0,0,0]);
      for(const t of f){const n=unit(cross(sub(pts[t[1]],pts[t[0]]),sub(pts[t[2]],pts[t[0]])));
        for(let j=0;j<3;j++){const a=t[j],u=sub(pts[t[(j+1)%3]],pts[a]),w=sub(pts[t[(j+2)%3]],pts[a]);
          normals[a]=add(normals[a],mul(n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}
      }
      const ns=normals.map(unit);
      for(const [a,b,c] of f){const n=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));
        // Un pli local très aigu conserve une normale du bon côté de la face.
        const l=i=>dot(n,ns[i])>1e-5?ns[i]:unit(add(ns[i],mul(n,.05-dot(n,ns[i]))));
        m.p.tri.push([pts[a],pts[b],pts[c],l(a),l(b),l(c)]);
      }
    }
    return groupes;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
