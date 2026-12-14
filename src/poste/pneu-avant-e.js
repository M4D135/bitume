(function(B){'use strict';B.poste=B.poste||{};
  // Pneu avant slick : axe z, moyeu à y=.31, sans jante ni lettrage.
  const TAU=2*Math.PI, NOM='pneu-avant-e', R=.31;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v!=='string')return 677;
    let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
    return h>>>0;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Coupe (z, rayon) fermée : talon, flanc gonflé, épaule et bande de roulement.
  function coupe(loin){
    const demi=loin?[[-.144,.180],[-.164,.194],[-.170,.249],[-.153,.295],[-.108,.3092]]:
      [[-.144,.180],[-.160,.181],[-.164,.185],[-.161,.195],[-.166,.218],[-.170,.249],[-.162,.287],[-.145,.303],[-.116,.3092]];
    const sym=demi.slice().reverse().map(([z,r])=>[-z,r]);
    return loin?demi.concat([[0,.310]],sym):demi.concat([[0,.310]],sym,[[0,.177]]);
  }
  function point(a,z,r){return [r*Math.cos(a),R+r*Math.sin(a),z];}
  function tore(piece,p,n){
    const m=p.length, sommets=[], normales=[];
    for(let k=0;k<m;k++){
      const a=p[(k+m-1)%m],b=p[k],c=p[(k+1)%m];
      const u=unit([b[0]-a[0],a[1]-b[1]]),v=unit([c[0]-b[0],b[1]-c[1]]);
      const q=unit([u[0]+v[0],u[1]+v[1]]);
      for(let i=0;i<n;i++){
        const t=i*TAU/n;
        sommets.push(point(t,b[0],b[1]));normales.push([q[0]*Math.cos(t),q[0]*Math.sin(t),q[1]]);
      }
    }
    const tri=(a,b,c)=>piece.tri.push([sommets[a],sommets[b],sommets[c],normales[a],normales[b],normales[c]]);
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%m)*n+(i+1)%n,d=((k+1)%m)*n+i;
      tri(a,b,c);tri(a,c,d);
    }
  }
  // Petits volumes fermés, noyés dans le pneu ; leur peau seule dépasse.
  // La coupe de la bande est interpolée, ainsi que les facettes angulaires.
  function peau(t,z,n){
    const a=Math.abs(z),r=a<=.116?.310-.0008*a/.116:.3092-.0062*(a-.116)/.029;
    const s=t*n/TAU,k=Math.floor(s),f=s-k,A=point(k*TAU/n,z,r),C=point((k+1)*TAU/n,z,r);
    return A.map((v,i)=>v+(C[i]-v)*f);
  }
  function detail(piece,t,z,l,w,h,angle,n,rng){
    const pos=(u,v,d)=>{
      const a=t+(u*Math.cos(angle)-v*Math.sin(angle))/R;
      const b=z+u*Math.sin(angle)+v*Math.cos(angle),p=peau(a,b,n);
      return [p[0]+d*Math.cos(a),p[1]+d*Math.sin(a),p[2]];
    };
    const p=[pos(0,0,h),pos(0,0,-.00075)],f=[];
    for(let j=0;j<6;j++){
      const a=j*TAU/6,s=.82+.18*rng();
      p.push(pos(l*Math.cos(a)*s,w*Math.sin(a)*s,.00012));
    }
    // Les deux peaux ont leurs normales lissées séparément au bord enterré.
    for(let cote=0;cote<2;cote++){
      const ns=p.map(()=>[0,0,0]);f.length=0;
      for(let j=0;j<6;j++){
        const a=cote,b=2+(cote?(j+1)%6:j),c=2+(cote?j:(j+1)%6);
        const v=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));f.push([a,b,c,v]);
        for(const i of [a,b,c])for(let q=0;q<3;q++)ns[i][q]+=v[q];
      }
      for(const [a,b,c,v] of f){
        const normale=i=>{const u=unit(ns[i]);return dot(u,v)>0?u:v;};
        piece.tri.push([p[a],p[b],p[c],normale(a),normale(b),normale(c)]);
      }
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.68,souplesse:0,rayon:.31,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?20:56,rng=alea(seed(o.graine));
      const pieces=[];
      const piece=(nom,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat:7.25,couleur,groupe:NOM};pieces.push(p);return p;};
      tore(piece('carcasse',[.056,.060,.068]),coupe(loin),n);
      if(loin)return pieces;
      const traces=piece('usure',[.045,.047,.051]),gomme=piece('gomme-rapportee',[.041,.044,.047]),poussiere=piece('gomme-grisee',[.074,.072,.069]);
      for(let i=0;i<34;i++){
        let t=(i+.12+.76*rng()-(i%7===6?.54:0))*TAU/34;
        // Aucun débris saillant au contact du sol.
        if(Math.abs(t-1.5*Math.PI)<.18)t+=.23;
        const z=(rng()-.5)*.218,trace=i%2===0;
        const l=trace?.013+.012*rng():.0035+.006*rng();
        const w=trace?.0009+.0011*rng():.002+.003*rng();
        detail(trace?traces:i%5===0?poussiere:gomme,t,z,l,w,trace?.00052:.0009+.0006*rng(),trace?(rng()-.5)*.38:(rng()-.5)*1.8,n,rng);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
