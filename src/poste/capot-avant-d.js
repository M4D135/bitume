(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='capot-avant-d', PI=Math.PI, TAU=2*PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const lin=(a,b,n)=>Array.from({length:n+1},(_,i)=>i===n?b:a+(b-a)*i/n);
  function hasard(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // u : arriere -> nez ; v : gauche -> droite. Peau monocoque de 4 mm.
  // La derivee de la section et celle du profil donnent des normales communes
  // aux panneaux de couleur, meme lorsqu'ils sont exportes separement.
  function profil(u){
    return [.315-.10*u-.085*u*u*u,.004+.035*(1-u)**1.6,.165+.032*Math.sin(PI*u)-.095*u*u*u];
  }
  function surface(u,v,dy=0){
    const [w,b,h]=profil(u);
    return [1.1*(u-.5),b+h*Math.cos(PI*v/2)+dy,w*v];
  }
  function normale(u,v){
    const [w,,h]=profil(u), wp=-.10-.255*u*u;
    const bp=-.056*(1-u)**.6, hp=.032*PI*Math.cos(PI*u)-.285*u*u;
    const tu=[1.1,bp+hp*Math.cos(PI*v/2),wp*v];
    const tv=[0,-h*PI/2*Math.sin(PI*v/2),w];
    return unit(cross(tv,tu));
  }
  function plat(p,a,b,c){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,n,n,n]);}
  function peau(p,us,vs,dy=0,ep=.004){
    const m=us.length,n=vs.length,haut=[],bas=[],ns=[];
    for(const u of us)for(const v of vs){haut.push(surface(u,v,dy));bas.push(surface(u,v,dy-ep));ns.push(normale(u,v));}
    const top=(a,b,c)=>p.tri.push([haut[a],haut[b],haut[c],ns[a],ns[b],ns[c]]);
    const bot=(a,b,c)=>p.tri.push([bas[a],bas[b],bas[c],mul(ns[a],-1),mul(ns[b],-1),mul(ns[c],-1)]);
    for(let i=0;i<m-1;i++)for(let j=0;j<n-1;j++){
      const a=i*n+j,b=a+n,c=b+1,d=a+1;
      top(a,d,c);top(a,c,b);bot(a,c,d);bot(a,b,c);
    }
    function bord(a,b){plat(p,haut[b],haut[a],bas[a]);plat(p,haut[b],bas[a],bas[b]);}
    for(let j=0;j<n-1;j++){bord(j,j+1);bord((m-1)*n+j+1,(m-1)*n+j);}
    for(let i=0;i<m-1;i++){bord(i*n+n-1,(i+1)*n+n-1);bord((i+1)*n,i*n);}
  }
  // Repere tangent, afin que les attaches reposent sur la double courbure.
  function repere(u,v,point){
    const n=normale(u,v), a=unit(sub([1,0,0],mul(n,n[0]))), b=cross(n,a), c=point(u,v,.00035);
    return {n,a,b,point:(x,y,z)=>add(c,add(mul(a,x),add(mul(b,y),mul(n,z))))};
  }
  function revol(p,r,anneaux,n){
    const points=[],norms=[];
    for(let k=0;k<anneaux.length;k++){
      const [ray,h]=anneaux[k], q=anneaux[Math.max(0,k-1)], t=anneaux[Math.min(anneaux.length-1,k+1)];
      const dh=t[1]-q[1], dr=t[0]-q[0];
      for(let j=0;j<n;j++){
        const a=TAU*j/n,x=Math.cos(a),y=Math.sin(a);
        points.push(r.point(ray*x,ray*y,h));
        norms.push(unit(add(add(mul(r.a,x*dh),mul(r.b,y*dh)),mul(r.n,-dr))));
      }
    }
    const face=(a,b,c)=>p.tri.push([points[a],points[b],points[c],norms[a],norms[b],norms[c]]);
    const last=(anneaux.length-1)*n, c0=r.point(0,0,anneaux[0][1]), c1=r.point(0,0,anneaux.at(-1)[1]);
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      for(let i=0;i<anneaux.length-1;i++){const a=i*n+j,b=i*n+k;face(a,b,b+n);face(a,b+n,a+n);}
      plat(p,c0,points[k],points[j]);plat(p,c1,points[last+j],points[last+k]);
    }
  }
  // Petit volume ferme : un insert de fente ou une trace irreguliere de peinture.
  function pastille(p,haut,bas){
    const c=mul([...haut,...bas].reduce(add,[0,0,0]),1/8);
    const f=(a,b,d)=>{if(dot(cross(sub(b,a),sub(d,a)),sub(a,c))<0)plat(p,a,d,b);else plat(p,a,b,d);};
    f(haut[0],haut[1],haut[2]);f(haut[0],haut[2],haut[3]);f(bas[0],bas[2],bas[1]);f(bas[0],bas[3],bas[2]);
    for(let i=0;i<4;i++){const j=(i+1)%4;f(haut[i],bas[i],bas[j]);f(haut[i],bas[j],haut[j]);}
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1.1,souplesse:0,rayon:.64,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, rand=hasard(o.graine), pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const rouge=piece('laque-rouge',16,[.42,.022,.016]), creme=piece('bande-creme',16,[.72,.62,.50]);
      const joint=piece('jeu-jonction',7.375,[.026,.020,.017]);
      const rondelles=piece('rondelles-noircies',7,[.047,.042,.037]), metal=piece('attaches-rapides',1.125,[.37,.32,.27]);
      const fentes=piece('fentes-attaches',7,[.035,.030,.025]);
      const usA=lin(0,.548,loin?3:15),usB=lin(.551,1,loin?3:13);
      const vg=lin(-1,-.31,loin?4:10),vc=lin(-.31,.31,loin?4:8),vd=lin(.31,1,loin?4:10);
      for(const us of [usA,usB]){peau(rouge,us,vg);peau(creme,us,vc);peau(rouge,us,vd);}
      peau(joint,[.548,.551],[...vg,...vc.slice(1),...vd.slice(1)],-.0008,.002);
      // Echantillonne le triangle reel, pas la surface ideale : aucun rivet
      // ne flotte au-dessus des pans plus grossiers du niveau distant.
      function point(u,v,dy=0){
        const us=u<=.548?usA:usB, vs=v<-.31?vg:v>.31?vd:vc;
        const indice=(a,x)=>{let i=0;while(i<a.length-2&&x>=a[i+1])i++;return i;};
        const i=indice(us,u),j=indice(vs,v),a=(u-us[i])/(us[i+1]-us[i]),b=(v-vs[j])/(vs[j+1]-vs[j]);
        const A=surface(us[i],vs[j]),C=surface(us[i+1],vs[j+1]);
        const q=b>=a?add(add(mul(A,1-b),mul(surface(us[i],vs[j+1]),b-a)),mul(C,a)):
          add(add(mul(A,1-a),mul(surface(us[i+1],vs[j]),a-b)),mul(C,b));
        q[1]+=dy;return q;
      }
      for(const u of [.17,.68])for(const signe of [-1,1]){
        const r=repere(u+(rand()-.5)*.003,signe*(.47+(rand()-.5)*.02),point);
        revol(rondelles,r,loin?[[.014,-.0012],[.014,.0012]]:[[.014,-.0012],[.0145,.0006],[.0134,.0012]],loin?6:10);
        revol(metal,r,loin?[[.0125,.0011],[.0115,.0039]]:[[.0125,.0011],[.0125,.0029],[.0109,.0039]],loin?6:12);
        const a=(rand()-.5)*1.6,c=Math.cos(a),s=Math.sin(a);
        const coins=[[-.008,-.0012],[.008,-.0012],[.008,.0012],[-.008,.0012]];
        const f=h=>coins.map(([x,y])=>r.point(c*x-s*y,s*x+c*y,h));
        pastille(fentes,f(.00402),f(.00388));
      }
      if(!loin){
        const eclats=piece('eclats-primaires',18.125,[.24,.15,.11]);
        const poussiere=piece('poussiere-de-bord',18.125,[.19,.095,.063]);
        const patine=piece('patine-creme',18.125,[.50,.38,.27]);
        function trace(p,u,v,du,dv){
          const q=[[-1,-.2],[-.2,-1],[1,.1],[.3,.8]].map(([x,y])=>[u+x*du*(.7+.3*rand()),v+y*dv*(.7+.3*rand())]);
          const f=h=>q.map(([a,b])=>point(a,b,h));pastille(p,f(.00018),f(.00007));
        }
        // Usure concentree pres de la jonction et aux epaules, jamais un semis uniforme.
        for(let i=0;i<8;i++){const s=i%2?1:-1;trace(eclats,.516+.027*rand(),s*(.44+.44*rand()),.0007+.0015*rand(),.002+.003*rand());}
        for(let i=0;i<12;i++){const s=i%2?1:-1;trace(poussiere,.08+.87*rand(),s*(.88+.08*rand()),.001+.003*rand(),.002+.004*rand());}
        for(let i=0;i<6;i++)trace(patine,.522+.020*rand(),(rand()-.5)*.54,.001+.0018*rand(),.002+.004*rand());
        // Quatre rayures de manipulation, fines et longitudinales, autour des attaches.
        for(let i=0;i<4;i++){const s=i%2?1:-1;trace(eclats,(i<2?.205:.714)+.012*rand(),s*(.47+.06*rand()),.004+.005*rand(),.0007+.001*rand());}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
