(function(B){'use strict';B.poste=B.poste||{};
  const NOM='feuillu-miniature-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Composantes fermées, normales pondérées par angle, indépendantes entre bouquets.
  function mesh(piece,p,faces,individuel=false){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length), n=p.map(()=>[0,0,0]);
    const inverse=!individuel&&faces.reduce((s,f)=>s+dot(sub(p[f[0]],c),cross(sub(p[f[1]],c),sub(p[f[2]],c))),0)<0;
    for(const f of faces){let v=cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]));
      if(individuel?dot(v,sub(p[f[0]],c))<0:inverse){[f[1],f[2]]=[f[2],f[1]];v=mul(v,-1);}
      v=unit(v);for(let j=0;j<3;j++){const k=f[j],a=sub(p[f[(j+1)%3]],p[k]),b=sub(p[f[(j+2)%3]],p[k]);n[k]=add(n[k],mul(v,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const ns=n.map(unit);for(const f of faces){const v=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
      piece.tri.push([...f.map(i=>p[i]),...f.map(i=>dot(ns[i],v)>1e-7?ns[i]:v)]);}
  }
  // Frustum avec bouchons triangulés, orientation et raccords de branches autonomes.
  function tube(piece,centres,rayons,k,phase,horizontal=false){
    const p=[],f=[],w=unit(sub(centres[centres.length-1],centres[0]));
    const u=horizontal?[1,0,0]:unit(cross(w,Math.abs(w[1])>.9?[0,0,1]:[0,1,0]));
    const v=horizontal?[0,0,1]:cross(w,u);
    centres.forEach((c,j)=>{for(let i=0;i<k;i++){let a=phase+i*TAU/k,r=rayons[j];p.push(add(c,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}});
    for(let j=0;j<centres.length-1;j++)for(let i=0;i<k;i++){let a=j*k+i,b=j*k+(i+1)%k;f.push([a,b,b+k],[a,b+k,a+k]);}
    const end=(centres.length-1)*k;for(let i=1;i<k-1;i++)f.push([0,i+1,i],[end,end+i,end+i+1]);mesh(piece,p,f);
  }
  function twig(piece,a,b,r,phase){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.9?[0,0,1]:[0,1,0])),v=cross(w,u);
    const p=[b];for(let i=0;i<3;i++){let t=phase+i*TAU/3;p.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}mesh(piece,p,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);}
  // Icosaèdre déformé : la silhouette reste ronde même au niveau distant.
  const PHI=(1+Math.sqrt(5))/2;
  const ICO=[[0,1,PHI],[0,-1,PHI],[0,1,-PHI],[0,-1,-PHI],
    [1,PHI,0],[-1,PHI,0],[1,-PHI,0],[-1,-PHI,0],[PHI,0,1],[PHI,0,-1],[-PHI,0,1],[-PHI,0,-1]].map(unit);
  const IF=[];for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++)
    if(dot(ICO[i],ICO[j])>.44&&dot(ICO[j],ICO[k])>.44&&dot(ICO[k],ICO[i])>.44)IF.push([i,j,k]);
  function bouquet(piece,c,rad,phase,r){
    const cs=Math.cos(phase),sn=Math.sin(phase),p=ICO.map(q=>{const rr=.88+.16*r();return add(c,[rad[0]*(cs*q[0]-sn*q[2])*rr,rad[1]*q[1]*rr,rad[2]*(sn*q[0]+cs*q[2])*rr]);});
    mesh(piece,p,IF.map(f=>f.slice()),true);
  }
  // Touffes obliques, sans cartes ni texture : pointes décentrées et pans variables.
  function touffe(piece,c,rad,k,phase,r){
    const tilt=.25+.32*r(),cs=Math.cos(phase),sn=Math.sin(phase);
    function pos(x,y,z){return add(c,[cs*x-sn*z+cs*tilt*y,y-tilt*x,sn*x+cs*z+sn*tilt*y]);}
    const p=[pos(rad[0]*.22,rad[1],0),pos(-rad[0]*.18,-rad[1],0)],f=[];
    for(let i=0;i<k;i++){const a=i*TAU/k,rr=.80+.25*r();p.push(pos(rad[0]*rr*Math.cos(a),rad[1]*(r()-.5)*.28,rad[2]*rr*Math.sin(a)));}
    for(let i=0;i<k;i++){let a=2+i,b=2+(i+1)%k;f.push([0,a,b],[1,b,a]);}mesh(piece,p,f);
  }
  const couleurs={
    printemps:[[.041,.072,.013],[.064,.109,.019],[.11,.19,.031],[.195,.272,.048],[.31,.38,.075]],
    ete:[[.022,.031,.007],[.041,.069,.012],[.063,.093,.017],[.096,.125,.021],[.19,.213,.04]],
    automne:[[.022,.031,.007],[.050,.064,.012],[.15,.096,.016],[.29,.17,.025],[.62,.36,.06]]
  };
  B.poste[NOM]={placement:{recul:[.6,4],pas:1.15,souplesse:.32,rayon:.55,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const r=rng(s), phase=r()*TAU, lean=.035*(r()-.5), pieces=[], cache=Object.create(null);
      const piece=(nom,mat,couleur)=>cache[nom]||(pieces.push(cache[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM}),cache[nom]);
      const bois=piece('tronc',26,[.050,.036,.026]);
      const axe=[[0,0,0],[lean*.3,.25,.008],[lean*.7,.47,-.009],[lean,.68,.007]];
      tube(bois,loin?[axe[0],axe[3]]:axe,loin?[.026,.009]:[.029,.021,.014,.009],loin?3:5,phase,true);
      const directions=[phase,phase+2.45,phase+4.4];
      const masses=directions.map((a,i)=>{const d=i===2?.07:.17+.024*r(), y=i===2?.80:(i===0?.59:.66)+.025*(r()-.5);
        return {a,c:[lean+d*Math.cos(a),y,d*Math.sin(a)],rad:i===2?[.225,.22,.21]:[.245,.205,.215]};});
      for(let i=0;i<3;i++){const m=masses[i], a=[lean*.7,.34+i*.09,-.004],b=m.c;
        if(loin){if(i===0)twig(bois,a,b,.017,phase);}else{
          tube(bois,[a,b],[.018-i*.003,.007],3,phase+i);
          twig(bois,add(mul(a,.25),mul(b,.75)),add(b,[.105*Math.cos(m.a+.65),.11,.105*Math.sin(m.a+.65)]),.007,phase);
        }
      }
      if(saison==='hiver'){
        // Arbre nu : rameaux terminaux fins, sans feuilles persistantes fictives.
        for(let i=0;i<3;i++){const m=masses[i], count=loin?2:6;
          for(let j=0;j<count;j++){const a=m.a+j*TAU/count, h=i===2&&j===0?1:Math.min(.97,m.c[1]+.09+.075*r());
            twig(bois,m.c,[m.c[0]+.13*Math.cos(a),h,m.c[2]+.13*Math.sin(a)],.005,phase+j);}}
      }else{
        const palette=couleurs[saison], leaf=i=>piece('feuilles-'+i,27,palette[i]);
        masses.forEach((m,i)=>{
          const rr=rng(s^Math.imul(i+1,0x9e3779b1));
          bouquet(leaf(loin?[2,1,2][i]:[0,0,1][i]),m.c,loin?m.rad:mul(m.rad,.86),m.a,rr);
          if(loin)return;
          for(let j=0;j<10;j++){
            const top=j>=6,a=m.a+(top?(j-6)*TAU/4:j*TAU/6)+.64*(rr()-.5)+(top?.6:0);
            const d=(top?.078:.145)*(.76+.4*rr());
            const y=Math.min(.91,m.c[1]+(top?.085:-.018)+.12*(rr()-.5)), c=[m.c[0]+d*Math.cos(a),y,m.c[2]+d*Math.sin(a)];
            const accent=j===6, sc=accent?.77:1;
            const ry=Math.min((.064+.036*rr())*sc,1-y), rx=(.083+.043*rr())*sc,rz=(.078+.041*rr())*sc;
            const shade=top?(accent?4:2+j%2):(j%3===0?0:1+j%2);
            touffe(leaf(shade),c,[rx,ry,rz],j<2?6:5,a+.4,rr);
          }
        });
      }
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0, shear=.04*vent;
      let h=0;for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)h=Math.max(h,t[i][1]);
      const seen=new Set();for(const p of pieces)for(const t of p.tri)for(let i=0;i<6;i++){
        const v=t[i];if(seen.has(v))continue;seen.add(v);if(i<3){v[1]/=h;v[0]+=shear*v[1];}else{const n=unit([v[0],h*v[1]-shear*v[0],v[2]]);v.splice(0,3,...n);}}
      for(const p of pieces)for(const t of p.tri){const f=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
        for(let i=3;i<6;i++)if(dot(f,t[i])<.025)t[i]=unit(add(t[i],mul(f,.10-dot(f,t[i]))));}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
