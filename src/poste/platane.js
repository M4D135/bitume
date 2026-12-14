(function(B){'use strict';B.poste=B.poste||{};
  // Platane d'alignement adulte : bois en plaques, cime en bouquets lobés.
  const T=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 83;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const bark=[[.25,.25,.19],[.59,.55,.42],[.34,.38,.26],[.14,.12,.09]];
  const leaves={printemps:[[.10,.20,.035],[.16,.27,.055],[.22,.31,.076],[.067,.14,.026]],ete:[[.055,.115,.023],[.086,.164,.033],[.13,.205,.048],[.036,.075,.016]],automne:[[.34,.22,.043],[.55,.37,.075],[.26,.12,.034],[.16,.19,.042]]};
  // Surface fermée, normales lissées par sommet; les couvercles ont leur pli propre.
  // Le choix de matière se fait après calcul des normales communes aux plaques.
  function mesh(p,f,select){const ns=p.map(()=>[0,0,0]);const faces=f.map(t=>{const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));for(const i of t)ns[i]=add(ns[i],n);return n;});
    const n=ns.map(unit);f.forEach((t,i)=>{const a=t.map(j=>dot(n[j],faces[i])>1e-5?n[j]:faces[i]);select(i).tri.push([p[t[0]],p[t[1]],p[t[2]],...a]);});}
  // u,v,w de chiralité directe. Le repère reste stable le long d'un axe courbé.
  function frame(w,ref){const u=unit(cross(ref,w));return [u,cross(w,u)];}
  function tube(path,rs,sides,phase,select,rough){const p=[],f=[],w=unit(sub(path.at(-1),path[0]));
    const ref=Math.abs(w[0])<.8?[1,0,0]:[0,0,1];
    for(let k=0;k<path.length;k++){let t=unit(sub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)]));
      if(k===0&&path[0][1]===0)t=[0,1,0];const [u,v]=frame(t,ref);
      for(let j=0;j<sides;j++){const a=T*j/sides+phase+(rough>.1?.065*Math.sin(k*2.7+j*3.1):0);const r=rs[k]*(1+rough*(.6*Math.sin(a*3+phase)+.4*Math.cos(a*5+k*.37)));
        let q=add(path[k],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));if(rough>.1&&k>0&&k<path.length-1)q[1]+=.085*Math.sin(j*2.43+k*3.17);q[1]=Math.max(0,q[1]);p.push(q);}}
    for(let k=0;k<path.length-1;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides,c=b+sides,d=a+sides;f.push([a,b,c],[a,c,d]);}
    const last=(path.length-1)*sides;for(let j=1;j<sides-1;j++)f.push([0,j+1,j],[last,last+j,last+j+1]);mesh(p,f,select);}
  // Polygone palmé épais de quelques millimètres : nervure centrale bombée,
  // deux faces réellement orientées, pas de billboard ni de surface alpha.
  const outline=[[0,0],[.40,.22],[.56,.54],[.23,.46],[.34,.79],[.12,.68],[0,1],[-.12,.68],[-.34,.79],[-.23,.46],[-.56,.54],[-.40,.22]];
  const distant=[[0,0],[.57,.48],[0,1],[-.57,.48]];
  const small=[[0,0],[.50,.38],[.28,.73],[0,1],[-.51,.44]];
  function leaf(piece,base,d,len,roll,lod){const [u0,v0]=frame(d,Math.abs(d[1])<.9?[0,1,0]:[1,0,0]);
    const u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(d,u),shape=lod===3?outline:lod===4?small:distant;
    const p=shape.map(([x,y])=>add(base,add(mul(d,y*len),add(mul(u,x*len),mul(v,-.09*Math.abs(x)*len+.045*y*y*len)))));
    const c=add(base,mul(d,.46*len));p.push(add(c,mul(v,.065*len)),add(c,mul(v,-.025*len)));
    const f=[],n=shape.length;for(let i=0;i<n;i++){const j=(i+1)%n;f.push([n,j,i],[n+1,i,j]);}
    // u x d = -v : orientation inverse sur la face bombée.
    mesh(p,f,()=>piece);}
  function globe(piece,c,r,lod,phase){const p=[add(c,[0,r,0]),add(c,[0,-r,0])],f=[],n=lod===0?7:4;
    for(let i=0;i<n;i++){const a=phase+i*T/n;p.push(add(c,radial(a,r*(1+.07*Math.sin(i*3+phase)),.13*r*Math.cos(i*2))));}
    for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;f.push([0,k,j],[1,j,k]);}mesh(p,f,()=>piece);}
  B.poste['platane']={placement:{recul:[2.2,5.5],pas:13,souplesse:.23,rayon:9.7,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const pieces=[],by=Object.create(null),p=(nom,mat,col)=>by[nom]||(pieces.push(by[nom]={nom:'poste-platane-'+nom,tri:[],mat,couleur:col.slice(),groupe:'platane'}),by[nom]);
      const bois=i=>p('tronc-'+i,26,bark[i]), feu=i=>p('feuille-'+i,27,leaves[saison][i]);
      const fruit=()=>p(saison==='printemps'?'fleurs':'boules',27,saison==='printemps'?[.22,.25,.055]:saison==='ete'?[.20,.22,.07]:[.22,.125,.055]);
      const tir=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const r=tir(1,0),rot=r()*T,lean=[.55*(r()-.5),0,.55*(r()-.5)];
      const trunk=y=>add([0,y,0],mul(lean,(y/5)**1.35));
      const N=[18,9,5][lod],K=[24,9,3][lod],pts=[],rs=[];
      for(let k=0;k<=K;k++){const t=k/K,y=8.6*t;pts.push(add(trunk(y),radial(rot+t*4,.10*Math.sin(t*Math.PI),0)));rs.push(.59*(1-.92*t)+.21*Math.exp(-y*2.7));}
      // Plaques irrégulières de dimensions variables, d'après un Voronoï
      // cylindrique anisotrope; la base reste plus foncée et rugueuse.
      const seeds=Array.from({length:lod===0?70:lod===1?20:8},(_,i)=>{const q=tir(2,i);return [q()*N,q()*K,[0,1,2,0,1,3][Math.floor(q()*6)]];});
      function plaque(i){if(i>=K*N*2)return bois(0);const cell=Math.floor(i/2),j=cell%N,k=Math.floor(cell/N);let best=Infinity,col=0;
        for(const [a,b,c] of seeds){let dx=Math.abs(j+.5-a);dx=Math.min(dx,N-dx);const d=dx*dx+(k+.5-b)**2*.7;if(d<best){best=d;col=c;}}return bois(k===0?3:col);}
      tube(pts,rs,N,rot,plaque,.12);
      // Empattements, non disposés en étoile régulière.
      for(let i=0;i<(lod===2?2:5);i++){const q=tir(3,i),a=rot+i*2.399963+q()*.45;
        const u=radial(a,.34,.48),v=radial(a,1.05+q()*.36,.035);tube(lod===2?[u,v]:[u,radial(a,.75,.19),v],lod===2?[.25,.036]:[.25,.17,.036],lod===0?7:lod===1?4:3,a,()=>bois(3),.08);}
      const bouquets=[],twigs=[];
      // Charpentières ascendantes puis étalées, ramifications latérales et sommet.
      for(let i=0;i<7;i++){const q=tir(4,i),a=rot+i*T/7+(q()-.5)*.37,top=i===6;
        const y=4.2+i*.49+.45*q(),base=trunk(y),radius=top?.85:4.4+q()*.65,hy=top?15.05:9.6+q()*1.65;
        const mid=add(radial(a,radius*.48,y+(hy-y)*.57),mul(lean,1.4));
        const end=add(radial(a,radius,hy),mul(lean,1.7));
        const branchPath=[base,add(mix(base,mid,.48),radial(a+1.5,.20*(q()-.5),.12)),mid,add(mix(mid,end,.57),radial(a-1.5,.38*(q()-.5),-.18)),end];
        const br=.31-i*.021;
        tube(lod===2?[base,mid,end]:branchPath,lod===2?[br,.13,.027]:[br,br*.84,br*.53,br*.30,.028],[9,5,3][lod],a,idx=>bois((Math.floor(idx/6)+i*3)%11<3?1:(Math.floor(idx/10)+i)%7===0?2:0),.09);
        for(let j=0;j<3;j++){const s=tir(5,i*3+j),sg=j===0?-1:j===1?1:0,aa=top?rot+j*T/3:a+sg*(.45+.40*s());
          const start=j===2?mix(mid,end,.67):mix(mid,end,.10+.16*j);
          const rr=top?1.5+s()*1.6:j===2?3.1+s()*1.2:4.9+s()*1.25;
          const yy=top?14.5+s()*.45:j===2?13.35+s()*.9:10.6+s()*2;
          const tip=add(radial(aa,rr,yy),mul(lean,1.4));const bend=mix(start,tip,.58);bend[1]+=.24;
          if(lod<2)tube([start,bend,tip],[.11,.062,.012],lod===0?6:4,aa,()=>bois(j%2?2:0),.06);
          else if(j===2)tube([start,tip],[.085,.012],3,aa,()=>bois(0),0);
          for(let k=0;k<3;k++){const v=tir(6,i*9+j*3+k),az=aa+(k-1)*(.58+v()*.22),t=.13+k*.37;
            const anchor=mix(bend,tip,t),out=radial(az,.42+v()*.85,(v()-.5)*1.8);if(top)out[1]*=.6;
            const c=add(anchor,out);c[1]=Math.min(c[1],14.85);bouquets.push({anchor,c,az,id:i*9+j*3+k});
            if(lod===0)twigs.push({anchor,c,az});}}
      }
      if(lod===0)for(const {anchor,c,az} of twigs)tube([anchor,c],[.021,.006],3,az,()=>bois(2),0);
      for(const {anchor,c,az,id} of bouquets){const q=tir(7,id);
        if(saison!=='hiver'&&(lod!==2||id%2===0)){
          const count=[13,3,1][lod];
          const tips=[c,add(c,radial(az-.95,.56,-.18)),add(c,radial(az+.95,.68,.26))];
          if(lod===0)for(let k=1;k<3;k++)tube([c,tips[k]],[.009,.003],3,az+k,()=>bois(2),0);
          for(let j=0;j<count;j++){const a=az+(j%3-1)*.52+(q()-.5)*2.4,dy=(q()-.45)*1.65,d=unit(radial(a,1,dy));
            const off=radial(az+j*2.399963,(lod===0?.60:.74)*Math.sqrt(q()),(q()-.5)*1.15);
            const base=add(lod===0?tips[j%3]:c,off),size=([j===0?.86:.70,1.40,1.50][lod])*(.74+.44*q())*(saison==='printemps'?.84:1);
            leaf(feu(Math.floor(q()*4)),base,d,size,(q()-.5)*2.8,lod===0?(j===0?3:4):2);}}
        // Deux akènes pendants par pédoncule, mûrs en automne, persistants l'hiver.
        if(id%(lod===0?4:lod===1?8:16)===1){const a=mix(anchor,c,.78),b=add(a,[.045,-.30,0]);
          if(lod<2)tube([a,b],[.008,.004],3,az,()=>bois(3),0);
          globe(fruit(),b,saison==='printemps'?.037:.055,lod,az);
          if(lod===0){const d=add(b,[.022,-.13,.025]);tube([b,d],[.005,.003],3,az,()=>bois(3),0);globe(fruit(),d,.048,lod,az+.6);}}
      }
      // Hauteur nominale 16 m : même échelle quelle que soit la saison et le LOD.
      // Vent borné, cisaillement croissant avec y; normale transformée par J^-T.
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const seen=new Set();for(const piece of pieces)for(const tri of piece.tri){for(let j=0;j<3;j++){const a=tri[j];if(!seen.has(a)){seen.add(a);a[1]*=1.005;if(a[1]>15.5)a[1]=15.5+.5*(1-Math.exp(-(a[1]-15.5)/.5));a[0]+=.30*vent*(a[1]/16)**2;}
        const n=tri[j+3]; // Les normales partagées sont copiées pour le cisaillement local.
        tri[j+3]=unit([n[0],n[1]/(1.005*(a[1]>15.5?Math.max(.00001,1-(a[1]-15.5)/.5):1))-n[0]*.60*vent*a[1]/256,n[2]]);}}
      for(const piece of pieces)for(const tri of piece.tri){const f=unit(cross(sub(tri[1],tri[0]),sub(tri[2],tri[0])));for(let j=3;j<6;j++)if(dot(f,tri[j])<1e-5)tri[j]=f;}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
