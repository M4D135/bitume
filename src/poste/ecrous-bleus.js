(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, NOM='ecrous-bleus';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,k)=>a.map(v=>v*k);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  const polar=(x,y,z,r,a)=>[x+r*Math.cos(a),y,z+r*Math.sin(a)];
  const palette={
    rebord:[1.125,[.105,.115,.121]], acier:[1.125,[.31,.325,.335]],
    'filets-gras':[1.25,[.079,.062,.038]], cobalt0:[17,[.018,.060,.340]],
    cobalt1:[17,[.023,.074,.390]], cobalt2:[17,[.013,.044,.290]],
    'traces-claires':[1.25,[.52,.52,.49]], 'traces-sombres':[7,[.088,.093,.092]], 'rebord-use':[1.125,[.18,.19,.19]]
  };
  function alea(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function face(p,a,b,c,ns){
    const n=normal(a,b,c);
    p.tri.push([a,b,c,...(ns?ns.map(v=>dot(n,v)>.12?v:n):[n,n,n])]);
  }
  // Rebord plié : section en L, sol y=0, longueur x=54 mm.
  function rebord(p){
    const s=[[0,-.009],[0,.009],[.0042,.009],[.0042,.0074],[.0015,.0074],[.0015,-.009]];
    const v=[-.027,.027].flatMap(x=>s.map(([y,z])=>[x,y,z]));
    for(let i=0;i<6;i++){
      const j=(i+1)%6;face(p,v[i],v[i+6],v[j+6]);face(p,v[i],v[j+6],v[j]);
    }
    for(const [a,b,c] of [[0,1,4],[0,4,5],[1,2,3],[1,3,4]]){
      face(p,v[a],v[b],v[c]);face(p,v[a+6],v[c+6],v[b+6]);
    }
  }
  // Anneau hexagonal exact : subdivisions sur les plats, pas sur un cercle.
  function hex(x,z,y,r,a,n){
    return Array.from({length:n},(_,i)=>{
      const u=i*6/n,k=Math.floor(u),t=u-k;
      const p=polar(x,y,z,r,a+k*TAU/6),q=polar(x,y,z,r,a+(k+1)%6*TAU/6);
      return add(p,mul(sub(q,p),t));
    });
  }
  function cercle(x,z,y,r,a,n){return Array.from({length:n},(_,i)=>polar(x,y,z,typeof r==='function'?r(i*TAU/n):r,a+i*TAU/n));}
  // Section parcourue du pied extérieur vers le sommet puis le filet intérieur.
  // Lissage réservé à l'alésage, arêtes des plats et chanfreins préservées.
  function anneau(rings,choisir,lisserDebut=-1,lisserFin=-1){
    const n=rings[0].length,L=rings.length,ns=rings.map(r=>r.map(()=>[0,0,0]));
    const t=[];
    for(let k=0;k<L;k++)for(let j=0;j<n;j++){
      const h=(k+1)%L,i=(j+1)%n;
      for(const f of [[[k,j],[h,j],[h,i]],[[k,j],[h,i],[k,i]]]){
        const v=f.map(([a,b])=>rings[a][b]);
        const a=cross(sub(v[1],v[0]),sub(v[2],v[0]));
        const lisse=k>=lisserDebut&&k<lisserFin;
        if(lisse)for(const [r,s] of f)ns[r][s]=add(ns[r][s],a);
        t.push({k,f,v,lisse});
      }
    }
    for(const {k,f,v,lisse} of t)face(choisir(k),...v,lisse?f.map(([a,b])=>unit(ns[a][b])):null);
  }
  // Eclat de peinture / strie brunie : mince prisme fermé affleurant la surface.
  function strie(p,a,b,c,n,ep=.000012){
    if(dot(normal(a,b,c),n)<0)[b,c]=[c,b];
    const d=add(a,mul(n,-ep)),e=add(b,mul(n,-ep)),f=add(c,mul(n,-ep));
    face(p,a,b,c);face(p,d,f,e);
    for(const [u,v,w,q] of [[a,b,d,e],[b,c,e,f],[c,a,f,d]]){face(p,u,w,q);face(p,u,q,v);}
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.065,souplesse:0,rayon:.029,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,racine=alea(o.graine);
      const pieces=[],table=Object.create(null);
      const piece=nom=>{
        if(!table[nom]){const [mat,couleur]=palette[nom];table[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[nom]);}
        return table[nom];
      };
      rebord(piece('rebord'));
      const n=loin?6:18,R=.004/Math.cos(Math.PI/6),bas=.0015,haut=.0057,peinture=.00006;
      for(let i=0;i<5;i++){
        // Entraxe longitudinal exactement 10 mm : écrous M5, 8 mm sur plats.
        const r=alea(Math.floor(racine()*4294967296));
        const x=(i-2)*.010,z=-.0009,a=r()*TAU/6,phase=r()*TAU;
        const acier=piece('acier'),gras=piece('filets-gras'),bleu=piece('cobalt'+i%3);
        const ext=(y,k)=>hex(x,z,y,R*k,a,n),int=(y,k)=>cercle(x,z,y,k,a,n);
        const corps=loin?[ext(bas,1),ext(haut,1),int(haut,.00268),int(bas,.00262)]:[
          ext(bas,.93),ext(bas+.0003,1),ext(haut-.00044,1),ext(haut,.91)
        ];
        if(!loin){
          for(let j=0;j<=14;j++){
            const t=j/14,y=haut-(haut-bas)*t;
            const rayon=theta=>{
              const v=(y-bas)/.0008-theta/TAU+phase/TAU;
              const ond=.5+.5*Math.cos(TAU*v);
              const fil=.00204+.00051*Math.pow(ond,.88);
              const l=Math.min(1,t/.10,(1-t)/.10);
              return .00268*(1-l)+fil*l;
            };
            corps.push(int(y,rayon));
          }
        }
        const debut=loin?2:4,fin=corps.length-1;
        anneau(corps,k=>k>=debut&&k<fin?gras:acier,debut,fin);
        // Peinture satinée uniquement sur la face du dessus, filet non obstrué.
        anneau([ext(haut,.90),ext(haut+peinture,.90),int(haut+peinture,.00276),int(haut,.00276)],()=>bleu);
        if(loin)continue;
        const clair=piece('traces-claires'),sombre=piece('traces-sombres');
        // Trois éclats obliques par face haute, réserves bleues irrégulières.
        for(let j=0;j<3;j++){
          const ang=a+(Math.floor(r()*6)+.5)*TAU/6+(r()-.5)*.24;
          const u=[Math.cos(ang),0,Math.sin(ang)],v=[-u[2],0,u[0]];
          const c=polar(x,haut+peinture+.000004,z,.00320+(r()-.5)*.00014,ang);
          const l=.00038+.00036*r(),w=.00008+.00008*r();
          strie(j===2?sombre:clair,add(c,mul(v,-l)),add(c,mul(u,w)),add(c,add(mul(v,l*.74),mul(u,-w*.5))),[0,1,0]);
        }
        // Une petite bavure de graisse à la sortie du filet.
        const ag=a+(.5+(i*5)%6)*TAU/6,yg=haut+peinture+.000006;
        strie(gras,polar(x,yg,z,.00279,ag-.10),polar(x,yg,z,.00315,ag+.025),polar(x,yg,z,.00281,ag+.17),[0,1,0]);
        // Deux frottements longitudinaux de clé plate sur deux plats opposés.
        for(let j=0;j<2;j++){
          const ang=a+(.5+j*3+Math.floor(i%3))*TAU/6;
          const u=[Math.cos(ang),0,Math.sin(ang)],v=[-u[2],0,u[0]];
          const c=polar(x,.0032+(r()-.5)*.00075,z,.004004,ang);
          const l=.00084+.00044*r();
          strie(clair,add(c,mul(v,-l)),add(c,[0,.00021,0]),add(c,add(mul(v,l),[0,-.00011,0])),u);
        }
      }
      if(!loin){
        const r=racine;
        // Stries d'atelier dispersées sur le rebord, jamais sous les écrous.
        for(let i=0;i<8;i++){
          const x=-.023+i*.0065+(r()-.5)*.001,z=-.0072+(r()-.5)*.0014,y=.001504;
          const l=.00065+.00105*r();
          strie(piece('rebord-use'),[x-l,y,z],[x,y,z+.00012],[x+l,y,z+.00025*(r()-.5)],[0,1,0]);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
