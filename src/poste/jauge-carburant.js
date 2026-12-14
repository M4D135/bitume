(function(B){'use strict';B.poste=B.poste||{};
  // 70 x 50 mm, face vers le pilote (-x), axe z horizontal, pied y=0.
  const N='jauge-carburant', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const world=(u,v,d)=>[-d,v+.025,u];
  function rng(g){
    let s=typeof g==='number'&&Number.isFinite(g)?g>>>0:2166136261;
    if(typeof g==='string')for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Contours antihoraires vus de l'habitacle. La transformation conserve le sens.
  function rect(w,h,r,k){
    const p=[];
    for(let q=0;q<4;q++)for(let i=0;i<=k;i++){
      const a=(q+i/k)*Math.PI/2;
      p.push([(q===0||q===3?1:-1)*(w-r)+r*Math.cos(a),(q<2?1:-1)*(h-r)+r*Math.sin(a)]);
    }return p;
  }
  function ellipse(u,v,rx,ry,n,phase=0){return Array.from({length:n},(_,i)=>{const a=phase+TAU*i/n;return [u+rx*Math.cos(a),v+ry*Math.sin(a)];});}
  // Extrusion solide ou profil annulaire fermé. Normales lissées sur les
  // chanfreins, faces planes conservées pour les aplats d'impression.
  function loft(piece,rings,closed=false,smooth=true){
    const n=rings[0][0].length, m=rings.length, p=[], f=[];
    for(const [loop,d] of rings)for(const [u,v] of loop)p.push(world(u,v,d));
    for(let k=0;k<(closed?m:m-1);k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%m)*n+(i+1)%n,e=((k+1)%m)*n+i;
      f.push([a,b,c,0],[a,c,e,0]);
    }
    if(!closed)for(const k of [0,m-1]){
      const loop=rings[k][0], centre=loop.reduce((a,b)=>[a[0]+b[0]/n,a[1]+b[1]/n],[0,0]);
      const c=p.push(world(...centre,rings[k][1]))-1;
      for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n;f.push(k?[c,a,b,1]:[c,b,a,1]);}
    }
    const normals=p.map(()=>[0,0,0]);
    const faces=f.map(([a,b,c,flat])=>{
      const d=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      if(!flat&&smooth){const ids=[a,b,c];for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        normals[i]=normals[i].map((x,k)=>x+angle*d[k]);
      }}
      return d;
    });
    f.forEach(([a,b,c,flat],i)=>{const d=faces[i];const normal=j=>{
      if(flat||!smooth||Math.hypot(...normals[j])<1e-10)return d.slice();
      const v=unit(normals[j]);return dot(v,d)>1e-6?v:d.slice();
    };piece.tri.push([p[a],p[b],p[c],normal(a),normal(b),normal(c)]);});
  }
  const solid=(p,loop,a,b,s=false)=>loft(p,[[loop,a],[loop,b]],false,s);
  const profile=(p,rows,k,closed=false)=>loft(p,rows.map(([w,h,r,d])=>[rect(w,h,r,k),d]),closed);
  function barre(p,u,v,a,l,w,d,h){
    const c=Math.cos(a),s=Math.sin(a),q=[[-l/2,-w/2],[l/2,-w/2],[l/2,w/2],[-l/2,w/2]];
    solid(p,q.map(([x,y])=>[u+x*c-y*s,v+x*s+y*c]),d,d+h);
  }
  function anneau(p,u,v,rx,ry,n,d,w,h){
    const e=(x,y)=>ellipse(u,v,x,y,n);
    loft(p,[[e(rx-w,ry-w),d],[e(rx,ry),d],[e(rx,ry),d+h],[e(rx-w,ry-w),d+h]],true);
  }
  B.poste[N]={placement:{recul:[0,0],pas:.10,souplesse:0,rayon:.043,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),k=loin?2:10,pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+N+'-'+nom,tri:[],mat,couleur,groupe:N};pieces.push(p);return p;};
    const remplissage=.60+.18*(r()-.5),bu=.022+(r()-.5)*.001,bv=.014+(r()-.5)*.001;
    const corps=piece('boitier',7.375,[.018,.015,.013]);
    profile(corps,loin?[[.0342,.0242,.0065,-.019],[.0342,.0242,.0065,-.002]]:
      [[.033,.023,.006,-.019],[.0342,.0242,.0065,-.017],[.0342,.0242,.0065,-.003],[.033,.023,.006,-.002]],k);
    const cadre=piece('cerclage',1.125,[.20,.16,.115]);
    profile(cadre,loin?[[.0303,.0203,.005,-.003],[.035,.025,.007,-.003],[.035,.025,.007,.004],[.0303,.0203,.005,.004]]:
      [[.0303,.0203,.005,-.003],[.0344,.0244,.0068,-.003],[.035,.025,.007,-.0018],[.035,.025,.007,.0022],[.0344,.0244,.0066,.004],[.0312,.0212,.0058,.004],[.0303,.0203,.005,.0031],[.0303,.0203,.005,-.0018]],k,true);
    const fond=piece('email-creme',18.125,[.72,.59,.39]);
    solid(fond,rect(.0307,.0207,.0056,k),-.0017,.0005);
    if(!loin){
      const joint=piece('joint-vitre',7.25,[.035,.025,.017]);
      profile(joint,[[.0299,.0199,.0049,.0006],[.03065,.02065,.0054,.0006],[.03065,.02065,.0054,.0020],[.0299,.0199,.0049,.0020]],k,true);
      const tache=piece('patine-ambre',18.125,[.58,.44,.27]);
      const grain=piece('patine-claire',18.125,[.76,.64,.44]);
      for(let i=0;i<64;i++){
        const u=(r()-.5)*.056,v=(r()-.5)*.035,rx=.000045+r()*.00022,ry=rx*(.35+r()*.55);
        solid(i%3?grain:tache,ellipse(u,v,rx,ry,5,r()*TAU),.00048,.00051);
      }
    }
    const encre=piece('graduations',18.125,[.045,.033,.022]);
    const reserve=piece('reserve',18.125,[.32,.045,.024]);
    const count=loin?8:16;
    for(let i=0;i<=count;i++){
      const a=(155-130*i/count)*Math.PI/180,major=i%(count/4)===0;
      const l=major?.0040:.0022,rad=.023-l/2;
      barre(i<=count/8?reserve:encre,rad*Math.cos(a),-.010+rad*Math.sin(a),a,l,major?.00072:.00038,.00049,.00010);
    }
    // Vide et plein : cercle creux et disque, sans glyphes lisibles.
    anneau(encre,-.0245,-.0095,.0018,.0018,loin?5:12,.00049,.00038,.00010);
    solid(encre,ellipse(.0245,-.0095,.0018,.0018,loin?5:12),.00049,.00059);
    const a=(155-130*remplissage)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    const aiguille=piece('aiguille-laiton',1.125,[.43,.21,.045]);
    const forme=[[-.004,-.0010],[.003,-.00068],[.0208,-.00018],[.022,0],[.0208,.00018],[.003,.00068],[-.004,.0010]];
    solid(aiguille,forme.map(([u,v])=>[u*c-v*s,-.010+u*s+v*c]),.00115,.00175);
    const axe=piece('moyeu-laiton',1.25,[.40,.23,.065]);
    if(loin)solid(axe,ellipse(0,-.010,.00245,.00245,6),.0007,.00235,true);
    else loft(axe,[[ellipse(0,-.010,.00245,.00245,20),.0007],[ellipse(0,-.010,.00245,.00245,20),.00195],[ellipse(0,-.010,.00185,.00185,20),.00235]]);
    // Pas de verre transparent dans la palette : contour de la bulle et
    // reflets de surface, sans plaque opaque devant les graduations.
    const bulle=piece('bulle-menisque',1.125,[.37,.32,.24]);
    anneau(bulle,bu,bv,.0020,.00135,loin?6:28,.00245,.00022,.00016);
    if(!loin){
      const reflet=piece('reflets-vitre',1.25,[.78,.74,.64]);
      // Croissant de lumière sur le ménisque et mince reflet du vitrage.
      for(let i=0;i<8;i++){
        const t=(52+i*12)*Math.PI/180;
        const w=.00009+.00012*Math.sin(Math.PI*(i+.5)/8);
        barre(reflet,bu+.00189*Math.cos(t),bv+.00124*Math.sin(t),Math.atan2(.00124*Math.cos(t),-.00189*Math.sin(t)),.00035,w,.00260,.00005);
      }
      barre(reflet,-.020,.0187,0,.011,.00013,.0030,.000045);
      barre(reflet,-.0254,.0179,.40,.0016,.00011,.0030,.000045);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
