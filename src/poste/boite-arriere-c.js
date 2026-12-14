(function(B){'use strict';B.poste=B.poste||{};
  // Transmission longitudinale de monoplace, x avant, y haut, z droite.
  const NOM='boite-arriere-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const pow=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 506;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque anneau est orienté positivement autour de l'axe du fuseau.
  // Les normales angulaires lissent les congés, mais pas les plans de joint.
  function loft(p,rings,centres,axis){
    const n=rings[0].length, k=rings.length, pts=rings.flat(), faces=[];
    const normals=pts.map(()=>[0,0,0]);
    for(let i=0;i<k-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;
      faces.push([a,b,c],[a,c,d]);
    }
    for(const f of faces){
      const normal=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(let j=0;j<3;j++){
        const a=f[j],u=sub(pts[f[(j+1)%3]],pts[a]),v=sub(pts[f[(j+2)%3]],pts[a]);
        normals[a]=add(normals[a],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const smooth=normals.map(unit);
    for(const f of faces){
      const normal=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      p.tri.push([...f.map(i=>pts[i]),...f.map(i=>dot(smooth[i],normal)>1e-6?smooth[i]:normal)]);
    }
    for(let j=0;j<n;j++){
      const m=(j+1)%n, neg=mul(axis,-1), off=(k-1)*n;
      p.tri.push([centres[0],pts[m],pts[j],neg,neg,neg]);
      p.tri.push([centres[k-1],pts[off+j],pts[off+m],axis,axis,axis]);
    }
  }
  function tube(p,a,b,profile,n,phase=0,e=1){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u);
    const centres=profile.map(([t])=>add(a,mul(sub(b,a),t)));
    const rings=profile.map(([,r,rz],i)=>Array.from({length:n},(_,j)=>{
      const th=TAU*j/n+phase;return add(centres[i],add(mul(u,r*pow(Math.cos(th),e)),mul(v,(rz??r)*pow(Math.sin(th),e))));
    }));loft(p,rings,centres,w);
  }
  function section(p,profile,n,e=.72){
    const centres=profile.map(([x,y])=>[x,y,0]);
    const rings=profile.map(([x,y,ry,rz])=>Array.from({length:n},(_,j)=>{
      const a=TAU*j/n;return [x,y+ry*pow(Math.cos(a),e),rz*pow(Math.sin(a),e)];
    }));loft(p,rings,centres,[1,0,0]);
  }
  const CORPS=[[-.267,.15,.092,.084],[-.258,.15,.104,.096],[-.224,.15,.112,.105],[-.180,.15,.123,.119],[-.11,.15,.136,.142],[-.055,.15,.143,.151],[.025,.15,.147,.152],[.12,.15,.15,.151],[.18,.15,.146,.155],[.225,.15,.141,.155],[.259,.15,.133,.150],[.275,.15,.126,.143]];
  function cote(x){
    let i=1;while(i<CORPS.length-1&&CORPS[i][0]<x)i++;
    const a=CORPS[i-1],b=CORPS[i],t=(x-a[0])/(b[0]-a[0]);
    return [a[2]+t*(b[2]-a[2]),a[3]+t*(b[3]-a[3])];
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.63,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const delta=(r()-.5)*.012;
      const carter=piece('carter-magnesium',7,[.24+delta,.222+delta,.187+delta]);
      const nervures=piece('nervures-fonderie',7,[.25+delta,.23+delta,.194+delta]);
      const usinage=piece('plans-usines',1.125,[.37,.342,.285]);
      const joints=piece('joints-sombres',7,[.027,.023,.019]);
      const vis=piece('boulonnerie',1.125,[.26,.244,.22]);
      const arbres=piece('cardans-acier',1.25,[.24,.25,.26]);
      const soufflets=piece('soufflets',7.25,[.035,.037,.039]);
      const triangles=piece('triangles-arriere',17,[.052,.057,.061]);
      const ancrages=piece('ancrages',7,[.15,.145,.132]);
      const rond=(p,a,b,radius,n,bevel=.12)=>tube(p,a,b,loin?[[0,radius],[1,radius]]:[[0,radius*.80],[bevel,radius],[1-bevel,radius],[1,radius*.80]],n);
      section(carter,loin?CORPS.filter((_,i)=>[0,2,4,7,9,11].includes(i)):CORPS,loin?8:24);
      // Couvercle arrière, épaulement de carter et face fraisée avant.
      section(usinage,[[-.269,.15,.099,.091],[-.261,.15,.105,.097]],loin?8:20);
      if(!loin)section(carter,[[-.275,.15,.048,.045],[-.273,.15,.053,.05],[-.268,.15,.056,.053]],20,1);
      const brides=loin?[.216]:[-.147,.216];
      for(const x of brides){
        const [ry,rz]=cote(x);
        section(usinage,[[x-.009,.15,ry+.002,rz+.002],[x-.005,.15,Math.min(.15,ry+.010),rz+.011],...(!loin?[[x+.005,.15,Math.min(.15,ry+.010),rz+.011]]:[]),[x+.009,.15,ry+.002,rz+.002]],loin?8:20);
        if(!loin)section(joints,[[x+.005,.15,Math.min(.15,ry+.009),rz+.010],[x+.007,.15,Math.min(.15,ry+.009),rz+.010]],16);
      }
      // Nervures longitudinales noyées dans le moulage : relief et extrémités fuselées.
      const angles=loin?[-1.40,-.68,0,.68,1.40]:[-1.62,-1.11,-.56,0,.56,1.11,1.62];
      for(const a of angles){
        const u=[0,Math.cos(a),Math.sin(a)],v=[0,-Math.sin(a),Math.cos(a)],n=loin?4:6;
        const xs=loin?[-.236,-.060,.180]:[-.240,-.218,-.170,-.090,.02,.15,.192];
        const centres=[],rings=[];
        for(let i=0;i<xs.length;i++){
          const x=xs[i],[ry,rz]=cote(x),t=i/(xs.length-1),h=.012*Math.sin(Math.PI*t)+.002;
          const centre=add([x,.15+ry*pow(Math.cos(a),.72),rz*pow(Math.sin(a),.72)],mul(u,h*.28-.002));centres.push(centre);
          rings.push(Array.from({length:n},(_,j)=>{const q=TAU*j/n;return add(centre,add(mul(u,h*Math.cos(q)),mul(v,(.003+.002*Math.sin(Math.PI*t))*Math.sin(q))));}));
        }loft(nervures,rings,centres,[1,0,0]);
      }
      // Vis hexagonales, implantées sur les couronnes sans texture.
      function boulon(a,b,rad){const phase=r()*TAU;tube(vis,a,b,loin?[[0,rad],[1,rad]]:[[0,rad*.86],[.22,rad],[1,rad*.82]],loin?4:6,phase);}
      for(let j=0;j<(loin?4:8);j++){
        const q=TAU*j/(loin?4:8),y=.15+.081*Math.cos(q),z=.073*Math.sin(q);
        boulon([-.269,y,z],[-.275,y,z],.0072);
      }
      if(!loin)for(let j=0;j<4;j++){
        const q=TAU*(j+.5)/4, a=[-.270,.15+.052*Math.cos(q),.050*Math.sin(q)],b=[-.268,.15+.091*Math.cos(q),.083*Math.sin(q)];
        tube(nervures,a,b,[[0,.0036],[.24,.0045],[1,.0025]],6);
      }
      if(!loin)for(const x of [-.147,.216])for(let j=0;j<6;j++){
        const q=TAU*(j+.5)/6,[ry,rz]=cote(x),y=.15+(ry+.005)*pow(Math.cos(q),.72),z=(rz+.006)*pow(Math.sin(q),.72);
        boulon([x-.008,y,z],[x-.017,y,z],.0053);
      }
      for(const s of [-1,1]){
        const p=(x,y,z)=>[x,y,s*z];
        // Différentiel : bossage usiné, arbre de transmission et joints homocinétiques.
        tube(usinage,p(.098,.15,.135),p(.098,.15,.205),loin?[[0,.054],[1,.041]]:[[0,.054],[.18,.059],[.54,.054],[.82,.043],[1,.041]],loin?8:16);
        if(!loin)tube(joints,p(.098,.15,.198),p(.098,.15,.204),[[0,.044],[1,.044]],12);
        rond(arbres,p(.098,.15,.195),p(.098,.15,.534),.014,loin?6:10);
        for(const z of [.205,.443]){
          const prof=loin?[[0,.038],[.5,.027],[1,.018]]:[[0,.033],[.09,.038],[.25,.029],[.39,.034],[.56,.024],[.71,.028],[.94,.016],[1,.016]];
          const a=z===.205?p(.098,.15,z):p(.098,.15,z+.086),b=z===.205?p(.098,.15,z+.086):p(.098,.15,z);
          tube(soufflets,a,b,prof,loin?6:10);
          if(!loin){tube(vis,a,add(a,mul(sub(b,a),.08)),[[0,.034],[1,.034]],10);tube(vis,add(a,mul(sub(b,a),.92)),b,[[0,.017],[1,.017]],8);}
        }
        rond(usinage,p(.098,.15,.527),p(.098,.15,.551),.035,loin?6:12);
        rond(ancrages,p(.098,.088,.538),p(.098,.219,.538),.023,loin?4:8);
        // Les deux triangles de chaque côté relient quatre pivots du carter au porte-moyeu.
        for(const haut of [false,true]){
          const y=haut?.255:.065,ye=haut?.216:.091;
          const ext=p(.098,ye,.538);
          for(const x of [-.18,.195]){
            const base=p(x,y,.055),pivot=p(x,y,.182);
            if(!loin)tube(ancrages,base,pivot,[[0,.026,.018],[.72,.026,.018],[.94,.019,.015],[1,.016,.013]],8,0,.68);
            else if(x>0)rond(ancrages,base,pivot,.022,4);
            rond(triangles,loin&&x<0?base:pivot,ext,haut?.010:.012,loin?4:8);
            if(!loin)tube(vis,p(x-.010,y,.172),p(x+.010,y,.172),[[0,.009],[1,.009]],6);
          }
          if(!loin)rond(arbres,add(ext,[-.012,0,0]),add(ext,[.012,0,0]),.017,8);
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
