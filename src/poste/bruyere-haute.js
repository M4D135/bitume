(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, NOM = 'bruyere-haute';
  const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul = (a,s) => [a[0]*s,a[1]*s,a[2]*s];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 73;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function random(g) {
    let s=g>>>0;
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // RGB lineaire : la callune reste persistante, mais brunit en hiver.
  // Les grappes estivales deviennent calices roux et capsules sèches.
  const SAISONS = {
    printemps: { f:[[.044,.092,.025],[.067,.122,.034],[.091,.143,.047]],
      b:[[.112,.117,.052],[.156,.116,.067],[.183,.132,.096]], taille:.57 },
    ete: { f:[[.033,.067,.020],[.053,.085,.029],[.073,.106,.039]],
      b:[[.273,.055,.174],[.398,.102,.270],[.464,.173,.322]], taille:1 },
    automne: { f:[[.071,.068,.025],[.112,.083,.030],[.148,.100,.039]],
      b:[[.197,.056,.116],[.245,.108,.073],[.295,.156,.085]], taille:.89 },
    hiver: { f:[[.057,.046,.023],[.081,.054,.027],[.115,.071,.036]],
      b:[[.102,.064,.035],[.152,.092,.052],[.197,.125,.072]], taille:.63 }
  };
  function axes(a,b,phase) {
    const w=unit(sub(b,a));
    const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0]));
    const v=cross(w,u);
    return [add(mul(u,Math.cos(phase)),mul(v,Math.sin(phase))),
      add(mul(u,-Math.sin(phase)),mul(v,Math.cos(phase)))];
  }
  // Normales par sommet pondérées par angle, indépendantes d'un rameau à l'autre.
  // Sur un pli aigu, la normale du coin est ramenée dans l'hémisphère de sa face.
  function mesh(piece,p,faces) {
    const normals=p.map(()=>[0,0,0]), directions=[];
    for (const f of faces) {
      const n=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
      directions.push(n);
      for(let j=0;j<3;j++) {
        const a=sub(p[f[(j+1)%3]],p[f[j]]), b=sub(p[f[(j+2)%3]],p[f[j]]);
        const ang=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        normals[f[j]]=add(normals[f[j]],mul(n,ang));
      }
    }
    const ns=normals.map(unit);
    faces.forEach((f,i)=>{
      const n=directions[i];
      const coin=k=>{
        const q=ns[k], d=dot(q,n);
        return d>.025?q:unit(add(q,mul(n,.055-d)));
      };
      piece.tri.push([p[f[0]],p[f[1]],p[f[2]],coin(f[0]),coin(f[1]),coin(f[2])]);
    });
  }
  // Fuseau fermé : profil asymétrique des grappes de petites fleurs et des écailles.
  function fuseau(piece,a,b,largeur,epaisseur,phase,n=3,ventre=.46) {
    const [u,v]=axes(a,b,phase), c=mix(a,b,ventre), p=[a,b], f=[];
    for(let i=0;i<n;i++) {
      const t=TAU*i/n;
      p.push(add(c,add(mul(u,largeur*Math.cos(t)),mul(v,epaisseur*Math.sin(t)))));
    }
    for(let i=0;i<n;i++) {
      const j=2+i,k=2+(i+1)%n;
      f.push([0,k,j],[1,j,k]);
    }
    mesh(piece,p,f);
  }
  function pointe(piece,a,b,largeur,epaisseur,phase,horizontale=false) {
    const [u,v]=horizontale?[[Math.cos(phase),0,Math.sin(phase)],
      [Math.sin(phase),0,-Math.cos(phase)]]:axes(a,b,phase);
    const p=[];
    for(let i=0;i<3;i++) {
      const t=i*TAU/3;
      p.push(add(a,add(mul(u,largeur*Math.cos(t)),mul(v,epaisseur*Math.sin(t)))));
    }
    p.push(b);
    mesh(piece,p,[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);
  }
  B.poste[NOM] = {
    placement: { recul:[.65,4.2], pas:1.75, souplesse:.52, rayon:1, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const g=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(SAISONS,o.saison)?o.saison:'automne';
      const palette=SAISONS[saison];
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[], index=Object.create(null);
      const piece=(nom,mat,couleur)=>{
        if(!index[nom]) { index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM}; pieces.push(index[nom]); }
        return index[nom];
      };
      const tirage=(f,i)=>random(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const sol=piece('tourbe',7,[.047,.031,.019]);
      const n=loin?12:20, rSol=tirage(1,0), points=[[0,.047,0],[0,0,0]], faces=[];
      for(let i=0;i<n;i++) {
        const t=TAU*i/n, r=i%(n/4)===0?1:.86+.14*rSol();
        points.push([r*Math.cos(t),0,r*Math.sin(t)]);
        points.push([.63*Math.cos(t),.029+.011*rSol(),.63*Math.sin(t)]);
      }
      // Rupture de normale à la limite du dessous horizontal.
      const bas=points.length;
      for(let i=0;i<n;i++) points.push(points[2+2*i].slice());
      for(let i=0;i<n;i++) {
        const a=2+2*i,b=2+2*((i+1)%n);
        faces.push([0,b+1,a+1],[a+1,b,a],[a+1,b+1,b],[1,bas+i,bas+(i+1)%n]);
      }
      mesh(sol,points,faces);
      // Petites mottes de tourbe fibreuse, entre les couronnes, sans rebord de socle.
      for(let i=0;i<(loin?0:5);i++) {
        const r=tirage(3,i), az=i*2.39996323+.3*r(), rr=.67+.20*r();
        const x=rr*Math.cos(az),z=rr*Math.sin(az),h=.027+.019*r();
        fuseau(piece('motte'+i%2,7,i%2?[.064,.044,.026]:[.033,.024,.016]),
          [x,0,z],[x,h,z],.052+.02*r(),.035+.014*r(),az,loin?3:6,.32);
      }
      // Souches en spirale irrégulière. Les ramules prostrés remplissent le bas
      // et les pousses dressées forment un dôme sans volume opaque artificiel.
      // LOD 1 : 25 des 40 ancrages conservés, 348 triangles contre 3400.
      const nombre=40;
      for(let i=0;i<nombre;i++) {
        if(loin&&![0,1,2,4,6].includes(i%8)) continue;
        const r=tirage(2,i), az=i*2.39996323+.48*(r()-.5), rr=Math.sqrt((i+.16)/nombre);
        const x=.78*rr*Math.cos(az)+.025*(r()-.5), z=.78*rr*Math.sin(az)+.025*(r()-.5);
        const root=[x,.017,z], h=(.565-.17*rr*rr)*(.89+.11*r()), phase=TAU*r();
        const feuillage=piece('feuille'+i%3,27,palette.f[i%3]);
        if(loin) {
          const inflo=piece('grappe'+i%3,27,palette.b[i%3]);
          const haut=add(root,[.086*Math.cos(phase)+vent*.024,h*(.71+.1*r()),.086*Math.sin(phase)]);
          fuseau(feuillage,root,haut,.108+.02*r(),.083+.013*r(),phase,3,.38);
          const b=mix(root,haut,.67), sommet=add(root,[.106*Math.cos(phase)+vent*.035,h,.106*Math.sin(phase)]);
          fuseau(inflo,b,sommet,.052*palette.taille,.039*palette.taille,phase,3,.52);
          continue;
        }
        // Deux ramules ligneuses prostrées, avec les écailles serrées en aiguilles.
        for(let k=0;k<2;k++) {
          const t=phase+k*2.7, l=.13+.045*r();
          const a=add(root,[.015*Math.cos(t),.022,.015*Math.sin(t)]);
          pointe(feuillage,a,add(a,[l*Math.cos(t),h*(.27+.12*r()),l*Math.sin(t)]),.031+.010*r(),.012,t);
        }
        for(let j=0;j<(i<18?3:2);j++) {
          const q=tirage(4,i*3+j), a=phase+j*2.15+.45*(q()-.5), d=[Math.cos(a),0,Math.sin(a)];
          const hauteur=h*(j===0?1:.73+.25*q());
          const lateral=.075+.06*q(), pied=add(root,mul(d,.025+.018*q()));
          const bout=add(pied,add(mul(d,lateral),[vent*.035*hauteur/.57,hauteur,0]));
          const feuille=piece('feuille'+(i+j)%3,27,palette.f[(i+j)%3]);
          const bois=piece('bois'+i%2,26,i%2?[.090,.051,.026]:[.055,.035,.019]);
          pointe(bois,pied,bout,.0033+.0017*q(),.0031,a,true);
          // Deux bouquets de rameaux écailleux, orientés vers l'extérieur.
          for(let k=0;k<2;k++) {
            const t=.24+k*.22, b=mix(pied,bout,t);
            const th=a+k*2.4+.42*(q()-.5), l=.076+.039*q();
            const tip=add(b,[l*Math.cos(th),.071+.061*q(),l*Math.sin(th)]);
            pointe(feuille,b,tip,.016+.009*q(),.007+.005*q(),th);
          }
          // Grappes étroites de calices superposés, du vieux rose vers le violet clair.
          for(let k=0;k<3;k++) {
            const t=.62+k*.14,b=mix(pied,bout,t),th=a+2.4*k;
            const taille=palette.taille, l=(.008+.012*q())*taille;
            const tip=add(b,[l*Math.cos(th),(.079-.009*k)*taille,l*Math.sin(th)]);
            const teinte=(i+j+(k===2?1:0))%3;
            fuseau(piece('grappe'+teinte,27,palette.b[teinte]),b,tip,(.018-.001*k)*taille,(.015-.001*k)*taille,th,3,.45+.16*q());
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
