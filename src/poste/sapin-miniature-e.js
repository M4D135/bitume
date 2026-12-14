(function(B){'use strict';B.poste=B.poste||{};
  const NOM='sapin-miniature-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Enveloppe fermée par deux pointes et une ceinture ; lissage par angle.
  function volume(piece,a,b,ring){
    const p=[a,b,...ring], n=p.map(()=>[0,0,0]), f=[];
    const c=mul(p.reduce(add,[0,0,0]),1/p.length);
    for(let i=0;i<ring.length;i++){
      const j=2+i,k=2+(i+1)%ring.length;f.push([0,j,k],[1,k,j]);
    }
    const faces=f.map(t=>{
      let v=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(dot(v,sub(p[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];v=mul(v,-1);}
      v=unit(v);
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),w=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
      return v;
    });
    const ns=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(ns[j],faces[i])>1e-7?ns[j]:faces[i])]));
  }
  const palettes={
    printemps:[[.026,.041,.009],[.055,.084,.016],[.104,.133,.029],[.167,.183,.043]],
    ete:[[.021,.034,.007],[.041,.061,.012],[.074,.095,.019],[.111,.124,.027]],
    automne:[[.022,.031,.007],[.050,.060,.013],[.095,.087,.017],[.150,.096,.016]],
    hiver:[[.018,.027,.009],[.039,.049,.015],[.071,.074,.025],[.106,.094,.035]]
  };
  B.poste[NOM]={placement:{recul:[.55,3.8],pas:.95,souplesse:.20,rayon:.43,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, r=rng(seed(o.graine)), loin=o.niveau===1;
      const pal=Object.hasOwn(palettes,o.saison)?palettes[o.saison]:palettes.automne;
      const pieces=[], map=Object.create(null);
      const piece=(nom,mat,couleur)=>map[nom]||(map[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM},pieces.push(map[nom]),map[nom]);
      const feu=i=>piece('aiguilles-'+i,27,pal[i]);
      const tronc=piece('tronc',26,[.050,.036,.026]);
      const phase=r()*TAU, lx=(r()-.5)*.045,lz=(r()-.5)*.045;
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const centre=y=>[lx*y*y+vent*.035*y*y,y,lz*y*y];
      const pol=(y,rayon,a)=>add(centre(y),[rayon*Math.cos(a),0,rayon*Math.sin(a)]);
      const ring=(y,rayon,n,az)=>Array.from({length:n},(_,i)=>pol(y,rayon,az+i*TAU/n));
      volume(tronc,centre(0),centre(1.09),ring(0,.026,loin?3:6,phase));
      // Sept verticilles partagent leurs hauteurs entre les deux LOD.
      for(let k=0;k<7;k++){
        const q=rng(seed(o.graine)^Math.imul(k+1,0x9e3779b1));
        const t=k/6, y=.285+.108*k+(q()-.5)*.024;
        const rayon=(.378-.289*t)*(.92+.15*q()), az=phase+k*2.39996323+(q()-.5)*.35;
        if(loin){
          const couronne=Array.from({length:4},(_,j)=>pol(y-.058*(1-.5*t)+(q()-.5)*.035,rayon*(.81+.19*q()),az+j*TAU/4));
          volume(feu(k%3),centre(y+.19-.035*t),centre(y-.103+.037*t),couronne);
        }else{
          for(let j=0;j<5;j++){
            const a=az+j*TAU/5+(r()-.5)*.36, l=rayon*(.79+.21*r());
            const h=y+(r()-.5)*.046, chute=(.055+.065*r())*(1-.45*t);
            const root=pol(h+.050,.011,a), tip=pol(h-chute,l,a);
            const mid=pol(h-.012,l*(.49+.12*r()),a);
            const width=l*(.43+.09*r()), thick=(.041+.015*r())*(1-.45*t);
            const d=[Math.cos(a),0,Math.sin(a)], v=[-d[2],0,d[0]];
            const belt=Array.from({length:4},(_,i)=>{
              const q=i*TAU/4, s=Math.sin(q), c=Math.cos(q);
              return add(mid,add(mul(v,width*s),[d[0]*l*.055*s,thick*c,d[2]*l*.055*s]));
            });
            const u=r(), i=j===((k+1)%5)?3:u<.24?0:u<.76?1:2;
            volume(feu(i),root,tip,belt);
            // Les extrémités latérales brisent le contour sans aiguilles individuelles.
            if(j<3){
              const signe=(j+k)%2?1:-1, aa=a+signe*(.45+.23*r());
              const b=pol(h-.018,l*.36,a), e=pol(h-chute*.73,l*(.89+.10*r()),aa);
              const m=mul(add(b,e),.5), w=unit(cross(sub(e,b),[0,1,0]));
              const dd=l*.13;
              volume(feu(i===0?1:i===3?2:i),b,e,[add(m,[0,.018*(1-.5*t),0]),add(add(m,mul(w,dd)),[0,-.008,0]),add(add(m,mul(w,-dd)),[0,-.008,0])]);
            }
          }
        }
      }
      volume(feu(2),centre(1.2),centre(.905),ring(1.023,.050,loin?4:6,phase+.31));
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
