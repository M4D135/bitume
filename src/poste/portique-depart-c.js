(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='portique-depart-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 518;
  }
  function random(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  const palette={
    acier:[1.125,[.34,.29,.25]], diagonales:[1.125,[.254,.223,.201]],
    platines:[17,[.202,.185,.165]], boulons:[1.25,[.37,.35,.32]],
    beton:[23,[.18,.165,.141]], boitiers:[7.375,[.035,.037,.039]],
    visieres:[7,[.017,.018,.019]], lentilles:[16,[.42,.022,.016]],
    cables:[7.25,[.044,.045,.042]],
    attaches:[1.125,[.29,.265,.235]]
  };
  function triangle(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na&&dot(n,na)>1e-8?na:n,nb&&dot(n,nb)>1e-8?nb:n,nc&&dot(n,nc)>1e-8?nc:n]);
  }
  // Profil rectangulaire à pans coupés : grandes faces réellement planes,
  // raccords de 5 à 12 mm et normales continues sur les chanfreins.
  function barre(p,a,b,l,h,loin,chanfrein=.007){
    const w=unit(sub(b,a)), ref=Math.abs(w[1])<.95?[0,1,0]:[1,0,0];
    const u=unit(cross(ref,w)),v=cross(w,u), L=l/2,H=h/2;
    const e=Math.min(chanfrein,L*.4,H*.4);
    const q=loin?[[-L,-H],[L,-H],[L,H],[-L,H]]:
      [[-L+e,-H],[L-e,-H],[L,-H+e],[L,H-e],[L-e,H],[-L+e,H],[-L,H-e],[-L,-H+e]];
    const ns=[mul(v,-1),u,v,mul(u,-1)], normals=loin?null:ns.flatMap(n=>[n,n]);
    const ring=c=>q.map(([s,t])=>add(c,add(mul(u,s),mul(v,t))));
    const A=ring(a),C=ring(b),n=q.length;
    for(let i=0;i<n;i++){
      const j=(i+1)%n, ni=normals&&normals[i],nj=normals&&normals[j];
      triangle(p,A[i],A[j],C[j],ni,nj,nj);triangle(p,A[i],C[j],C[i],ni,nj,ni);
    }
    for(let i=1;i<n-1;i++){triangle(p,A[0],A[i+1],A[i]);triangle(p,C[0],C[i],C[i+1]);}
  }
  // Surface de révolution, profil orienté de l'avant (-x) vers l'arrière.
  // La casquette est un anneau fermé, avec une avancée supérieure modelée.
  function revol(p,y,z,profil,n,ferme=false){
    const rings=profil.map(([x,r,cas=0])=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n,c=Math.cos(a);return[x-cas*c,y+r*c,z+r*Math.sin(a)];
    }));
    const faces=[], count=ferme?rings.length:rings.length-1;
    for(let k=0;k<count;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,l=(k+1)%rings.length;
      faces.push([[k,i],[k,j],[l,j]],[[k,i],[l,j],[l,i]]);
    }
    const acc=rings.map(r=>r.map(()=>[0,0,0]));
    const at=([k,i])=>rings[k][i];
    for(const f of faces){const [a,b,c]=f.map(at),d=unit(cross(sub(b,a),sub(c,a)));
      for(const [k,i] of f)acc[k][i]=add(acc[k][i],d);}
    const norm=acc.map(r=>r.map(unit));
    for(const f of faces){const [a,b,c]=f.map(at),[na,nb,nc]=f.map(([k,i])=>norm[k][i]);triangle(p,a,b,c,na,nb,nc);}
    if(!ferme){const A=rings[0],C=rings[rings.length-1];for(let i=1;i<n-1;i++){
      triangle(p,A[0],A[i+1],A[i]);triangle(p,C[0],C[i],C[i+1]);}}
  }
  // Câbles : tube continu, sections orientées selon la tangente moyenne.
  // Chaque coude partage son anneau, sans doublon de bouchon interne.
  function balayage(p,chemin,r,n){
    const directions=chemin.map((a,k)=>{
      const avant=k?unit(sub(a,chemin[k-1])):null;
      const apres=k<chemin.length-1?unit(sub(chemin[k+1],a)):null;
      const w=avant&&apres?unit(add(avant,apres)):avant||apres;
      const u=unit(cross(Math.abs(w[1])<.95?[0,1,0]:[1,0,0],w)),v=cross(w,u);
      return Array.from({length:n},(_,i)=>add(mul(u,Math.cos(i*TAU/n)),mul(v,Math.sin(i*TAU/n))));
    });
    const rings=directions.map((N,k)=>N.map(d=>add(chemin[k],mul(d,r))));
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,A=rings[k],C=rings[k+1],N=directions[k],M=directions[k+1];
      triangle(p,A[i],A[j],C[j],N[i],N[j],M[j]);triangle(p,A[i],C[j],C[i],N[i],M[j],M[i]);
    }
    const A=rings[0],C=rings[rings.length-1];
    for(let i=1;i<n-1;i++){triangle(p,A[0],A[i+1],A[i]);triangle(p,C[0],C[i],C[i+1]);}
  }
  function tube(p,a,b,r,n){balayage(p,[a,b],r,n);}
  B.poste[NOM]={
    // La pièce enjambe la route : origine sur son axe, deux pieds hors voie.
    placement:{recul:[0,0],pas:1200,souplesse:0,rayon:7.1,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=random(o.graine);
      const pieces=[],par=Object.create(null);
      const p=nom=>{if(!par[nom]){const [mat,couleur]=palette[nom];par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[nom]);}return par[nom];};
      const bar=(nom,a,b,l,h=l,e)=>barre(p(nom),a,b,l,h,loin||(nom==='diagonales'&&e===undefined)||nom==='attaches',e);
      const bas=5.00,haut=5.82,demi=.38,fin=6.72;
      // Quatre membrures, deux nappes de treillis et entretoises transversales.
      for(const x of [-demi,demi])for(const y of [bas,haut])bar('acier',[x,y,-fin],[x,y,fin],.145,.145,.012);
      const panneaux=loin?6:12;
      for(let i=0;i<panneaux;i++){
        const a=-fin+2*fin*i/panneaux,b=-fin+2*fin*(i+1)/panneaux;
        for(const x of [-demi,demi]){
          bar('diagonales',[x,i%2?haut:bas,a],[x,i%2?bas:haut,b],.087,.087,x<0?.005:undefined);
          if(!loin&&i>0&&i%2===0)bar('diagonales',[x,bas,a],[x,haut,a],.068,.068);
        }
        if(!loin){bar('diagonales',[-demi,haut,a],[demi,haut,b],.062,.062);}
      }
      for(let i=0;i<=panneaux;i+=(loin?2:1)){
        if(loin&&i===2)continue;
        const z=-fin+2*fin*i/panneaux;bar('acier',[-demi,haut,z],[demi,haut,z],.085,.085);
        if(!loin&&i%2===0)bar('acier',[-demi,bas,z],[demi,bas,z],.085,.085);
      }
      for(const s of [-1,1]){
        const z=s*6.5;
        bar('beton',[0,0,z],[0,.25,z],1,1.22,.035);
        bar('platines',[0,.25,z],[0,.30,z],.81,1.03,.012);
        const zs=[z-.22,z+.22];
        for(const x of [-demi,demi])for(const q of zs)bar('acier',[x,.30,q],[x,haut,q],.115,.115,.009);
        const n=loin?2:5;
        for(let i=0;i<n;i++){
          const y=.38+(bas-.38)*i/n,Y=.38+(bas-.38)*(i+1)/n;
          for(const x of (loin?[-demi]:[-demi,demi]))bar('diagonales',[x,y,zs[i%2]],[x,Y,zs[1-i%2]],.075,.075);
          for(const q of (loin?[zs[s>0?0:1]]:zs))bar('diagonales',[(i%2?demi:-demi),y,q],[(i%2?-demi:demi),Y,q],.075,.075);
          if(!loin&&i%2===0)for(const x of [-demi,demi])bar('diagonales',[x,Y,zs[0]],[x,Y,zs[1]],.07,.07);
        }
        if(!loin){
          for(const x of [-.43,.43])for(const q of [z-.31,z+.31])tube(p('boulons'),[x,.30,q],[x,.365,q],.034,6);
          for(const x of [-demi,demi]){
            bar('platines',[x,4.87,z-.35],[x,4.87,z+.35],.19,.13);
            for(const q of zs)tube(p('boulons'),[x-.102,4.90,q],[x+.102,4.90,q],.027,6);
          }
        }
      }
      // Traverse de signalisation indépendante et cinq optiques rondes rouges.
      if(!loin)for(let i=1;i<12;i+=2){
        const z=-fin+2*fin*i/12;
        barre(p('platines'),[-.458,haut-.065,z-.13],[-.458,haut-.065,z+.13],.016,.19,true);
      }
      bar('platines',[-.40,5.0,-1.23],[-.40,5.0,1.23],.13,.14);
      for(let i=0;i<5;i++){
        const z=(i-2)*.49,y=4.75;
        if(!loin)bar('attaches',[-.48,4.83,z],[-.48,5.02,z],.085,.10);
        const n=loin?8:16;
        revol(p('boitiers'),y,z,loin?[[-.71,.19],[-.38,.19]]:[[-.73,.184],[-.70,.199],[-.42,.199],[-.39,.175]],n);
        revol(p('lentilles'),y,z,loin?[[-.745,.157],[-.71,.17]]:[[-.773,.046],[-.767,.115],[-.749,.158],[-.71,.17]],n);
        if(!loin){
          revol(p('visieres'),y,z,[[-.83,.191,.093],[-.73,.202,0],[-.73,.178,0],[-.83,.177,.093]],n,true);
        }
      }
      // Goulotte derrière la nappe avant, départ vers armoire puis faisceaux.
      bar('cables',[.21,4.98,-6.50],[.21,4.98,1.10],.034,.036);
      const coffretZ=-6.49+.025*(r()-.5);
      bar('boitiers',[.12,3.54,coffretZ],[.12,3.86,coffretZ],.24,.19);
      if(loin)bar('cables',[.21,3.86,coffretZ],[.21,4.98,-6.50],.036,.036);
      if(!loin){
        tube(p('cables'),[.21,3.86,coffretZ],[.21,4.98,-6.50],.018,8);
        for(let i=0;i<5;i++){
          const z=(i-2)*.49, dz=.045*(r()-.5);
          const chemin=[[-.39,4.76,z],[-.20,4.84,z+dz],[.03,4.95,z+dz],[.21,4.98,z+dz]];
          balayage(p('cables'),chemin,.014,6);
          tube(p('attaches'),[-.40,4.76,z],[-.36,4.76,z],.026,8);
        }
        for(let i=0;i<8;i++){
          const z=-6.35+i*1.04;bar('attaches',[.21,4.945,z],[.21,5.015,z],.054,.05,.004);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
