(function(B){'use strict';B.poste=B.poste||{};
  // Commande de boîte manuelle : x avant, y haut, z droite. RGB linéaire.
  const TAU=2*Math.PI;
  const palette={socle:[7.375,[.022,.025,.027]],cuir:[28,[.043,.033,.026]],
    inox:[1.125,[.56,.59,.61]],poli:[1.25,[.66,.69,.70]],
    bois:[26,[.245,.108,.042]],grain:[26,[.166,.066,.023]],
    fentes:[7,[.030,.033,.036]],vis:[1.25,[.36,.39,.41]]};
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const unit=a=>{const d=Math.hypot(...a);return a.map(x=>x/d);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Face plane aux plis métalliques; interpolation sur les surfaces bombées.
  function face(p,a,b,c,ns){const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,...(ns?ns.map(v=>dot(v,n)>1e-8?v:n):[n,n,n])]);}
  function quad(p,a,b,c,d,ns){face(p,a,b,c,ns&&[ns[0],ns[1],ns[2]]);face(p,a,c,d,ns&&[ns[0],ns[2],ns[3]]);}
  const sgpow=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e);
  // Profil à anneaux, fermé aux deux bouts. Les normales latérales sont
  // déduites des tangentes réelles, y compris dans les plis concaves du cuir.
  function profil(p,n,rings,forme){const pts=rings.map((r,k)=>Array.from({length:n},(_,i)=>forme(r,i*TAU/n,k)));
    const m=pts.length;
    const ns=pts.map((row,k)=>row.map((v,i)=>unit(cross(sub(pts[Math.min(m-1,k+1)][i],pts[Math.max(0,k-1)][i]),sub(row[(i+1)%n],row[(i+n-1)%n])))));
    for(let k=0;k<m-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;
      quad(p,pts[k][i],pts[k+1][i],pts[k+1][j],pts[k][j],[ns[k][i],ns[k+1][i],ns[k+1][j],ns[k][j]]);}
    for(const k of [0,m-1]){const centre=pts[k].reduce((s,v)=>s.map((x,i)=>x+v[i]/n),[0,0,0]);
      for(let i=0;i<n;i++){const j=(i+1)%n;if(k===0)face(p,centre,pts[k][i],pts[k][j]);else face(p,centre,pts[k][j],pts[k][i]);}}
  }
  function rond(p,n,rings){profil(p,n,rings,([y,rx,rz,x=0,z=0],a)=>[x+rx*Math.cos(a),y,z+rz*Math.sin(a)]);}
  // Platine à six couloirs reliés au point mort : le H est un trou traversant,
  // et non un marquage. Chaque cellule partage exactement ses arêtes voisines.
  function grille(p,fin){const X=[-.096,-.071,-.011,.011,.071,.096],Z=[-.077,-.055,-.035,-.010,.010,.035,.055,.077];
    const plein=(i,j)=>i>=0&&i<5&&j>=0&&j<7&&!(i>=1&&i<=3&&(j===1||j===3||j===5)||i===2&&(j===2||j===4));
    const bords=[],decal=new Map(),e=fin?.0014:0,y0=.065,y1=.073;
    const key=(i,j)=>i+','+j;
    function bord(a,b,dx,dz){bords.push([a,b]);for(const v of [a,b]){const k=key(...v),d=decal.get(k)||[0,0];
      if(dx)d[0]=dx;if(dz)d[1]=dz;decal.set(k,d);}}
    for(let i=0;i<5;i++)for(let j=0;j<7;j++)if(plein(i,j)){
      if(!plein(i,j-1))bord([i,j],[i+1,j],0,1);
      if(!plein(i+1,j))bord([i+1,j],[i+1,j+1],-1,0);
      if(!plein(i,j+1))bord([i+1,j+1],[i,j+1],0,-1);
      if(!plein(i-1,j))bord([i,j+1],[i,j],1,0);}
    function pt(v,y,bevel){const d=decal.get(key(...v))||[0,0];return [X[v[0]]+(bevel?e*d[0]:0),y,Z[v[1]]+(bevel?e*d[1]:0)];}
    for(let i=0;i<5;i++)for(let j=0;j<7;j++)if(plein(i,j)){
      const vs=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
      quad(p,...vs.map(v=>pt(v,y0,true)));quad(p,...vs.slice().reverse().map(v=>pt(v,y1,true)));}
    for(const [a,b] of bords){const ys=fin?[[y0,true],[y0+e,false],[y1-e,false],[y1,true]]:[[y0,false],[y1,false]];
      for(let k=0;k<ys.length-1;k++)quad(p,pt(b,...ys[k]),pt(a,...ys[k]),pt(a,...ys[k+1]),pt(b,...ys[k+1]));}
  }
  // Fil continu fermé, tangent au profil du bois : veinage géométrique discret.
  function anneau(p,n,pr,y,phase){const rows=Array.from({length:n},(_,i)=>{const a=i*TAU/n;
      const h=y+.0016*Math.sin(2*a+phase)+.0008*Math.sin(5*a-phase);
      let i1=1;while(pr[i1][0]<h)i1++;const u=pr[i1-1],v=pr[i1],t=(h-u[0])/(v[0]-u[0]);
      const r=u[1]+(v[1]-u[1])*t+.00034,cx=u[3]+(v[3]-u[3])*t;
      return Array.from({length:4},(_,j)=>{const b=j*TAU/4,rr=r+.00030*Math.cos(b);return [cx+rr*Math.cos(a),h+.00027*Math.sin(b),rr*Math.sin(a)];});});
    for(let i=0;i<n;i++)for(let j=0;j<4;j++){const k=(i+1)%n,l=(j+1)%4;quad(p,rows[i][j],rows[i][l],rows[k][l],rows[k][j]);}
  }
  B.poste.levier={placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.16,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const phase=(g%65521)/65521*TAU,boisTeinte=.94+.12*((Math.imul(g,1664525)>>>0)/4294967296);
      const pieces=[],p=nom=>{const [mat,c]=palette[nom],couleur=c.map(v=>nom==='bois'||nom==='grain'?v*boisTeinte:v);
        const piece={nom:'poste-levier-'+nom,tri:[],mat,couleur,groupe:'levier'};pieces.push(piece);return piece;};
      // Embase et soufflet, visibles sous les débords de la grille inox.
      const soc=p('socle');profil(soc,loin?4:32,loin?[[0,.121,.100],[.012,.121,.100]]:[[0,.115,.094],[.002,.121,.100],[.009,.121,.100],[.013,.115,.094]],
        ([y,x,z],a)=>{const t=a+(loin?Math.PI/4:0),s=loin?Math.SQRT2:1;return [x*s*sgpow(Math.cos(t),loin?1:.42),y,z*s*sgpow(Math.sin(t),loin?1:.42)];});
      const cuir=p('cuir');profil(cuir,loin?8:32,loin?[[.010,.111,.091],[.027,.105,.083],[.046,.092,.073],[.066,.089,.070]]:
        [[.010,.111,.091],[.014,.115,.094],[.018,.113,.092],[.023,.102,.082],[.028,.110,.088],[.032,.107,.085],[.037,.096,.076],[.042,.103,.081],[.046,.100,.079],[.051,.090,.071],[.056,.097,.076],[.061,.088,.070],[.066,.089,.070]],
        ([y,x,z],a,k)=>{const s=1+(loin?.018:.058)*Math.cos(8*a+phase+.32*k)+(loin?0:.021*Math.sin(3*a+phase+.4*k));
          const dy=loin||k===0||k===12?0:.0016*Math.sin(5*a+phase+.6*k);
          return [x*s*sgpow(Math.cos(a),.70),y+dy,z*s*sgpow(Math.sin(a),.70)];});
      grille(p('inox'),!loin);
      const poli=p('poli');rond(poli,loin?6:20,[[.049,.0092,.0092],[.198,.008,.008,-.012]]);
      rond(poli,loin?6:20,loin?[[.186,.013,.013,-.012],[.201,.013,.013,-.012]]:
        [[.184,.011,.011,-.011],[.187,.014,.014,-.011],[.199,.014,.014,-.012],[.202,.012,.012,-.012]]);
      const bois=p('bois'),pr=loin?[[.198,.013,.013,-.012],[.213,.027,.027,-.013],[.245,.025,.025,-.014],[.254,.011,.011,-.014]]:
        [[.198,.013,.013,-.012],[.202,.017,.017,-.012],[.209,.023,.023,-.013],[.216,.027,.027,-.013],[.223,.0285,.0285,-.014],[.231,.0285,.0285,-.014],[.239,.027,.027,-.014],[.246,.023,.023,-.014],[.252,.016,.016,-.014],[.255,.008,.008,-.014],[.2558,.002,.002,-.014]];
      rond(bois,loin?8:32,pr);
      if(!loin){const grain=p('grain');anneau(grain,32,pr,.218,phase);anneau(grain,32,pr,.228,phase+1.6);anneau(grain,32,pr,.239,phase+2.9);
        const vis=p('vis'),fentes=p('fentes');for(const x of [-.084,.084])for(const z of [-.065,.065]){
          rond(vis,10,[[.072,.0045,.0045,x,z],[.0745,.0045,.0045,x,z],[.0755,.0031,.0031,x,z]]);
          // Empreinte de tournevis sombre, orientée indépendamment sur chaque vis.
          const ang=phase+Math.sign(x)*.8+Math.sign(z)*.5;
          profil(fentes,4,[[.0753],[.07565]],([y],a)=>{const t=a+Math.PI/4,u=.0025*Math.SQRT2*Math.cos(t),v=.00042*Math.SQRT2*Math.sin(t);return [x+u*Math.cos(ang)-v*Math.sin(ang),y,z+u*Math.sin(ang)+v*Math.cos(ang)];});}}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
