(function(B){'use strict';B.poste=B.poste||{};
  // Avena fatua : chaumes isolés, panicules ouvertes, glumes et arêtes.
  // x longitudinal, y vertical, z transversal. Toutes les couleurs sont linéaires.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 60;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Maillage fermé orienté : normales pondérées par angle, lissées par volume.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],normal=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);
        n[k]=add(n[k],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const smooth=n.map(unit);
    for(const [a,b,c] of f){
      const face=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      // Aux plis concaves, ramène uniquement les coins trop rasants vers la face.
      const normale=i=>{const d=dot(smooth[i],face);return d>=.12?smooth[i]:unit(add(smooth[i],mul(face,.22-d)));};
      piece.tri.push([p[a],p[b],p[c],normale(a),normale(b),normale(c)]);
    }
  }
  function frame(w,az){
    const u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u);
    return [add(mul(u,Math.cos(az)),mul(v,Math.sin(az))),add(mul(v,Math.cos(az)),mul(u,-Math.sin(az)))];
  }
  // Tube à section triangulaire : 6*(anneaux-1)+2 triangles.
  // La section aplatie des feuilles forme une nervure, pas un plan double-face.
  function tube(piece,centres,largeurs,epaisseurs,az,sol=false,largeurFixe=null){
    const p=[],f=[],last=centres.length-1;
    // Repère de section transporté : évite le retournement des profils courbes.
    let [u]=frame(unit(sub(centres[1],centres[0])),az);if(largeurFixe)u=largeurFixe;
    for(let k=0;k<=last;k++){
      const w=sol&&k===0?[0,1,0]:unit(sub(centres[Math.min(k+1,last)],centres[Math.max(0,k-1)]));
      u=unit(sub(u,mul(w,dot(w,u))));const v=cross(w,u);
      for(let j=0;j<3;j++){
        const a=j*TAU/3;p.push(add(centres[k],add(mul(u,largeurs[k]*Math.cos(a)),mul(v,epaisseurs[k]*Math.sin(a)))));
      }
    }
    f.push([0,2,1],[last*3,last*3+1,last*3+2]);
    for(let k=0;k<last;k++)for(let j=0;j<3;j++){
      const a=k*3+j,b=k*3+(j+1)%3;f.push([a,b,b+3],[a,b+3,a+3]);
    }
    mesh(piece,p,f);
  }
  // Fuseau à deux extrémités, 6 triangles ; glumes longues et étroites.
  function fuseau(piece,a,b,largeur,epaisseur,az,t=.45){
    const [u,v]=frame(unit(sub(b,a)),az),m=mix(a,b,t),p=[a,b],f=[];
    for(let j=0;j<3;j++){const q=j*TAU/3;p.push(add(m,add(mul(u,largeur*Math.cos(q)),mul(v,epaisseur*Math.sin(q)))));}
    for(let j=0;j<3;j++){const i=2+j,k=2+(j+1)%3;f.push([0,k,i],[1,i,k]);}mesh(piece,p,f);
  }
  // Pointe tétraédrique à base perpendiculaire : arêtes capillaires / LOD.
  function pointe(piece,a,b,r,e,az,sol=false){
    const [u,v]=sol?[[Math.cos(az),0,Math.sin(az)],[Math.sin(az),0,-Math.cos(az)]]:frame(unit(sub(b,a)),az),p=[b];
    for(let j=0;j<3;j++){const q=j*TAU/3;p.push(add(a,add(mul(u,r*Math.cos(q)),mul(v,e*Math.sin(q)))));}
    mesh(piece,p,[[1,3,2],[0,1,2],[0,2,3],[0,3,1]]);
  }
  const palettes={
    printemps:[[.115,.205,.035],[.068,.137,.021],[.157,.264,.052],[.096,.188,.027],[.248,.327,.072],[.145,.223,.037],[.235,.198,.055]],
    ete:[[.31,.225,.063],[.19,.142,.036],[.34,.29,.085],[.205,.196,.052],[.51,.35,.105],[.38,.235,.061],[.235,.15,.046]],
    automne:[[.255,.155,.047],[.156,.098,.029],[.245,.181,.055],[.145,.107,.033],[.57,.385,.12],[.36,.235,.075],[.16,.09,.028]],
    hiver:[[.135,.098,.044],[.09,.064,.03],[.16,.115,.049],[.107,.074,.032],[.225,.15,.061],[.16,.105,.041],[.095,.055,.024]]
  };
  const noms=['chaume-clair','chaume-ombre','limbe-clair','limbe-ombre','glume-or','glume-ombre','arete'];
  B.poste['avoine-folle']={
    placement:{recul:[.25,2.4],pas:2.05,souplesse:.86,rayon:1.1,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const saisonFeuille={printemps:1.04,ete:1,automne:.88,hiver:.60}[saison],saisonGlume={printemps:.76,ete:1,automne:1,hiver:.64}[saison];
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=noms.map((nom,i)=>({nom:'poste-avoine-folle-'+nom,tri:[],mat:27,couleur:palettes[saison][i].slice(),groupe:'avoine-folle'}));
      const indices=loin?[0,2,3,5,6,8,9,11]:Array.from({length:12},(_,i)=>i);
      for(const i of indices){
        const r=rng(g^Math.imul(i+1,0x9e3779b1));
        // Deux rangs décalés, vides entre les chaumes. Pas de socle artificiel.
        const x=[-.85,-.71,-.56,-.48,-.31,-.17,-.05,.08,.28,.45,.60,.85][i]+.045*(r()-.5),z=(i%2?.115:-.115)+.16*(r()-.5);
        const h=i===5?1.096:.77+.28*r(),a=r()*TAU;
        const dx=clamp(.10*Math.cos(a)+.045*vent,-.89-x,.89-x),dz=.105*Math.sin(a),rad=.0019+.00065*r();
        // Les points d'insertion suivent exactement les segments du chaume.
        const axe=t=>{
          const a0=t<=.34?0:t<=.69?.34:.69,b0=t<=.34?.34:t<=.69?.69:1;
          const k=loin?t:a0*a0+(t-a0)*(a0+b0);
          return [x+dx*k,h*t,z+dz*k];
        };
        const chaume=pieces[i%2],limbe=pieces[2+i%2];
        if(loin)pointe(chaume,axe(0),axe(1),rad*1.8,rad*1.8,a,true);
        else tube(chaume,[axe(0),axe(.34),axe(.69),axe(1)],[rad,rad*.94,rad*.69,rad*.35],[rad,rad*.94,rad*.69,rad*.35],a,true);
        for(let j=0;j<2;j++){
          const q=a+2.55*j+.35*(r()-.5),d=[Math.cos(q),0,Math.sin(q)],base=axe(.11+j*.24+.05*r());
          const l=(.20+.13*r())*saisonFeuille,w=(.007+.004*r())*(.7+.3*saisonFeuille);
          const courbe=t=>{const p=add(base,add(mul(d,l*(.28*t+.72*t*t)),[.016*vent*t*t,l*(1.7*t-1.23*t*t),0]));p[0]=base[0]+(p[0]-base[0])*Math.min(1,(.96-Math.abs(base[0]))/(Math.abs(l*d[0])+.021));return p;};
          if(loin){if(j===0)pointe(limbe,base,courbe(1),w*1.7,.0015,q);}
          else tube(limbe,[base,courbe(.32),courbe(.70),courbe(1)],[w*.28,w,w*.69,.00035],[.0005,.0011,.00085,.00018],q,false,[-d[2],0,d[0]]);
        }
        // Chaque rameau quitte le rachis, s'élève, puis s'incline sous le poids
        // de deux glumes. Les arêtes sombres émergent de leur tiers inférieur.
        for(let j=0;j<5;j++){
          const q=a+j*2.399963+.3*(r()-.5),d=[Math.cos(q),0,Math.sin(q)];
          const t=j===4?.953:.68+.068*j,base=axe(t),l=(.143-.019*j)*(.78+.36*r())*Math.min(1,(.94-Math.abs(base[0]))/(.15*Math.abs(d[0])+.045));
          const coude=add(base,add(mul(d,l*.68),[.012*vent,.034+.010*r(),0]));
          const col=add(base,add(mul(d,l),[.018*vent,.012+.007*r(),0]));
          const length=(.036+.018*r())*saisonGlume,sway=.008+.006*r();
          const fin=add(col,add(mul(d,sway),[.009*vent,-length,0]));
          const depart=mix(col,fin,.64),bout=add(fin,add(mul(d,.021+.012*r()),[.005*vent,-.018-.008*r(),0]));
          if(loin){
            if(j===0||j===2||j===4){pointe(chaume,base,col,.0016,.0016,q);pointe(pieces[4+(j===2?1:0)],col,fin,.008,.0044,q); }
            continue;
          }
          tube(chaume,[base,coude,col],[.00085,.00062,.00032],[.00085,.00062,.00032],q);
          const lat=[-d[2],0,d[0]],ecart=mul(lat,.0031);
          fuseau(pieces[4],col,add(fin,ecart),.0060,.0036,q,.39);
          fuseau(pieces[5],add(col,mul(lat,-.0009)),sub(fin,ecart),.0047,.0032,q+.7,.43);
          pointe(pieces[6],depart,bout,.00055,.00048,q);
          if((i+j)%3===0)pointe(pieces[6],add(depart,mul(lat,-.002)),add(bout,add(mul(lat,-.013),[0,.007,0])),.00042,.0004,q+.7);
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
