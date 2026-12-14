(function(B){'use strict';B.poste=B.poste||{};
  const NOM='canopee-voute-c', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 465;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={
    printemps:[[.027,.049,.008],[.070,.117,.020],[.155,.225,.043],[.263,.328,.075],[.111,.159,.024]],
    ete:[[.020,.030,.007],[.035,.057,.010],[.073,.108,.015],[.145,.192,.032],[.052,.083,.012]],
    automne:[[.022,.031,.007],[.150,.096,.016],[.290,.159,.025],[.62,.36,.06],[.205,.071,.019]],
    hiver:[[.042,.024,.012],[.074,.039,.014],[.125,.065,.018],[.218,.116,.026],[.093,.040,.013]]};
  // Tube effilé fermé, section ovalisée et striée. Les normales sont
  // moyennées par angle sur les flancs ; la coupe est un pli distinct.
  function bois(p,pts,rayons,n,phase){
    const v=[], f=[], normales=[];
    for(let k=0;k<pts.length;k++){
      const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      const u=unit(cross(w,Math.abs(w[1])<.95?[0,1,0]:[1,0,0])), b=cross(w,u);
      for(let j=0;j<n;j++){
        const a=phase+j*T/n, r=rayons[k]*(1+.095*Math.sin(3*a+.4*k)+.055*Math.cos(5*a-.2*k));
        v.push(add(pts[k],add(mul(u,r*Math.cos(a)),mul(b,r*.87*Math.sin(a)))));normales.push([0,0,0]);
      }
    }
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;f.push([a,b,c],[a,c,d]);
    }
    for(const t of f){const fn=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));
      for(let j=0;j<3;j++){const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);
        normales[i]=add(normales[i],mul(fn,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const ns=normales.map(unit);
    for(const t of f){const a=v[t[0]],b=v[t[1]],c=v[t[2]],fn=unit(cross(sub(b,a),sub(c,a)));
      p.tri.push([a,b,c,...t.map(i=>dot(ns[i],fn)>.02?ns[i]:fn)]);}
    for(const k of [0,pts.length-1])for(let j=0;j<n;j++){
      const a=pts[k],b=v[k*n+(k===0?(j+1)%n:j)],c=v[k*n+(k===0?j:(j+1)%n)];
      const fn=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,fn,fn,fn]);}
  }
  // Limbe fermé, nervure bombée, pointe recourbée et épaisseur réelle.
  // Deux nappes de normales lissées conservent le pli périphérique fin.
  function feuille(p,c,l,w,a,pente,roulis,detail){
    const d=unit([Math.cos(a),pente,Math.sin(a)]), s0=unit(cross([0,1,0],d)), n0=cross(d,s0);
    const s=add(mul(s0,Math.cos(roulis)),mul(n0,Math.sin(roulis))), n=cross(d,s);
    const pts=detail?[[-.5,0,.01],[-.21,-.86,-.04],[.15,-.82,.015],[.5,0,.14],[.10,.81,-.035],[-.24,.70,.025]]:
      [[-.5,0,.025],[-.17,-1,-.035],[.5,0,.15],[.02,.91,-.01]];
    const ring=pts.map(([x,z,y])=>add(c,add(mul(d,l*x),add(mul(s,w*z),mul(n,l*y)))));
    for(const sens of [1,-1]){
      const sommet=add(c,mul(n,l*(sens===1?.13:.075))), normal=mul(n,sens);
      for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length,b=ring[sens===1?i:j],e=ring[sens===1?j:i];
        const fn=unit(cross(sub(b,sommet),sub(e,sommet)));
        const bord=v=>unit(add(normal,mul(unit(sub(v,c)),.25)));
        const nb=bord(b),ne=bord(e);
        p.tri.push([sommet,b,e,dot(normal,fn)>.01?normal:fn,dot(nb,fn)>.01?nb:fn,dot(ne,fn)>.01?ne:fn]);
      }
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:7, souplesse:.23,rayon:5,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), loin=o.niveau===1;
      const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne', hiver=saison==='hiver';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], cache={};
      const part=(id,mat,couleur)=>cache[id]||(cache[id]={nom:'poste-'+NOM+'-'+id,tri:[],mat,couleur:couleur.slice(),groupe:NOM},pieces.push(cache[id]),cache[id]);
      const tronc=part('branches',26,[.050,.036,.026]), rameau=part('rameaux',26,[.077,.052,.033]);
      const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const clusters=[];
      // Six branches maîtresses asymétriques, ancrées hors de la chaussée.
      // Les fourches se recouvrent en profondeur, jamais en arche régulière.
      for(let i=0;i<6;i++){
        const r=tirage(1,i), side=i<3?-1:1, j=i%3, x=[-2.67,-.64,2.32,-2.14,.91,2.66][i]+.22*(r()-.5);
        const a=[x,5.25+.22*r(),side*(4.74+.08*r())];
        const b=[x+.45*(r()-.5),6.49+.32*r(),side*(3.52+.27*r())];
        const c=[x+.70*(r()-.5),7.28+.47*r(),side*(1.85+.44*r())];
        const d=[clamp(x+.92*(r()-.5),-2.85,2.85),7.46+.76*r(),side*(j===1?.46+.58*r():-.66-.35*r())];
        const phase=r()*T;
        const epaule=add(mix(a,b,.52),[.11*Math.sin(phase),.12,.08*side]);
        bois(tronc,loin?[a,c,d]:[a,epaule,b,c,d],loin?[.18,.075,.016]:[.18,.154,.125,.070,.013],loin?4:8,phase);
        clusters.push({c:add(b,[.32*Math.cos(phase),.32,.27*side]),az:phase+1.6,large:1});
        clusters.push({c:d,az:phase,large:1});
        for(let k=0;k<2;k++){
          const debut=k?c:b, sens=(k?1:-1)*(i%2?1:-1);
          const fin=[clamp(debut[0]+sens*(.76+.74*r()),-2.97,2.97),clamp(debut[1]+.45+.53*r(),6.2,8.35),side*(k?.40+1.50*r():2.15+1.40*r())];
          const m=add(mix(debut,fin,.49),[.11*(r()-.5),.17,.13*side]);
          bois(rameau,loin?[debut,fin]:[debut,m,fin],loin?[.060,.011]:[.063,.036,.009],loin?3:5,phase+.31*k);
          clusters.push({c:fin,az:phase+k*2.4,large:1});
          for(let t=0;t<2;t++){
            const base=t?fin:m, az=phase+k*2.4+t*2.62;
            const drift=(i%3===0?1:i%3===2?-1:(side>0?-1:1))*(t?.60:.34);
            const tip=[clamp(base[0]+.80*Math.cos(az)+drift,-3.08,3.08),clamp(base[1]+.18+.48*r(),5.8,8.53),clamp(base[2]+1.03*Math.sin(az),-4.48,4.48)];
            if(!loin)bois(rameau,[base,mix(base,tip,.53),tip],[.023,.013,.004],4,az);
            clusters.push({c:tip,az,large:0});
          }
        }
      }
      // Trouée oblique, décentrée et irrégulière. Les bouquets ne sont pas
      // des sphères opaques : leurs limbes se recouvrent par petits éventails.
      const ouverture=(x,z)=>{const u=(x-.27-.25*z)/.98,v=(z-.20)/.96;return u*u+v*v<1+.17*Math.sin(3*x+2*z);};
      for(let i=0;i<clusters.length;i++){
        const {c,az,large}=clusters[i],r=tirage(2,i);
        const nb=hiver?(loin?(i%4===0?1:0):2):(loin?(large?2:1):10);
        for(let j=0;j<nb;j++){
          const a=az+j*2.39996323+.48*(r()-.5), rad=(loin?.67:.91)*Math.sqrt((j+.4)/nb)*(.75+.5*r());
          const pos=[clamp(c[0]+rad*Math.cos(a)+vent*.09,loin?-2.91:-3.04,loin?2.91:3.04),clamp(c[1]+.98*(r()-.5),5.48,8.59),clamp(c[2]+rad*Math.sin(a),loin?-4.41:-4.55,loin?4.41:4.55)];
          if(ouverture(pos[0],pos[2]))continue;
          const l=(loin?.91:.42)+(loin?.22:.25)*r(), w=l*(.32+.12*r());
          const teinte=r()+.11*(pos[1]-7), id=teinte<.20?0:teinte<.48?1:teinte<.75?2:teinte<.93?3:4;
          feuille(part('feuilles-'+id,27,palettes[saison][id]),pos,l,w,a+1.3*(r()-.5),.86*(r()-.5),1.2*(r()-.5)+vent*.18,!loin&&j%4===0);
        }
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
