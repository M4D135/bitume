(function(B){'use strict';B.poste=B.poste||{};
  // Mesa de grès : tablier sommital, corniches résistantes et talus de colluvions.
  const T=2*Math.PI;
  const palette=[
    ['talus',[.31,.123,.052]],['ocre',[.40,.176,.077]],
    ['rouille',[.32,.091,.033]],['rouge',[.385,.127,.056]],
    ['lie-de-vin',[.267,.079,.039]],['sable',[.455,.197,.09]],
    ['corniche',[.45,.173,.077]],['patine',[.272,.099,.051]],
    ['sommet',[.38,.165,.082]]
  ];
  // Hauteur, rayon relatif, lithologie de la couche située AU-DESSUS.
  const profil=[[0,1,0],[1.8,.956,1],[4.4,.84,0],[7.2,.733,2],
    [8.8,.681,3],[11.3,.675,4],[12.2,.66,3],[15.4,.671,5],
    [16.4,.69,6],[18.0,.694,2],[20.7,.657,3],[23.6,.65,4],
    [24.35,.641,3],[27.5,.65,1],[29.1,.675,6],[31.4,.682,2],
    [32.8,.649,7],[34.0,.60,8]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 144;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Lissage pondéré par les angles, avec repli aux plis concaves.
  function emit(p,f,piece){const n=p.map(()=>[0,0,0]);const faces=f.map(([a,b,c,k])=>{
    const ids=[a,b,c],d=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
    for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
      const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));for(let l=0;l<3;l++)n[i][l]+=d[l]*w;}
    return [ids,d,k];});
    const smooth=n.map(unit);
    for(const [ids,d,k] of faces){const ns=ids.map(i=>dot(smooth[i],d)>.14?smooth[i]:unit(smooth[i].map((v,j)=>v+1.15*d[j])));
      piece(k).tri.push([...ids.map(i=>p[i]),...ns]);}
  }
  B.poste.mesa={placement:{recul:[42,110],pas:125,souplesse:0,rayon:40,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const r=rng(g),phase=Array.from({length:8},()=>r()*T),pieces=[],by=[];
    const piece=k=>{if(!by[k]){const [nom,couleur]=palette[k];by[k]={nom:'poste-mesa-'+nom,tri:[],mat:23,couleur:couleur.slice(),groupe:'mesa'};pieces.push(by[k]);}return by[k];};
    const S=loin?28:100,p=[],f=[],rows=[];
    // Les cannelures suivent la falaise, mais se décalent au fil de l'érosion.
    function contour(a,y,rad){const t=y/34,cliff=Math.min(1,y/8);
      const outline=1+.11*Math.sin(3*a+phase[0])+.071*Math.cos(5*a+phase[1])+.034*Math.sin(8*a+phase[2]);
      const ravin=Math.pow(.5+.5*Math.sin(13*a+.28*Math.sin(y*.17)+phase[3]),5);
      const relief=outline+cliff*(.055*Math.sin(9*a+phase[4])-.11*ravin+.022*Math.sin(23*a+phase[5]+y*.20)+.055*Math.sin(2*a+phase[6]+1.8*t)+.06*(1-t)*Math.cos(a+phase[7]));
      const v=rad*relief;
      return [24*v*Math.cos(a)+2.1*t*Math.sin(phase[6]),y===0?0:y+Math.min(y/5,1)*(.40*Math.sin(3*a+phase[2]+y*.045)+.20*Math.sin(7*a+phase[7]-y*.06)) ,29*v*Math.sin(a)-1.4*t*Math.cos(phase[6])];}
    for(let j=0;j<profil.length;j++){
      const [y,rad,k]=profil[j];rows.push([y,rad,k]);
      if(!loin&&j+1<profil.length){const [ny,nr]=profil[j+1];rows.push([(y+ny)/2,(rad+nr)/2+.008*Math.sin(j*2.7+phase[0]),k]);}}
    for(const [y,rad] of rows)for(let i=0;i<S;i++)p.push(contour(i*T/S,y,rad));
    const ring=(j,i)=>j*S+(i+S)%S;
    // Sens extérieur : la progression angulaire x->z est horaire vue d'en haut.
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<S;i++){
      const a=ring(j,i),b=ring(j,i+1),c=ring(j+1,i+1),d=ring(j+1,i);let k=rows[j][2];
      const az=(i+.5)*T/S, patch=Math.sin(6*az+phase[1])+.6*Math.sin(11*az+phase[5]+rows[j][0]*.15);
      if(k===0&&patch>.75)k=1;else if(k===3&&patch<-.92)k=7;else if(k===2&&patch>.87)k=3;else if(k===6&&patch<-.97)k=3;
      if((j+i)%2)f.push([a,d,b,k],[b,d,c,k]);else f.push([a,d,c,k],[a,c,b,k]);
    }
    const bottom=p.length;p.push([0,0,0]);for(let i=0;i<S;i++)f.push([bottom,ring(0,i),ring(0,i+1),0]);
    let last=rows.length-1;
    for(const frac of (loin?[.48]:[.76,.49,.23])){
      const j=++last;
      for(let i=0;i<S;i++){const a=i*T/S,q=p[ring(rows.length-1,i)],y=34.3+.24*Math.sin(4*a+phase[4])*frac+.32*Math.cos(7*a+phase[3])*frac+.16*Math.sin(9*a+phase[1]+frac*7);
        p.push([q[0]*frac,y,q[2]*frac]);}
      for(let i=0;i<S;i++){const a=ring(j-1,i),b=ring(j-1,i+1),c=ring(j,i+1),d=ring(j,i);const az=(i+.5)*T/S;const k=Math.sin(5*az+phase[0]+frac*4)+.5*Math.cos(9*az+phase[3])>1.12?1:8;f.push([a,d,c,k],[a,c,b,k]);}
    }
    const top=p.length;p.push([1.7,35,-1.2]);for(let i=0;i<S;i++)f.push([top,ring(last,i+1),ring(last,i),8]);
    // Éboulis au pied, géométrie anguleuse et distribution non uniforme.
    const nb=loin?15:126,C=loin?4:6;
    for(let i=0;i<nb;i++){
      const rr=rng(g^Math.imul(i+1,0x9e3779b1)),a=i*2.39996323+rr()*.7;
      const large=i%9===0,sz=(large?1.25:.32)+(large?1.1:.84)*rr()**1.7;
      const y=rr()*5.6,rad=1-y*.034+.019, q=contour(a,y,rad);
      const h=sz*(.42+.63*rr()),yaw=rr()*T,elong=.66+.47*rr(),idx=p.length;
      const cy=Math.max(0,y-.48*h),center=[q[0],cy,q[2]];
      p.push(center,[q[0]+.14*sz*Math.cos(yaw),cy+h,q[2]+.14*sz*Math.sin(yaw)]);
      for(let j=0;j<C;j++){const b=j*T/C+yaw,v=sz*(.7+.3*rr());p.push([q[0]+v*Math.cos(b),cy+h*(.25+.27*rr()),q[2]+v*elong*Math.sin(b)]);}
      const k=[0,1,2,6,7][i%5];for(let j=0;j<C;j++){const u=idx+2+j,v=idx+2+(j+1)%C;f.push([idx,u,v,k],[idx+1,v,u,k]);}
    }
    // Calibration de la largeur totale (éboulis compris) et du sommet.
    let zmin=Infinity,zmax=-Infinity;for(const q of p){zmin=Math.min(zmin,q[2]);zmax=Math.max(zmax,q[2]);}
    for(const q of p)q[2]=(q[2]-(zmin+zmax)/2)*60/(zmax-zmin);
    emit(p,f,piece);return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
