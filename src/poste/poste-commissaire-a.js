(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='poste-commissaire-a';
  const PALETTE={
    gris:[26,[.170,.163,.151]], clair:[26,[.206,.196,.181]],
    sombre:[26,[.133,.126,.115]], argent:[26,[.190,.187,.178]],
    chant:[26,[.106,.096,.083]], veine:[26,[.130,.122,.111]],
    fibre:[26,[.218,.207,.190]], toiture:[7,[.080,.087,.085]],
    joint:[1.125,[.135,.140,.132]], acier:[1.125,[.23,.22,.19]],
    pierre:[23,[.174,.166,.146]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function rng(g){
    let s=2166136261;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string')for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function triangle(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  // Prismes fermés, arêtes franches sur les chants, petits biseaux lissés.
  function prisme(p,a,b,u,v,section,biseau){
    const n=section.length, w=unit(sub(b,a));
    const rings=[a,b].map(o=>section.map(([x,y])=>add(o,add(mul(u,x),mul(v,y)))));
    const [q,r]=rings;
    const ns=q.map((x,i)=>unit(cross(sub(q[(i+1)%n],x),w)));
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      const na=biseau&&i%2?ns[(i+n-1)%n]:ns[i], nb=biseau&&i%2?ns[j]:ns[i];
      triangle(p,q[i],q[j],r[j],na,nb,nb);triangle(p,q[i],r[j],r[i],na,nb,na);
    }
    for(let i=1;i<n-1;i++){triangle(p,q[0],q[i+1],q[i]);triangle(p,r[0],r[i],r[i+1]);}
  }
  function barre(p,a,b,largeur,profondeur,biseau=0){
    const w=unit(sub(b,a)), ref=Math.abs(w[2])>.94?[1,0,0]:[0,0,1];
    const u=unit(cross(ref,w)),v=cross(w,u),x=largeur/2,y=profondeur/2;
    const k=Math.min(biseau,x*.35,y*.35);
    const s=k?[[-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k],[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k]]:[[-x,-y],[x,-y],[x,y],[-x,y]];
    prisme(p,a,b,u,v,s,k>0);
  }
  function bloc(p,x0,x1,y0,y1,z0,z1,k=0,pente=0){
    if(!pente&&k){
      const d=[x1-x0,y1-y0,z1-z0],c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2];
      const i=d.indexOf(Math.max(...d)),a=c.slice(),b=c.slice();a[i]-=d[i]/2;b[i]+=d[i]/2;
      barre(p,a,b,i===1?d[0]:d[1],i===2?d[0]:d[2],k);return;
    }
    const q=[[x0,y0,z0],[x1,y0+pente,z0],[x1,y1+pente,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0+pente,z1],[x1,y1+pente,z1],[x0,y1,z1]];
    for(const [a,b,c,d] of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]]){
      triangle(p,q[a],q[b],q[c]);triangle(p,q[a],q[c],q[d]);
    }
  }
  // Veines effilées en relief inférieur au millimètre, pas de texture ni de plan coplanaire.
  function fibre(p,a,b,normal,largeur){
    const d=sub(b,a),t=unit(cross(normal,d)),m=add(a,mul(d,.46));
    const centre=[a,add(m,mul(t,largeur)),b,add(m,mul(t,-largeur*.64))];
    const q=centre.map(v=>add(v,mul(normal,-.00035))),r=centre.map(v=>add(v,mul(normal,.00065)));
    // Le contour est horaire vu depuis le côté visible.
    for(let i=0;i<4;i++){const j=(i+1)%4;triangle(p,q[i],r[i],r[j]);triangle(p,q[i],r[j],q[j]);}
    triangle(p,q[0],q[1],q[2]);triangle(p,q[0],q[2],q[3]);
    triangle(p,r[0],r[2],r[1]);triangle(p,r[0],r[3],r[2]);
  }
  function clou(p,c,n,r){
    const ref=Math.abs(n[1])>.9?[1,0,0]:[0,1,0],u=unit(cross(ref,n)),v=cross(n,u);
    const s=Array.from({length:6},(_,i)=>[r*Math.cos(i*Math.PI/3),r*Math.sin(i*Math.PI/3)]);
    prisme(p,add(c,mul(n,-.002)),add(c,mul(n,.002)),u,v,s,false);
  }
  const placement={recul:[2.2,6],pas:120,souplesse:0,rayon:Math.SQRT2,raccord:0};
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine);
    const pieces=[],m=Object.create(null);
    function p(k){if(!m[k]){const [mat,couleur]=PALETTE[k];m[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(m[k]);}return m[k];}
    const bois=()=>p(['gris','gris','clair','argent','sombre'][Math.floor(r()*5)]), b=loin?0:.004;
    const sol=.64, avant=.34, arriere=-.90;
    // Quatre dés et montants continus : le plancher est à 64 cm du sol.
    for(const x of [-.80,.25])for(const z of [-.82,.82]){
      bloc(p('pierre'),x-.105,x+.105,0,.115,z-.105,z+.105,b);
      bloc(p('gris'),x-.057,x+.057,.105,2.38+.205*x,z-.057,z+.057,b);
      if(!loin){
        const y=.18+.19*r();fibre(p('veine'),[x+.057,y,z-.025],[x+.057,y+.16,z-.023],[1,0,0],.0022);
        fibre(p('fibre'),[x+.057,1.58,z+.021],[x+.057,2.02,z+.019],[1,0,0],.0021);
      }
    }
    for(const z of [-.80,.80]){
      bloc(p('chant'),-.91,.36,.48,.565,z-.059,z+.059,b);
      if(!loin){
        barre(p('sombre'),[-.77,.22,z],[-.44,.50,z],.085,.067,b);
        barre(p('sombre'),[.22,.22,z],[-.11,.50,z],.085,.067,b);
      }
    }
    if(loin)bloc(p('gris'),-.92,.36,.565,sol,-.9,.9);
    else for(let j=0;j<12;j++){
      const z=-.9+j*.15;
      bloc(bois(),-.92,.36,.565,sol,z,z+.147,.002);
      if(j%2===0)fibre(p('veine'),[-.72,sol,z+.054],[.18,sol,z+.051],[0,1,0],.0025);
    }
    // Nœuds oblongs et fentes de retrait, relief très peu saillant.
    if(!loin)for(const sign of [-1,1])for(const j of [1,4]){
      const x=-.66+.48*r(),y=sol+(1.37-sol)*(j+.47)/6,z=sign*.896;
      const rx=.018+.009*r(),ry=.009+.003*r();
      const pts=Array.from({length:6},(_,k)=>[x+rx*Math.cos(k*Math.PI/3),y+ry*Math.sin(k*Math.PI/3),z]);
      for(let k=0;k<6;k++){const a=pts[k],b=pts[(k+1)%6],d=sub(b,a);fibre(p('veine'),add(a,mul(d,.06)),add(b,mul(d,-.06)),[0,0,sign],.0017);}
      fibre(p('chant'),[x-.007,y,z],[x+.008,y+.001,z],[0,0,sign],.0013);
    }
    // Parois coupe-vent basses sur trois côtés ; baie arrière réellement ouverte.
    function planches(debut,fin,face,sign){
      const n=loin?1:Math.round((fin-debut)/.12);
      for(let j=0;j<n;j++){
        const y0=debut+(fin-debut)*j/n,y1=debut+(fin-debut)*(j+1)/n-(loin?0:.0035),wood=loin?p('gris'):bois();
        if(face==='arriere'){
          bloc(wood,arriere,arriere+.042,y0,y1,-.82,.82,loin?0:.0015);
          if(!loin)for(let k=0;k<3;k++){
            const h=y0+(y1-y0)*(.19+.28*k+.08*r()),z=-.73+.40*r(),l=.28+.64*r();
            fibre(p((j+k)%3?'veine':'fibre'),[arriere,h,z],[arriere,h+.003*(r()-.5),z+l],[-1,0,0],.0025+.0014*r());
            if(k===1)fibre(p('veine'),[arriere+.042,h,z],[arriere+.042,h+.001,z+l],[1,0,0],.0023);
          }
        }else{
          const z=sign*.875;
          bloc(wood,-.845,.29,y0,y1,z-.021,z+.021,loin?0:.0015);
          if(!loin)for(let k=0;k<3;k++){
            const h=y0+(y1-y0)*(.19+.28*k+.08*r()),x=-.76+.27*r();
            fibre(p((j+k)%3?'veine':'fibre'),[x,h,z+sign*.021],[x+.32+.26*r(),h+.005*(r()-.5),z+sign*.021],[0,0,sign],.0024+.0014*r());
            if(k===1)fibre(p('veine'),[x,h,z-sign*.021],[x+.62,h+.002,z-sign*.021],[0,0,-sign],.0023);
          }
        }
      }
    }
    planches(sol,1.37,'arriere',-1);planches(2.04,2.20,'arriere',-1);
    for(const z of [-1,1]){
      planches(sol,1.37,'cote',z);
      bloc(p('argent'),-.91,.36,1.37,1.43,z*.875-.047,z*.875+.047,b);
      if(!loin)barre(p('sombre'),[-.79,1.69,z*.82],[-.46,2.31,z*.82],.07,.062,.003);
    }
    bloc(p('argent'),-.93,-.82,1.37,1.43,-.89,.89,b);
    // Rambarde avant, de part et d'autre du passage de 72 cm.
    for(const sign of [-1,1]){
      const z=sign*.39;
      bloc(p('gris'),avant-.038,avant+.038,sol,1.46,z-.034,z+.034,b);
      for(const y of [1.01,1.40])bloc(p(y>1.3?'argent':'sombre'),avant-.042,avant+.042,y,y+.06,Math.min(z,sign*.865),Math.max(z,sign*.865),b);
      if(!loin){
        for(const y of [1.04,1.43])clou(p('acier'),[avant+.043,y,z],[1,0,0],.008);
      }
    }
    // Quatre marches à claire-voie : 16 cm de giron et 16 cm de contremarche.
    for(let j=0;j<4;j++){
      const x=.36+j*.16,y=.64-j*.16;
      bloc(loin?p('gris'):bois(),x,x+.16-(loin?0:.008),y-.044,y,-.365,.365,loin?0:.002);
      if(!loin){
        bloc(p('sombre'),x+.151,x+.16,y-.043,y-.001,-.364,.364,.001);
        fibre(p('veine'),[x+.06,y,-.31],[x+.063,y,.24],[0,1,0],.0027);
        for(const z of [-.30,.30])clou(p('acier'),[x+.09,y,z],[0,1,0],.006);
      }
    }
    for(const z of [-.337,.337]){
      barre(p('sombre'),[.36,.55,z],[.94,.04,z],.105,.056,b);
      // Garde-corps suivant la pente, les potelets reposent sur les marches.
      for(const [x,y] of [[.45,.64],[.91,.16]])bloc(p('gris'),x-.027,x+.027,y,y+.82,z-.027,z+.027,b);
      barre(p('argent'),[.36,1.54,z],[.97,.91,z],.063,.073,b);
      if(!loin)barre(p('sombre'),[.39,1.19,z],[.94,.64,z],.040,.041,.002);
    }
    // Monopente : égout arrière bas, façade haute. Couverture à joints debout.
    const haut=x=>2.58+.205*(x-.48);
    for(const x of [-.80,.25])bloc(p('chant'),x-.055,x+.055,haut(x-.055)-.145,haut(x-.055)-.045,-.895,.895,0,.205*.11);
    for(const z of [-.82,.82]){
      bloc(p('sombre'),-.85,.31,haut(-.85)-.12,haut(-.85)-.047,z-.036,z+.036,0,.205*1.16);
      if(!loin)barre(p('sombre'),[.25,2.01,z],[.25,2.43,z*.66],.065,.055,.003);
    }
    bloc(p('toiture'),-1,.48,haut(-1)-.047,haut(-1),-1,1,0,.205*1.48);
    for(const z of [-.96,.96])bloc(p('chant'),-.99,.47,haut(-.99)-.115,haut(-.99)-.047,z-.034,z+.034,0,.205*1.46);
    bloc(p('sombre'),-.99,-.92,haut(-.99)-.115,haut(-.99)-.049,-.925,.925,0,.205*.07);
    bloc(p('sombre'),.41,.48,haut(.41)-.115,haut(.41)-.049,-.925,.925,0,.205*.07);
    if(loin)bloc(p('joint'),-.995,.48,haut(-.995),haut(-.995)+.02,-.018,.018,0,.205*1.475);
    else{
      for(let j=0;j<9;j++){
        const z=-.88+j*.22;
        bloc(p('joint'),-.996,.48,haut(-.996)-.001,haut(-.996)+.020,z-.008,z+.008,0,.205*1.476);
      }
      for(const z of [-.67,-.23,.23,.67])bloc(p('sombre'),-.87,.36,haut(-.87)-.11,haut(-.87)-.047,z-.035,z+.035,0,.205*1.23);
      for(const x of [-.80,.25])for(const sign of [-1,1]){
        clou(p('acier'),[x,1.39,sign*.924],[0,0,sign],.009);
        clou(p('acier'),[x,.53,sign*.861],[0,0,sign],.010);
      }
    }
    return pieces;
  }
  B.poste[NOM]={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
