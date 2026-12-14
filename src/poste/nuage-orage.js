(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const {sqrt, sin, cos, abs, max, min, hypot, imul, floor, ceil, pow} = Math;
  const clamp = (x, a, b) => max(a, min(b, x));
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') { let h=2166136261; for(let i=0;i<g.length;i++) h=imul(h^g.charCodeAt(i),16777619); return h>>>0; }
    return 505;
  }
  function rng(s) { return () => { s=(s+0x6d2b79f5)>>>0; let t=imul(s^(s>>>15),1|s); t^=t+imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; }; }
  const smax = (a,b,k) => {const h=max(0,k-abs(a-b))/k;return max(a,b)+h*h*k*.25;};
  // Champ signé positif à l'intérieur. Les unités internes sont des centaines de mètres.
  function champ(graine, vent) {
    const r=rng(graine), phases=Array.from({length:6},()=>TAU*r());
    const lobes=[];
    function l(x,y,z,rx,ry,rz,k=.28,j=.12) {
      lobes.push([x+j*(r()-.5),y+j*(r()-.5),z+j*(r()-.5),rx*(.94+.12*r()),ry*(.94+.12*r()),rz*(.94+.12*r()),k]);
    }
    // Socle large, convergence des tours, cellules ascendantes décalées en profondeur.
    l(0,3.55,-.65,2.00,1.22,3.15,.42);
    l(-.15,4.55,-1.45,1.78,1.65,2.0,.38);
    l(.70,4.75,.65,1.55,1.75,1.80,.34);
    l(-.85,4.35,1.45,1.20,1.35,1.55,.32);
    l(.05,6.0,-1.6,1.43,1.85,1.65,.52);
    l(-.90,5.95,-2.20,1.17,1.58,1.16,.44);
    l(.82,6.2,-.25,1.23,1.84,1.35,.45);
    l(-.65,7.5,-1.45,1.10,1.42,1.18,.43);
    l(.52,8.15,-.80,1.18,1.42,1.34,.45);
    l(.72,7.65,.68,1.06,1.34,1.23,.41);
    // Enclume déportée sous le sommet pénétrant : nez étroit et table évasée.
    l(.12,7.75,1.55,1.40,.72,2.08,.52);
    l(.05,7.64,3.10,1.13,.49,1.45,.43);
    l(-.35,7.70,3.75,.75,.30,.80,.28);
    l(.03,7.52,-2.7,1.36,.63,1.10,.40);
    // Petits choux-fleurs accrochés aux cellules, jamais des sphères isolées.
    const bourgeons=[[-1.60,5.35,-1.5,.75,.95,.90],[1.68,5.65,-.75,.72,.95,.82],[-1.40,6.9,-1.5,.78,1.0,.90],[1.25,8.85,-.85,.76,.98,.85],[-.65,9.0,-.55,.72,.88,.80],[.15,8.95,-1.8,.78,.85,.82],[-1.55,4.25,.25,.83,.72,.95],[1.55,4.18,1.30,.78,.72,.96],[.58,6.25,1.32,.82,1.05,.95],[-.72,7.95,1.12,.82,.60,1.05],[-.55,4.15,-3.0,.95,.78,.83],[.4,4.08,2.3,.96,.80,.77]];
    for (const p of bourgeons) l(...p,.26,.22);
    // Petits sommets juxtaposés et débordements horizontaux dans la glace.
    for (const p of [[-.95,8.65,-2.02,.58,.67,.67],[.25,9.43,-.38,.58,.64,.65],[-.65,9.43,-1.08,.60,.63,.61],[-1.42,7.9,-1.15,.59,.65,.66],[.1,8.39,1.93,.7,.53,.78],[-.6,8.0,2.9,.7,.36,.78],[.6,7.98,3.55,.62,.32,.73],[-.75,7.73,-3.16,.68,.44,.68]]) l(...p,.23,.17);
    // Bourgeons de croissance latéraux en plusieurs étages : masquent les
    // cannelures verticales trop régulières des grandes cellules.
    for (const p of [[-1.42,5.62,-.25,.84,.83,.88],[-1.42,6.53,.28,.75,.80,.77],[-1.18,7.27,-.23,.69,.79,.78],[-1.60,6.15,-1.7,.58,.67,.67],[-1.30,8.35,-1.04,.60,.65,.71],[1.60,5.42,.37,.65,.76,.77],[1.48,6.55,-.68,.74,.72,.74],[1.36,7.46,.42,.71,.64,.82],[-1.73,3.98,-.62,.68,.53,.73],[-.96,4.52,2.0,.62,.65,.74]]) l(...p,.32,.20);
    return (x,y,z) => {
      z-=vent*.18*(y-4);
      let d=-100;
      for(const [a,b,c,rx,ry,rz,k] of lobes) {
        const u=(x-a)/rx,v=(y-b)/ry,w=(z-c)/rz;
        // Distance approchée, métrique cohérente au bord des ellipsoïdes.
        const q=sqrt(u*u+v*v+w*w);
        const h=sqrt((u/rx)**2+(v/ry)**2+(w/rz)**2);
        const f=q<1e-8?min(rx,ry,rz):q*(1-q)/h;
        d=smax(d,f,k);
      }
      const n=.115*sin(3.1*x+1.6*y+2.7*z+phases[0])*sin(2.4*z-1.3*y+phases[1])
        +.025*sin(6.7*x-4.1*y+3.9*z+phases[2])*cos(5.1*z+3.3*y+phases[3])
        +.006*sin(11.2*x+8.1*y-7.4*z+phases[4]);
      const plan=y-2.68-.055*sin(1.7*z+phases[5])-.035*cos(2.2*x-z);
      return -smax(-(d+n),-plan,.14);
    };
  }
  // Surface nets : une maille par cellule traversée, quatre cellules par
  // arête traversée. Moins de triangles que les six tétraèdres d'un voxel.
  const ARETES=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  function extraire(f, pas, limite) {
    const min=[-3.5,2.1,-5.4], max=[3.5,10.9,6.1];
    const [nx,ny,nz]=max.map((v,i)=>ceil((v-min[i])/pas));
    const h=max.map((v,i)=>(v-min[i])/[nx,ny,nz][i]);
    const sx=nx+1, sy=ny+1, sz=nz+1, stride=sx*sy;
    const vals=new Float64Array(sx*sy*sz), cells=new Int32Array(nx*ny*nz).fill(-1);
    const position=i=>[min[0]+(i%sx)*h[0],min[1]+(floor(i/sx)%sy)*h[1],min[2]+floor(i/stride)*h[2]];
    const idx=(x,y,z)=>x+sx*y+stride*z, cell=(x,y,z)=>x+nx*(y+ny*z);
    for(let i=0;i<vals.length;i++){const v=f(...position(i));vals[i]=abs(v)<1e-9?1e-9:v;}
    // Un damier de signes sur une face rendrait une arête du réseau non
    // manifold. Réconcilier le sommet le plus proche de l'isosurface.
    function reconcilier(a,b,c,d){
      const s=vals[a]>0;
      if(s!==(vals[d]>0)||s===(vals[b]>0)||s===(vals[c]>0))return 0;
      let k=a;for(const j of [b,c,d])if(abs(vals[j])<abs(vals[k]))k=j;
      vals[k]=-vals[k];return 1;
    }
    for(let passe=0;passe<8;passe++){
      let corrections=0;
      for(let z=0;z<=nz;z++)for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
        const i=idx(x,y,z);
        if(x<nx&&y<ny)corrections+=reconcilier(i,i+1,i+sx,i+sx+1);
        if(x<nx&&z<nz)corrections+=reconcilier(i,i+1,i+stride,i+stride+1);
        if(y<ny&&z<nz)corrections+=reconcilier(i,i+sx,i+stride,i+stride+sx);
      }
      if(!corrections)break;
    }
    const pts=[],faces=[];
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++) {
      const i=idx(x,y,z), ids=[i,i+1,i+sx,i+sx+1,i+stride,i+stride+1,i+stride+sx,i+stride+sx+1];
      if(ids.every(a=>vals[a]>0)||ids.every(a=>vals[a]<0)) continue;
      let p=[0,0,0], n=0;
      for(const [a,b] of ARETES) {
        const u=ids[a],v=ids[b];if((vals[u]>0)===(vals[v]>0))continue;
        const q=position(u),w=position(v),t=vals[u]/(vals[u]-vals[v]);p=add(p,add(q,mul(sub(w,q),t)));n++;
      }
      cells[cell(x,y,z)]=pts.length;pts.push(mul(p,1/n));
    }
    function quad(a,b,c,d,positif) {
      if(!positif)[b,d]=[d,b];
      const q=[a,b,c,d].map(i=>cells[i]);
      if(q.some(i=>i<0))return;
      const [u,v,w,t]=q, ac=sub(pts[u],pts[w]),bd=sub(pts[v],pts[t]);
      if(dot(ac,ac)<dot(bd,bd))faces.push([u,v,w],[u,w,t]);else faces.push([u,v,t],[v,w,t]);
    }
    for(let z=0;z<=nz;z++)for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++) {
      const i=idx(x,y,z), s=vals[i]>0;
      if(x<nx&&y>0&&y<ny&&z>0&&z<nz&&s!==(vals[i+1]>0))quad(cell(x,y-1,z-1),cell(x,y,z-1),cell(x,y,z),cell(x,y-1,z),s);
      if(y<ny&&x>0&&x<nx&&z>0&&z<nz&&s!==(vals[i+sx]>0))quad(cell(x-1,y,z-1),cell(x-1,y,z),cell(x,y,z),cell(x,y,z-1),s);
      if(z<nz&&x>0&&x<nx&&y>0&&y<ny&&s!==(vals[i+stride]>0))quad(cell(x-1,y-1,z),cell(x,y-1,z),cell(x,y,z),cell(x-1,y,z),s);
    }
    if(faces.length>limite)return null;
    const normals=pts.map(p=>{const e=.007;return unit([0,1,2].map(i=>{const a=p.slice(),b=p.slice();a[i]-=e;b[i]+=e;return f(...a)-f(...b);}));});
    return {pts,faces,normals};
  }
  const tons=[[.275,.297,.328],[.348,.370,.395]];
  const pluie=[[.144,.169,.198],[.157,.183,.212],[.169,.195,.224]];
  function rideau(vent, graine, loin) {
    const r=rng(graine^0x531bb44d), n=loin?30:110, pts=[],faces=[],normals=[],teintes=[];
    for(let i=0;i<n;i++) {
      const u=(i+.5)/n, z=-3.13+4.9*u, x=.62*sin(7*u)+.38*(r()-.5);
      const densite=.84+.16*cos(19*u+2*sin(9*u));
      const demi=(4.9/n)*(.48+.65*r())*densite, bas=i===floor(n/2)?0:.025+.40*r()+.58*pow(abs(2*u-1),3);
      const haut=2.88+.20*r(), derive=.18+.49*vent+.14*(r()-.5);
      const j=pts.length, mil=bas+(haut-bas)*.67;
      pts.push([x-.14,bas,z+derive],[x,haut,z],[x+.11,mil,z+derive*.5],[x-.025,mil,z+derive*.5+demi],[x-.11,mil,z+derive*.5],[x-.025,mil,z+derive*.5-demi]);
      const centre=[x-.025,mil,z+derive*.5], teinte=floor(3*r());
      const ns=[[0,-1,0],[0,1,0],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1]];
      normals.push(...ns);
      for(let k=0;k<4;k++) {
        const a=j+2+k,b=j+2+(k+1)%4;
        for(const c of [j,j+1]) {
          let f=[c,a,b];const n=cross(sub(pts[a],pts[c]),sub(pts[b],pts[c]));
          if(dot(n,sub(pts[c],centre))<0)f=[c,b,a];faces.push(f);teintes.push(teinte);
        }
      }
    }
    return {pts,faces,normals,teintes};
  }
  B.poste['nuage-orage']={
    placement:{recul:[3500,8500],pas:3400,souplesse:0,rayon:540,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, graine=seed(o.graine), loin=o.niveau===1;
      const vent=Number.isFinite(o.vent)?clamp(o.vent,0,1):.55;
      const f=champ(graine,vent), r=rideau(vent,graine,loin), limite=(loin?1200:9000)-r.faces.length;
      let pas=loin?.66:.225, nuage;
      while(!(nuage=extraire(f,pas,limite)))pas*=1.11;
      let z0=Infinity,z1=-Infinity;
      for(const p of nuage.pts){z0=min(z0,p[2]);z1=max(z1,p[2]);}
      const scale=900/(z1-z0), centre=(z0+z1)/2;
      const pieces=[], index=new Map();
      function piece(nom,couleur){if(!index.has(nom)){const p={nom:'poste-nuage-orage-'+nom,tri:[],mat:7,couleur:couleur.slice(),groupe:'nuage-orage'};index.set(nom,p);pieces.push(p);}return index.get(nom);}
      function ajouter(mesh,select) {
        const p=mesh.pts.map(([x,y,z])=>[x*100,y*100,(z-centre)*scale]);
        for(let i=0;i<mesh.faces.length;i++) {
          const ids=mesh.faces[i], a=ids.map(j=>p[j]), n=unit(cross(sub(a[1],a[0]),sub(a[2],a[0])));
          const ns=ids.map(j=>{const q=mesh.normals[j], u=unit([q[0],q[1],q[2]*100/scale]);return dot(n,u)>1e-6?u:n;});
          select(ids,i,n).tri.push([...a,...ns]);
        }
      }
      ajouter(nuage,(ids,i,n)=>{const p=mul(ids.reduce((s,j)=>add(s,nuage.pts[j]),[0,0,0]),1/3);const k=p[1]<3.02&&n[1]<-.53?0:1;return piece(k?'tours-enclume':'base',tons[k]);});
      ajouter(r,(ids,i)=>piece('pluie-'+r.teintes[i],pluie[r.teintes[i]]));
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
