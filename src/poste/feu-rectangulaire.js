(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'feu-rectangulaire';
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l=Math.hypot(...a); return a.map(v=>v/l); };
  // x vers l'avant ; ouverture dans le plan yz ; ancrage y=0.
  function contour(x,h,w,c) {
    const yz=c ? [[-h,-w+c],[-h+c,-w],[h-c,-w],[h,-w+c],[h,w-c],[h-c,w],[-h+c,w],[-h,w-c]] : [[-h,-w],[h,-w],[h,w],[-h,w]];
    return yz.map(([y,z])=>[x,y+.04,z]);
  }
  // Lissage angulaire ; les plis rentrants gardent une normale de face.
  function mesh(piece,p,f,avant=0,optiques=[]) {
    const ns=p.map(()=>[0,0,0]);
    const fn=f.map(t=>{
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++) {
        const k=t[j],a=sub(p[t[(j+1)%3]],p[k]),b=sub(p[t[(j+2)%3]],p[k]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let i=0;i<3;i++) ns[k][i]+=n[i]*angle;
      }
      return n;
    });
    const smooth=ns.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(k=>p[k]),...t.map(k=>i<avant&&dot(optiques[k],fn[i])>.08?optiques[k]:dot(smooth[k],fn[i])>.08?smooth[k]:fn[i])]));
  }
  function joindre(f,a,b,n) {
    for(let i=0;i<n;i++) { const j=(i+1)%n; f.push([a+i,a+j,b+j],[a+i,b+j,b+i]); }
  }
  function profile(piece,rings,ferme) {
    const p=rings.flat(),n=rings[0].length,f=[];
    for(let i=0;i<rings.length-1;i++) joindre(f,i*n,(i+1)*n,n);
    const last=(rings.length-1)*n;
    if(ferme) joindre(f,last,0,n);
    else for(let j=1;j<n-1;j++) f.push([0,j+1,j],[last,last+j,last+j+1]);
    mesh(piece,p,f);
  }
  // Lentille opaque striée : les zones de teinte simulent le reflet de l'ampoule
  // à travers le verre, sans supposer de matériau transparent dans FERRO.
  function lentille(piece,zone,loin,debut=0,fin=loin?4:21) {
    const p=[],f=[],optiques=[],total=loin?5:22,rows=fin-debut+1;
    const relief=i=>loin?(i%2?.0009:0):[0,.00145,.00145][i%3];
    for(let i=debut;i<=fin;i++) {
      const t=i/(total-1),y=.0075+.065*t;
      const bord=.0795-.004*Math.max(0,1-Math.min(t,1-t)*10);
      const chaud=.003+.019*Math.max(0,1-((i-10.5)/5.5)**2)**.65;
      const z=loin?[-bord,bord]:zone===0?[-bord,-chaud]:zone===1?[-chaud,chaud]:[chaud,bord];
      const a=Math.max(0,i-1),b=Math.min(total-1,i+1);
      const pente=(relief(b)-relief(a))/((b-a)*.065/(total-1));
      for(const v of z) {
        p.push([.0264+relief(i)+.00065*(1-(v/.077)**2),y,v]);
        optiques.push(unit([1,-pente,.0013*v/.077**2]));
      }
    }
    for(let i=0;i<rows-1;i++) f.push([2*i,2*i+2,2*i+3],[2*i,2*i+3,2*i+1]);
    const avant=f.length,start=p.length;
    for(let i=0;i<start;i++) p.push([.0234,p[i][1],p[i][2]]);
    const bord=[];
    for(let i=0;i<rows;i++) bord.push(2*i);
    for(let i=rows-1;i>=0;i--) bord.push(2*i+1);
    for(let i=0;i<bord.length;i++) {
      const a=bord[i],b=bord[(i+1)%bord.length];
      f.push([start+a,start+b,b],[start+a,b,a]);
    }
    for(let i=0;i<rows-1;i++) f.push([start+2*i,start+2*i+3,start+2*i+2],[start+2*i,start+2*i+1,start+2*i+3]);
    mesh(piece,p,f,avant,optiques);
  }
  function ampoule(piece,loin) {
    const n=loin?4:8, p=[[.012,.04,0],[.0231,.04,0]],f=[];
    const rings=loin?1:2;
    for(let j=0;j<rings;j++) for(let i=0;i<n;i++) {
      const a=i*2*Math.PI/n;
      p.push([rings===1?.018:j===0?.0165:.0205,.04+.0065*Math.cos(a),.0075*Math.sin(a)]);
    }
    for(let i=0;i<n;i++) {
      const j=(i+1)%n,last=2+(rings-1)*n;
      f.push([0,2+j,2+i],[1,last+i,last+j]);
    }
    if(rings===2) joindre(f,2,2+n,n);
    mesh(piece,p,f);
  }
  function usure(graine) {
    let n=2166136261;
    if(typeof graine==='number'&&Number.isFinite(graine)) n=graine>>>0;
    else if(typeof graine==='string') for(let i=0;i<graine.length;i++) n=Math.imul(n^graine.charCodeAt(i),16777619);
    n=Math.imul(n^(n>>>16),0x45d9f3b); n=Math.imul(n^(n>>>16),0x45d9f3b);
    return .94+.12*((n^(n>>>16))>>>0)/4294967296;
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.20,souplesse:0,rayon:.10,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const pieces=[],s=usure(o.graine),c=loin?0:.004;
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const body=piece('boitier-chrome-terni',1.125,[.30*s,.33*s,.36*s]);
      profile(body,(loin?[[-.028,.04,.09],[.014,.04,.09]]:[[-.028,.036,.086],[-.024,.04,.09],[.009,.04,.09],[.014,.038,.088]]).map(([x,h,w])=>contour(x,h,w,c)),false);
      if(!loin) profile(piece('joint-noir',7.25,[.022,.025,.026]),[[.012,.0375,.0875],[.016,.0375,.0875],[.016,.034,.083],[.012,.034,.083]].map(([x,h,w])=>contour(x,h,w,.004)),true);
      profile(piece('cerclage',1.25,[.65,.68,.71]),[[.015,.037,.087],[.027,.037,.087],[.028,.032,.079],[.016,.032,.079]].map(([x,h,w])=>contour(x,h,w,c)),true);
      profile(piece('reflecteur-argent',1.25,[.79,.81,.82]),[[.015,.011,.017],[.018,.030,.076],[.023,.031,.078]].map(([x,h,w])=>contour(x,h,w,loin?0:.003)),true);
      ampoule(piece('ampoule-jaune',16,[.91,.54,.10]),loin);
      if(loin) lentille(piece('lentille-striee',16,[.60,.53,.35]),1,true);
      else {
        lentille(piece('lentille-gauche',16,[.66,.68,.63]),0,false);
        lentille(piece('lentille-centre-bas',16,[.66,.68,.63]),1,false,0,5);
        lentille(piece('lentille-centre-chaud',16,[.83,.66,.31]),1,false,5,16);
        lentille(piece('lentille-centre-haut',16,[.66,.68,.63]),1,false,16,21);
        lentille(piece('lentille-droite',16,[.66,.68,.63]),2,false);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
