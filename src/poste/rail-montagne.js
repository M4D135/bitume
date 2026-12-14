(function(B){'use strict';
  B.poste=B.poste||{};
  // Glissière mixte de montagne : module longitudinal de quatre mètres.
  // La chaussée est du côté -z. Les extrémités, indépendantes de la graine,
  // se raccordent à x = +/-2 ; les deux montants sont espacés de 2 m.
  const PALETTE={
    bois:[26,[.185,.130,.087]], filSombre:[26,[.135,.088,.052]],
    filClair:[26,[.231,.168,.111]], noeud:[26,[.106,.066,.037]],
    acier:[1.125,[.252,.270,.276]], zinc:[1.125,[.287,.305,.309]],
    patine:[7,[.137,.148,.144]], oxydation:[18.125,[.137,.069,.032]],
    boulon:[1.125,[.321,.326,.319]], support:[7.375,[.029,.029,.026]],
    ambre:[17,[.60,.205,.018]], celluleClaire:[17,[.81,.385,.046]],
    celluleSombre:[17,[.45,.125,.009]]
  };
  const TAU=2*Math.PI;
  const croix=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const unitaire=(a,b)=>{const l=Math.hypot(a,b);return [a/l,b/l];};
  function rng(g){
    let s=2166136261;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string')for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Triangulation d'un contour simple, y compris les plis concaves de l'acier.
  function oreilles(p){
    const ids=p.map((_,i)=>i), f=[];
    while(ids.length>3){
      let trouve=false;
      for(let k=0;k<ids.length;k++){
        const a=ids[(k+ids.length-1)%ids.length],b=ids[k],c=ids[(k+1)%ids.length];
        if(croix(p[a],p[b],p[c])<=1e-14)continue;
        if(ids.some(j=>j!==a&&j!==b&&j!==c&&croix(p[a],p[b],p[j])>=-1e-14&&croix(p[b],p[c],p[j])>=-1e-14&&croix(p[c],p[a],p[j])>=-1e-14))continue;
        f.push([a,b,c]);ids.splice(k,1);trouve=true;break;
      }
      if(!trouve)throw Error('Contour dégénéré');
    }
    f.push(ids);return f;
  }
  // Les axes locaux u,v,t forment toujours un repère direct. Normales lissées
  // sur les chanfreins ; plis vifs et bouts de coupe gardent leur normale propre.
  function extrude(piece,contour,a,b,axe,lisse=false){
    let p=contour;
    if(p.reduce((s,q,i)=>s+q[0]*p[(i+1)%p.length][1]-q[1]*p[(i+1)%p.length][0],0)<0)p=p.slice().reverse();
    const n=p.length, rep=(u,v,t)=>axe===0?[t,u,v]:axe===1?[v,t,u]:[u,v,t];
    const A=p.map(q=>rep(...q,a)),B=p.map(q=>rep(...q,b));
    const N=p.map((q,i)=>{const r=p[(i+1)%n];return unitaire(r[1]-q[1],q[0]-r[0]);});
    const joindre=(u,v)=>lisse&&u[0]*v[0]+u[1]*v[1]>(typeof lisse==='number'?lisse:.32)?unitaire(u[0]+v[0],u[1]+v[1]):v;
    const face=(a,b,c,na,nb,nc)=>piece.tri.push([a,b,c,na,nb,nc]);
    const bas=rep(0,0,-1),haut=rep(0,0,1);
    for(const [i,j,k] of oreilles(p)){face(A[i],A[k],A[j],bas,bas,bas);face(B[i],B[j],B[k],haut,haut,haut);}
    for(let i=0;i<n;i++){
      const j=(i+1)%n,u=rep(...joindre(N[(i+n-1)%n],N[i]),0),v=rep(...joindre(N[j],N[i]),0);
      face(A[i],A[j],B[j],u,v,v);face(A[i],B[j],B[i],u,v,u);
    }
  }
  function rect(u,v,w,h,c=0){
    const a=u-w/2,b=u+w/2,d=v-h/2,e=v+h/2;
    return c?[[a+c,d],[b-c,d],[b,d+c],[b,e-c],[b-c,e],[a+c,e],[a,e-c],[a,d+c]]:[[a,d],[b,d],[b,e],[a,e]];
  }
  function rond(x,y,r,n,angle=0){return Array.from({length:n},(_,i)=>[x+r*Math.cos(angle+i*TAU/n),y+r*Math.sin(angle+i*TAU/n)]);}
  // Nervures effilées de très faible relief, volumes fermés (pas de décalques).
  function fibre(piece,x,v,l,h,pente,a,b,axe){
    extrude(piece,[[x-l/2,v],[x-l*.14,v-h*.50],[x+l/2,v+pente],[x+l*.10,v+pente*.65+h*.50]],a,b,axe);
  }
  B.poste['rail-montagne']={
    placement:{recul:[.22,.75],pas:4,souplesse:0,rayon:2.06,raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine);
      const pieces=[],par=Object.create(null);
      const p=nom=>{if(!par[nom]){const [mat,couleur]=PALETTE[nom];par[nom]={nom:'poste-rail-montagne-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'rail-montagne'};pieces.push(par[nom]);}return par[nom];};
      // Bois traité, arêtes adoucies, section 25 x 22 cm.
      extrude(p('bois'),rect(.635,-.0335,.25,.217,.012),-2,2,0,true);
      // Tôle galvanisée profilée, épaisseur 8 mm. L'âme et les lèvres dépassent
      // du bois ; le profil est identique d'un module au suivant.
      const profil=[[.465,.015],[.472,.047],[.49,.082],[.525,.087],[.58,.073],[.635,.102],[.69,.073],[.745,.087],[.78,.082],[.798,.047],[.805,.015]];
      extrude(p('acier'),profil.concat(profil.slice().reverse().map(([y,z])=>[y,z+.008])),-2,2,0,.91);
      for(const x of [-1,1]){
        // Montant en H (ailes transversales et âme), tronqué exactement au sol.
        const u=.153,v=x,w=.12,h=.12,t=.009,s=.012;
        const a=u-w/2,b=u+w/2,c=v-h/2,d=v+h/2;
        const H=[[a,c],[a+t,c],[a+t,v-s/2],[b-t,v-s/2],[b-t,c],[b,c],[b,d],[b-t,d],[b-t,v+s/2],[a+t,v+s/2],[a+t,d],[a,d]];
        extrude(p('acier'),loin?rect(u,v,w,h):H,0,.718,1);
        extrude(p('patine'),rect(.105,x,.049,.10),.535,.699,1);
        // Fixation traversante, rondelle puis tête hexagonale côté chaussée.
        for(const y of [.557,.713]){
          if(!loin)extrude(p('boulon'),rond(x,y,.021,12,Math.PI/4),-.148,-.141,2,true);
          extrude(p('boulon'),rond(x,y,.013,loin?4:6,Math.PI/6),-.162,loin?-.141:-.148,2,true);
          extrude(p('boulon'),rond(x,y,.015,loin?4:6,Math.PI/6),.2125,.224,2,true);
        }
        // Deux catadioptres en boîtiers noirs, légèrement saillants et ambrés.
        const cx=x+.21,cy=.662+(r()-.5)*.008;
        extrude(p('support'),rect(cx,cy,.108,.073,loin?0:.007),-.156,-.141,2,true);
        extrude(p('ambre'),rect(cx,cy,.082,.047,loin?0:.005),-.165,-.155,2,true);
        if(!loin){
          for(let j=0;j<3;j++)for(let k=0;k<5;k++){
            const xx=cx+(k-2)*.014,yy=cy+(j-1)*.012;
            const n=r()>.45?'celluleClaire':'celluleSombre';
            extrude(p(n),[[xx-.005,yy-.004],[xx+.005,yy-.004],[xx,yy+.005]],-.1665,-.1652,2);
          }
        }
      }
      if(!loin){
        // Veinage longitudinal brun-gris, irrégulier mais sans motif répété.
        for(let i=0;i<80;i++){
          const l=.10+.55*r(),x=(r()-.5)*(3.92-l),y=.521+.226*r(),h=.002+(i%5===0?.013:.006)*r();
          fibre(p(i%3?'filSombre':'filClair'),x,y,l,h,(r()-.5)*.007,-.14265,-.1419,2);
        }
        // Dessus délavé par le soleil : même fil dans le plan x-z.
        for(let i=0;i<24;i++){
          const l=.12+.6*r(),x=(r()-.5)*(3.92-l),z=-.124+.177*r();
          // axe y : u=z, v=x ; permuter les sommets du contour.
          const q=[[x-l/2,z],[x-l*.12,z-.0018],[x+l/2,z+.002],[x+l*.12,z+.0032]].map(([a,b])=>[b,a]);
          extrude(p(i%2?'filClair':'filSombre'),q,.75995,.7607,1);
        }
        // Nœuds elliptiques, cernes interrompus ; un léger relief évoque le bois fendu.
        for(let i=0;i<3;i++){
          const x=-1.52+i*1.52+(r()-.5)*.40,y=.565+.13*r(),rx=.045+.025*r(),ry=.015+.009*r();
          for(let k=0;k<2;k++)for(let j=0;j<10;j++){
            const a=j*TAU/10+.04,b=(j+1)*TAU/10-.035,rr=1+k*.36;
            const q=(t,s)=>[x+rx*s*Math.cos(t),y+ry*s*Math.sin(t)];
            extrude(p(k?'filSombre':'noeud'),[q(a,rr),q(b,rr),q(b,rr-.12),q(a,rr-.12)],-.1438,-.1419,2);
          }
          extrude(p('noeud'),[[x-rx*.42,y],[x,y-ry*.25],[x+rx*.46,y],[x,y+ry*.25]],-.144,-.1419,2);
          fibre(p('noeud'),x+.12,y,.17,.0025,.004,-.1435,-.1419,2);
        }
        // Fleur de zinc et oxydation très discrète à la base des montants.
        for(const x of [-1,1])for(let i=0;i<18;i++){
          const y=.018+.424*r()**1.65,xx=x+(r()-.5)*.101,l=.009+.022*r(),h=.006+.024*r();
          fibre(p(y<.075?'oxydation':i%3?'zinc':'patine'),xx,y,l,h,(r()-.5)*.009,.0922,.0931,2);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
