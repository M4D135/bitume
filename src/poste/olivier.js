(function(B){'use strict';B.poste=B.poste||{};
  const T=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=(a,r,y=0)=>[r*Math.cos(a),y,r*Math.sin(a)];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function seed(g){if(Number.isFinite(g))return g>>>0;if(typeof g!=='string')return 84;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(d){const w=unit(d),u=unit(cross(Math.abs(w[1])>.94?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Faces orientees explicitement ; signe du volume comme garde-fou. Normales
  // moyennes sur les sommets de chaque primitive, pli conserve si necessaire.
  function mesh(p,f,emit){let vol=0;const o=p[0];
    for(const [a,b,c] of f)vol+=dot(sub(p[a],o),cross(sub(p[b],o),sub(p[c],o)));
    const n=p.map(()=>[0,0,0]), faces=[];
    for(const [i,j,k,mat] of f){const ids=vol<0?[i,k,j]:[i,j,k];const [a,b,c]=ids.map(i=>p[i]);
      const v=unit(cross(sub(b,a),sub(c,a)));faces.push([ids,v,mat]);
      for(let q=0;q<3;q++){const a=p[ids[q]],u=sub(p[ids[(q+1)%3]],a),w=sub(p[ids[(q+2)%3]],a);
        n[ids[q]]=add(n[ids[q]],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}}
    const smooth=n.map(v=>Math.hypot(...v)>1e-10?unit(v):[0,1,0]);
    for(const [ids,v,mat] of faces)emit(mat).tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(smooth[i],v)>.015?smooth[i]:v)]);
  }
  function tube(path,radii,sides,phase,mat,emit,rough=.08){const p=[],f=[];
    for(let i=0;i<path.length;i++){const d=sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]),[u,v]=frame(d);
      for(let j=0;j<sides;j++){const a=j*T/sides+phase,rr=radii[i]*(1+rough*Math.sin(j*2.7+i*.8));
        const q=add(path[i],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));q[1]=Math.max(0,q[1]);p.push(q);}}
    const last=(path.length-1)*sides;
    for(let i=0;i<path.length-1;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=b+sides,d=a+sides;f.push([a,b,c,mat],[a,c,d,mat]);}
    // Triangulation en eventail sans sommet central aplati au sol.
    for(let j=1;j<sides-1;j++)f.push([0,j+1,j,mat],[last,last+j,last+j+1,mat]);
    mesh(p,f,emit);
  }
  // Lame lanceolee, nervure bombee : quatre faces vertes et quatre argentees.
  function leaf(c,d,len,width,roll,top,emit){const w=unit(d),[u,v]=frame(w),side=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),up=unit(cross(w,side));
    const p=[add(c,mul(w,-len*.52)),add(c,mul(side,width)),add(c,mul(w,len*.48)),add(c,mul(side,-width)),add(c,mul(up,width*.25)),add(c,mul(up,-width*.14))];
    // La face la plus haute est verte, sauf torsion naturelle autour du rameau.
    const haut=up[1]>=0?top:'argent',bas=up[1]>=0?'argent':top,f=[];
    for(let i=0;i<4;i++){const j=(i+1)%4;f.push([4,i,j,haut],[5,j,i,bas]);}mesh(p,f,emit);
  }
  function olive(c,a,b,mat,emit){const p=[add(c,[0,b,0]),add(c,[0,-b,0])],f=[];
    for(let i=0;i<5;i++)p.push(add(c,radial(i*T/5,a)));
    for(let i=0;i<5;i++){const j=2+i,k=2+(i+1)%5;f.push([0,k,j,mat],[1,j,k,mat]);}mesh(p,f,emit);
  }
  B.poste['olivier']={placement:{recul:[3,9],pas:8,souplesse:.25,rayon:4.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===2?2:o.niveau===1?1:0;
    const season=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const rand=(a,b=0)=>rng(g^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
    const r=rand(1),az=r()*T,teinte=season==='printemps'?[.105,.161,.071]:season==='ete'?[.073,.115,.049]:season==='hiver'?[.105,.124,.082]:[.093,.131,.057];
    const pal={'tronc-ecorce':[26,[.125,.105,.079]],'tronc-creux':[26,[.026,.022,.017]],'tronc-cretes':[26,[.205,.186,.148]],rameaux:[26,[.105,.095,.063]],
      feuille0:[27,mul(teinte,.76)],feuille1:[27,teinte],feuille2:[27,mul(teinte,1.30)],argent:[27,[.255,.292,.235]],
      fruit:[27,season==='ete'?[.135,.196,.035]:[.048,.025,.052]],fleur:[27,[.68,.64,.41]]};
    const pieces=[],by=Object.create(null),emit=k=>{if(!by[k]){const [mat,couleur]=pal[k];by[k]={nom:'poste-olivier-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'olivier'};pieces.push(by[k]);}return by[k];};
    // Tronc en C : paroi volumique creuse, ouverture traversant les anneaux,
    // levees de fibres helicoidales et interieur sombre, aucun disque noir.
    const ns=[28,14,7][lod],nr=[9,5,3][lod],p=[],f=[];
    function centre(t){return radial(az+t*2.35,.17*Math.sin(t*2.1),2.15*t);}
    function angle(t,j){return az+.38*Math.sin(t*4)+.48+t*.78+j*(T-1.10-.22*Math.sin(t*3))/ns;}
    function rayon(t,a){return (.53-.30*t+.24*Math.exp(-t*9))*(1+.18*Math.cos(5*a+4*t)+.095*Math.sin(9*a-3*t));}
    function point(t,j,inner){const a=angle(t,j),rr=rayon(t,a)*(inner?.58+.06*Math.sin(3*a):1);return add(centre(t),radial(a,rr));}
    const n=ns+1,half=nr*n;
    for(const inside of [false,true])for(let i=0;i<nr;i++)for(let j=0;j<=ns;j++)p.push(point(i/(nr-1),j,inside));
    const quad=(a,b,c,d,k)=>f.push([a,b,c,k],[a,c,d,k]);
    for(let i=0;i<nr-1;i++)for(let j=0;j<ns;j++){const a=i*n+j,b=a+1,c=b+n,d=a+n;
      quad(a,d,c,b,'tronc-ecorce');quad(a+half,b+half,c+half,d+half,'tronc-creux');}
    for(let i=0;i<nr-1;i++){const a=i*n,b=a+n,c=a+ns,d=c+n;
      quad(a,a+half,b+half,b,'tronc-cretes');quad(c,d,d+half,c+half,'tronc-cretes');}
    for(let j=0;j<ns;j++){const a=j,b=j+1,c=(nr-1)*n+j,d=c+1;
      quad(a,b,b+half,a+half,'tronc-ecorce');quad(c,c+half,d+half,d,'tronc-cretes');}
    mesh(p,f,emit);
    // Contreforts exposes et cordons de bois torsades suivant les nervures.
    if(lod<2){for(let i=0;i<(lod===0?7:4);i++){const a=az+(i+.5)*T/7,base=radial(a,.98,.11),mid=radial(a+.12,.63,.24),fin=add(centre(.48),radial(a+.30,.34));
      tube([base,mid,fin],[.11,.16,.12],lod===0?7:5,a,'tronc-ecorce',emit);}}
    if(lod===0)for(let j=2;j<ns;j+=3){const path=[];for(let k=0;k<8;k++){const t=.07+k*.118;path.push(point(t,j,false));}
      tube(path,path.map((_,k)=>.023+.015*(1-k/8)),5,j,'tronc-cretes',emit,.20);}
    // Six charpentieres ; couronne en parasol discontinue, sans sphere opaque.
    for(let i=0;i<6;i++){
      const q=rand(2,i),a=az+i*T/6+.58*(q()-.5),h=.98+.82*q(),reach=1.10+.73*q();
      const start=add(centre(h/2.15),radial(a,.29)),elbow=radial(a+.37,.83,h+.55),end=radial(a-.22,reach,2.42+.86*q());
      const thick=.15+.085*q();tube(lod===2?[start,end]:lod===1?[start,elbow,end]:[start,mix(start,elbow,.53),elbow,add(mix(elbow,end,.53),radial(a+.9,.09)),end],lod===2?[thick,.075]:lod===1?[thick,thick*.69,.076]:[thick,thick*.83,thick*.69,thick*.51,.054], [9,6,4][lod],a,'rameaux',emit,.14);
      const m=[7,4,3][lod];
      for(let j=0;j<m;j++){
        const z=rand(20+i,j),t=.30+.68*j/(m-1),anchor=mix(elbow,end,t),b=a+(j===0?2.36:(j%2?1:-1)*(.46+.95*z()));
        const length=.52+.67*z(),rise=.47+.85*z()+(j===0?.80:0);
        const tip=add(anchor,radial(b,length,rise));tip[1]=Math.min(4.53,tip[1]);
        const middle=add(mix(anchor,tip,.49),radial(b+.65,.12,.04));
        if(lod<2)tube(lod===0?[anchor,middle,tip]:[anchor,tip],lod===0?[.057,.032,.009]:[.047,.009],lod===0?5:4,b,'rameaux',emit);
        const kmax=[3,2,1][lod],leaves=[8,5,2][lod];
        for(let k=0;k<kmax;k++){
          const v=rand(100+i*9+j,k),ang=b+(k-1)*1.12+.55*(v()-.5),begin=mix(middle,tip,.33+k*.27);
          const finish=add(begin,radial(ang,.39+.32*v(),.16+.28*v()));finish[1]=Math.min(4.86,finish[1]);
          if(lod===0)tube([begin,finish],[.011,.003],3,ang,'rameaux',emit);
          for(let l=0;l<leaves;l++){
            const u=(l+.7)/leaves,side=ang+(l%2?1:-1)*(1.02+.55*v()),dir=radial(side,.82,.16+.45*v());
            const scale=[1,1.65,3.8][lod],len=(.22+.16*v())*scale,width=len*(.16+.035*v());
            const c=add(mix(begin,finish,u),mul(unit(dir),len*.51));c[0]+=.16*vent*(c[1]/5)**2;
            leaf(c,dir,len,width,(v()-.5)*1.65,'feuille'+((i+j+k+l)%3),emit);
          }
          if(lod===0&&k===1&&j%2===0&&season!=='hiver'){
            const c=add(mix(begin,finish,.57),[0,-.055,0]);
            if(season==='printemps'){for(let n=0;n<3;n++)olive(add(c,radial(n*T/3,.022)),.014,.016,'fleur',emit);}
            else {olive(c,.023,.039,'fruit',emit);olive(add(c,[.038,-.012,.025]),.020,.034,'fruit',emit);}
          }
        }
      }
    }
    // Mise a l'echelle verticale commune : ancrage y=0 et hauteur exacte 5 m.
    let ymax=0;for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)ymax=Math.max(ymax,t[i][1]);
    const s=5/ymax,seen=new Set(),norms=new Set();
    for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){
      const v=t[i],n=t[i+3];if(!seen.has(v)){seen.add(v);v[1]*=s;}if(!norms.has(n)){norms.add(n);const q=unit([n[0],n[1]/s,n[2]]);n.splice(0,3,...q);}}
    // Le redressement anisotrope peut rendre une normale de pli tangente.
    for(const p of pieces)for(const t of p.tri){const face=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let i=3;i<6;i++)if(dot(face,t[i])<=.005)t[i]=face.slice();}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
