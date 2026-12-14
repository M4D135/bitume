(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='bouquet-feuilles-or-a', TAU=2*Math.PI;
  // Enveloppe aplatie et dissymétrique, six gerbes sur un axe de bois.
  const AXES=[
    [[-.025,.052,.008],[-.18,.16,-.055],[-.365,.27,-.035]],
    [[-.015,.071,.012],[-.14,.20,.095],[-.275,.32,.205]],
    [[.005,.091,.010],[-.045,.16,-.075],[-.11,.26,-.145]],
    [[.020,.103,.015],[.06,.17,.075],[.13,.29,.15]],
    [[.024,.088,.012],[.19,.15,-.095],[.31,.27,-.19]],
    [[.024,.069,.010],[.21,.13,.025],[.365,.20,.065]]
  ];
  const PALETTES={
    automne:[[.150,.096,.016],[.34,.192,.028],[.62,.36,.06],[.022,.031,.007]],
    printemps:[[.108,.201,.026],[.235,.355,.049],[.39,.48,.085],[.056,.119,.018]],
    ete:[[.039,.094,.014],[.080,.16,.022],[.145,.24,.041],[.021,.050,.009]]
  };
  const CONTOUR=[[0,0],[.23,-.33],[.34,-.24],[.51,-.49],[.64,-.22],[1,0],[.62,.24],[.49,.47],[.33,.23],[.22,.31]];
  const SIMPLE=[[0,0],[.43,-.44],[1,0],[.43,.44]];
  const add=(a,b)=>a.map((x,i)=>x+b[i]);
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 262;
  }
  function rng(s){return ()=>{
    s=(s+0x6d2b79f5)>>>0;
    let t=Math.imul(s^(s>>>15),1|s);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  };}
  // Rameau tronconique fermé, avec normales de flanc distinctes des coupes.
  function bois(piece,a,b,ra,rb,sol=false){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const p=[],n=[];
    for(let i=0;i<3;i++){
      const t=i*TAU/3,q=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      n.push(unit(add(q,mul(w,(ra-rb)/Math.hypot(...sub(b,a))))));
      const pied=add(a,mul(q,ra));if(sol)pied[1]=0;p.push(pied);
    }
    for(let i=0;i<3;i++){
      const t=i*TAU/3,q=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      p.push(add(b,mul(q,rb)));
    }
    for(let i=0;i<3;i++){
      const j=(i+1)%3;
      piece.tri.push([p[i],p[j],p[j+3],n[i],n[j],n[j]],[p[i],p[j+3],p[i+3],n[i],n[j],n[i]]);
    }
    piece.tri.push([p[0],p[2],p[1],mul(w,-1),mul(w,-1),mul(w,-1)],[p[3],p[4],p[5],w,w,w]);
  }
  // Rameau LOD fermé en pointe : conserve le parcours des branches et
  // leurs attaches, pour quatre triangles seulement.
  function pointe(piece,a,b,r){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const p=[],n=[];
    for(let i=0;i<3;i++){
      const t=i*TAU/3,q=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      p.push(add(a,mul(q,r)));n.push(unit(add(q,mul(w,r/Math.hypot(...sub(b,a))))));
    }
    for(let i=0;i<3;i++){const j=(i+1)%3;piece.tri.push([p[i],p[j],b,n[i],n[j],w]);}
    const bas=mul(w,-1);piece.tri.push([p[0],p[2],p[1],bas,bas,bas]);
  }
  // Deux nappes courbes jointes au bord : nervure centrale en relief,
  // cinq lobes et sinus réellement découpés. Pas de quadrilatère billboard.
  function feuille(piece,base,u,v,L,largeur,cambrure,asym,loin){
    const n=cross(u,v), contour=loin?SIMPLE:CONTOUR;
    const point=(t,s,h=0)=>add(base,add(mul(u,L*(t+asym*s*.40)),add(mul(v,L*s*largeur*(1+asym*s)),mul(n,L*(cambrure*t*t+.18*Math.abs(s)+.15*t*s+h)))));
    const bord=contour.map(([t,s])=>point(t,s));
    for(const signe of [1,-1]){
      const c=point(.39,0,signe===1?.045:-.008), f=[],normales=bord.map(()=>[0,0,0]);
      let nc=[0,0,0];
      for(let i=0;i<bord.length;i++){
        const j=(i+1)%bord.length;
        const a=signe===1?i:j,b=signe===1?j:i;
        const face=cross(sub(bord[a],c),sub(bord[b],c));
        f.push([a,b]); nc=add(nc,face);
        normales[a]=add(normales[a],face);normales[b]=add(normales[b],face);
      }
      nc=unit(nc);
      for(const [a,b] of f)piece.tri.push([c,bord[a],bord[b],nc,unit(normales[a]),unit(normales[b])]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[2,12],pas:.82,souplesse:.76,rayon:.53,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],piece=(suffix,mat,couleur)=>{
        const p={nom:'poste-'+NOM+'-'+suffix,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;
      };
      const tronc=piece('rameaux',26,[.050,.036,.026]);
      const feuilles=saison==='hiver'?[]:PALETTES[saison].map((c,i)=>piece('feuilles-'+i,27,c));
      const r0=rng(g^0xc9485f37),phase=(r0()-.5)*.24;
      function poser(p){
        const a=phase,c=Math.cos(a),s=Math.sin(a),flex=vent*.065*p[1];
        return [p[0]*c-p[2]*s+flex,p[1],p[0]*s+p[2]*c];
      }
      const pivot=poser([.025,.12,.015]);
      bois(tronc,poser([0,0,0]),pivot,.007,.0045,true);
      AXES.forEach((axe,i)=>{
        const r=rng(g^Math.imul(i+1,0x9e3779b1));
        const [a,b,c]=axe.map((p,k)=>poser(k===0?[.025*p[1]/.12,p[1],.015*p[1]/.12]:[p[0]+(r()-.5)*.032,p[1]+(r()-.5)*.047,p[2]+(r()-.5)*.044]));
        if(loin){pointe(tronc,a,b,.0045);pointe(tronc,b,c,.003);}
        else{bois(tronc,a,b,.005,.0032);bois(tronc,b,c,.0032,.001);}
        // Deux rameaux latéraux portent des sous-bouquets, au lieu de
        // répéter dix feuilles régulièrement sur une droite.
        const axeFin=unit(sub(c,b)),latFin=unit(cross([0,1,0],axeFin));
        const rameaux=[-1,1].map((s,k)=>{
          const debut=mix(b,c,k?.75:.36);
          const bout=add(debut,add(mul(latFin,s*(.064+.022*r())),add(mul(axeFin,.043+.018*r()),[0,(r()-.5)*.056,0])));
          if(loin)pointe(tronc,debut,bout,.0022);else bois(tronc,debut,bout,.0022,.0007);
          return [debut,bout];
        });
        if(saison==='hiver')return;
        const nombre=10;
        for(let j=0;j<nombre;j++){
          const q=rng(g^Math.imul(i+1,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
          const t=.44+.54*j/4+(q()-.5)*.025;
          const [pa,pb]=j<5?(t<.51?[a,b]:[b,c]):rameaux[j<8?0:1];
          const tau=j<5?(t<.51?t/.51:(t-.51)/.49):j<8?.35+.30*(j-5):.53+.42*(j-8);
          const d=unit(sub(pb,pa)),p=mix(pa,pb,tau);
          const cote=unit(cross([0,1,0],d)),haut=cross(d,cote),angle=(q()-.5)*1.25;
          const lat=add(mul(cote,Math.cos(angle)*(j%2?1:-1)),mul(haut,Math.sin(angle)));
          const terminal=j===4||j===7||j===9;
          const u=unit(add(mul(d,terminal?1:.52+.32*q()),add(mul(lat,terminal?.22:.78+.26*q()),[0,(q()-.62)*.53,0])));
          const v0=unit(cross([0,1,0],u)),n0=cross(u,v0),roulis=(q()-.5)*2.65;
          const v=add(mul(v0,Math.cos(roulis)),mul(n0,Math.sin(roulis)));
          const L=.061+.026*q(),largeur=.84+.19*q(),cambrure=-.08-.15*q(),asym=(q()-.5)*.48;
          const teinte=[3,0,1,0,2,1,0,2,3,2][(j+2*i)%10];
          if(loin&&![4,7,9].includes(j))continue;
          feuille(feuilles[teinte],p,u,v,L,largeur,cambrure,asym,loin);
        }
      });
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
