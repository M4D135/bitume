(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='aileron-arriere-b';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mean=a=>mul(a.reduce(add,[0,0,0]),1/a.length);
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 392;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Volumes fermés par anneaux. Les bouchons et coupes de peinture ne
  // rabattent pas les normales du profil ; lissage angulaire des flancs.
  function loft(p,rings,cut=-1){
    const n=rings[0].length,k=rings.length,pts=rings.flat(),faces=[];
    for(let i=0;i<k-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;
      faces.push([[a,b,c],j===cut],[[a,c,d],j===cut]);
    }
    const a=pts.length,b=a+1;pts.push(mean(rings[0]),mean(rings[k-1]));
    for(let j=0;j<n;j++){
      const h=(j+1)%n,t=(k-1)*n;
      faces.push([[a,h,j],true],[[b,t+j,t+h],true]);
    }
    const origin=pts[0];
    let volume=0;
    for(const [[i,j,l]] of faces)volume+=dot(sub(pts[i],origin),cross(sub(pts[j],origin),sub(pts[l],origin)));
    if(volume<0)for(const [f] of faces)[f[1],f[2]]=[f[2],f[1]];
    const ns=pts.map(()=>[0,0,0]),norm=[];
    for(const [f,flat] of faces){
      const face=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));norm.push(face);
      if(!flat)for(let j=0;j<3;j++){
        const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);
        ns[i]=add(ns[i],mul(face,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const smooth=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    faces.forEach(([f,flat],i)=>{const face=norm[i];p.tri.push([...f.map(j=>pts[j]),...f.map(j=>flat||dot(smooth[j],face)<.04?face:smooth[j])]);});
  }
  const samples=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*(.5-.5*Math.cos(Math.PI*i/n)));
  // Profil à nez arrondi et extrados/intrados distincts, corde inclinée.
  function profil(t,s,z,g,v){
    const [x0,y0,dx,dy,e,c]=g, h=z/.517;
    const thick=t===0||t===1?0:5*e*(.2969*Math.sqrt(t)-.126*t-.3516*t*t+.2843*t**3-.1036*t**4);
    const camber=-c*Math.sin(Math.PI*t),l=Math.hypot(dx,dy),off=camber+s*thick;
    const bow=v[0]*(1-h*h)+v[1]*h+v[2]*h*(1-h*h);
    return [x0-dx*t+dy/l*off+v[3]*h*t,y0+dy*t+dx/l*off+bow,z];
  }
  function aile(p,g,v,a,b,n,m){
    const ts=samples(a,b,n),contour=ts.map(t=>[t,1]);
    for(let i=ts.length-1;i>=0;i--)if(ts[i]!==0&&ts[i]!==1)contour.push([ts[i],-1]);
    const rings=Array.from({length:m+1},(_,i)=>contour.map(([t,s])=>profil(t,s,-.517+1.034*i/m,g,v)));
    loft(p,rings,a===0&&b!==1?ts.length-1:a!==0&&b===1?contour.length-1:-1);
  }
  // Coins rayonnés en courbes quadratiques, tailles et galbes dissymétriques.
  function arrondir(poly,rayons,n){
    const out=[];
    poly.forEach((v,i)=>{const a=poly[(i+poly.length-1)%poly.length],b=poly[(i+1)%poly.length];
      const p=mix(v,a,rayons[i]/Math.hypot(...sub(a,v))),q=mix(v,b,rayons[i]/Math.hypot(...sub(b,v)));
      for(let j=0;j<=n;j++){const t=j/n;out.push(mix(mix(p,v,t),mix(v,q,t),t));}
    });return out;
  }
  function plaque(p,s,r,loin){
    const v=(r()-.5)*.003;
    const poly=[[.225,.559],[-.225,.56],[-.214,.157],[-.184,.14],[.206,.14],[.225,.168]];
    poly[1][1]+=Math.min(0,v);poly[2][0]+=v;poly[4][0]-=v;
    const q=arrondir(poly,[.009,.013,.017,.007,.012,.008].map(x=>x*(.83+.34*r())),loin?1:4);
    const c=mean(q.map(([x,y])=>[x,y,0]));
    const ring=(d,f)=>q.map(([x,y])=>[c[0]+(x-c[0])*f,c[1]+(y-c[1])*f,s*(d+.00045*Math.sin(9*x+3*y+v*300))]);
    const rings=[ring(.511,.982),ring(.513,1),ring(.5215,1),ring(.5235,.982)];
    if(s<0)rings.reverse();loft(p,rings);
  }
  function cyl(p,x,y,z0,z1,r,n,loin){
    const ring=(z,rad)=>Array.from({length:n},(_,i)=>{const a=2*Math.PI*i/n;return [x+rad*Math.cos(a),y+rad*Math.sin(a),z];});
    loft(p,loin?[ring(z0,r),ring(z1,r*.83)]:[ring(z0,r*.88),ring((z0+z1)/2,r),ring(z1,r*.83)]);
  }
  function mat(p,loin){
    const ring=(y,x,l,w)=>Array.from({length:loin?6:14},(_,i)=>{const a=2*Math.PI*i/(loin?6:14);return [x+l*Math.cos(a),y,w*Math.sin(a)*(.85+.15*Math.cos(a))];});
    loft(p,[ring(.010,.026,.072,.036),ring(.022,.026,.068,.035),ring(.25,-.01,.047,.021),ring(.423,-.052,.049,.024)]);
  }
  // Petits éclats de laque incrustés, plus nombreux près du bord d’attaque.
  function eclats(p,r){
    for(const s of [-1,1])for(let i=0;i<(s<0?7:4);i++){
      const x=i<4?.202+.012*r():-.195+.36*r(), y=i<4?.47+.062*r():.165+.055*r();
      const l=.004+.012*r(),w=.00065+.002*r(),a=(r()-.5)*.8;
      const q=Array.from({length:4},(_,j)=>{const t=j*Math.PI/2+.24*(r()-.5),d=.65+.35*r();const u=w*Math.cos(t)*d,v=l*Math.sin(t)*d;return [x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a)];});
      const ring=z=>q.map(([u,v])=>[u,v,s*z]);
      loft(p,s>0?[ring(.5225),ring(.5247)]:[ring(.5247),ring(.5225)]);
    }
  }
  function pied(p,loin){
    const q=arrondir([[.108,.046],[-.057,.046],[-.057,-.046],[.108,-.046]],[.012,.011,.010,.009],loin?1:3);
    const ring=(y,f)=>q.map(([x,z])=>[.025+(x-.025)*f,y,z*f]);
    loft(p,[ring(0,.92),ring(.004,1),ring(.011,.96)]);
    const selle=arrondir([[.009,.030],[-.105,.030],[-.105,-.030],[.009,-.030]],[.007,.010,.008,.006],loin?1:2);
    const anneau=(y,f)=>selle.map(([x,z])=>[-.048+(x+.048)*f,y,z*f]);
    loft(p,[anneau(.407,.88),anneau(.428,1)]);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const white=[.72,.62,.50],red=[.42,.022,.016];
    const plan=piece('plan-principal',16,white.slice()),flap=piece('volet',16,[.74,.65,.54]),stripe=piece('filet-rouge',16,red.slice());
    const variations=()=>[(r()-.5)*.003,(r()-.5)*.0024,(r()-.5)*.002,(r()-.5)*.0024];
    const g=[.197,.394,.296,.043,.044,.010],h=[-.073,.449,.137,.103,.023,.005];
    const v=variations(),w=variations();
    aile(plan,g,v,0,1,loin?6:22,loin?4:16);
    aile(stripe,h,w,0,.22,loin?2:6,loin?3:16);
    aile(flap,h,w,.22,1,loin?4:14,loin?3:16);
    const deriv=piece('derives',16,red.slice());
    plaque(deriv,-1,r,loin);plaque(deriv,1,r,loin);
    const support=piece('mat-central',17,[.037,.033,.029]);mat(support,loin);
    pied(piece('platine',17,[.068,.060,.052]),loin);
    const boulons=piece('fixations',1.125,[.25,.23,.20]);
    for(const s of [-1,1]){
      for(const [x,y] of [[.155,.401],[-.075,.428],[-.12,.484],[-.177,.524]]){
        const a=s*.522,b=s*.525;
        cyl(boulons,x+(r()-.5)*.003,y+(r()-.5)*.002,Math.min(a,b),Math.max(a,b),.0055,loin?4:10,loin);
      }
    }
    if(!loin){
      for(const x of [-.038,.089])for(const z of [-.033,.033]){
        const ring=(y,rad)=>Array.from({length:6},(_,i)=>{const a=i*Math.PI/3+.23+x*3;return [x+rad*Math.cos(a),y,z+rad*Math.sin(a)];});
        loft(boulons,[ring(.010,.0045),ring(.014,.004)]);
      }
      eclats(piece('eclats-laque',1.125,[.28,.24,.20]),r);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.05,souplesse:0,rayon:.58,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
