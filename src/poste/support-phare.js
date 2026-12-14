(function(B){'use strict';B.poste=B.poste||{};
  // Deux supports inox, en mètres. Angle de tangage en degrés autour de z.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function face(p,a,b,c,na,nb,nc){
    if(dot(cross(sub(b,a),sub(c,a)),add(add(na,nb),nc))<0) p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  // Profil de révolution fermé. Normales de flanc lissées par les pentes
  // moyennes; les fonds conservent leur normale plane et leur arête nette.
  function profil(p,o,w,rings,n,phase=0,crans=false){
    const u=unit(cross(Math.abs(w[1])>.9?[0,0,1]:[0,1,0],w)), v=cross(w,u);
    const pts=[], ns=[];
    for(let k=0;k<rings.length;k++){
      const [h,r]=rings[k], a=rings[Math.max(0,k-1)], b=rings[Math.min(rings.length-1,k+1)];
      const pente=(b[1]-a[1])/(b[0]-a[0]);
      pts[k]=[];ns[k]=[];
      for(let j=0;j<n;j++){
        const t=phase+j*TAU/n, d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
        const q=crans&&j%2&&k>0?(k===rings.length-1?.90:.76):1;
        pts[k][j]=add(o,add(mul(w,h),mul(d,r*q)));
        ns[k][j]=unit(sub(d,mul(w,pente)));
      }
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n,a=pts[k][j],b=pts[k][l],c=pts[k+1][l],d=pts[k+1][j];
      const na=ns[k][j],nb=ns[k][l],nc=ns[k+1][l],nd=ns[k+1][j];
      if(crans&&k===1){
        let nf=unit(cross(sub(b,a),sub(c,a)));
        if(dot(nf,na)<0)nf=mul(nf,-1);
        face(p,a,b,c,nf,nf,nf);face(p,a,c,d,nf,nf,nf);
      }else{face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
    }
    for(const k of [0,rings.length-1]){
      const normal=mul(w,k?1:-1);
      for(let j=1;j<n-1;j++)face(p,pts[k][0],pts[k][j],pts[k][j+1],normal,normal,normal);
    }
  }
  function sphere(p,c,r,n,m,scale=[1,1,1]){
    const pos=d=>add(c,d.map((x,i)=>x*r*scale[i])), normal=d=>unit(d.map((x,i)=>x/scale[i]));
    const dirs=[],pts=[];
    for(let k=1;k<m;k++){
      const t=k*Math.PI/m, ring=[];
      for(let j=0;j<n;j++){const a=j*TAU/n;ring.push([Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)]);}
      dirs.push(ring);pts.push(ring.map(pos));
    }
    const top=[0,1,0],bottom=[0,-1,0],last=dirs.length-1;
    for(let j=0;j<n;j++){
      const l=(j+1)%n;
      face(p,pos(top),pts[0][j],pts[0][l],top,normal(dirs[0][j]),normal(dirs[0][l]));
      face(p,pos(bottom),pts[last][l],pts[last][j],bottom,normal(dirs[last][l]),normal(dirs[last][j]));
      for(let k=0;k<last;k++){
        const a=pts[k][j],b=pts[k][l],c=pts[k+1][l],d=pts[k+1][j];
        const na=normal(dirs[k][j]),nb=normal(dirs[k][l]),nc=normal(dirs[k+1][l]),nd=normal(dirs[k+1][j]);
        face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);
      }
    }
  }
  function phase(graine){
    let h=46;
    if(typeof graine==='number'&&Number.isFinite(graine))h=graine>>>0;
    else if(typeof graine==='string'){h=2166136261;for(let i=0;i<graine.length;i++)h=Math.imul(h^graine.charCodeAt(i),16777619);}
    h=Math.imul(h^(h>>>16),0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);
    return ((h^(h>>>16))>>>0)/4294967296*TAU;
  }
  B.poste['support-phare']={
    placement:{recul:[0,0],pas:.26,souplesse:0,rayon:.14,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const borner=a=>Math.max(-10,Math.min(15,Number.isFinite(a)?a:Number.isFinite(o.angle)?o.angle:0))*Math.PI/180;
      const y=[0,1,0], phi=phase(o.graine);
      const pieces=[], piece=(nom,mat,couleur)=>{const p={nom:'poste-support-phare-'+nom,tri:[],mat,couleur,groupe:'support-phare'};pieces.push(p);return p;};
      for(const s of [-1,1]){
        const suffix=s<0?'gauche':'droite', z=s*.075, base=[0,0,z], pivot=[0,.057,z];
        const angle=borner(s<0?o.angleGauche:o.angleDroite), w=[Math.sin(angle),Math.cos(angle),0];
        const pied=piece('embase-'+suffix,1.125,[.44,.46,.47]);
        const boule=piece('rotule-'+suffix,1.25,[.62,.64,.65]);
        const tige=piece('porte-phare-'+suffix,1.125,[.51,.53,.54]);
        const molette=piece('molette-'+suffix,1.125,[.36,.38,.39]);
        profil(pied,base,y,loin?[[0,.027],[.044,.016]]:[[0,.024],[.002,.027],[.008,.027],[.011,.015],[.044,.016]],loin?4:10);
        sphere(boule,pivot,.018,loin?4:12,loin?2:4);
        profil(tige,pivot,w,loin?[[.013,.009],[.043,.013]]:[[.013,.009],[.036,.008],[.043,.013]],loin?4:7);
        if(loin)sphere(molette,[0,.044,z+s*.026],.016,4,2,[1,1,.65]);
        else profil(molette,[0,.044,z],[0,0,s],[[.012,.009],[.018,.017],[.034,.017],[.037,.014]],12,phi+s*.13,true);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
