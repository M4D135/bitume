(function(B){'use strict';B.poste=B.poste||{};
  // Vue de face depuis +x : z vers la droite, y vers le haut. Cotes en m.
  const DEBUT=-.027, FIN=.053, Y=.010, DEFAUT=.65;
  const borner=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):DEFAUT;
  const etat=o=>({volume:borner(o?.volume),muet:o?.muet===true});
  // Coordonnées locales de l'impact, après projection par le moteur.
  // Un clic sur le haut-parleur restaure le volume mémorisé au second clic.
  function cliquer(o,z,y){
    const e=etat(o);
    if(!Number.isFinite(z)||!Number.isFinite(y)||y<0||y>.020)return e;
    if(z>=-.057&&z<=-.032)e.muet=!e.muet;
    else if(z>=DEBUT-.0045&&z<=FIN+.0045&&Math.abs(y-Y)<=.007){
      e.volume=borner((z-DEBUT)/(FIN-DEBUT));e.muet=false;
    }
    return e;
  }
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  // Triangulation 2D par oreilles (aussi pour le pavillon concave).
  function oreilles(p){
    const ids=p.map((_,i)=>i), f=[];
    while(ids.length>3){
      let trouve=false;
      for(let k=0;k<ids.length;k++){
        const a=ids[(k+ids.length-1)%ids.length],b=ids[k],c=ids[(k+1)%ids.length];
        if(orient(p[a],p[b],p[c])<=1e-16)continue;
        if(ids.some(i=>i!==a&&i!==b&&i!==c&&orient(p[a],p[b],p[i])>=-1e-16&&orient(p[b],p[c],p[i])>=-1e-16&&orient(p[c],p[a],p[i])>=-1e-16))continue;
        f.push([a,b,c]);ids.splice(k,1);trouve=true;break;
      }
      if(!trouve)throw new Error('Contour non simple');
    }
    f.push(ids);return f;
  }
  // Profils CCW dans (z,y), bagues de x croissant. Volumes fermés.
  // Lissage angulaire des flancs et chanfreins, faces planes préservées.
  function volume(piece,profils){
    const n=profils[0][1].length,k=profils.length;
    const p=profils.flatMap(([x,q])=>q.map(([z,y])=>[x,y,z]));
    const f=[], normales=p.map(()=>[0,0,0]);
    for(let j=0;j<k-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;
      f.push([a,d,c],[a,c,b]);
    }
    for(const t of f){
      const [a,b,c]=t.map(i=>p[i]),normal=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let l=0;l<3;l++)normales[i][l]+=normal[l]*angle;
      }
    }
    const ns=normales.map(unit);
    for(const t of f)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>ns[i])]);
    for(const t of oreilles(profils[0][1]))piece.tri.push([...t.map(i=>p[i]),[-1,0,0],[-1,0,0],[-1,0,0]]);
    for(const t of oreilles(profils[k-1][1]))piece.tri.push([...t.slice().reverse().map(i=>p[(k-1)*n+i]),[1,0,0],[1,0,0],[1,0,0]]);
  }
  function rect(z,y,w,h,r,s){
    if(!s)return [[z-w/2,y-h/2],[z+w/2,y-h/2],[z+w/2,y+h/2],[z-w/2,y+h/2]];
    r=Math.min(r,w/2-.000001,h/2-.000001);
    const p=[];
    for(let j=0;j<4;j++){
      const cz=z+(j===0||j===3?1:-1)*(w/2-r),cy=y+(j<2?1:-1)*(h/2-r);
      for(let i=0;i<=s;i++){
        const a=(j+i/s)*Math.PI/2;p.push([cz+r*Math.cos(a),cy+r*Math.sin(a)]);
      }
    }
    return p;
  }
  function boite(piece,z,y,w,h,r,x0,x1,loin,b=.0004){
    const s=loin?0:3;
    const forme=d=>rect(z,y,w-2*d,h-2*d,Math.max(.000001,r-d),s);
    b=Math.min(b,w*.20,h*.20,(x1-x0)*.35);
    volume(piece,loin?[[x0,forme(0)],[x1,forme(0)]]:[[x0,forme(b)],[x0+b,forme(0)],[x1-b,forme(0)],[x1,forme(b)]]);
  }
  function disque(piece,z,y,r,x0,x1,loin){
    const n=loin?8:20, forme=rayon=>Array.from({length:n},(_,i)=>{const a=(i+.5)*Math.PI*2/n;return [z+rayon*Math.cos(a),y+rayon*Math.sin(a)];});
    const b=.00035;
    volume(piece,loin?[[x0,forme(r)],[x1,forme(r)]]:[[x0,forme(r-b)],[x0+b,forme(r)],[x1-b,forme(r)],[x1,forme(r-b)]]);
  }
  // Trait arqué fermé (contour extérieur puis intérieur), sans texture.
  function onde(piece,r,loin){
    const n=loin?2:8, p=[], z=-.0445, d=.00058;
    for(let i=0;i<=n;i++){const a=-.82+1.64*i/n;p.push([z+(r+d)*Math.cos(a),Y+(r+d)*Math.sin(a)]);}
    for(let i=n;i>=0;i--){const a=-.82+1.64*i/n;p.push([z+(r-d)*Math.cos(a),Y+(r-d)*Math.sin(a)]);}
    volume(piece,[[.0039,p],[.0047,p]]);
  }
  function barre(piece,a,b,largeur,x0,x1){
    const d=sub(b,a),l=Math.hypot(...d),v=[-d[1]*largeur/(2*l),d[0]*largeur/(2*l)];
    const p=[[a[0]+v[0],a[1]+v[1]],[a[0]-v[0],a[1]-v[1]],[b[0]-v[0],b[1]-v[1]],[b[0]+v[0],b[1]+v[1]]];
    volume(piece,[[x0,p],[x1,p]]);
  }
  B.poste['volume-slider']={
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.062,raccord:0},
    cliquer,
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,{volume:v,muet}=etat(o),pieces=[];
      const p=(nom,mat,couleur)=>{const q={nom:'poste-volume-slider-'+nom,tri:[],mat,couleur,groupe:'volume-slider'};pieces.push(q);return q;};
      // Coque satinée, fente sombre, insert ambre, molette à collerette.
      boite(p('coque',17,[.052,.044,.036]),.001,Y,.116,.020,.004,0,.0036,loin,.0007);
      if(!loin)boite(p('liseret',1.125,[.18,.12,.075]),(DEBUT+FIN)/2,Y,.0812,.006,.0028,.00345,.004,loin,.00015);
      boite(p('rail',7.375,[.018,.015,.013]),(DEBUT+FIN)/2,Y,.080,.0048,.0022,.0035,.0044,loin,.00025);
      const l=(FIN-DEBUT)*(muet?0:v);
      if(l>1e-6)boite(p('ambre',16,[1,.32,.022]),DEBUT+l/2,Y,l,.003,.0014,.00435,.005,loin||l<.00025,.00015);
      const z=DEBUT+(FIN-DEBUT)*v;
      disque(p('collerette',1.125,loin?(muet||v===0?[.12,.10,.08]:[.85,.35,.055]):[.32,.23,.14]),z,Y,.0042,.0046,.0062,loin);
      if(!loin)disque(p('cabochon',17,muet||v===0?[.12,.10,.08]:[.85,.35,.055]),z,Y,.0032,.0061,.0075,false);
      boite(p('bouton',7.375,[.038,.033,.027]),-.044,Y,.022,.015,.003,.0035,.0039,loin,.0001);
      const s=p('pavillon',1.125,[.64,.52,.36]);
      const silhouette=[[-.052,.008],[-.0485,.008],[-.0445,.0048],[-.0445,.0152],[-.0485,.012],[-.052,.012]];
      volume(s,[[.00385,silhouette],[.0047,silhouette]]);
      if(muet||v===0)barre(p('sourdine',16,[1,.32,.022]),[-.050,.016],[-.036,.004],.0012,.0048,.0055);
      else{
        const ondeP=p('ondes',1.125,[.64,.52,.36]);
        onde(ondeP,.004,loin);onde(ondeP,.008,loin);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
