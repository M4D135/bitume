(function(B){'use strict';B.poste=B.poste||{};
  // Bouleau verruqueux : charpente ascendante, brindilles retombantes et
  // petites feuilles en chapelets. Les LOD gardent les mêmes axes principaux.
  const NOM='bouleau-or-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 640;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces fermées, normales pondérées par angle, signe du volume contrôlé.
  function mesh(p,V,F){const O=V[0];let vol=0;for(const [a,b,c] of F)vol+=dot(sub(V[a],O),cross(sub(V[b],O),sub(V[c],O)));
    if(vol<0)F=F.map(([a,b,c])=>[a,c,b]);
    const N=V.map(()=>[0,0,0]), faces=[];
    for(const f of F){const [a,b,c]=f.map(i=>V[i]);const n=unit(cross(sub(b,a),sub(c,a)));faces.push(n);
      for(let j=0;j<3;j++){const i=f[j],u=sub(V[f[(j+1)%3]],V[i]),v=sub(V[f[(j+2)%3]],V[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const normals=N.map(unit);F.forEach((f,i)=>{const n=faces[i];p.tri.push([...f.map(j=>V[j]),...f.map(j=>dot(normals[j],n)>1e-6?normals[j]:n)]);});}
  function rings(p,V,n,k){const F=[];for(let j=0;j<k-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;F.push([a,b,b+n],[a,b+n,a+n]);}
    for(let i=1;i<n-1;i++){F.push([0,i+1,i],[(k-1)*n,(k-1)*n+i,(k-1)*n+i+1]);}mesh(p,V,F);}
  function tube(p,C,R,n){const V=[],axis=unit(sub(C[C.length-1],C[0])),ref=Math.abs(axis[0])<.75?[1,0,0]:[0,0,1];
    C.forEach((c,j)=>{const w=unit(sub(C[Math.min(j+1,C.length-1)],C[Math.max(0,j-1)]));const u=unit(cross(w,ref)),v=cross(w,u);
      for(let i=0;i<n;i++){const a=i*TAU/n;V.push(add(c,add(mul(u,R[j]*Math.cos(a)),mul(v,R[j]*Math.sin(a)))));}});rings(p,V,n,C.length);}
  function jewel(p,ring,up,down){const V=[...ring,up,down],n=ring.length,F=[];for(let i=0;i<n;i++)F.push([i,(i+1)%n,n],[(i+1)%n,i,n+1]);mesh(p,V,F);}
  function leaf(p,a,d,len,wide,roll,lod){const u=unit(d),v0=unit(cross(u,Math.abs(u[1])<.95?[0,1,0]:[1,0,0])),w0=cross(u,v0),v=add(mul(v0,Math.cos(roll)),mul(w0,Math.sin(roll))),w=cross(u,v);
    const mid=add(a,mul(u,len*.38)),left=add(mid,mul(v,wide)),right=add(mid,mul(v,-wide*.87)),tip=add(add(a,mul(u,len)),mul(w,-len*.13));
    if(lod){mesh(p,[a,left,right,tip],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);return;}
    const c=add(a,mul(u,len*.47));jewel(p,[left,tip,right],add(add(c,mul(u,-len*.37)),mul(w,len*.08)),add(c,mul(w,-len*.05)));}
  const palettes={automne:[[.62,.36,.06],[.43,.245,.031],[.24,.135,.021],[.075,.09,.014]],printemps:[[.19,.32,.055],[.10,.23,.035],[.058,.16,.026],[.033,.089,.017]],ete:[[.075,.18,.024],[.043,.125,.017],[.026,.082,.011],[.018,.051,.009]]};
  B.poste[NOM]={placement:{recul:[2.8,8],pas:7.5,souplesse:.72,rayon:4.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne',vent=Number.isFinite(o.vent)?clamp(o.vent,0,1):0;
    const pieces=[],by=Object.create(null),piece=(nom,mat,couleur)=>by[nom]||(pieces.push(by[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM}),by[nom]);
    const r=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pale=piece('tronc',26,[.72,.69,.63]),gris=piece('tronc-gris',26,[.24,.21,.17]),noir=piece('tronc-lenticelles',26,[.025,.022,.018]),bois=piece('charpente',26,[.38,.33,.26]),fin=piece('rameaux',26,[.061,.042,.026]);
    const colors=palettes[saison],fol=colors?colors.map((c,i)=>piece('feuilles-'+i,27,c)):[];
    const cat=saison==='printemps'||saison==='ete'?piece('chatons',27,saison==='printemps'?[.24,.21,.053]:[.115,.083,.024]):null;
    const t=r(1,0),az=t()*TAU,dx=Math.cos(az),dz=Math.sin(az);
    const H=[0,.24,1.25,2.65,4.1,5.65,7.2,8.8,10.25,11.5,12.4,12.98];
    const R=[.235,.199,.175,.151,.126,.103,.08,.059,.044,.027,.014,.003];
    const C=H.map((y,i)=>{const k=y/13;return [dx*.39*k+.10*Math.sin(i*.86)*k+vent*.16*k*k,y,dz*.39*k+.085*Math.sin(i*1.12)*k];});
    const ids=lod===0?H.map((_,i)=>i):lod===1?[0,1,3,5,7,9,11]:[0,3,6,9,11],n=[10,7,5][lod],T=ids.map(i=>C[i]),rad=ids.map(i=>R[i]);
    const V=[];for(let j=0;j<T.length;j++)for(let i=0;i<n;i++)V.push(add(T[j],mul(radial(i*TAU/n),rad[j])));rings(pale,V,n,T.length);
    function trunk(y){let i=0;while(i<T.length-2&&T[i+1][1]<y)i++;const k=(y-T[i][1])/(T[i+1][1]-T[i][1]);return [mix(T[i],T[i+1],k),rad[i]+(rad[i+1]-rad[i])*k];}
    function surface(y,a,h){const [c,rr]=trunk(y),j=Math.floor(a*n/TAU),k=a*n/TAU-j,dir=mix(radial(j*TAU/n),radial((j+1)*TAU/n),k);return add(c,mul(dir,rr+h));}
    // Lenticelles irrégulières réellement en relief, noircies près du pied.
    for(let i=0;i<[62,13,4][lod];i++){const b=r(2,i),y=.11+Math.pow(b(),1.18)*10.4,a=b()*TAU,da=(.31+.75*b())*(y<1?1.2:1),dy=(.023+.042*b())*(y<1?2.1:1);
      const p=i%4===0?gris:noir,c=surface(y,a,.013),ring=[surface(y,a-da,.003),surface(y+dy,a-.14*da,.003),surface(y+dy*.3,a+da,.003),surface(Math.max(.02,y-dy*.65),a+.20*da,.003)];
      if(lod===2)mesh(p,[...ring.slice(0,3),c],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);else jewel(p,ring,c,surface(y,a,-.002));}
    // Les branches basses s'étalent, les dernières dessinent une cime étroite.
    for(let i=0;i<12;i++){const b=r(3,i),y=4.35+i*.65+(b()-.5)*.48,a=az+i*2.39996323+(b()-.5)*.52,d=radial(a),s=radial(a+Math.PI/2),reach=(2.85-1.70*Math.pow(i/11,1.65))*(.70+.50*b())*(i===0?.79:1);
      const [base,rr]=trunk(y),p0=add(base,mul(d,rr*.56)),p1=add(base,add(mul(d,reach*.37),[0,.36+.38*b(),0])),p2=add(base,add(mul(d,reach*.76),add(mul(s,.18*(b()-.5)),[0,.78+.38*b(),0]))),p3=add(base,add(mul(d,reach),add(mul(s,.25*(b()-.5)),[0,.90+.36*b(),0])));
      if(lod===2&&i%2===1&&i!==11)continue;
      const rb=.049*(1-i*.052);tube(bois,lod===0?[p0,p1,p2,p3]:lod===1?[p0,p1,p3]:[p0,p3],lod===0?[rb,rb*.66,rb*.32,.005]:lod===1?[rb,rb*.55,.005]:[rb,.005],lod===0?5:3);
      const ns=lod===0?4:lod===1?2:1;
      for(let j=0;j<ns;j++){const jj=lod===0?j:lod===1?j*2:2, q=r(4,i*4+jj),t0=.12+jj*.24,start=t0<.33?mix(p0,p1,.3+t0*2):t0<.67?mix(p1,p2,(t0-.33)*3):mix(p2,p3,(t0-.67)*3),sg=jj%2?1:-1;
        const extent=.65+.44*q(),drop=(.90+.79*q())*(1-.37*i/11),mid=add(start,add(mul(s,sg*extent*.63),add(mul(d,.21),[0,-drop*.23,0]))),end=add(start,add(mul(s,sg*extent),add(mul(d,.28+q()*.21+vent*.13),[0,-drop,0])));
        if(lod!==2)tube(fin,lod===0?[start,mid,end]:[start,end],lod===0?[.013,.007,.0018]:[.012,.002],3);
        if(!colors)continue;
        const count=lod===0?22:lod===1?8:4;
        for(let k=0;k<count;k++){const l=r(5,i*128+jj*32+k),u=lod===0?clamp((Math.floor(k/5)+.28+.5*(l()-.5))/4.5,.04,.96):(k+.55)/count,pt=u<.5?mix(start,mid,u*2):mix(mid,end,(u-.5)*2),side=k%2?1:-1,dir=add(radial(a+side*(.26+1.9*l())),[0,-.10-.82*l(),0]);
          const spread=lod===0?.30:lod===1?.39:.54,root=add(pt,mul(unit(dir),spread*l())),len=(lod===0?.245:lod===1?.35:.49)*(.65+.65*l())*(saison==='printemps'?.77:1),roll=(l()-.5)*2.65,ci=l()<.12?3:Math.floor(l()*3);
          leaf(fol[ci],root,dir,len,len*(.38+.10*l()),roll,lod||k%5!==0?1:0);}
        if(cat&&jj%2===0&&lod<2&&(lod===0||jj===0)){const c=add(mid,[0,-.105,0]);tube(cat,[mid,c],[.015,.009],3);}
      }
    }
    // Flèche terminale : des feuilles jusqu'à la cime, sans amas sphérique.
    if(colors)for(let k=0;k<[24,12,5][lod];k++){const b=r(6,k),a=k*2.39996323+az,y=11.6+1.28*(k+.5)/[24,12,5][lod],c=trunk(y)[0],d=add(radial(a),[0,-.32,0]),root=add(c,mul(radial(a),(.48*(13-y)+.045)*(.4+.6*b()))),len=(lod===0?.22:lod===1?.35:.49)*(.85+.3*b());leaf(fol[k%3],root,d,len,len*.34,b()*2-1,lod);}
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
