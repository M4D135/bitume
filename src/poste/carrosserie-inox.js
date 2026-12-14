(function(B){'use strict';
  B.poste=B.poste||{};
  // Coque de monoplace fin 1980. x avant, y haut, z droite ; metres et RGB lineaire.
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const tau=2*Math.PI;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 127;
  }
  function rng(g){return()=>{g=(g+0x6d2b79f5)>>>0;let t=Math.imul(g^(g>>>15),1|g);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // La normale de surface commande aussi l'ordre des sommets. Les plis des
  // bouchons et des chants restent francs, sans rabattre la normale du tube.
  function face(p,a,b,c,na,nb,nc){
    if(dot(cross(sub(b,a),sub(c,a)),add(add(na,nb),nc))<0){[b,c]=[c,b];[nb,nc]=[nc,nb];}
    p.tri.push([a,b,c,na,nb,nc]);
  }
  function plat(p,a,b,c,n){face(p,a,b,c,n,n,n);}
  function tube(p,chemin,r,n,axe){
    const rings=[],norm=[],tang=[];
    for(let k=0;k<chemin.length;k++){
      const w=unit(sub(chemin[Math.min(k+1,chemin.length-1)],chemin[Math.max(0,k-1)]));
      const u=axe?unit(sub(axe,mul(w,dot(axe,w)))):unit(cross(w,Math.abs(w[1])<.95?[0,1,0]:[1,0,0]));
      const v=cross(w,u);tang.push(w);rings[k]=[];norm[k]=[];
      for(let j=0;j<n;j++){const a=tau*j/n,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));norm[k][j]=d;rings[k][j]=add(chemin[k],mul(d,r));}
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const h=(j+1)%n,a=rings[k][j],b=rings[k][h],c=rings[k+1][h],d=rings[k+1][j];
      const na=norm[k][j],nb=norm[k][h],nc=norm[k+1][h],nd=norm[k+1][j];
      face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);
    }
    for(const k of [0,rings.length-1]){const ncap=mul(tang[k],k?1:-1),q=rings[k];for(let j=1;j<n-1;j++)plat(p,q[0],q[j],q[j+1],ncap);}
  }
  // Panneau sandwich ferme, tres leger bombement sous tension, quatre chants
  // rigides. Le repere n est choisi vers l'exterieur de la coque.
  function panneau(p,corners,exterieur,m,bombe){
    let [a,b,c,d]=corners;
    if(dot(cross(sub(b,a),sub(d,a)),exterieur)<0)[b,d]=[d,b];
    const n=unit(cross(sub(b,a),sub(d,a))),centre=mul(add(add(a,b),add(c,d)),.25);
    [a,b,c,d]=[a,b,c,d].map(v=>add(mix(centre,v,.992),mul(n,-.005)));
    const q=[],back=[],nn=[];
    const surface=(s,t)=>add(mix(mix(a,b,s),mix(d,c,s),t),mul(n,bombe*Math.sin(Math.PI*s)*Math.sin(Math.PI*t)));
    for(let i=0;i<=m;i++)for(let j=0;j<=m;j++){
      const s=i/m,t=j/m,v=surface(s,t);
      const u=add(mix(sub(b,a),sub(c,d),t),mul(n,bombe*Math.PI*Math.cos(Math.PI*s)*Math.sin(Math.PI*t)));
      const w=add(mix(sub(d,a),sub(c,b),s),mul(n,bombe*Math.PI*Math.sin(Math.PI*s)*Math.cos(Math.PI*t)));
      const normal=unit(cross(u,w));q.push(v);back.push(add(v,mul(n,-.004)));nn.push(normal);
    }
    const id=(i,j)=>i*(m+1)+j;
    for(let i=0;i<m;i++)for(let j=0;j<m;j++){
      const k=id(i,j),l=id(i+1,j),h=id(i+1,j+1),f=id(i,j+1);
      for(const [x,y,z] of [[k,l,h],[k,h,f]]){
        face(p,q[x],q[y],q[z],nn[x],nn[y],nn[z]);face(p,back[x],back[y],back[z],mul(nn[x],-1),mul(nn[y],-1),mul(nn[z],-1));
      }
    }
    const bord=[];for(let j=0;j<m;j++)bord.push(id(j,0));for(let j=0;j<m;j++)bord.push(id(m,j));for(let j=m;j>0;j--)bord.push(id(j,m));for(let j=m;j>0;j--)bord.push(id(0,j));
    for(let i=0;i<bord.length;i++){
      const j=bord[i],k=bord[(i+1)%bord.length],ns=unit(cross(sub(q[k],q[j]),n));
      plat(p,q[j],q[k],back[k],ns);plat(p,q[j],back[k],back[j],ns);
    }
  }
  // Deux nappes triangulaires suivant exactement la diagonale du treillis.
  // Chaque chant est ferme ; la faible cambrure disparait aux trois bords.
  function triangleCarbone(p,a,b,c,ext,m){
    if(dot(cross(sub(b,a),sub(c,a)),ext)<0)[b,c]=[c,b];
    const n=unit(cross(sub(b,a),sub(c,a))),centre=mul(add(add(a,b),c),1/3);
    [a,b,c]=[a,b,c].map(v=>add(mix(centre,v,.992),mul(n,-.005)));
    const q=[],back=[],nn=[],idx=[],u=sub(b,a),v=sub(c,a),h=.005;
    for(let i=0;i<=m;i++){idx[i]=[];for(let j=0;j<=m-i;j++){
      const s=i/m,t=j/m,w=1-s-t,pt=add(a,add(mul(u,s),add(mul(v,t),mul(n,27*h*s*t*w))));
      idx[i][j]=q.length;q.push(pt);back.push(add(pt,mul(n,-.004)));
      nn.push(unit(cross(add(u,mul(n,27*h*t*(w-s))),add(v,mul(n,27*h*s*(w-t))))));
    }}
    function t(x,y,z){face(p,q[x],q[y],q[z],nn[x],nn[y],nn[z]);face(p,back[x],back[y],back[z],mul(nn[x],-1),mul(nn[y],-1),mul(nn[z],-1));}
    for(let i=0;i<m;i++)for(let j=0;j<m-i;j++){
      t(idx[i][j],idx[i+1][j],idx[i][j+1]);if(i+j<m-1)t(idx[i+1][j],idx[i+1][j+1],idx[i][j+1]);
    }
    const bord=[];for(let i=0;i<m;i++)bord.push(idx[i][0]);for(let i=m;i>0;i--)bord.push(idx[i][m-i]);for(let j=m;j>0;j--)bord.push(idx[0][j]);
    for(let i=0;i<bord.length;i++){
      const j=bord[i],k=bord[(i+1)%bord.length],ns=unit(cross(sub(q[k],q[j]),n));
      plat(p,q[j],q[k],back[k],ns);plat(p,q[j],back[k],back[j],ns);
    }
  }
  // Cordon TIG annulaire : petite onde de solidification, sans texture ni decal.
  function soudure(p,a,b,random){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.95?[0,1,0]:[1,0,0])),v=cross(w,u);
    const centre=add(a,mul(w,.014)),q=[],nn=[],N=12,M=5,phase=random()*tau;
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){
      const t=tau*i/N,f=tau*j/M,d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      const r=.0018+.00035*Math.cos(4*t+phase),n=add(mul(d,Math.cos(f)),mul(w,Math.sin(f)));
      q.push(add(centre,add(mul(d,.0151),mul(n,r))));nn.push(n);
    }
    const id=(i,j)=>(i%N)*M+j%M;
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){
      const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
      face(p,q[a],q[b],q[c],nn[a],nn[b],nn[c]);face(p,q[a],q[c],q[d],nn[a],nn[c],nn[d]);
    }
  }
  B.poste['carrosserie-inox']={
    placement:{recul:[0,0],pas:4.5,souplesse:0,rayon:Math.hypot(2.1,.9),raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-carrosserie-inox-'+nom,tri:[],mat,couleur,groupe:'carrosserie-inox'};pieces.push(a);return a;};
      const inox=p('tubes',1.125,[.36,.41,.47]),cadre=p('arceau',1.125,[.34,.39,.45]);
      const nuance=.94+.12*r();
      const carbone=p('flancs',7.125,mul([.018,.021,.024],nuance)),pont=p('pontages',7.125,mul([.026,.028,.032],nuance));
      const fond=p('plancher',7.125,[.012,.014,.017]),cloisons=p('cloisons',7.125,[.020,.023,.027]);
      const cordons=loin?null:p('soudures',1.125,[.28+.025*r(),.32,.37]);
      // nez effile, epaulement bas, longerons larges au droit du pilote.
      const X=[-2.085,-1.40,-.66,.62,1.40,2.085],W=[.57,.79,.885,.885,.65,.30];
      const Y=[.15,.075,.015,.015,.075,.15],H=[.46,.63,.69,.56,.39,.30];
      const I=[.17,.23,.43,.43,.17,.10],C=[.52,.68,.79,.66,.46,.34];
      const cote=s=>({bas:X.map((x,k)=>[x,Y[k],s*W[k]]),haut:X.map((x,k)=>[x,H[k],s*W[k]*.94]),inter:X.map((x,k)=>[x,C[k],s*I[k]])});
      const G=cote(-1),D=cote(1),n=loin?4:12,m=loin?1:3;
      const barre=(a,b)=>tube(inox,[a,b],.015,n);
      // Retrait millimetrique aux traverses soudees : les bouchons restent
      // interieurs au joint, sans aretes exactement superposees.
      const traverse=(a,b)=>barre(add(a,mul(unit(sub(b,a)),.001)),add(b,mul(unit(sub(a,b)),.001)));
      const plaque=(p,a,b,c,d,ext,cam=.006)=>panneau(p,[a,b,c,d],ext,m,loin?0:cam);
      for(const [s,t] of [[-1,G],[1,D]]){
        for(let k=0;k<5;k++){
          barre(t.bas[k],t.bas[k+1]);barre(t.haut[k],t.haut[k+1]);
          if(!loin||k>=2&&k<=3)barre(t.inter[k],t.inter[k+1]);
          if(!loin)barre(t.haut[k],t.bas[k+1]);
          if(loin)plaque(carbone,t.bas[k],t.bas[k+1],t.haut[k+1],t.haut[k],[0,0,s]);
          else{
            triangleCarbone(carbone,t.bas[k],t.bas[k+1],t.haut[k],[0,0,s],m);
            triangleCarbone(carbone,t.bas[k+1],t.haut[k+1],t.haut[k],[0,0,s],m);
          }
          plaque(pont,t.haut[k],t.haut[k+1],t.inter[k+1],t.inter[k],[0,1,0],.009);
        }
        for(let k=0;k<6;k++){
          if(!loin||[0,2,3,5].includes(k))barre(t.bas[k],t.haut[k]);
          if(!loin)barre(t.haut[k],t.inter[k]);
        }
        if(!loin)for(const k of [1,2,3]){
          soudure(cordons,t.haut[k],t.inter[k],r);soudure(cordons,t.haut[k],t.bas[k],r);
          if(k<3)soudure(cordons,t.haut[k],t.bas[k+1],r);
        }
      }
      for(let k=0;k<5;k++){
        plaque(fond,G.bas[k],D.bas[k],D.bas[k+1],G.bas[k+1],[0,-1,0],0);
        if(k!==2)plaque(pont,G.inter[k],D.inter[k],D.inter[k+1],G.inter[k+1],[0,1,0],.013);
      }
      // Cloisons avant/arriere et traverses : le cockpit reste ouvert au milieu.
      for(const k of [0,5]){
        barre(G.bas[k],D.bas[k]);traverse(G.haut[k],D.haut[k]);
        plaque(cloisons,G.bas[k],D.bas[k],D.haut[k],G.haut[k],[k===0?-1:1,0,0]);
      }
      for(const k of [2,3]){
        traverse(G.inter[k],D.inter[k]);
        if(!loin)barre(G.bas[k],D.bas[k]);
        // Cloison interne sous l'ouverture (sans fermer l'habitacle par-dessus).
        plaque(cloisons,[X[k],.035,-I[k]],[X[k],.035,I[k]],D.inter[k],G.inter[k],[k===2?1:-1,0,0],0);
      }
      const arc=[],segments=loin?4:16;
      for(let j=0;j<=segments;j++){const a=Math.PI*j/segments;arc.push([X[2],C[2]+.32*Math.sin(a),I[2]*Math.cos(a)]);}
      tube(cadre,arc,.015,loin?4:12,[1,0,0]);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
