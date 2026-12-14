(function(B){'use strict';B.poste=B.poste||{};
  // Baquet vide de compétition, x avant, y haut, z droite. Six sangles
  // indépendantes, deux passages débouchants et boucle centrale rotative.
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const tau=Math.PI*2;
  const palette={coque:[7.125,[.023,.026,.030]],tissu:[29.125,[.058,.061,.064]],
    bourrelets:[29.125,[.036,.039,.042]],sangles:[29.125,[.33,.025,.018]],
    lisere:[29.125,[.18,.012,.009]],fil:[29.125,[.52,.24,.17]],
    passe:[7.375,[.018,.021,.023]],acier:[1.125,[.32,.34,.36]],
    boucle:[7.375,[.045,.047,.049]],levier:[17,[.48,.055,.025]],rails:[7,[.026,.028,.030]]};
  // Normales par sommet et groupe de lissage ; les plis des flancs restent nets.
  function mesh(p,V,F){
    const ns=new Map(), fs=[];
    for(const [a,b,c,g=0] of F){
      const n=unit(cross(sub(V[b],V[a]),sub(V[c],V[a]))), ids=[a,b,c];
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(V[ids[(j+1)%3]],V[i]),v=sub(V[ids[(j+2)%3]],V[i]);
        const k=i+':'+g,w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        ns.set(k,add(ns.get(k)||[0,0,0],mul(n,w)));
      }
      fs.push([ids,g,n]);
    }
    for(const [ids,g,n] of fs){
      const normals=ids.map(i=>{const a=unit(ns.get(i+':'+g));return dot(a,n)>1e-8?a:n;});
      p.tri.push([...ids.map(i=>V[i]),...normals]);
    }
  }
  // Profil de la coque : x,y, demi-largeur, hauteur des ailes latérales.
  const profil=[[.43,.14,.21,.03],[.40,.12,.25,.065],[.30,.105,.27,.11],
    [.16,.09,.275,.145],[.01,.10,.26,.17],[-.10,.14,.245,.15],[-.165,.23,.235,.15],
    [-.19,.36,.24,.19],[-.225,.49,.25,.19],[-.26,.62,.27,.16],[-.29,.74,.285,.12],
    [-.31,.79,.27,.09],[-.325,.85,.23,.07],[-.35,.96,.20,.035],[-.36,1,.16,.015],[-.362,1.015,.12,0]];
  function profilA(i){return mix(profil[Math.floor(i)],profil[Math.ceil(i)],i%1);}
  function normal(i){const a=profilA(Math.max(0,i-1)),b=profilA(Math.min(15,i+1));return unit([b[1]-a[1],a[0]-b[0],0]);}
  function surface(i,z,haut=0){const [x,y,w,h]=profilA(i),q=Math.abs(z),n=normal(i);
    const aile=h*Math.pow(q,3)*(1.26-.26*q);return add([x,y,w*z],mul(n,aile+haut));}
  // Surface épaisse fermée, même pour les deux ouvertures de passage.
  function panneau(p,rows,cols,point,epaisseur,trou){
    const V=[],F=[],edges=new Map(),stride=cols.length,nb=rows.length*stride;
    for(const i of rows)for(const z of cols)V.push(point(i,z));
    for(let i=0;i<rows.length;i++)for(let j=0;j<stride;j++)V.push(add(V[i*stride+j],mul(normal(rows[i]),-epaisseur)));
    function face(a,b,c){F.push([a,b,c,0],[a+nb,c+nb,b+nb,1]);
      for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=Math.min(u,v)+':'+Math.max(u,v);if(edges.has(k))edges.delete(k);else edges.set(k,[u,v]);}}
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<stride-1;j++){
      if(trou&&trou(rows[i],rows[i+1],cols[j],cols[j+1]))continue;
      const a=i*stride+j,b=a+stride,c=b+1,d=a+1;face(a,b,c);face(a,c,d);
    }
    let g=2;for(const [a,b] of edges.values()){F.push([b,a,a+nb,g],[b,a+nb,b+nb,g]);g++;}
    mesh(p,V,F);
  }
  // Tube à section elliptique ou ruban à coins adoucis, avec bouchons.
  // La normale de pose varie avec la tangente, pour éviter de tordre la sangle.
  function tube(p,pts,w,h,n,ref,rect=false){
    const V=[],F=[],N=pts.length;
    for(let i=0;i<N;i++){
      const a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,N-1)],t=unit(sub(b,a));
      const r=typeof ref==='function'?ref(i,pts[i]):ref;
      const side=cross(r,t),u=unit(Math.hypot(...side)>1e-8?side:cross([0,0,1],t)),v=cross(t,u);
      for(let j=0;j<n;j++){
        const q=tau*(j+.5)/n;let c=Math.cos(q),s=Math.sin(q);
        if(rect){c=Math.sign(c)*Math.pow(Math.abs(c),.20);s=Math.sign(s)*Math.pow(Math.abs(s),.20);}
        V.push(add(pts[i],add(mul(u,c*w),mul(v,s*h))));
      }
    }
    for(let i=0;i<N-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;F.push([a,b,c],[a,c,d]);}
    for(let j=1;j<n-1;j++)F.push([0,j+1,j,1],[(N-1)*n,(N-1)*n+j,(N-1)*n+j+1,2]);
    mesh(p,V,F);
  }
  function boite(p,c,d){
    const V=[];for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])V.push(add(c,[x*d[0]/2,y*d[1]/2,z*d[2]/2]));
    const Q=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
    mesh(p,V,Q.flatMap(([a,b,c,d],g)=>[[a,b,c,g],[a,c,d,g]]));
  }
  // L'axe de la boucle est vertical, axe d'une came à libération centrale.
  function rond(p,c,r,h,n){tube(p,[add(c,[0,-h/2,0]),add(c,[0,h/2,0])],r,r,n,[1,0,0]);}
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  B.poste.ceinture={placement:{recul:[.6,1.2],pas:1.2,souplesse:0,rayon:.62,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const pieces=[],m={};const P=k=>m[k]||(pieces.push(m[k]={nom:'poste-ceinture-'+k,tri:[],mat:palette[k][0],couleur:palette[k][1].slice(),groupe:'ceinture'}),m[k]);
      const g=seed(o.graine),decal=((Math.imul(g^g>>>16,0x45d9f3b)>>>0)/4294967296-.5)*.012;
      const rows=loin?[0,2,4,6,8,10,11,13,15]:[0,1,2,2.5,3,3.5,4,5,6,7,8,9,10,11,12,13,14,15];
      const cols=loin?[-1,-.63,-.30,0,.30,.63,1]:[-1,-.90,-.78,-.63,-.30,-.14,0,.14,.30,.63,.78,.90,1];
      const ouverture=(a,b,c,d)=>{
        const sym=(l,r)=>(c===-r&&d===-l)||(c===l&&d===r);
        return (a===10&&b===11&&sym(.30,.63))||(!loin&&((a===3&&b===3.5&&sym(.78,.90))||(a===2&&b===2.5&&sym(.14,.30))));
      };
      panneau(P('coque'),rows,cols,(i,z)=>surface(i,z),.018,ouverture);
      for(const s of [-1,1]){
        boite(P('rails'),[.03,.026,s*.18],[.60,.052,.044]);
        for(const i of [2,5]){const a=surface(i,s*.18/profil[i][2],-.015),h=a[1]-.035;
          boite(P('rails'),[a[0],.035+h/2,a[2]],[.038,h,.042]);}
      }
      if(!loin){
        // Coussin d'assise, dossier lombaire et appui-tête séparés.
        for(const [rr,w] of [[[1,2,2.5,3,3.5,4,5],.64],[[6,7,8,9,10],.59],[[12,13,14,15],.72]]){
          const cc=[-w,-w*.82,-.30,-.14,0,.14,.30,w*.82,w];
          panneau(P('tissu'),rr,cc,(i,z)=>{
            const bord=i===rr[0]||i===rr[rr.length-1],q=z/w,zz=z*(bord?.83:1);
            return surface(i,zz,.005+.036*Math.pow(1-q*q,.7)*(bord?.35:1));},.011,ouverture);
        }
        // Joues latérales, matelassage arrondi et passage de ceinture latéral.
        for(const s of [-1,1]){
          const rr=[1,2,2.5,3,3.5,4,5,6,7,8,9,10,11,12];
          const cc=[.64,.72,.78,.90,.96].map(v=>v*s).sort((a,b)=>a-b);
          panneau(P('bourrelets'),rr,cc,(i,z)=>{
            const q=(Math.abs(z)-.80)/.16;
            return surface(i,z,.006+.029*Math.max(0,1-q*q)*(i===1||i===12?.45:1));},.013,ouverture);
        }
        // Passepoils de l'assise et du dossier, sans masquer les passages.
        for(const s of [-1,1])for(const [rr,w] of [[[1,2,2.5,3,3.5,4,5],.64],[[6,7,8,9,10],.59]]){
          const pp=rr.map((i,j)=>surface(i,s*w*.965*(j===0||j===rr.length-1?.83:1),.012));
          tube(P('passe'),pp,.0026,.0026,4,(i,p)=>unit([Math.max(.15,p[1]),Math.max(.18,1-p[1]),0]));
        }
      }else{
        for(const rr of [[1,3,5],[6,8,10]])panneau(P('tissu'),rr,[-.54,.54],(i,z)=>surface(i,z,.028),.012);
      }
      // Les centres des sangles sont posés sur la coque et les coussins.
      const buckle=[.085,.160,decal],paths=[];
      for(const s of [-1,1]){
        function passage(a,b,l,r,haut){
          const corners=[surface(a,s*l,haut),surface(a,s*r,haut),surface(b,s*r,haut),surface(b,s*l,haut)];
          const c=mul(corners.reduce(add,[0,0,0]),.25),n=normal((a+b)/2);
          if(!loin)for(let j=0;j<4;j++)tube(P('passe'),[corners[j],corners[(j+1)%4]],.0045,.0045,6,j%2?[0,0,1]:[0,1,0]);
          return [add(c,mul(n,-haut-.035)),add(c,mul(n,.013))];
        }
        const shoulder=[...passage(10,11,.30,.63,.003),
          surface(9,s*.45,.043),surface(7,s*.36,.043),
          surface(5,s*.23,.043),add(buckle,[-.027,.007,s*.035])];
        const lap=[...passage(3,3.5,.78,.90,.027),surface(4,s*.63,.049),add(buckle,[-.005,.002,s*.044])];
        const crotch=[...passage(2,2.5,.14,.30,.030),[.20,.146,s*.057],add(buckle,[.037,-.004,s*.023])];
        paths.push({pts:shoulder,w:.027,kind:'epaule'},{pts:lap,w:.026,kind:'bassin'},{pts:crotch,w:.020,kind:'entrejambe'});
      }
      for(const {pts,w,kind} of paths){
        const ref=(i,p)=>kind==='epaule'?unit([Math.min(1,Math.max(.15,p[1]*2)),Math.max(.18,1-p[1]*1.3),0]):[0,1,0];
        const signe=pts[1][2]<0?-1:1;
        const pp=loin?(kind==='epaule'?[pts[0],add(pts[1],[.030,0,0]),surface(8,signe*.42,.068),surface(6,signe*.29,.064),pts[5]]:[pts[1],pts[2],pts[3]]):pts;
        tube(P('sangles'),pp,w,.003,loin?4:8,ref,true);
        if(loin)continue;
        const last=pts.length-1,fin=pts[last],debut=mix(pts[last-1],fin,.82),nf=ref(last,fin);
        tube(P('acier'),[add(debut,mul(nf,.005)),add(fin,mul(nf,.005))],.016,.002,4,nf,true);
        // Bords tissés, points de couture courts et bride de réglage métallique.
        const off=(i,s)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],u=unit(cross(ref(i,pts[i]),unit(sub(b,a))));return add(add(pts[i],mul(u,s*(w-.004))),mul(ref(i,pts[i]),.004));};
        for(const s of [-1,1]){
          tube(P('lisere'),pts.map((_,i)=>off(i,s)).slice(1),.0016,.0012,4,ref);
          for(let i=1;i<pts.length-1;i++){
            const a=off(i,s),b=off(i+1,s),l=Math.hypot(...sub(b,a));
            for(let k=0;k<Math.min(10,Math.floor(l/.024));k++){
              const t=(k+.25)*.024/l;
              tube(P('fil'),[mix(a,b,t),mix(a,b,Math.min(.99,t+.007/l))],.00065,.00065,3,ref);
            }
          }
        }
        const i=kind==='epaule'?3:2,a=pts[i],t=unit(sub(pts[i+1],pts[i-1])),n=ref(i,a),u=unit(cross(n,t));
        const centre=add(a,mul(n,.008));
        for(const k of [-1,1]){
          const c=add(centre,mul(t,k*.018));tube(P('acier'),[add(c,mul(u,-w*1.14)),add(c,mul(u,w*1.14))],.0035,.0035,6,n);
          const e=add(centre,mul(u,k*w*1.14));tube(P('acier'),[add(e,mul(t,-.018)),add(e,mul(t,.018))],.0035,.0035,6,n);
        }
        const c=add(centre,mul(t,.002));tube(P('acier'),[add(c,mul(u,-w)),add(c,mul(u,w))],.003,.003,6,n);
      }
      rond(P('boucle'),buckle,.053,.024,loin?8:24);
      rond(P('acier'),add(buckle,[0,.014,0]),.043,.005,loin?8:24);
      rond(P('levier'),add(buckle,[0,.020,0]),.026,.008,loin?5:20);
      if(!loin)boite(P('levier'),add(buckle,[.020,.025,0]),[.056,.009,.023]);
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
