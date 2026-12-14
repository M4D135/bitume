(function(B){'use strict';B.poste=B.poste||{};
  // Ronce de lisière : cannes arquées, aiguillons récurvés, feuilles composées.
  const NOM='ronce-bord-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 464;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Orientation explicite des surfaces ; normales pondérées par angle, avec
  // séparation au pli si la moyenne traverserait une face très mince.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);const faces=f.map(t=>{
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],v=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),w=sub(p[t[(j+2)%3]],p[i]);n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return v;});
    const smooth=n.map(v=>Math.hypot(...v)>1e-14?unit(v):null);
    f.forEach((t,i)=>{const v=faces[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>{const s=smooth[j];return s&&dot(s,v)>.025?s:v;})]);});
  }
  function frame(w){const u=unit(cross(Math.abs(w[1])<.94?[0,1,0]:[1,0,0],w));return [u,cross(w,u)];}
  function tube(piece,centres,rayons,sides,phase,sol,guide){
    const p=[],f=[],m=centres.length;
    for(let k=0;k<m;k++){
      const w=unit(sub(centres[Math.min(k+1,m-1)],centres[Math.max(0,k-1)]));
      const u=guide?unit(sub(guide,mul(w,dot(guide,w)))):frame(w)[0],v=cross(w,u);
      const ring=[];for(let j=0;j<sides;j++){const a=phase+j*TAU/sides;const r=rayons[k]*(1+.075*Math.cos(a*3+phase));ring.push(add(centres[k],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}
      if(k===0&&sol){const h=Math.min(...ring.map(q=>q[1]));for(const q of ring)q[1]-=h;}
      p.push(...ring);
    }
    for(let k=0;k<m-1;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides;f.push([a,b,b+sides],[a,b+sides,a+sides]);}
    for(const k of [0,m-1]){const i=p.length;const c=mul(p.slice(k*sides,k*sides+sides).reduce(add,[0,0,0]),1/sides);p.push(c);for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides;f.push(k?[i,a,b]:[i,b,a]);}}
    mesh(piece,p,f);
  }
  // Bipyramide à col élargi : l'extrémité de l'aiguillon revient vers le pied.
  function thorn(piece,base,w,rad,r,len,loin){
    const u=unit(cross(rad,w)),a=add(base,mul(rad,-r*.55)),b=add(base,add(mul(rad,len),mul(w,-len*.63)));
    const mid=add(base,mul(rad,r*.52));const p=[a,b,add(mid,mul(w,r)),add(mid,add(mul(w,-r*.55),mul(u,r*.73))),add(mid,add(mul(w,-r*.55),mul(u,-r*.73)))];
    if(loin){const q=[p[0],p[1],p[2],p[3]];convex(piece,q,[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]);}
    else convex(piece,p,[[0,2,3],[0,3,4],[0,4,2],[1,3,2],[1,4,3],[1,2,4]]);
  }
  function convex(piece,p,f){const c=mul(p.reduce(add,[0,0,0]),1/p.length);for(const t of f){const [a,b,d]=t.map(i=>p[i]);if(dot(cross(sub(b,a),sub(d,a)),sub(a,c))<0)[t[1],t[2]]=[t[2],t[1]];}mesh(piece,p,f);}
  // Deux faces fermées partageant la bordure dentelée. Une arête dorsale
  // ondulée et un intrados distinct donnent un véritable volume au limbe.
  function leaflet(piece,base,d,n,L,W,r,loin,moyen){
    const e=unit(cross(n,d));n=unit(cross(d,e));const twist=.15*(r()-.5), curl=.12+.16*r(), phase=r()*TAU;
    const pt=(t,s,h)=>add(base,add(mul(d,L*t),add(mul(e,W*s),mul(n,L*(curl*t*t-.07*t+twist*s*t+h)))));
    const rows=loin?[[.30,.88],[.67,.68]]:moyen?[[.23,.67],[.42,1],[.58,.72],[.78,.65]]:[[.15,.42],[.28,.80],[.40,.64],[.51,1],[.64,.70],[.79,.65]];
    const p=[pt(0,0,0)],f=[];const m=rows.length;
    for(const side of [-1,1])for(let i=0;i<m;i++){const [t,s]=rows[i];p.push(pt(t+(side===1?.018:0)*Math.sin(i+phase),side*s*(.9+.19*r()),.012*Math.sin(phase+i*2.4)-.025*s));}
    const tip=p.length;p.push(pt(1,0,-.025));
    for(const top of [true,false]){
      const ridge=[];for(const t of loin?[.48]:moyen?[.36,.68]:[.29,.52,.74]){ridge.push(p.length);p.push(pt(t,0,(top?.046:-.015)*Math.sin(Math.PI*t)+.008*Math.sin(phase+t*9)));}
      for(let side=0;side<2;side++){
        const s=i=>1+side*m+i;let a;
        if(loin){const q=ridge[0];a=[[0,s(0),q],[s(0),s(1),q],[s(1),tip,q]];}
        else if(moyen){const [q,k]=ridge;a=[[0,s(0),q],[s(0),s(1),q],[s(1),k,q],[s(1),s(2),k],[s(2),s(3),k],[s(3),tip,k]];}
        else{const [q,k,j]=ridge;a=[[0,s(0),q],[s(0),s(1),q],[s(1),s(2),q],[s(2),k,q],[s(2),s(3),k],[s(3),s(4),k],[s(4),j,k],[s(4),s(5),j],[s(5),tip,j]];}
        if((side===1)===top)for(const t of a)[t[1],t[2]]=[t[2],t[1]];f.push(...a);
      }
    }
    mesh(piece,p,f);
  }
  function lobe(piece,c,rad,h,phase){
    const p=[add(c,[0,h,0]),add(c,[0,-h,0])];for(let j=0;j<4;j++){const a=phase+j*TAU/4;p.push(add(c,[rad*Math.cos(a),0,rad*Math.sin(a)]));}
    const f=[];for(let j=0;j<4;j++){const a=2+j,b=2+(j+1)%4;f.push([0,b,a],[1,a,b]);}mesh(piece,p,f);
  }
  const palette={
    printemps:[[.041,.080,.016],[.071,.114,.025],[.026,.055,.012]],
    ete:[[.024,.045,.009],[.046,.075,.016],[.072,.095,.019]],
    automne:[[.028,.043,.009],[.073,.081,.017],[.165,.075,.024]],
    hiver:[[.030,.038,.010],[.073,.053,.019],[.115,.046,.017]]
  };
  B.poste[NOM]={placement:{recul:[.8,2.4],pas:1.55,souplesse:.52,rayon:1.04,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const saison=Object.hasOwn(palette,o.saison)?o.saison:'automne';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const pieces=[],by=new Map();function piece(n,mat,couleur){if(!by.has(n)){const p={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};by.set(n,p);pieces.push(p);}return by.get(n);}
    const bois=piece('cannes',26,saison==='hiver'?[.065,.033,.020]:[.046,.030,.018]);
    const epine=piece('aiguillons',26,[.104,.052,.025]);
    const petiole=piece('petioles',27,[.064,.058,.018]);
    const feuilles=palette[saison].map((c,i)=>piece('folioles-'+i,27,c));
    const rr=rng(g),rotation=(rr()-.5)*.24;
    const angles=[.15,1.46,2.85,4.35,5.65],reach=[.55,.61,.59,.63,.47],heights=[.29,.40,.34,.45,.28];
    for(let i=0;i<5;i++){
      const r=rng(g^Math.imul(i+1,0x9e3779b1)),a=angles[i]+rotation+(r()-.5)*.16;
      const d=[Math.cos(a),0,Math.sin(a)],e=[-d[2],0,d[0]],R=reach[i]*(.94+.10*r()),H=heights[i]*(.91+.14*r());
      const root=add(mul(d,.090+.060*r()),mul(e,.045*(r()-.5))),bend=(r()-.5)*.32;
      const cane=t=>add(root,add(mul(d,R*t),add(mul(e,bend*Math.sin(Math.PI*t)),[vent*.055*t*t,.011+H*Math.sin(Math.PI*t*.87)+.047*t,vent*.012*t*t])));
      const steps=loin?3:6,centres=[],rayons=[];for(let k=0;k<=steps;k++){const t=k/steps;centres.push(cane(t));rayons.push(.0105*(1-.80*t));}
      tube(bois,centres,rayons,loin?3:5,a,true,e);
      const axe=t=>{const z=clamp(t,0,1)*steps,k=Math.min(steps-1,Math.floor(z));return mix(centres[k],centres[k+1],z-k);};
      const nt=loin?1:5;for(let j=0;j<nt;j++){const t=loin?.48:.17+j*.145,w=unit(sub(axe(t+.01),axe(t-.01)));const [u,v]=frame(w),az=r()*TAU;const rad=add(mul(u,Math.cos(az)),mul(v,Math.sin(az)));thorn(epine,add(axe(t),mul(rad,.0085*(1-.8*t))),w,rad,.0045*(1-.42*t),.012+.006*r(),loin);}
      const n=saison==='hiver'?(loin?1:2):(loin?1:(i<3?4:3));
      for(let j=0;j<n;j++){
        // Tirage indépendant des détails : même bouquet majeur dans les LOD.
        const q=rng(g^Math.imul(i+1,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
        const t=[.55,.23,.80,.36][j],base=axe(t),az=a+[.34,-1.06,1.18,2.1][j]+(q()-.5)*.65;
        const out=[Math.cos(az),0,Math.sin(az)],side=[-out[2],0,out[0]];
        const node=add(base,add(mul(out,.044+.035*q()),[0,.018+.035*q(),0]));
        tube(petiole,[base,node],[.0024,.0014],3,az,false);
        for(let l=0;l<3;l++){
          const s=l===0?0:l===1?-1:1,ang=az+s*(1.12+.25*q());
          const dir=unit([Math.cos(ang),.49-.95*q()-(s?.10:0),Math.sin(ang)]);
          const lateral=unit(cross([0,1,0],dir));const normal=unit(add(cross(dir,lateral),mul(lateral,(q()-.5)*1.6)));
          const L=(l===0?.192:.148)*(.84+.29*q()),W=L*(.33+.045*q());
          const col=(saison==='automne'?(q()<.16?2:(i+j+l)%2):((i+j+l)%3));
          leaflet(feuilles[col],add(node,mul(side,s*.003)),dir,normal,L,W,q,loin,!(j===0||(j===2&&i<3)));
        }
        if(j===0&&i<4&&saison!=='hiver'&&(!loin||i<2)){
          const c=add(node,add(mul(out,.016),[0,-.025,0]));
          if(saison==='printemps'){
            const fleur=piece('petales',27,[.68,.54,.51]),coeur=piece('coeurs',27,[.36,.21,.035]);
            lobe(coeur,c,.005,.003,az);
            if(!loin)for(let k=0;k<5;k++){const b=az+k*TAU/5,dd=[Math.cos(b),.10,Math.sin(b)];lobe(fleur,add(c,mul(dd,.008)),.008,.0024,b);}
          }else{
            const mure=piece(i===0?'mures-rouges':'mures-noires',17,i===0?[.15,.018,.019]:[.011,.008,.016]);
            if(loin)lobe(mure,c,.013,.017,az);
            else{lobe(mure,add(c,[0,-.012,0]),.0068,.0075,az);for(let k=0;k<8;k++){const b=az+(k%4)*TAU/4+(k>=4?.60:0),rad=k>=4?.0064:.009;const p=add(c,[rad*Math.cos(b),k>=4?-.009:.001,rad*Math.sin(b)]);lobe(mure,p,.0074,.0075,b);}}
          }
        }
      }
    }
    // Calibre transversal exact ; transformation des normales par inverse transposée.
    let lo=Infinity,hi=-Infinity;const verts=new Set(),norms=new Set();
    for(const p of pieces)for(const t of p.tri){for(let j=0;j<3;j++){verts.add(t[j]);norms.add(t[j+3]);lo=Math.min(lo,t[j][2]);hi=Math.max(hi,t[j][2]);}}
    const k=1.4/(hi-lo),centre=(lo+hi)*.5;for(const v of verts){v[0]*=k;v[2]=(v[2]-centre)*k;}
    for(const n of norms){const q=unit([n[0]/k,n[1],n[2]/k]);n[0]=q[0];n[1]=q[1];n[2]=q[2];}
    for(const p of pieces)for(const t of p.tri){const f=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let j=3;j<6;j++)if(dot(f,t[j])<=.025)t[j]=f.slice();}
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
