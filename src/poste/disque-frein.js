(function(B){'use strict';
  B.poste=B.poste||{};
  // Frein de compétition, diamètre 340 mm, axe de roue z, posé sur y=0.
  const TAU=2*Math.PI, R=.17, H=R;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const pol=(r,a,z)=>[r*Math.cos(a),H+r*Math.sin(a),z];
  const rad=a=>[Math.cos(a),Math.sin(a),0];
  const clamp=x=>Math.max(0,Math.min(1,x));
  function seed(g){if(Number.isFinite(g))return g>>>0;let s=2166136261;
    if(typeof g==='string')for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);
    return s>>>0;}
  function tri(p,a,b,c,na,nb,nc){
    const n=cross(sub(b,a),sub(c,a));
    if(!na)na=nb=nc=unit(n);
    if(dot(n,add(add(na,nb),nc))<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb=na,nc=na,nd=na){
    tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);
  }
  // Extrusion convexe, coins mécaniques nets, faces et chants distincts.
  function prism(p,xy,z0,z1){
    const a=xy.map(v=>[...v,z0]),b=xy.map(v=>[...v,z1]),n=a.length;
    for(let i=1;i<n-1;i++){tri(p,a[0],a[i],a[i+1],[0,0,-1],[0,0,-1],[0,0,-1]);
      tri(p,b[0],b[i],b[i+1],[0,0,1],[0,0,1],[0,0,1]);}
    for(let i=0;i<n;i++){const j=(i+1)%n,d=sub(a[j],a[i]),nn=unit([d[1],-d[0],0]);quad(p,a[i],a[j],b[j],b[i],nn);}
  }
  // Congés usinés : chanfreins du corps d'étrier, sans lisser la face plane.
  function bevel(p,xy,z0,z1){
    const c=xy.reduce((s,v)=>[s[0]+v[0]/xy.length,s[1]+v[1]/xy.length],[0,0]);
    const inner=xy.map(v=>mix(c,v,.91));
    const e=Math.min(.003,(z1-z0)*.22);
    const rings=[inner,xy,xy,inner].map((r,i)=>r.map(v=>[...v,[z0,z0+e,z1-e,z1][i]]));
    for(let i=1;i<xy.length-1;i++){
      tri(p,rings[0][0],rings[0][i],rings[0][i+1],[0,0,-1],[0,0,-1],[0,0,-1]);
      tri(p,rings[3][0],rings[3][i],rings[3][i+1],[0,0,1],[0,0,1],[0,0,1]);
    }
    for(let k=0;k<3;k++)for(let i=0;i<xy.length;i++){
      const j=(i+1)%xy.length,a=rings[k][i],b=rings[k][j],d=rings[k+1][i],e=rings[k+1][j];
      const n=unit(cross(sub(b,a),sub(d,a)));quad(p,a,b,e,d,n);
    }
  }
  const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  function lathe(p,profile,n){
    const rings=profile.map(([r,z])=>Array.from({length:n},(_,i)=>pol(r,i*TAU/n,z)));
    for(let k=0;k<profile.length;k++){
      const l=(k+1)%profile.length,dr=profile[l][0]-profile[k][0],dz=profile[l][1]-profile[k][1];
      for(let i=0;i<n;i++){const j=(i+1)%n;
        const nn=t=>unit([dz*Math.cos(t*TAU/n),dz*Math.sin(t*TAU/n),-dr]);
        quad(p,rings[k][i],rings[k][j],rings[l][j],rings[l][i],nn(i),nn(j),nn(j),nn(i));}
    }
  }
  // Chaque secteur forme un anneau autour d'un vrai perçage. Les bords des
  // cellules adjacentes se rejoignent exactement, sans cloisons internes.
  function plate(p,z0,z1,n,detail,phase){
    const edge=detail?R-.0012:R,rows=detail?[.082,.126,edge]:[.082,R], A=[0,0,1], D=[0,0,-1];
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=((i+1)%n)*TAU/n,m=(i+.5)*TAU/n;
      for(let k=0;k<rows.length-1;k++){
        const r=rows[k],s=rows[k+1],q=(r+s)/2;
        const rim=detail?[[r,a],[q,a],[s,a],[s,m],[s,b],[q,b],[r,b],[r,m]]:[[r,a],[s,a],[s,b],[r,b]];
        const center=pol(q,m+(detail?(k?.095:-.095)*TAU/n:0),0),hr=detail?.0044+phase*.00045:.007;
        const outline=rim.map(([u,t])=>pol(u,t,0));
        const hole=outline.map(v=>{const d=unit(sub(v,center));return add(center,mul(d,hr));});
        const at=(v,z)=>[v[0],v[1],z], inward=v=>unit(sub(center,v));
        for(let j=0;j<rim.length;j++){
          const l=(j+1)%rim.length,u=outline[j],v=outline[l],h=hole[j],g=hole[l];
          quad(p,at(u,z0),at(v,z0),at(g,z0),at(h,z0),D);
          quad(p,at(u,z1),at(v,z1),at(g,z1),at(h,z1),A);
          quad(p,at(h,z0),at(g,z0),at(g,z1),at(h,z1),inward(h),inward(g),inward(g),inward(h));
        }
      }
      const angles=detail?[a,m,b]:[a,b];
      for(const r of [.082,edge])for(let j=0;j<angles.length-1;j++){
        const u=angles[j],v=angles[j+1],sign=r===edge?1:-1;
        const profile=detail&&r===edge?[[edge,z0],[R,z0+.0012],[R,z1-.0012],[edge,z1]]:[[r,z0],[r,z1]];
        for(let k=0;k<profile.length-1;k++){
          const [r0,h0]=profile[k],[r1,h1]=profile[k+1],dr=r1-r0,dz=h1-h0;
          const norm=a=>unit([sign*dz*Math.cos(a),sign*dz*Math.sin(a),-sign*dr]);
          quad(p,pol(r0,u,h0),pol(r0,v,h0),pol(r1,v,h1),pol(r1,u,h1),norm(u),norm(v),norm(v),norm(u));
        }
      }
    }
  }
  // Tube à section circulaire, repère transporté le long du trajet.
  function tube(p,points,r,n){
    const rings=[],norms=[],axes=[];let previous;
    for(let i=0;i<points.length;i++){
      const w=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
      const u=previous?unit(sub(previous,mul(w,dot(previous,w)))):unit(cross(Math.abs(w[2])<.9?[0,0,1]:[0,1,0],w)),v=cross(w,u);previous=u;
      axes.push(w);norms.push(Array.from({length:n},(_,j)=>add(mul(u,Math.cos(j*TAU/n)),mul(v,Math.sin(j*TAU/n)))));
      rings.push(norms[i].map(d=>add(points[i],mul(d,r))));
    }
    for(let i=0;i<points.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n;quad(p,rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j],norms[i][j],norms[i][k],norms[i+1][k],norms[i+1][j]);}
    const last=points.length-1;
    for(const i of [0,last])for(let j=1;j<n-1;j++){
      const v=mul(axes[i],i===0?-1:1);tri(p,rings[i][0],rings[i][j],rings[i][j+1],v,v,v);}
  }
  const circ=(x,y,r,n)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*TAU/n),y+r*Math.sin(i*TAU/n)]);
  // Bézier cubique : tuyau souple déporté derrière l'étrier.
  function route(t){const a=[-.175,.219,.031],b=[-.236,.229,.05],c=[-.224,.284,.028],d=[-.179,.3,.012];
    return mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t);}
  B.poste['disque-frein']={
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.27,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const chaleur=Number.isFinite(o.chaleur)?clamp(o.chaleur):0,phase=(seed(o.graine)%997)/997;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-disque-frein-'+nom,tri:[],mat,couleur,groupe:'disque-frein'};pieces.push(p);return p;};
      const chaleurVisible=chaleur*chaleur;
      const t=chaleurVisible,u=1-t;
      const piste=piece('pistes-percees',1.125,[.32+.63*t,.34*u*u*u+.035*t,.36*u*u*u*u+.006*t]);
      // Canal d'émission linéaire distinct du matériau, à transmettre au shader FERRO.
      piste.emission=chaleurVisible*.92;
      for(const z of [-.019,.009])plate(piste,z,z+.010,loin?8:20,!loin,phase);
      const ailettes=piece('ailettes',7,[.075,.068,.061]);
      for(let i=0,n=loin?4:18;i<n;i++){
        const a=i*TAU/n,xy=[[.085,a],[.164,a+.12],[.164,a+.148],[.085,a+.055]].map(([r,t])=>pol(r,t,0).slice(0,2));
        prism(ailettes,xy,-.009,.009);
      }
      const bol=piece('cuvelage',1.125,[.105,.12,.138]);
      lathe(bol,loin?[[.034,-.012],[.086,-.012],[.086,.009],[.056,.041],[.034,.041]]:
        [[.034,-.012],[.087,-.012],[.087,.009],[.066,.013],[.056,.041],[.034,.041]],loin?8:32);
      const etrier=piece('etrier',17,[.38,.035,.018]);
      const contour=loin?rect(-.19,.119,-.107,.221):[[-.185,.126],[-.158,.113],[-.122,.126],[-.108,.145],[-.108,.195],[-.122,.214],[-.158,.227],[-.185,.214],[-.196,.195],[-.196,.145]];
      const coque=loin?prism:bevel;coque(etrier,contour,-.043,-.021);coque(etrier,contour,.021,.043);
      prism(etrier,rect(-.198,.138,-.174,.202),-.021,.021);
      const pads=piece('plaquettes',7,[.038,.033,.026]);
      for(const z of [-.022,.019])prism(pads,rect(-.165,.133,-.117,.207),z,z+.003);
      const pistons=piece('quatre-pistons',1.25,[.32,.34,.35]);
      for(const y of [.148,.192])for(const s of [-1,1]){
        coque(pistons,circ(-.147,y,.013,loin?3:8),s<0?-.049:.043,s<0?-.043:.049);
      }
      const gaine=piece('durite',7.25,[.022,.023,.024]);
      const seg=loin?3:18;const pts=Array.from({length:seg+1},(_,i)=>route(i/seg));
      tube(gaine,pts,.0041,loin?3:8);
      if(!loin){
        const braid=piece('tresse-inox',1.125,[.29,.31,.32]);
        // Deux brins hélicoïdaux de sens opposés, six tours sur le flexible.
        for(const s of [-1,1]){
          const pts=Array.from({length:73},(_,i)=>{const t=i/72,c=route(t),w=unit(sub(route(Math.min(1,t+.001)),route(Math.max(0,t-.001)))),u=unit(cross([0,0,1],w)),v=cross(w,u),a=s*t*TAU*6+(s>0?Math.PI:0);
            return add(c,add(mul(u,.00435*Math.cos(a)),mul(v,.00435*Math.sin(a))));});
          tube(braid,pts,.00062,3);
        }
        const raccord=piece('raccords',1.25,[.43,.44,.45]);
        tube(raccord,[route(0),route(.085)],.0061,8);tube(raccord,[route(.93),route(1)],.0061,8);
        const vis=piece('boulonnerie',1.25,[.36,.38,.4]);
        for(let i=0;i<5;i++){const a=i*TAU/5,xy=pol(.047,a,0);prism(vis,circ(xy[0],xy[1],.0058,6),.041,.047);}
        for(const y of [.128,.212])for(const s of [-1,1])prism(vis,circ(-.17,y,.004,6),s<0?-.047:.043,s<0?-.043:.047);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
