(function(B){'use strict';B.poste=B.poste||{};
  const NOM='manche-combinaison-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const gauss=x=>Math.exp(-x*x);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque composante est orientée par construction. Normales pondérées par angle,
  // avec groupes de lissage distincts aux ourlets et aux chants du galon.
  function mesh(piece,p,f){
    const n=new Map();
    const key=(i,g)=>i+':'+g;
    const faces=f.map(([a,b,c,g])=>{
      const ids=[a,b,c],normal=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      if(g!==undefined)for(let k=0;k<3;k++){
        const i=ids[k],u=sub(p[ids[(k+1)%3]],p[i]),v=sub(p[ids[(k+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),cle=key(i,g);
        n.set(cle,add(n.get(cle)||[0,0,0],mul(normal,w)));
      }
      return {ids,g,normal};
    });
    for(const {ids,g,normal} of faces){
      const ns=ids.map(i=>{if(g===undefined)return normal.slice();const a=unit(n.get(key(i,g)));return dot(a,normal)>1e-7?a:normal.slice();});
      piece.tri.push([...ids.map(i=>p[i].slice()),...ns]);
    }
  }
  function tubeFaces(f,a,b,N,interieur,g){
    for(let j=0;j<N;j++){
      const k=(j+1)%N, q=[a+j,a+k,b+k,b+j];
      if(interieur)q.reverse();
      f.push([q[0],q[1],q[2],g],[q[0],q[2],q[3],g]);
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:0,souplesse:0,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, rand=alea(seed(o.graine));
      const phase=(rand()-.5)*.8, torsion=(rand()-.5)*.15, plis=.94+.12*rand();
      const pieces=[], piece=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
      const toile=piece('toile-creme',29.125,[.57,.467,.347]);
      const galon=piece('galon-rouge',29.125,[.30,.036,.025]);
      const couture=piece('couture-rabattue',29.125,[.51,.414,.307]);
      const N=loin?12:28;
      // Secteur étroit du liseré, conservé dans les deux LOD.
      const angles=Array.from({length:N},(_,j)=>j===0?.56:.69+(j-1)*(TAU-.13)/(N-1));
      const xs=loin?[0,.006,.052,.127,.20,.251,.279,.302,.32]:[0,.005,.012,.019,.026,.033,.040,.048,.056,.064,.073,.083,.096,.114,.133,.154,.176,.198,.218,.232,.242,.251,.259,.266,.273,.279,.286,.294,.302,.308,.314,.32];
      const M=xs.length, debut=xs.indexOf(.279), fin=xs.indexOf(.302);
      const centre=x=>{const t=x/.32;return [x,.067+.039*t-.020*Math.sin(Math.PI*t),.020*Math.sin(Math.PI*t)+.012*t];};
      function surface(x,a){
        const t=x/.32, b=a+torsion*t+.09*Math.sin(Math.PI*t), c=centre(x);
        const ry=.060-.027*t+.005*Math.sin(Math.PI*t),rz=.056-.022*t+.006*Math.sin(Math.PI*t);
        let d=.0027*Math.sin(3*b+4*t+phase)*Math.sin(Math.PI*t)+.0014*Math.cos(5*b-6*t+phase);
        // Plis obliques et non périodiques : creux étroits suivis d'un bourrelet.
        const folds=[[.024,.010,.0072,1.1],[.052,.010,.0062,3.8],[.077,.013,.0044,5.0],[.247,.013,.0057,.7],[.273,.009,.0054,2.1],[.299,.007,.0039,4.7]];
        for(const [x0,w,h,p] of folds){
          const q=x-x0-.011*Math.sin(b+p+phase)-.004*Math.cos(2*b-p);
          const envelope=.42+.58*Math.pow(.5+.5*Math.cos(b-p),2);
          d+=plis*(loin?.52:1)*h*envelope*(gauss((q+w*.55)/w)-.75*gauss((q-w*.58)/(w*.72)));
        }
        // La toile tombe un peu sur l'intérieur du coude ; aucune symétrie cylindrique parfaite.
        d+=.0031*Math.sin(Math.PI*t)*Math.cos(2*b-2*t+phase);
        // Tension diagonale à l'intérieur du coude et nervures longitudinales
        // discrètes du tissu ; elles se perdent avant les deux ourlets.
        d+=.0032*gauss((x-.125-.025*Math.sin(b+phase))/.042)*Math.pow(.5+.5*Math.cos(b-5.0),5);
        d-=.0024*gauss((x-.169+.035*Math.sin(b+phase))/.032)*Math.pow(.5+.5*Math.cos(b-1.6),4);
        if(!loin)d+=.00065*Math.sin(9*b+17*t+phase)*Math.sin(Math.PI*t);
        return [x,c[1]+(ry+d)*Math.cos(b),c[2]+(rz+d)*Math.sin(b)];
      }
      const p=[], f=[], radial=[];
      for(const x of xs)for(const a of angles){const v=surface(x,a);p.push(v);radial.push(unit(sub(v,centre(x))));}
      for(let i=0;i<M-1;i++)tubeFaces(f,i*N,(i+1)*N,N,false,'exterieur');
      // Doublure réellement ouverte aux extrémités, avec épaisseur de tissu visible.
      const innerX=[0,.16,.32], base=p.length;
      for(const x of innerX)for(const a of angles){
        const v=surface(x,a),c=centre(x),t=x/.32;
        p.push(add(c,mul(sub(v,c),x===0||x===.32?1-.0035/(.059-.024*t):.70)));
      }
      for(let i=0;i<innerX.length-1;i++)tubeFaces(f,base+i*N,base+(i+1)*N,N,true,'doublure');
      tubeFaces(f,0,base,N,true,'ourlet-coude');
      tubeFaces(f,(M-1)*N,base+2*N,N,false,'ourlet-poignet');
      // Une base continue sous les appliqués ; les galons sont des volumes fermés
      // dont la surface reprend exactement la triangulation de la toile.
      mesh(toile,p,f);
      function overlay(cible,cellules,haut,bas){
        const v=[],faces=[],ids=new Map(),edges=new Map();
        function id(i,couche){const k=i+':'+couche;if(!ids.has(k)){ids.set(k,v.length);v.push(add(p[i],mul(radial[i],couche?haut:bas)));}return ids.get(k);}
        for(const [i,j] of cellules){
          const k=(j+1)%N, q=[i*N+j,i*N+k,(i+1)*N+k,(i+1)*N+j];
          const a=q.map(h=>id(h,1)),b=q.map(h=>id(h,0));
          faces.push([a[0],a[1],a[2],'dessus'],[a[0],a[2],a[3],'dessus'],[b[2],b[1],b[0],'dessous'],[b[3],b[2],b[0],'dessous']);
          for(let k=0;k<4;k++){const s=q[k],t=q[(k+1)%4],cle=Math.min(s,t)+':'+Math.max(s,t);if(edges.has(cle))edges.delete(cle);else edges.set(cle,[s,t]);}
        }
        for(const [s,t] of edges.values())faces.push([id(t,1),id(s,1),id(s,0)],[id(t,1),id(s,0),id(t,0)]);
        mesh(cible,v,faces);
      }
      const cellules=[];
      for(let i=1;i<debut;i++)cellules.push([i,0]);
      for(let i=debut;i<fin;i++)for(let j=0;j<N;j++)cellules.push([i,j]);
      overlay(galon,cellules,.00085,-.00075);
      // Couture longitudinale rabattue sur le côté intérieur, en léger relief.
      const j=angles.reduce((i,a,k)=>Math.abs(a-5.38)<Math.abs(angles[i]-5.38)?k:i,0), K=loin?4:6;
      function rabattue(start,end){
        const sp=[],sf=[],R=end-start+1;
        for(let i=start;i<=end;i++){
          const h=i*N+j,u=radial[h],v=[0,-u[2],u[1]],c=add(p[h],mul(u,.00035));
          const s=i===start||i===end?.58:1;
          for(let k=0;k<K;k++){const a=k*TAU/K;sp.push(add(c,add(mul(u,s*.00058*Math.cos(a)),mul(v,s*.00090*Math.sin(a)))));}
        }
        for(let i=0;i<R-1;i++)tubeFaces(sf,i*K,(i+1)*K,K,false,'fil');
        for(let k=1;k<K-1;k++)sf.push([0,k+1,k],[(R-1)*K,(R-1)*K+k,(R-1)*K+k+1]);
        mesh(couture,sp,sf);
      }
      rabattue(1,debut);
      if(!loin){
        rabattue(fin,M-2);
        const piqures=piece('points-cousus',29.125,[.45,.36,.265]);
        // Points courts sur un côté du rabat, indépendants du nombre de facettes.
        for(let i=1;i<debut;i++){
          const h=i*N+j,k=(i+1)*N+j,sp=[],sf=[];
          const u=unit(add(radial[h],radial[k])),v=[0,-u[2],u[1]],length=Math.min(.40,.004/(xs[i+1]-xs[i]));
          for(const t of [.22,.22+length]){
            const c=add(mix(p[h],p[k],t),add(mul(u,.00043),mul(v,.00135)));
            for(let k=0;k<3;k++){const a=k*TAU/3;sp.push(add(c,add(mul(u,.00040*Math.cos(a)),mul(v,.00032*Math.sin(a)))));}
          }
          tubeFaces(sf,0,3,3,false,'point');sf.push([0,2,1],[3,4,5]);mesh(piqures,sp,sf);
        }
      }
      if(!loin){
        const poussiere=piece('patine-poussiere',29.125,[.53,.425,.309]);
        // Petites traces allongées, irrégulières et peu contrastées, sur les creux
        // du coude et du poignet ; chaque trace est un très mince prisme fermé.
        for(let n=0;n<18;n++){
          const i=n<10?2+n%7:debut-4+n%4, j=2+Math.floor(rand()*(N-3)),k=(j+1)%N;
          const a=p[i*N+j],b=p[i*N+k],c=p[(i+1)*N+k],normal=unit(cross(sub(b,a),sub(c,a)));
          const u=.09+.10*rand(), v=.08+.10*rand();
          const uv=[[u,v],[u+.14+.08*rand(),v+.025],[u+.15,v+.33+.12*rand()],[u+.015,v+.39+.10*rand()]];
          const q=uv.map(([s,t])=>add(a,add(mul(sub(b,a),s),mul(sub(c,a),t))));
          const pts=[...q.map(v=>add(v,mul(normal,.00009))),...q.map(v=>add(v,mul(normal,-.00012)))];
          mesh(poussiere,pts,[[0,1,2],[0,2,3],[6,5,4],[7,6,4],[1,0,4],[1,4,5],[2,1,5],[2,5,6],[3,2,6],[3,6,7],[0,3,7],[0,7,4]]);
        }
      }
      let minY=Infinity;for(const a of pieces)for(const t of a.tri)for(let k=0;k<3;k++)minY=Math.min(minY,t[k][1]);
      for(const a of pieces)for(const t of a.tri)for(let k=0;k<3;k++)t[k][1]-=minY;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
