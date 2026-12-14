(function(B){'use strict';B.poste=B.poste||{};
  const NOM='casque-pilote-e', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const palette={coque:[16,[.72,.62,.50]],filets:[16,[.42,.022,.016]],doublure:[28,[.026,.024,.021]],joint:[7.25,[.022,.025,.029]],visiere:[16,[.023,.030,.041]],platines:[7.375,[.048,.052,.059]],axes:[1.125,[.28,.27,.25]],events:[7,[.012,.013,.015]]};
  // Profil asymetrique : mentonniere avancee, nuque rentree, calotte ronde.
  // y, rayon longitudinal, rayon transversal, centre longitudinal.
  const profil=[[0,.092,.086,-.016],[.015,.113,.103,-.008],[.036,.132,.113,.008],[.042,.136,.116,.009],[.084,.153,.126,.012],[.126,.153,.132,.003],[.205,.141,.132,-.007],[.222,.135,.128,-.011],[.228,.132,.125,-.012],[.253,.112,.109,-.017],[.275,.081,.083,-.021],[.289,.046,.048,-.023]];
  function point(r,a,d=0){
    const [y,rx,rz,cx]=r, courbe=1-Math.max(0,Math.cos(a));
    return [cx+(rx+d)*Math.cos(a),y+(y===.126?.017*courbe:y===.205?-.012*courbe:0),(rz+d)*Math.sin(a)];
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, n=loin?12:32;
    const pieces=[], registre=new Map();
    const piece=k=>{if(!registre.has(k)){const [mat,couleur]=palette[k],p={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};registre.set(k,p);pieces.push(p);}return registre.get(k);};
    // Normales ponderees par aire, partagees entre les bandes peintes, mais
    // discontinues aux levres et aux fonds. Le repli local protege les plis.
    function emit(p,f){
      const sums=new Map(), normals=[];
      for(const [a,b,c,k,g] of f){
        const v=cross(sub(p[b],p[a]),sub(p[c],p[a]));normals.push(unit(v));
        if(g==null)continue;
        for(const i of [a,b,c]){const key=g+':'+i,s=sums.get(key)||[0,0,0];for(let j=0;j<3;j++)s[j]+=v[j];sums.set(key,s);}
      }
      const smooth=new Map([...sums].map(([k,v])=>[k,unit(v)]));
      f.forEach(([a,b,c,k,g],j)=>{const face=normals[j],ns=[a,b,c].map(i=>{const s=smooth.get(g+':'+i);return s&&dot(s,face)>1e-6?s:face;});piece(k).tri.push([p[a],p[b],p[c],...ns]);});
    }
    const p=[],f=[], outer=[];
    const rows=loin?[0,1,2,3,5,6,7,8,10]:profil.map((_,i)=>i);
    for(const i of rows)for(let j=0;j<n;j++)p.push(point(loin&&i===10?[.281,.068,.071,-.022]:profil[i],j*TAU/n));
    const pole=p.push([-.024,.296,0])-1;
    function face(a,b,c,k='coque'){outer.push([a,b,c,k,'exterieur']);}
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;
      // Vraie ouverture a 180 degres, jusque sous les pivots.
      if(rows[i]===5&&(j<n/4||j>=3*n/4))continue;
      const k=rows[i]===2||rows[i]===7?'filets':rows[i]===0?'joint':'coque';face(a,d,c,k);face(a,c,b,k);
    }
    for(let j=0;j<n;j++)face((rows.length-1)*n+j,pole,(rows.length-1)*n+(j+1)%n);
    f.push(...outer);
    // Recherche des deux contours libres; orientation opposee a la coque.
    const edges=new Map();
    for(const [a,b,c] of outer)for(const [u,v] of [[a,b],[b,c],[c,a]]){const key=Math.min(u,v)+':'+Math.max(u,v);if(edges.has(key))edges.delete(key);else edges.set(key,[u,v]);}
    const inner=new Map();
    function dedans(i){if(!inner.has(i)){const q=p[i];inner.set(i,p.push([-.018+(q[0]+.018)*.92,q[1]+(q[1]===0?.010:-.004),q[2]*.91])-1);}return inner.get(i);}
    if(!loin)for(const [a,b,c] of outer)f.push([dedans(c),dedans(b),dedans(a),'doublure','interieur']);
    const fond=loin?p.push([-.018,.019,0])-1:0, oeil=loin?p.push([.078,.165,0])-1:0;
    for(const [a,b] of edges.values()){
      const ia=dedans(a),ib=dedans(b);
      f.push([b,a,ia,'joint',null],[b,ia,ib,'joint',null]);
      if(loin)f.push([ib,ia,p[a][1]===0&&p[b][1]===0?fond:oeil,'doublure',null]);
    }
    emit(p,f);
    // Deux peaux minces fermees : le joint couvre l'ouverture, la visiere
    // bombee fumee est une piece autonome, legerement en retrait du joint.
    function plaque(k,marge,bombe,hauteurs){
      const p=[],f=[],m=n/2, R=hauteurs.length;
      for(const t of hauteurs)for(let j=0;j<=m;j++){
        const az=-Math.PI/2+j*Math.PI/m, a=az-(k==='visiere'?.055*(1-.65*Math.sin(Math.PI*t))*Math.pow(Math.abs(az)/(Math.PI/2),5)*Math.sign(az):0),lo=point(profil[5],a),hi=point(profil[6],a);
        const q=mix(lo,hi,marge+(1-2*marge)*t),d=bombe+.005*Math.sin(Math.PI*t)*Math.cos(a);
        q[0]+=d*Math.cos(a);q[2]+=d*Math.sin(a);p.push(q);
      }
      const L=p.length,w=m+1;
      for(let i=0;i<L;i++){const a=-Math.PI/2+(i%w)*Math.PI/m,q=p[i];p.push([q[0]-.002*Math.cos(a),q[1],q[2]-.002*Math.sin(a)]);}
      const bord=new Map();
      function tri(a,b,c){f.push([a,b,c,k,'face'],[c+L,b+L,a+L,k,'dos']);for(const [u,v] of [[a,b],[b,c],[c,a]]){const key=Math.min(u,v)+':'+Math.max(u,v);if(bord.has(key))bord.delete(key);else bord.set(key,[u,v]);}}
      for(let i=0;i<R-1;i++)for(let j=0;j<m;j++){const a=i*w+j,b=a+1,c=b+w,d=a+w;tri(a,d,c);tri(a,c,b);}
      for(const [a,b] of bord.values())f.push([b,a,a+L,k,null],[b,a+L,b+L,k,null]);
      emit(p,f);
    }
    plaque('joint',-.025,.002,[0,1]);
    plaque('visiere',.075,.006,loin?[0,1]:[0,.5,1]);
    // Primitives elliptiques fermees, axes et ouies sans texture ni decalque.
    function bouton(k,c,axe,u,v,ep,ru,rv,m){
      const p=[],f=[];for(let h=0;h<2;h++)for(let j=0;j<m;j++){
        const a=j*TAU/m,s=h?.84:1;
        p.push(c.map((x,i)=>x+axe[i]*ep*h+s*(u[i]*ru*Math.cos(a)+v[i]*rv*Math.sin(a))));
      }
      const centre=c.map((x,i)=>x+axe[i]*ep*.5);
      function tri(a,b,d,g){const v=cross(sub(p[b],p[a]),sub(p[d],p[a]));if(dot(v,sub(p[a],centre))<0)[b,d]=[d,b];f.push([a,b,d,k,g]);}
      for(let j=0;j<m;j++){const l=(j+1)%m;tri(j,l,l+m,'flanc');tri(j,l+m,j+m,'flanc');}
      for(let j=1;j<m-1;j++){tri(0,j,j+1,null);tri(m,m+j,m+j+1,null);}emit(p,f);
    }
    // Intersection radiale avec le vrai maillage, pas avec l'ellipse ideale :
    // les ouies epousent aussi les facettes du LOD distant.
    function support(a,y){
      const ray=[Math.cos(a),0,Math.sin(a)],o=[0,y,0];let meilleur=-Infinity,hit;
      for(const [i,j,k] of outer){const A=p[i],B=p[j],C=p[k],N=unit(cross(sub(B,A),sub(C,A))),den=dot(N,ray);if(den<1e-8)continue;
        const t=dot(N,sub(A,o))/den;if(t<=meilleur)continue;
        const Q=o.map((v,l)=>v+t*ray[l]);
        if([[A,B],[B,C],[C,A]].some(([u,v])=>dot(cross(sub(v,u),sub(Q,u)),N)<-1e-10))continue;
        meilleur=t;hit=[Q,N];
      }return hit;
    }
    function ouie(a,y,ru,rv){
      const hit=support(a,y);if(!hit)return;const [q,N]=hit,u=unit(cross([0,1,0],N)),v=cross(N,u);
      if(!loin)bouton('platines',q.map((x,i)=>x-.0012*N[i]),N,u,v,.002,ru+.002,rv+.0016,10);
      bouton('events',q.map((x,i)=>x-(loin?.0015:.0008)*N[i]),N,u,v,.0024,ru,rv,loin?4:10);
    }
    for(const s of [-1,1]){
      bouton('platines',[-.007,.170,s*.130],[0,0,s],[1,0,0],[0,1,0],.009,.018,.021,loin?6:14);
      if(!loin){
        bouton('axes',[-.007,.170,s*.139],[0,0,s],[1,0,0],[0,1,0],.002,.007,.007,10);
        bouton('events',[-.007,.170,s*.141],[0,0,s],[.8,.6,0],[-.6,.8,0],.0004,.0042,.0009,4);
      }
      ouie(s*.25,.083,loin?.013:.018,.004);
      if(!loin)ouie(s*.39,.251,.010,.0028);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[1,3],pas:.65,souplesse:0,rayon:.19,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
