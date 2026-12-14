(function(B){'use strict';B.poste=B.poste||{};
  // Hélicoptère biplace à poutre ouverte. x avant, y haut, z droite.
  const NOM='helicoptere-fin-e', TAU=2*Math.PI;
  // Le matériau poli disponible figure une verrière fumée réfléchissante.
  const palette={rouge:[16,[.42,.022,.016]],creme:[16,[.72,.62,.50]],
    bulle:[1.25,[.044,.071,.085]],joints:[7.375,[.018,.021,.024]],
    treillis:[17,[.31,.024,.016]],metal:[1.125,[.29,.27,.25]],
    mecanique:[7,[.050,.047,.041]],patins:[1.125,[.23,.22,.21]],
    rotor:[7.125,[.051,.055,.059]],'rotor-anticouple':[7.125,[.051,.055,.059]],
    feux:[16,[.42,.055,.016]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 707;}
  function maillage(p,v,f,lisse=true,plis=new Set()){
    const n=v.map(()=>[0,0,0]),nf=[];
    for(const [fi,t] of f.entries()){const a=v[t[0]],b=v[t[1]],c=v[t[2]],u=unit(cross(sub(b,a),sub(c,a)));nf.push(u);
      if(lisse&&!plis.has(fi))for(let k=0;k<3;k++){const i=t[k],r=sub(v[t[(k+1)%3]],v[i]),s=sub(v[t[(k+2)%3]],v[i]);
        n[i]=add(n[i],mul(u,Math.atan2(Math.hypot(...cross(r,s)),dot(r,s))));}}
    const ns=lisse?n.map(a=>Math.hypot(...a)>1e-12?unit(a):[0,1,0]):n;
    f.forEach((t,i)=>{const u=nf[i],q=t.map(j=>lisse&&!plis.has(i)&&dot(ns[j],u)>1e-6?ns[j]:u);p.tri.push([...t.map(j=>v[j]),...q]);});
  }
  // Anneaux y/z, pôles explicites : pas de triangles pincés aux extrémités.
  function coque(p,r,n){const v=[],f=[],m=r.length-2;
    for(let i=1;i<=m;i++){const [x,y,h,w]=r[i];for(let j=0;j<n;j++){const a=j*TAU/n;v.push([x,y+h*Math.cos(a),w*Math.sin(a)]);}}
    const a=v.push(r[0].slice(0,2).concat(0))-1,b=v.push(r[r.length-1].slice(0,2).concat(0))-1;
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([a,k,j]);for(let i=0;i<m-1;i++){const t=i*n;f.push([t+j,t+k,t+n+k],[t+j,t+n+k,t+n+j]);}const t=(m-1)*n;f.push([t+j,t+k,b]);}
    maillage(p,v,f);
  }
  // Deux demi-coques partagent exactement le contour de la ceinture.
  // Le plan interne est fermé mais ne participe pas aux normales extérieures.
  function demi(p,r,n,haut){const v=[],f=[],plis=new Set(),m=r.length-2,N=n+1;
    for(let i=1;i<=m;i++){const [x,y,bas,top,w]=r[i];for(let j=0;j<=n;j++){
      const a=j*Math.PI/n,s=haut?-1:1;v.push([x,y+(haut?top:-bas)*(j===0||j===n?0:Math.sin(a)),s*w*Math.cos(a)]);}}
    const a=v.push(r[0].slice(0,2).concat(0))-1,b=v.push(r[r.length-1].slice(0,2).concat(0))-1;
    for(let j=0;j<N;j++){const k=(j+1)%N,plat=j===n;
      if(plat)plis.add(f.length);f.push([a,k,j]);
      for(let i=0;i<m-1;i++){const t=i*N;if(plat){plis.add(f.length);plis.add(f.length+1);}f.push([t+j,t+k,t+N+k],[t+j,t+N+k,t+N+j]);}
      if(plat)plis.add(f.length);const t=(m-1)*N;f.push([t+j,t+k,b]);}
    maillage(p,v,f,true,plis);
  }
  // Tubes cintrés : sections perpendiculaires à la tangente, bouts fermés.
  function tube(p,pts,r,n){const rings=[],norm=[];
    for(let k=0;k<pts.length;k++){const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      const u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u),rr=Array.isArray(r)?r[k]:r;
      rings.push([]);norm.push([]);for(let j=0;j<n;j++){const a=j*TAU/n,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));norm[k].push(d);rings[k].push(add(pts[k],mul(d,rr)));}}
    const emit=(a,b,c,na,nb,nc)=>{const f=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,dot(f,na)>1e-6?na:f,dot(f,nb)>1e-6?nb:f,dot(f,nc)>1e-6?nc:f]);};
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){const l=(j+1)%n,A=rings[k],B=rings[k+1],a=norm[k],b=norm[k+1];emit(A[j],A[l],B[l],a[j],a[l],b[l]);emit(A[j],B[l],B[j],a[j],b[l],b[j]);}
    const A=rings[0],B=rings[rings.length-1],a=unit(sub(pts[0],pts[1])),b=unit(sub(pts[pts.length-1],pts[pts.length-2]));
    for(let j=1;j<n-1;j++){emit(A[0],A[j+1],A[j],a,a,a);emit(B[0],B[j],B[j+1],b,b,b);}
  }
  // Profil fermé extrudé. Le contour est antihoraire vu depuis le bout positif.
  function prisme(p,a,b,u,v,profilA,profilB){const n=profilA.length,points=[],f=[];
    for(const [c,pr] of [[a,profilA],[b,profilB]])for(const [x,y] of pr)points.push(add(c,add(mul(u,x),mul(v,y))));
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,k,n+k],[j,n+k,n+j]);}
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[n,n+j,n+j+1]);maillage(p,points,f,false);
  }
  const rect=(a,b)=>[[-a,-b],[a,-b],[a,b],[-a,b]];
  const placement={recul:[8,18],pas:160,souplesse:0,rayon:4.7,raccord:0};
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const pieces=[],par=Object.create(null),piece=k=>{if(!par[k]){const [mat,c]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:c.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];};
    const n=loin?8:24,t=loin?3:7;
    const forme=(k,r,indices)=>coque(piece(k),loin?indices.map(i=>r[i]):r,n);
    const ceinture=[[.10,1.39],[.38,1.43,.32,.13,.31],[.78,1.46,.58,.17,.62],[1.35,1.46,.77,.21,.83],[2.12,1.46,.81,.24,.92],[3.00,1.47,.76,.23,.87],[3.71,1.48,.61,.20,.71],[4.20,1.46,.35,.14,.51],[4.38,1.44,.17,.08,.28],[4.5,1.39]];
    const ceint=loin?[0,2,4,6,9].map(i=>ceinture[i]):ceinture;
    demi(piece('rouge'),ceint,loin?4:12,false);demi(piece('creme'),ceint,loin?4:12,true);
    const vitrage=[[1.04,1.67],[1.19,1.83,.38,.35],[1.49,1.96,.68,.66],[1.94,1.99,.78,.85],[2.53,1.99,.79,.875],[3.14,1.97,.70,.81],[3.68,1.96,.61,.69],[4.08,1.88,.47,.53],[4.31,1.75,.28,.30],[4.40,1.65]];
    forme('bulle',vitrage,[0,2,4,6,8,9]);
    // Capot de transmission et moteur derrière la cabine.
    coque(piece('creme'),loin?[[-.52,1.70],[-.05,1.77,.43,.45],[.72,1.89,.56,.58],[1.58,1.89]]:[[-.52,1.70],[-.36,1.73,.25,.25],[-.05,1.77,.43,.45],[.38,1.87,.55,.56],[.83,1.89,.56,.58],[1.23,1.88,.43,.47],[1.58,1.89]],loin?6:18);
    const tir=(g^g>>>16)>>>0,phase=.16+(tir%1021)/1021*.10;
    // Trois longerons convergents, entretoises et diagonales alternées.
    const noeud=(s,i)=>{const x=.22-4.33*s,y=1.68+.17*s,r=.44*(1-s)+.095*s,a=i*TAU/3;return [x,y+r*Math.cos(a),r*Math.sin(a)];};
    for(let i=0;i<3;i++)tube(piece('treillis'),[noeud(0,i),noeud(1,i)],.034,t);
    const trav=loin?2:5;
    for(let j=0;j<=trav;j++)for(let i=0;i<3;i++){
      if(j>0)tube(piece('treillis'),[noeud(j/trav,i),noeud(j/trav,(i+1)%3)],.023,t);
      if(j<trav)tube(piece('treillis'),[noeud(j/trav,i),noeud((j+1)/trav,(i+(j%2?2:1))%3)],.021,t);}
    // Stabilisateur vertical profilé et empennage transversal.
    const profil=[[-.28,-.030],[.30,-.025],[.38,0],[.30,.025],[-.28,.030]];
    prisme(piece('rouge'),[-4.02,1.72,0],[-4.32,2.50,0],[0,0,1],[1,0,0],profil.map(([a,b])=>[b,a]).reverse(),profil.map(([a,b])=>[b*.65,a*.68]).reverse());
    for(const s of [-1,1]){const u=[s,0,0],v=[0,1,0];prisme(piece('creme'),[-3.56,1.86,s*.05],[-3.72,1.88,s*.67],u,v,loin?rect(.29,.036):[[-.29,0],[-.18,-.033],[.22,-.028],[.29,0],[.22,.028],[-.18,.033]],loin?rect(.16,.018):[[ -.16,0],[-.10,-.018],[.12,-.015],[.16,0],[.12,.015],[-.10,.018]]);}
    // Patins continus avec spatules relevées et quatre jambes obliques.
    for(const s of [-1,1]){const z=s*.93,pts=loin?[[-.02,.08,z],[3.53,.08,z],[3.96,.29,z]]:[[-.17,.16,z],[-.02,.09,z],[.18,.08,z],[1.6,.08,z],[3.30,.08,z],[3.59,.12,z],[3.82,.22,z],[3.96,.33,z]];
      tube(piece('patins'),pts,.08,loin?4:8);
      for(const x of [.66,2.95])tube(piece('metal'),[[x,1.10,s*.43],[x-.12,.13,z]],.055,t);
    }
    // Mât fixe ; rotor principal entièrement isolé pour animation externe.
    tube(piece('metal'),[[.98,2.17,0],[.98,2.98,0]],.073,loin?5:12);
    if(!loin){
      tube(piece('mecanique'),[[.98,2.30,0],[.98,2.49,0],[.98,2.59,0]],[.22,.19,.09],10);
      tube(piece('metal'),[[.98,2.65,0],[.98,2.72,0]],[.16,.16],10);
      for(const s of [-1,1]){
        tube(piece('metal'),[[.98,2.70,s*.12],[.98+s*.07,2.93,s*.18]],.019,5);
        tube(piece('mecanique'),[[.98,2.89,s*.16],[.98,3.015,s*.16]],.031,6);
      }
      for(const x of [.66,2.95])tube(piece('metal'),[[x-.12,.18,-.93],[x-.03,.46,-.57],[x-.03,.52,0],[x-.03,.46,.57],[x-.12,.18,.93]],.047,6);
    }
    tube(piece('rotor'),[[.98,2.90,0],[.98,3.10,0]],.15,loin?5:12);
    for(const s of [-1,1]){const d=[s*Math.sin(phase),0,s*Math.cos(phase)],u=[d[2],0,-d[0]],v=[0,1,0],c=[.98,3.04,0];
      const a=add(c,mul(d,.12)),b=add(add(c,mul(d,4.35)),add(mul(u,-.055),[0,-.025,0]));
      const profil=(w,h)=>loin?rect(w,h):[[-w,0],[-.55*w,-h],[.65*w,-h],[w,0],[.65*w,h],[-.55*w,h]];
      prisme(piece('rotor'),a,b,u,v,profil(.125,.023),profil(.095,.012));}
    // Anticouple sur son propre groupe de triangles, axe z.
    tube(piece('metal'),[[-4.10,1.87,-.10],[-4.10,1.87,.23]],.069,t);
    tube(piece('rotor-anticouple'),[[-4.10,1.87,.19],[-4.10,1.87,.29]],.095,t);
    for(const s of [-1,1]){const d=[s*.42,s*Math.sqrt(1-.42*.42),0],u=[-d[1],d[0],0],v=[0,0,1],c=[-4.10,1.87,.25];
      prisme(piece('rotor-anticouple'),add(c,mul(d,.06)),add(c,mul(d,.69)),u,v,rect(.065,.018),rect(.048,.011));}
    if(loin){
      const points=[vitrage[2],vitrage[4],vitrage[6],vitrage[8]].map(r=>[r[0],r[1]+r[2]+.012,0]);
      tube(piece('joints'),points,.022,3);
    }else{
      // Montant central de verrière, joints de portes et prise d'air du capot.
      const verre=(r,a)=>[r[0],r[1]+(r[2]+.012)*Math.cos(a),(r[3]+.012)*Math.sin(a)];
      const cadre=vitrage.slice(1,-1).map(r=>verre(r,0));
      tube(piece('joints'),cadre,.020,6);
      const arceau=[];for(let j=-7;j<=7;j++)arceau.push(verre(vitrage[3],j*TAU/24));
      tube(piece('joints'),arceau,.018,6);
      for(const s of [-1,1]){
        const bord=vitrage.slice(2,-1).map(r=>verre(r,s*TAU/24*6));
        tube(piece('joints'),bord,.013,6);
        for(let i=0;i<5;i++){const x=.04+i*.115,y=1.96,z=s*(.49+.017*i);tube(piece('mecanique'),[[x,y-.085,z],[x+.045,y+.10,z*.98]],.019,5);}
        tube(piece('metal'),[[-.15,1.97,s*.36],[-.44,2.04,s*.40],[-.65,2.12,s*.40]],.075,8);
        tube(piece('mecanique'),[[-.65,2.12,s*.40],[-.653,2.121,s*.40]],.057,8);
        tube(piece('joints'),[[2.05,1.49,s*.88],[2.25,1.49,s*.90]],.026,6);
      }
      tube(piece('feux'),[[-4.23,2.49,0],[-4.23,2.56,0]],.035,6);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
