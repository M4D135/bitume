(function(B){'use strict';B.poste=B.poste||{};
  const NOM='mat-drapeau-d', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Balayage à sections circulaires, coupes planes et normales radiales.
  // Les tangentes centrales maintiennent la continuité sur les plis et la drisse.
  function tube(p,pts,rs,n,ref=[0,0,1]){
    const rings=[],norms=[],dirs=[];
    for(let i=0;i<pts.length;i++){
      const w=unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)]));
      const u=unit(cross(ref,w)),v=cross(w,u);dirs.push(w);
      const r=[],nn=[];
      for(let j=0;j<n;j++){
        const a=T*j/n,q=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        r.push(add(pts[i],mul(q,rs[i])));nn.push(q);
      }
      rings.push(r);norms.push(nn);
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=rings[i][j],b=rings[i][k],c=rings[i+1][k],d=rings[i+1][j];
      const na=norms[i][j],nb=norms[i][k],nc=norms[i+1][k],nd=norms[i+1][j];
      p.tri.push([a,b,c,na,nb,nc],[a,c,d,na,nc,nd]);
    }
    const l=pts.length-1,down=mul(dirs[0],-1),up=dirs[l];
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      p.tri.push([pts[0],rings[0][k],rings[0][j],down,down,down],
        [pts[l],rings[l][j],rings[l][k],up,up,up]);
    }
  }
  function cyl(p,a,b,r1,r2,n,ref){tube(p,[a,b],[r1,r2],n,ref);}
  function face(p,a,b,c){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,n,n,n]);}
  // Coque de tissu de 2 mm, deux faces et tranche fermée. Normales du
  // champ de plis (différences centrées), non moyennées avec la tranche.
  function toile(p,F,nu,nv){
    const front=[],back=[],nn=[];
    for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
      const u=i/nu,v=j/nv,a=F(u,v),h=.0001;
      const n=unit(cross(sub(F(u,v+h),F(u,v-h)),sub(F(u+h,v),F(u-h,v))));
      front.push(add(a,mul(n,.001)));back.push(add(a,mul(n,-.001)));nn.push(n);
    }
    const idx=(i,j)=>i*(nv+1)+j;
    const inv=nn.map(n=>mul(n,-1));
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      const a=idx(i,j),b=idx(i+1,j),c=idx(i+1,j+1),d=idx(i,j+1);
      for(const [x,y,z] of [[a,d,c],[a,c,b]]){
        p.tri.push([front[x],front[y],front[z],nn[x],nn[y],nn[z]],
          [back[x],back[z],back[y],inv[x],inv[z],inv[y]]);
      }
    }
    const edge=(a,b)=>{face(p,front[b],front[a],back[a]);face(p,front[b],back[a],back[b]);};
    for(let i=0;i<nu;i++){edge(idx(i+1,0),idx(i,0));edge(idx(i,nv),idx(i+1,nv));}
    for(let j=0;j<nv;j++){edge(idx(0,j),idx(0,j+1));edge(idx(nu,j+1),idx(nu,j));}
  }
  B.poste[NOM]={placement:{recul:[2.0,5.0],pas:18,souplesse:.52,rayon:1.75,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const phase=(r()-.5)*.8,vent=Number.isFinite(o.vent)?clamp(o.vent,0,1):.65;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const beton=piece('socle-poussiere',23,[.16,.135,.108]);
      tube(beton,loin?[[0,0,0],[0,.125,0]]:[[0,0,0],[0,.105,0],[0,.125,0]],loin?[.235,.213]:[.235,.235,.213],loin?4:8,[1,0,0]);
      const pied=piece('platine-patinee',7,[.09,.078,.061]);
      tube(pied,loin?[[0,.125,0],[0,.205,0]]:[[0,.125,0],[0,.147,0],[0,.205,0]],loin?[.155,.091]:[.155,.155,.091],loin?6:12);
      const mat=piece('mat-aluminium',1.125,[.32,.30,.265]);
      tube(mat,loin?[[0,.19,0],[0,2.4,0],[0,5.94,0]]:[[0,.19,0],[0,.32,0],[0,1.8,0],[0,3.8,0],[0,5.72,0],[0,5.94,0]],
        loin?[.083,.062,.032]:[.083,.081,.069,.049,.034,.032],loin?5:16);
      const acc=piece('embouts-fixations',1.125,[.22,.19,.15]);
      tube(acc,loin?[[0,5.925,0],[0,6,0]]:[[0,5.925,0],[0,5.95,0],[0,5.985,0],[0,6,0]],
        loin?[.044,.016]:[.043,.044,.032,.014],loin?6:12);
      const f=(u,v)=>{
        const e=Math.sin(Math.PI*u*.78), w=u*(.65+.35*u), a=9.4*u-2.8*v+phase;
        return [.105+1.5*u-.038*u*(1-vent)*Math.sin(Math.PI*v),
          5.79-.92*v-(.07+.15*(1-vent))*u+.062*w*Math.sin(7.5*u+3.1*v+phase),
          .014+.158*e*(.78+.22*vent)*Math.sin(a)+.070*w*Math.sin(17*u+3.8*v+phase)+.015*w*Math.sin(24*u-8*v)];
      };
      const tissu=piece('toile-rouge-delavee',29.125,[.315,.038,.024]);
      toile(tissu,f,loin?6:21,loin?3:7);
      const ourlet=piece('ourlets-cousus',29.125,[.37,.063,.036]);
      function bord(n,F,r0){const ps=Array.from({length:n+1},(_,i)=>F(i/n));tube(ourlet,ps,ps.map(()=>r0),loin?3:4,[0,1,0]);}
      if(!loin){bord(21,t=>f(t,0),.0035);bord(21,t=>f(t,1),.0035);}
      else bord(6,t=>f(t,0),.004);
      if(!loin){
        const ps=Array.from({length:8},(_,i)=>f(1,i/7));tube(ourlet,ps,ps.map(()=>.0048),5);
        const l=[f(0,0),f(0,1)];tube(ourlet,l,[.006,.006],6);
        // Trois fibres seulement, au coin battant, sans déchirure spectaculaire.
        for(const v of [.76,.88,.97]){const a=f(1,v);cyl(ourlet,a,add(a,[.008+.005*r(),-.004*r(),.004*(r()-.5)]),.0011,.00035,3);}
      }
      const poulie=piece('poulie-sombre',7,[.067,.056,.043]);
      if(loin)cyl(poulie,[.12,5.88,.002],[.12,5.88,.032],.045,.045,6,[0,1,0]);
      else tube(poulie,[.001,.008,.012,.022,.026,.033].map(z=>[.12,5.88,z]),[.044,.045,.036,.036,.045,.044],10,[0,1,0]);
      const drisse=piece('drisse-chanvre',29.125,[.41,.335,.245]);
      const corde=loin?[[.094,1.06,.017],[.080,5.88,.017],[.12,5.92,.017],[.160,5.88,.017],[.145,1.06,.017]]:
        [[.094,1.06,.017],[.088,3.3,.018],[.080,5.88,.017],[.0917,5.9083,.017],[.12,5.92,.017],[.1483,5.9083,.017],[.160,5.88,.017],[.153,3.3,.026],[.145,1.06,.017]];
      tube(drisse,corde,corde.map(()=>.0048),loin?4:6);
      for(const y of [5.79,4.87]){
        const x=.080+(5.88-y)*.008/2.58;
        if(loin)cyl(drisse,[x,y,.017],[.105,y,.014],.004,.004,3);
        else tube(drisse,[[x,y-.008,.017],[.093,y+.007,.026],[.105,y,.014]],[.004,.004,.004],5,[0,0,1]);
      }
      if(loin)cyl(acc,[.024,5.88,.037],[.12,5.88,.037],.009,.008,4);
      if(!loin){
        cyl(acc,[.024,5.88,.037],[.12,5.88,.037],.009,.008,8);
        cyl(acc,[.12,5.88,.031],[.12,5.88,.044],.016,.013,8,[0,1,0]);
        cyl(acc,[.083,1.04,0],[.131,1.04,0],.014,.011,8);
        cyl(acc,[.131,.98,0],[.131,1.10,0],.010,.010,8);
        for(let i=0;i<4;i++){const a=T*(i+.5)/4,x=.119*Math.cos(a),z=.119*Math.sin(a);cyl(acc,[x,.144,z],[x,.170,z],.014,.013,6);}
        const traces=piece('oxydation-localisee',18.125,[.155,.101,.063]);
        for(let i=0;i<4;i++){
          const a=T*(Math.floor(r()*16)+.5)/16,y=.34+r()*.70,d=.055+r()*.095;
          const k=(.081-(y-.32)*.012/1.48)*Math.cos(Math.PI/16)+.0003;
          const q=k-d*.012/1.48*Math.cos(Math.PI/16);
          cyl(traces,[k*Math.cos(a),y,k*Math.sin(a)],[q*Math.cos(a),y+d,q*Math.sin(a)],.0015,.0009,4);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
