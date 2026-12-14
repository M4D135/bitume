(function(B){'use strict';B.poste=B.poste||{};
  // Portique de circuit : axe x de roulage, feux visibles depuis x négatif.
  const NOM='portique-depart-d', TAU=2*Math.PI;
  const palette={acier:[17,[.31,.30,.275]],noeuds:[17,[.23,.225,.21]],zinc:[1.125,[.37,.35,.32]],
    beton:[23,[.22,.19,.15]],poussiere:[18.125,[.16,.125,.085]],oxydes:[18.125,[.115,.052,.025]],
    boitiers:[7.375,[.035,.037,.036]],lentilles:[17,[.39,.018,.012]],
    optiques:[17,[.48,.027,.016]],cables:[7.25,[.028,.027,.025]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 611;}
  function alea(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function repere(a,b){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w));return [u,cross(w,u),w];}
  // Chaque primitive est un volume fermé. Les plis du métal gardent leurs
  // normales propres ; les cylindres sont lissés sur leur circonférence.
  function face(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  function barre(p,a,b,rx,ry,bevel){const [u,v]=repere(a,b), k=bevel?Math.min(rx,ry)*.12:0;
    const profil=k?[[rx-k,ry],[-rx+k,ry],[-rx,ry-k],[-rx,-ry+k],[-rx+k,-ry],[rx-k,-ry],[rx,-ry+k],[rx,ry-k]]:[[rx,ry],[-rx,ry],[-rx,-ry],[rx,-ry]];
    const anneau=c=>profil.map(([x,y])=>add(c,add(mul(u,x),mul(v,y))));const A=anneau(a),C=anneau(b),n=A.length;
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,A[i],A[j],C[j],C[i]);}
    for(let i=1;i<n-1;i++){face(p,A[0],A[i+1],A[i]);face(p,C[0],C[i],C[i+1]);}}
  function boite(p,x,y,z,dx,dy,dz){barre(p,[x,y-dy/2,z],[x,y+dy/2,z],dz/2,dx/2,false);}
  // Profil axial [distance, rayon]. Les anneaux partagent les mêmes points ;
  // la lentille est bombée, jamais une simple pastille plane.
  function tour(p,a,b,profil,n){const [u,v,w]=repere(a,b);
    const dirs=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(TAU*i/n)),mul(v,Math.sin(TAU*i/n))));
    const rings=profil.map(([d,r])=>dirs.map(q=>add(add(a,mul(w,d)),mul(q,r))));
    const normes=profil.map(([d,r],i)=>{const prev=profil[Math.max(0,i-1)],next=profil[Math.min(profil.length-1,i+1)];
      const dd=next[0]-prev[0],dr=next[1]-prev[1];return dirs.map(q=>unit(add(mul(q,dd),mul(w,-dr))));});
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],normes[k][i],normes[k][j],normes[k+1][j],normes[k+1][i]);}
    const A=rings[0],C=rings[rings.length-1];for(let i=1;i<n-1;i++){face(p,A[0],A[i+1],A[i]);face(p,C[0],C[i],C[i+1]);}}
  function tube(p,a,b,r,n){tour(p,a,b,[[0,r],[Math.hypot(...sub(b,a)),r]],n);}
  // Visière en tôle repliée, section annulaire partielle fermée.
  function visiere(p,x,y,z,n){const A=[],B=[],C=[],D=[];for(let i=0;i<=n;i++){
    const t=-1.82+3.64*i/n,dy=Math.cos(t),dz=Math.sin(t);A.push([x,y+.143*dy,z+.143*dz]);B.push([x,y+.151*dy,z+.151*dz]);
    const avant=x-.18*(.54+.46*Math.max(0,dy));C.push([avant,y+.143*dy,z+.143*dz]);D.push([avant,y+.151*dy,z+.151*dz]);}
    for(let i=0;i<n;i++){let j=i+1;quad(p,B[i],D[i],D[j],B[j]);quad(p,A[i],A[j],C[j],C[i]);quad(p,A[i],B[i],B[j],A[j]);quad(p,C[i],C[j],D[j],D[i]);}
    quad(p,A[0],C[0],D[0],B[0]);quad(p,A[n],B[n],D[n],C[n]);}
  B.poste[NOM]={placement:{recul:[0,0],pas:100, souplesse:0,rayon:7.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine),pieces=[],index={};
    const p=n=>index[n]||(index[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat:palette[n][0],couleur:palette[n][1].slice(),groupe:NOM},pieces.push(index[n]),index[n]);
    const acier=p('acier'),noeuds=p('noeuds'),base=p('beton'),zinc=p('zinc'),cable=p('cables');
    const br=(a,b,ray=.035)=>barre(acier,a,b,ray,ray,!loin&&ray>=.06), montants=[-.45,.45],pieds=[-6.55,6.55];
    for(const z of pieds){boite(base,0,.14,z,1.30,.28,.90);boite(noeuds,0,.31,z,1.08,.06,.69);
      for(const x of montants)for(const dz of [-.22,.22])br([x,.34,z+dz],[x,6.12,z+dz],.066);
      const etages=loin?2:4;
      for(const x of montants)for(let i=0;i<etages;i++){
        const y=.43+i*5.49/etages, haut=.43+(i+1)*5.49/etages,s=i%2?1:-1;
        br([x,y,z+s*.22],[x,haut,z-s*.22],.027);
        if(!loin)br([x,y,z-.22],[x,y,z+.22],.029);
      }
      if(!loin)for(const dz of [-.22,.22])for(let i=0;i<4;i++){
        const y=.43+i*5.49/4,haut=.43+(i+1)*5.49/4,s=i%2?1:-1;
        br([s*.45,y,z+dz],[-s*.45,haut,z+dz],.035);br([-.45,y,z+dz],[.45,y,z+dz],.029);}
      if(loin){boite(p('poussiere'),(r()>.5?1:-1)*.59,.281,z+(r()-.5)*.6,.07,.003,.12);}
      if(!loin){for(const x of [-.48,.48])for(const dz of [-.30,.30])tube(zinc,[x,.34,z+dz],[x,.40,z+dz],.038,6);
        for(let i=0;i<6;i++){const x=(i%2?1:-1)*(.57+.03*r()),zz=z+(r()-.5)*.65;
          boite(p('poussiere'),x,.281,zz,.035+.035*r(),.003,.04+.08*r());}
        for(let i=0;i<4;i++){const x=(i%2?1:-1)*.517,zz=z+(i%3===0?-.22:.22)+(r()-.5)*.055;
          boite(p('oxydes'),x,.40+r()*.19,zz,.004,.03+.065*r(),.014+.019*r());}}
    }
    // Quatre membrures, deux faces en Warren et contreventement horizontal.
    for(const x of montants)for(const y of [5.26,6.12])br([x,y,-6.84],[x,y,6.84],.081);
    const trav=loin?6:12;
    for(let i=0;i<trav;i++){
      const a=-6.84+i*13.68/trav,b=-6.84+(i+1)*13.68/trav,s=i%2?1:-1;
      for(const x of montants){br([x,s>0?5.26:6.12,a],[x,s>0?6.12:5.26,b],.043);
        if(!loin){const y=s>0?5.26:6.12;boite(noeuds,x+(x>0?.086:-.086),y,a,.016,.19,.24);
          for(const d of [i%2?.066:-.066])tube(zinc,[x+(x>0?.094:-.094),y,a+d],[x+(x>0?.115:-.115),y,a+d],.019,4);
          if(i%4===0)boite(p('oxydes'),x+(x>0?.096:-.096),y-.065,a+(r()-.5)*.10,.002,.025+.04*r(),.016);}}
      if(!loin)for(const y of [5.26,6.12]){br([s*.45,y,a],[-s*.45,y,b],.033);br([-.45,y,a],[.45,y,a],.041);}
    }
    // Embouts et rail de support indépendant, cinq optiques sans inscription.
    for(const z of [-6.84,6.84])for(const y of [5.26,6.12])boite(noeuds,0,y,z,.99,.14,.32);
    boite(noeuds,-.16,loin?5.025:5.08,0,.18,.105,3.98);
    for(const z of [-1.7,1.7])boite(noeuds,-.32,5.16,z,.38,loin?.21:.16,.09);
    for(let i=0;i<5;i++){const z=(i-2)*.77,y=4.83, n=loin?7:14;
      if(!loin)boite(noeuds,-.19,4.99,z,.14,.24,.14);
      const boitier=p('boitiers'),lentille=p('lentilles');
      if(loin){tube(boitier,[.015,y,z],[-.37,y,z],.153,n);tube(lentille,[-.371,y,z],[-.40,y,z],.125,n);}
      else{tour(boitier,[.015,y,z],[-.4,y,z],[[0,.106],[.035,.154],[.32,.154],[.38,.146]],n);
        tour(lentille,[-.367,y,z],[-.45,y,z],[[0,.125],[.023,.123],[.052,.105],[.066,.070]],n);
        // Bague de retenue et visière débordante, sans émissivité artificielle.
        visiere(boitier,-.32,y,z,8);
        for(const s of [-1,1])tube(zinc,[-.36,y-.091,z+s*.098],[-.38,y-.091,z+s*.098],.009,6);
        tube(p('optiques'),[-.4328,y,z],[-.437,y,z],.047,8);
        const pts=[[.03,y+.075,z],[.12,4.97,z],[.12,5.10,z+.10],[.415,5.16,z+.10]];
        for(let k=0;k<pts.length-1;k++)tube(cable,pts[k],pts[k+1],.012,5);
      }
    }
    tube(cable,[.415,5.16,-2.05],[.415,5.16,6.35],.018,loin?3:6);
    if(!loin){const pts=[[.415,5.16,6.35],[.445,5.04,6.33],[.445,.63,6.33],[.31,.63,6.55]];
      for(let i=0;i<pts.length-1;i++)tube(cable,pts[i],pts[i+1],.019,6);
      boite(boitiersFix(),.31,.76,6.55,.18,.29,.26);
      for(let i=0;i<10;i++){let z=-6.4+1.4*i;boite(zinc,.415,5.16,z,.057,.060,.026);}
    }
    function boitiersFix(){return p('boitiers');}
    return pieces.filter(q=>q.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
