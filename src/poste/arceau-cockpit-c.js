(function(B){'use strict';B.poste=B.poste||{};
  // Arceau vintage : x avant, y haut, z droite. Cotes en mètres, RVB linéaire.
  const NOM='arceau-cockpit-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
  function frame(t){
    const ref=Math.abs(t[0])<.9?[1,0,0]:[0,0,1];
    const u=unit(sub(ref,mul(t,dot(ref,t)))); return [u,cross(t,u)];
  }
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 487;
  }
  function bezier(a,b,c,d,t){
    const q=mix(a,b,t),r=mix(b,c,t),s=mix(c,d,t);
    const u=mix(q,r,t),v=mix(r,s,t);return [mix(u,v,t),unit(sub(v,u))];
  }
  // Anneaux continus : le contour tourne dans le sens direct autour de la tangente.
  // Les normales des fonds sont séparées de celles du flanc ; coordonnées communes.
  function bandes(piece,rings,ns,cap,axes){
    const m=rings.length,n=rings[0].length;
    const tri=(k,i,l,j,h,p)=>piece.tri.push([rings[k][i],rings[l][j],rings[h][p],ns[k][i],ns[l][j],ns[h][p]]);
    for(let k=0;k<(cap?m-1:m);k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,l=(k+1)%m;
      tri(k,i,k,j,l,j);tri(k,i,l,j,l,i);
    }
    if(cap)for(let i=1;i<n-1;i++){
      const na=mul(axes[0],-1),nb=axes[1];
      piece.tri.push([rings[0][0],rings[0][i+1],rings[0][i],na,na,na],
        [rings[m-1][0],rings[m-1][i],rings[m-1][i+1],nb,nb,nb]);
    }
  }
  function tube(piece,path,r,n,coupeDebut=false,coupeFin=false){
    const rings=[],ns=[];
    for(const [k,[p,t]] of path.entries()){
      const [u,v]=frame(t),rr=[],nn=[];
      for(let j=0;j<n;j++){const a=j*TAU/n,w=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));let q=add(p,mul(w,r));
        if((k===0&&coupeDebut)||(k===path.length-1&&coupeFin))q=add(q,mul(t,(.009-q[1])/t[1]));
        rr.push(q);nn.push(w);}
      rings.push(rr);ns.push(nn);
    }
    bandes(piece,rings,ns,true,[coupeDebut?[0,1,0]:path[0][1],coupeFin?[0,-1,0]:path.at(-1)[1]]);
  }
  // Platine à coins arrondis. Trois étages forment un chanfrein supérieur réel.
  function platine(piece,x,z,l,w,h,loin){
    const contour=[];
    if(loin){for(let j=0;j<4;j++){const a=Math.PI/4+j*TAU/4;contour.push([Math.sign(Math.cos(a))*l/2, -Math.sign(Math.sin(a))*w/2,Math.cos(a),-Math.sin(a)]);}}
    else{const r=.006;for(let k=0;k<4;k++)for(let j=0;j<3;j++){
      const a=k*Math.PI/2+j*Math.PI/4,ca=Math.cos(a),sa=Math.sin(a),s=Math.cos(k*Math.PI/2+Math.PI/4),t=Math.sin(k*Math.PI/2+Math.PI/4);
      contour.push([Math.sign(s)*(l/2-r)+r*ca,-Math.sign(t)*(w/2-r)-r*sa,ca,-sa]);
    }}
    const profiles=loin?[[0,1,0],[h,1,0]]:[[0,.96,-.55],[.002,1,0],[h-.002,1,0],[h,.94,.65]];
    const rings=[],ns=[];
    for(const [y,s,ny] of profiles){rings.push(contour.map(([a,b])=>[x+a*s,y,z+b*s]));ns.push(contour.map(([, ,a,b])=>unit([a,ny,b])));}
    bandes(piece,rings,ns,true,[[0,1,0],[0,1,0]]);
  }
  // Hexagones à facettes nettes, épaulement de rondelle et chanfrein usiné.
  function boulon(piece,x,z,y,loin,angle){
    const n=6, rings=[];
    const profile=loin?[[0,.007],[.007,.0065]]:[[0,.0085],[.0018,.0085],[.0022,.0065],[.0065,.0065],[.008,.0052]];
    for(const [h,r] of profile){const rr=[];for(let j=0;j<n;j++){
      const a=angle+j*TAU/n;rr.push([x+r*Math.cos(a),y+h,z-r*Math.sin(a)]);
    }rings.push(rr);}
    // Normale exacte par panneau : la clé doit lire les six pans du métal.
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=rings[k][i],b=rings[k][j],c=rings[k+1][j],d=rings[k+1][i],v=unit(cross(sub(b,a),sub(c,a)));
      piece.tri.push([a,b,c,v,v,v],[a,c,d,v,v,v]);
    }
    for(let i=1;i<n-1;i++){const a=rings[0],b=rings.at(-1),v=[0,-1,0],w=[0,1,0];piece.tri.push([a[0],a[i+1],a[i],v,v,v],[b[0],b[i],b[i+1],w,w,w]);}
  }
  // Cordon annulaire : bourrelet ondulé, non peint sur le tube. Chaque soudure
  // est un tore fermé (le sens du profil est choisi pour une normale extérieure).
  function soudure(piece,p,t,r,phase,position){
    const [u,v]=frame(t),n=10,m=5,rings=[],ns=[];
    for(let k=0;k<m;k++){const a=k*TAU/m,rr=[],nn=[];
      for(let j=0;j<n;j++){
        const b=j*TAU/n,w=add(mul(u,Math.cos(b)),mul(v,Math.sin(b))),ond=1+.14*Math.cos(6*b+phase);
        const d=.0022*ond, h=.0030*ond;
        rr.push(add(p,add(mul(w,r+d*Math.cos(a)),mul(t,(position?position(w):0)+h*Math.sin(a)))));
        nn.push(unit(add(mul(w,Math.cos(a)/d),mul(t,Math.sin(a)/h))));
      }rings.push(rr);ns.push(nn);
    }
    // Au raccord en gueule-de-loup, la normale suit la selle et non un tore plat.
    if(position)for(let k=0;k<m;k++)for(let j=0;j<n;j++){
      const a=sub(rings[k][(j+1)%n],rings[k][(j+n-1)%n]);
      const b=sub(rings[(k+1)%m][j],rings[(k+m-1)%m][j]);
      ns[k][j]=unit(cross(a,b));
    }
    bandes(piece,rings,ns,false);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.5,souplesse:0,rayon:.34,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
    const chrome=p('tube-chrome',1.25,[.63,.65,.67]);
    const renfort=p('jambes-de-force',1.25,[.52,.54,.56]);
    const plaques=p('platines',1.125,[.25,.27,.29]);
    const vis=p('boulons',1.125,[.43,.44,.45]);
    const cordons=loin?null:p('soudures',1.125,[.29,.28,.26]);
    // Montants légèrement rentrants, sommet en plein cintre et recul de 45 mm.
    const a=[.006,.010,-.154],b=[-.023,.247,-.115],c=[-.039,.400,0];
    const mirror=v=>[v[0],v[1],-v[2]];
    const sections=[[a,[.004,.088,-.147],[-.016,.200,-.122],b],
      [b,[-.030,.294,-.108],[-.039,.400,-.071],c],
      [c,mirror([-.039,.400,-.071]),mirror([-.030,.294,-.108]),mirror(b)],
      [mirror(b),mirror([-.016,.200,-.122]),mirror([.004,.088,-.147]),mirror(a)]];
    const steps=loin?[1,3,3,1]:[3,9,9,3],path=[];
    sections.forEach((s,i)=>{for(let j=i?1:0;j<=steps[i];j++)path.push(bezier(...s,j/steps[i]));});
    tube(chrome,path,.020,loin?8:16,true,true);
    for(const signe of [-1,1]){
      const pied=[.006,.010,signe*.154],base=[-.246,.010,signe*.179],haut=[-.025,.253,signe*.114];
      const t=unit(sub(haut,base));
      tube(renfort,[[base,t],[haut,t]],.013,loin?6:14,true);
      for(const [centre,l,w] of [[pied,.086,.070],[base,.075,.061]]){
        platine(plaques,centre[0],centre[2],l,w,.010,loin);
        const phase=(g%359)*TAU/359+signe*.23;
        for(const sens of loin?[1]:[-1,1])boulon(vis,centre[0]+sens*(l/2-.012),centre[2],.010,loin,phase+sens*.17);
      }
      if(cordons){
        soudure(cordons,add(pied,[0,.004,0]),[0,1,0],.020,(g%97)*.13+signe);
        soudure(cordons,base,t,.013,(g%97)*.17+signe,w=>(.002-.013*w[1])/t[1]);
        const axe=unit([-.007,.047,-signe*.007]),centre=[-.023,.247,signe*.115];
        const proj=v=>sub(v,mul(axe,dot(v,axe))),d=proj(t),aa=dot(d,d);
        soudure(cordons,haut,t,.013,(g%97)*.23+signe,w=>{
          const q=proj(sub(add(haut,mul(w,.013)),centre)),bb=dot(d,q);
          return (-bb-Math.sqrt(Math.max(0,bb*bb-aa*(dot(q,q)-.020*.020))))/aa;
        });
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
