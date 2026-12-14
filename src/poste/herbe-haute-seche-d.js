(function(B){'use strict';B.poste=B.poste||{};
  const NOM='herbe-haute-seche-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 556;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Albédo linéaire : poussière au pied, paille mate, reflets chauds des glumes.
  const palettes={
    printemps:[[.082,.074,.036],[.145,.190,.055],[.213,.252,.073],[.091,.122,.035],[.191,.221,.067],[.310,.301,.116],[.130,.086,.036]],
    ete:[[.110,.079,.032],[.247,.233,.085],[.353,.292,.112],[.152,.163,.052],[.331,.279,.100],[.465,.373,.164],[.171,.103,.040]],
    automne:[[.092,.064,.029],[.251,.178,.073],[.384,.288,.128],[.154,.128,.052],[.305,.213,.082],[.455,.341,.153],[.160,.092,.035]],
    hiver:[[.073,.056,.031],[.187,.139,.069],[.284,.228,.136],[.127,.106,.064],[.229,.177,.091],[.330,.268,.156],[.117,.076,.041]]
  };
  const noms=['pied-poussiere','chaume-ocre','chaume-pale','limbes','glumes-ocre','glumes-claires','ruptures'];
  // Surfaces fermées, normales pondérées par angle, indépendantes par brin.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]], normal=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const l=n.map(unit);
    for(const [a,b,c] of f){
      const face=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      // Aux plis très aigus (glume ou rupture), garde la normale dans
      // l'hémisphère extérieur de sa face sans aplatir le reste du brin.
      const normale=i=>{const d=dot(l[i],face);return d>.002?l[i]:unit(add(l[i],mul(face,.012-d)));};
      piece.tri.push([p[a],p[b],p[c],normale(a),normale(b),normale(c)]);
    }
  }
  function cadre(w,phase){
    const x=unit(cross(Math.abs(w[1])>.94?[1,0,0]:[0,1,0],w)),y=cross(w,x);
    return [add(mul(x,Math.cos(phase)),mul(y,Math.sin(phase))),add(mul(y,Math.cos(phase)),mul(x,-Math.sin(phase)))];
  }
  // Section triangulaire très fine, anneaux horizontaux : le premier touche y=0.
  function chaume(piece,centres,rayons,phase){
    const p=[],f=[],n=3;
    for(let k=0;k<centres.length;k++)for(let j=0;j<n;j++){
      const a=phase+j*TAU/n,r=rayons[k];p.push(add(centres[k],[r*Math.cos(a),0,-r*Math.sin(a)]));
    }
    f.push([0,2,1]);
    for(let k=0;k<centres.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const last=p.length-n;f.push([last,last+1,last+2]);mesh(piece,p,f);
  }
  // Fuseau fermé : glume dissymétrique ou limbe à nervure saillante et pointe usée.
  function fuseau(piece,a,b,largeur,epaisseur,phase,ventre=.43,courbe=0,second=false){
    const w=unit(sub(b,a)),[u,v]=cadre(w,phase),p=[a],f=[],n=4;
    const sections=second?[[ventre,1],[.73,.46]]:[[ventre,1]];
    for(const [t,r] of sections){
      const c=add(mix(a,b,t),mul(v,courbe*Math.sin(Math.PI*t)));
      for(let j=0;j<n;j++){const az=j*TAU/n;p.push(add(c,add(mul(u,largeur*r*Math.cos(az)),mul(v,epaisseur*r*Math.sin(az)))));}
    }
    p.push(b);const last=p.length-1;
    for(let j=0;j<n;j++){
      const k=(j+1)%n;f.push([0,1+k,1+j]);
      if(second)f.push([1+j,1+k,5+k],[1+j,5+k,5+j]);
      const d=second?5:1;f.push([last,d+j,d+k]);
    }
    mesh(piece,p,f);
  }
  function epillet(piece,a,b,r,phase){
    // Trois arêtes de glume plutôt qu'un grain rond ; pointe effilée.
    const [u,v]=cadre(unit(sub(b,a)),phase),c=mix(a,b,.36),p=[a,b],f=[];
    for(let j=0;j<3;j++){const q=j*TAU/3;p.push(add(c,add(mul(u,r*Math.cos(q)),mul(v,r*.65*Math.sin(q)))));}
    for(let j=0;j<3;j++){const k=(j+1)%3;f.push([0,2+k,2+j],[1,2+j,2+k]);}mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[.45,2.1],pas:.68,souplesse:.78,rayon:.82,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne',palette=palettes[saison];
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],table=[];
      function piece(i){if(!table[i]){table[i]={nom:'poste-'+NOM+'-'+noms[i],tri:[],mat:27,couleur:palette[i].slice(),groupe:NOM};pieces.push(table[i]);}return table[i];}
      // Cinq petits foyers denses séparés par des vides, pas de couronne régulière.
      const foyers=[[-.21,-.07],[.13,.14],[.22,-.13],[-.08,.20],[-.025,-.20]];
      const ids=loin?[0,2,5,7,10,13,16,19,23,26,29,31]:Array.from({length:32},(_,i)=>i);
      for(const i of ids){
        const r=rng(g^Math.imul(i+1,0x9e3779b1)),f=foyers[i%5],az=r()*TAU,d=Math.sqrt(r())*.115;
        const pied=[f[0]+d*Math.cos(az),0,f[1]+d*Math.sin(az)];
        const casse=i!==0&&i%7===3,phase=r()*TAU;
        const h=i===0?.865:casse?.28+.23*r():.60+.25*r();
        const courbure=.04+.17*r(),inclinaison=phase+.8*(r()-.5);
        const dx=courbure*Math.cos(inclinaison)+.085*vent,dz=courbure*Math.sin(inclinaison);
        const rayon=.00135+.0013*r();
        const courbe=t=>add(pied,[dx*t*t+.013*Math.sin(phase)*t,h*t,dz*t*t]);
        const bout=courbe(1);
        if(casse){bout[0]+=.032*Math.cos(phase);bout[2]+=.032*Math.sin(phase);}
        const temps=loin?[0,1]:[0,.34,.72,1],centres=temps.map(t=>t===1?bout:courbe(t));
        // Attaches sur l'axe polygonal réel de chaque LOD, jamais flottantes.
        const axe=t=>{let k=0;while(k<temps.length-2&&t>temps[k+1])k++;return mix(centres[k],centres[k+1],(t-temps[k])/(temps[k+1]-temps[k]));};
        const couleur=piece(i%4===0?2:1);
        if(loin){chaume(couleur,centres,[rayon*1.35,rayon*.53],phase);}
        else{chaume(piece(i%5===0?0:i%4===0?2:1),centres,[rayon,rayon*.86,rayon*.66,rayon*(casse?.68:.48)],phase);}
        if(casse){
          if(!loin){const p=axe(.97);epillet(piece(6),p,add(bout,[.004,-.009,.003]),rayon*.85,phase);}
        }else{
          // Panicule ouverte : glumes espacées, quelques pédicelles obliques.
          const count=loin?2:(saison==='hiver'?3:4);
          const immature=saison==='printemps'?.68:1;
          for(let k=0;k<count;k++){
            const t=loin?.88+k*.12:.82+.18*k/(count-1);
            const base=axe(t),a=phase+k*2.39996323;
            const l=(.015+.013*r())*immature;
            const e=(.009+.021*r())*immature*(1-.13*k);
            const p=add(base,[e*Math.cos(a),.004+.008*r(),e*Math.sin(a)]);
            const fin=add(p,[.007*Math.cos(a),l,.007*Math.sin(a)]);fin[1]=Math.min(.9,fin[1]);
            const glume=piece(k%3===0?5:4);
            const branche=!loin&&k!==count-1;
            if(branche)epillet(couleur,base,p,.00065,phase);
            epillet(glume,branche?p:base,fin,(loin?.0038:.0024+.0016*r())*immature,a);
            // Quelques barbes subsistent sur les épis égrenés, pas sur tous.
            if(!loin&&k===count-1&&i%5===0&&saison!=='printemps'){
              const pointe=add(fin,[.013*Math.cos(a+.35),.014,.013*Math.sin(a+.35)]);
              pointe[1]=Math.min(.9,pointe[1]);
              epillet(piece(5),mix(base,fin,.78),pointe,.00042,a);
            }
          }
        }
        // Limbe étroit, replié à la nervure, vieux brins couchés parmi les chaumes.
        if(!loin||i%4!==1){
          const q=rng(g^Math.imul(i+1,0x85ebca6b));
          const a=phase+1.4+q(),t=.07+.17*q(),depart=axe(t),l=.13+.17*q();
          const fin=add(depart,[l*Math.cos(a),.02+.14*q(),l*Math.sin(a)]);
          fuseau(piece(i%4===0?0:3),depart,fin,.004+.004*q(),.00065,a,.31,.023,!loin);
        }
      }
      // Débris végétaux et limbes de l'année précédente, couchés au pied.
      if(!loin)for(let i=0;i<6;i++){
        const q=rng(g^Math.imul(i+1,0xc2b2ae35)),f=foyers[i%5],a=q()*TAU;
        const base=[f[0]+.10*(q()-.5),.008,f[1]+.10*(q()-.5)];
        const l=.16+.18*q(),fin=add(base,[l*Math.cos(a),.045+.085*q(),l*Math.sin(a)]);
        fuseau(piece(i%3===0?0:3),base,fin,.006+.003*q(),.0012,a,.35,.017,false);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
