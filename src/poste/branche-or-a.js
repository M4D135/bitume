(function(B){'use strict';B.poste=B.poste||{};
  // Érable en contre-jour (maquette 01, angle supérieur droit). Mètres, z vers la droite.
  const NOM='branche-or-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Les normales sont lissées par surface, sans mélanger les deux côtés du limbe.
  function mesh(p,V,F,split=0){const N=[V.map(()=>[0,0,0]),V.map(()=>[0,0,0])];
    const fn=F.map((f,i)=>{const a=V[f[0]],b=V[f[1]],c=V[f[2]],n=unit(cross(sub(b,a),sub(c,a))),k=split&&i>=split?1:0;
      for(let j=0;j<3;j++){const v=f[j],u=sub(V[f[(j+1)%3]],V[v]),w=sub(V[f[(j+2)%3]],V[v]);N[k][v]=add(N[k][v],mul(n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return n;});
    for(let i=0;i<F.length;i++){const f=F[i],k=split&&i>=split?1:0,n=fn[i];p.tri.push([...f.map(j=>V[j]),...f.map(j=>{const m=unit(N[k][j]);return dot(m,n)>.025?m:unit(add(n,mul(m,.25)));})]);}}
  // Tube effilé, section irrégulière et renflements aux embranchements.
  function tube(p,path,radii,sides,phase,detail){const V=[],F=[],n=path.length;
    for(let k=0;k<n;k++){const w=unit(sub(path[Math.min(k+1,n-1)],path[Math.max(0,k-1)]));
      const u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u);
      for(let j=0;j<sides;j++){const t=TAU*j/sides+phase,rr=radii[k]*(1+detail*(.12*Math.sin(3*t+k*.65)+.08*Math.cos(5*t-k*.4)));
        V.push(add(path[k],add(mul(u,rr*Math.cos(t)),mul(v,rr*Math.sin(t)))));}}
    for(let k=0;k<n-1;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides,c=b+sides,d=a+sides;F.push([a,b,c],[a,c,d]);}
    const a=V.push(path[0])-1,b=V.push(path[n-1])-1;for(let j=0;j<sides;j++){const q=(j+1)%sides,h=(n-1)*sides;F.push([a,q,j],[b,h+j,h+q]);}mesh(p,V,F);}
  function petiole(p,a,b,r){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u),V=[b];for(let j=0;j<3;j++){const t=TAU*j/3;V.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}mesh(p,V,[[1,3,2],[0,1,2],[0,2,3],[0,3,1]]);}
  // Cinq lobes, quatre sinus, petites dents secondaires. Ordre horaire en (u,v).
  const contour=[[0,0],[-.35,.065],[-.66,.25],[-.36,.29],[-.51,.44],[-.83,.62],[-.59,.66],[-.27,.55],[-.20,.83],[0,1.05],[.20,.83],[.27,.55],[.59,.66],[.83,.62],[.51,.44],[.36,.29],[.66,.25],[.35,.065]];
  const contourLod=[0,2,3,5,7,9,11,13,15,16].map(i=>contour[i]);
  function leaf(p,base,d,u,l,w,pli,r,loin){const shape=loin?contourLod:contour,n=shape.length,N=cross(u,d),V=[];
    // Le limbe se cambre suivant la nervure et se replie aux bords; sommet jamais coplanaire.
    const pos=(x,y)=>add(base,add(mul(u,x*w),add(mul(d,y*l),mul(N,l*(pli*y*y+.16*Math.abs(x)*Math.sin(Math.PI*y)+.045*x*y)))));
    for(const [x,y] of shape)V.push(pos(x*(.93+.14*r()),y===0?0:y*(.96+.08*r())));
    const th=l*.012,F=[];
    if(loin){const c=pos(0,.41);V.push(add(c,mul(N,th)),sub(c,mul(N,th)));for(let j=0;j<n;j++)F.push([n,(j+1)%n,j]);for(let j=0;j<n;j++)F.push([n+1,j,(j+1)%n]);mesh(p,V,F,n);return;}
    // Deux points de nervure par face, de la base au lobe central.
    const c=pos(0,.30),e=pos(0,.67);V.push(add(c,mul(N,th)),add(e,mul(N,th)),sub(c,mul(N,th)),sub(e,mul(N,th)));
    for(let k=0;k<2;k++){const a=n+2*k,b=a+1,face=(i,j,h)=>F.push(k?[i,h,j]:[i,j,h]);for(let j=0;j<n;j++)face(j>=7&&j<11?b:a,(j+1)%n,j);face(a,b,7);face(a,11,b);}
    mesh(p,V,F,n+2);
  }
  // Squelette asymétrique : branche à droite, fourches qui pendent vers la trouée.
  const AX=[[.06,.98,1.24],[.035,.91,.94],[-.04,.94,.64],[-.09,.83,.30],[-.06,.86,-.04],[.03,.78,-.36],[.10,.76,-.69],[.04,.68,-1.06]];
  // Point d'attache, destination (x, y, z), nombre de limbes.
  const GR=[[1,[.40,.72,1.05],7],[2,[-.34,1.16,.52],9],[3,[.30,.58,.35],6],[4,[-.38,.39,-.27],10],[5,[.36,1.01,-.74],6],[6,[-.21,.38,-.88],10],[7,[.04,.58,-1.19],8]];
  const PALETTES={automne:[[.022,.031,.007],[.150,.096,.016],[.30,.156,.025],[.62,.36,.06]],ete:[[.018,.034,.008],[.033,.067,.012],[.057,.115,.019],[.10,.18,.035]],printemps:[[.036,.066,.013],[.069,.12,.021],[.13,.205,.037],[.22,.30,.064]]};
  const placement=Object.freeze({recul:Object.freeze([1.5,4.2]),pas:3.1,souplesse:.52,rayon:1.55,raccord:0});
  function creer(options){const o=options&&typeof options==='object'?options:{},s=seed(o.graine),loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne',vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const pieces=[],by=new Map(),pal=PALETTES[saison]||PALETTES.automne;
    const piece=(nom,mat,couleur)=>{if(!by.has(nom)){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};by.set(nom,p);pieces.push(p);}return by.get(nom);};
    const bois=piece('bois',26,[.050,.036,.026]),ram=piece('rameaux',26,[.032,.023,.016]);
    const R=rng(s^0xabc123),axis=AX.map((p,i)=>add(p,[(R()-.5)*.045,(R()-.5)*.035,0]));
    const ray=[.055,.046,.054,.037,.031,.023,.014,.004];
    if(loin){tube(bois,axis,ray,4,.12,.6);}else{const path=[],rr=[];for(let i=0;i<axis.length;i++){path.push(axis[i]);rr.push(ray[i]);if(i<axis.length-1&&[0,1,2,4].includes(i)){const m=mix(axis[i],axis[i+1],.46);path.push(add(m,[.005*Math.sin(i*3),.007*Math.cos(i),0]));rr.push((ray[i]+ray[i+1])*.5*(i===1?1.18:1));}}tube(bois,path,rr,8,.12,1);}
    for(let i=0;i<GR.length;i++){const [idx,dest,count]=GR[i],r=rng(s^Math.imul(i+1,0x9e3779b1)),a=axis[idx];
      const b=add(dest,[(r()-.5)*.11,(r()-.5)*.07,(r()-.5)*.09]);
      const m=add(mix(a,b,.52),[(r()-.5)*.10,.055,0]);
      const c=add(mix(m,b,.66),[(i%2?-.12:.12),.025,.10*(i%3-1)]);
      const rr=.019-.00165*i; if(loin){tube(ram,[a,b],[rr,.0025],3,.1,.3);}else{tube(ram,[a,m,b],[rr,rr*.65,.0025],5,.1,1);tube(ram,[m,c],[rr*.47,.0018],4,.3,.7);}
      if(saison==='hiver')continue;
      for(let j=0;j<count;j++){const q=rng(s^Math.imul(i+2,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
        const fork=j%3===0, t=.12+.86*(j+.45)/count,root=loin?mix(a,b,.52+.48*t):fork?mix(m,c,t):mix(m,b,t);
        const az=j*2.39996323+i*.9+(q()-.5)*1.25,rad=.025+.074*q();
        const stem=add(root,[Math.cos(az)*rad,-.025-.033*q(),Math.sin(az)*rad]);
        const d=unit([.69*Math.cos(az)+.11*vent,-.92-.80*q(),.69*Math.sin(az)]);
        const h=unit(cross(d,[0,1,0])),roll=(q()-.5)*2.1,side=add(mul(h,Math.cos(roll)),mul(cross(h,d),Math.sin(roll)));q();
        const l=.090+.083*q(),w=l*(.81+.22*q()),pli=.17+.19*q(),v=q();
        const tone=v<.27?0:v<.67?1:v<.85?2:3;
        const second=(count-2)%3===0?count-3:count-2;
        if(loin&&j!==1&&j!==second)continue;
        petiole(ram,root,stem,.0014);
        leaf(piece('feuille-'+tone,27,pal[tone]),stem,d,side,l,w,pli,q,loin);
      }
    }
    // Mise à l'échelle de la portée visible. Ancrage au point bas; le montage choisit l'altitude.
    let zmin=Infinity,zmax=-Infinity,ymin=Infinity;const P=new Set(),N=new Set();
    for(const p of pieces)for(const t of p.tri){for(let j=0;j<3;j++){const v=t[j];P.add(v);zmin=Math.min(zmin,v[2]);zmax=Math.max(zmax,v[2]);ymin=Math.min(ymin,v[1]);N.add(t[j+3]);}}
    const k=2.6/(zmax-zmin),mid=(zmax+zmin)/2;for(const v of P){v[1]-=ymin;v[2]=(v[2]-mid)*k;}for(const n of N){const v=unit([n[0],n[1],n[2]/k]);n[0]=v[0];n[1]=v[1];n[2]=v[2];}
    return pieces;
  }
  B.poste[NOM]={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
