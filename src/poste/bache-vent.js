(function(B){
  'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const finite=(v,d)=>typeof v==='number'&&Number.isFinite(v)?v:d;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 11;
  }
  function random(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, indépendantes entre composants et aux plis durs.
  function normals(p,f){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(face,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    return n.map(unit);
  }
  function emit(piece,p,f,n){
    for(const t of f){const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      piece.tri.push([...t.map(i=>p[i]),...t.map(i=>n&&dot(n[i],face)>.015?n[i]:face)]);}
  }
  // Bois : chanfreins réels sur les longues planches, extrémités planes.
  function box(piece,c,d,bevel){
    let a=0;if(d[1]>d[a])a=1;if(d[2]>d[a])a=2;
    const b=(a+1)%3,k=(a+2)%3, h=d[b]/2,w=d[k]/2,r=bevel||0;
    const profile=r?[[h-r,w],[-h+r,w],[-h,w-r],[-h,-w+r],[-h+r,-w],[h-r,-w],[h,-w+r],[h,w-r]]:[[h,w],[-h,w],[-h,-w],[h,-w]];
    const n=profile.length,p=[],f=[];
    for(const s of [-1,1])for(const q of profile){const v=c.slice();v[a]+=s*d[a]/2;v[b]+=q[0];v[k]+=q[1];p.push(v);}
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);
    emit(piece,p,f);
  }
  // Cadre ajouré du LOD : quatre planches fusionnées, sans remplir la caisse.
  function cadre(piece,x,y,z){
    const p=[],f=[],signes=[[-1,-1],[-1,1],[1,1],[1,-1]];
    for(const dy of [-.058,.058])for(const interieur of [false,true])for(const [sx,sz] of signes)
      p.push([x+sx*(interieur?.326:.35),y+dy,z+sz*(interieur?.286:.31)]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      f.push([j,i,i+8],[j,i+8,j+8],[i+4,j+4,j+12],[i+4,j+12,i+12],
        [i+8,i+12,j+12],[i+8,j+12,j+8],[i,j,j+4],[i,j+4,i+4]);
    }
    emit(piece,p,f.map(t=>[t[0],t[2],t[1]]));
  }
  // Tubes à anneaux, normales lisses sur les flancs et bouchons séparés.
  function tube(piece,path,r,sides,closed){
    const p=[],f=[],caps=[],m=path.length;
    for(let j=0;j<m;j++){
      const a=path[closed?(j+m-1)%m:Math.max(0,j-1)],b=path[closed?(j+1)%m:Math.min(m-1,j+1)];
      const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u);
      for(let i=0;i<sides;i++){const q=i*TAU/sides;p.push(add(path[j],add(mul(u,r*Math.cos(q)),mul(v,r*Math.sin(q)))));}}
    for(let j=0;j<(closed?m:m-1);j++)for(let i=0;i<sides;i++){
      const a=j*sides+i,b=j*sides+(i+1)%sides,c=((j+1)%m)*sides+(i+1)%sides,d=((j+1)%m)*sides+i;
      f.push([a,b,c],[a,c,d]);}
    if(!closed)for(let i=1;i<sides-1;i++)caps.push([0,i+1,i],[(m-1)*sides,(m-1)*sides+i,(m-1)*sides+i+1]);
    emit(piece,p,f,normals(p,f));emit(piece,p,caps);
  }
  // Même grille topologique aux deux vents extrêmes. Le bord est doublé à l'ourlet.
  function toile(piece,loin,wind,phase,offset){
    const nx=loin?4:10,nz=loin?2:8,p=[],uv=[],f=[],anchors=[];
    function position(u,v,t){
      const env=Math.max(0,(1-u*u)*(1-v*v)),side=Math.abs(v)>.999;
      const libre=side?Math.sin(Math.PI*(u+1))**2:Math.sin(Math.PI*(v+1)/2)**2;
      const bulge=env*(.018+wind*(.26+.066*u+.035*Math.sin(phase+2*u-1.6*v)));
      const folds=env*((.012+.046*wind)*Math.sin(2.45*Math.PI*v+2.6*u+phase*.55+offset)+.018*wind*Math.sin(5.3*u-3.1*v+phase));
      const wave=libre*Math.sin(phase+4.5*u-3.1*v+offset);
      const drape=.23*Math.pow(t,1.24);
      const pli=t*(.013+.038*wind)*(Math.sin((side?u:v)*3.1*Math.PI+phase*.7+2*t+offset)*libre+.45*Math.sin((side?u:v)*5.1*Math.PI-t)*Math.sin(Math.PI*t));
      return [.735*u+u*(t*(.065+.024*libre)+pli+.008*Math.sin(Math.PI*t))+wind*(.032*env+.035*t*libre),
        .704+bulge+folds-drape+t*libre*(.019*Math.sin(8*u+5*v+offset)+wind*(.090+.055*wave)),
        .337*v+v*(t*(.059+.014*libre+wind*.025*wave)+pli+.008*Math.sin(Math.PI*t))];
    }
    function point(u,v,t){const i=p.length;p.push(position(u,v,t));uv.push([u,v,t]);return i;}
    const ix=(i,j)=>j*(nx+1)+i;
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)point(2*i/nx-1,2*j/nz-1,0);
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const a=ix(i,j),b=ix(i+1,j),c=ix(i+1,j+1),d=ix(i,j+1);f.push([a,d,c],[a,c,b]);}
    let loop=[];
    for(let j=0;j<nz;j++)loop.push(ix(0,j));
    for(let i=0;i<nx;i++)loop.push(ix(i,nz));
    for(let j=nz;j>0;j--)loop.push(ix(nx,j));
    for(let i=nx;i>0;i--)loop.push(ix(i,0));
    for(const t of loin?[1]:[.30,.67,1]){
      const next=loop.map(i=>point(uv[i][0],uv[i][1],t));
      for(let j=0;j<loop.length;j++){const k=(j+1)%loop.length;f.push([loop[k],loop[j],next[j]],[loop[k],next[j],next[k]]);}
      loop=next;
    }
    const n=normals(p,f),count=p.length;
    // Une vraie épaisseur, y compris au niveau 1 ; normales de l'envers inversées.
    const inner=p.map((q,i)=>sub(q,mul(n[i],uv[i][2]===1?.008:.0035)));
    emit(piece,p,f,n);emit(piece,inner,f.map(t=>[t[0],t[2],t[1]]),n.map(v=>mul(v,-1)));
    const all=p.concat(inner),rim=[];
    for(let j=0;j<loop.length;j++){
      const a=loop[j],b=loop[(j+1)%loop.length];rim.push([b,a,a+count],[b,a+count,b+count]);
      const [u,v]=uv[a];
      if((Math.abs(u)===1&&Math.abs(v)===1)||(u===0&&Math.abs(v)===1))anchors.push({p:p[a],u,v,n:n[a]});
    }
    emit(piece,all,rim);
    return anchors;
  }
  B.poste['bache-vent']={
    placement:{recul:[2,7],pas:12,souplesse:0,rayon:1.02,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const wind=clamp(finite(o.vent,0),0,1),phase=finite(o.phase,0)%TAU;
      const rnd=random(seed(o.graine)),offset=rnd()*TAU,pieces=[],map=Object.create(null);
      const piece=(nom,mat,couleur)=>map[nom]||(pieces.push(map[nom]={nom:'poste-bache-vent-'+nom,mat,couleur,tri:[],groupe:'bache-vent'}),map[nom]);
      const bois=[piece('bois-paille',26,[.30,.204,.107]),piece('bois-gris',26,[.19,.137,.085]),piece('bois-miel',26,[.37,.252,.129])];
      const montants=piece('montants',26,[.19,.12,.064]);
      const fer=loin?null:piece('acier',1.125,[.25,.25,.23]);
      for(let k=0;k<2;k++)for(let j=0;j<2;j++){
        const x=(j?1:-1)*.365+(k?.004*(rnd()-.5):0),z=k?.006*(rnd()-.5):0,y=k*.34;
        if(loin){
          if(!k){
            for(const h of [.073,.267])cadre(bois[(j+(h>.1?1:0))%3],x,h,z);
            for(const s of [-1,1])tube(montants,[[x+s*.313,0,z+s*.272],[x+s*.313,.674,z+s*.272]],.027,3,false);
          }else box(bois[(j+k)%3],[x,y+.248,z],[.70,.164,.62]);
        }else{
          for(const sx of [-1,1])for(const sz of [-1,1])box(montants,[x+sx*.309,y+.169,z+sz*.271],[.046,.338,.046]);
          for(const h of [.087,.266])for(const s of [-1,1]){
            const decal=.004*(rnd()-.5);
            box(bois[Math.floor(rnd()*3)],[x,y+h+decal,z+s*.301],[.70,.127,.018],.0025);
            box(bois[Math.floor(rnd()*3)],[x+s*.341,y+h-decal,z],[.018,.127,.584],.0025);
          }
          for(const s of [-1,1])box(montants,[x+s*.249,y+.021,z],[.080,.042,.604]);
          // Têtes de pointes en acier terni, sur les faces longitudinales.
          for(const sx of [-1,1])for(const sz of [-1,1])box(fer,[x+sx*.305,y+.266,z+sz*.312],[.009,.009,.004]);
        }
      }
      const cloth=piece('toile',29.125,[.026,.108,.036]);
      const cord=piece('sandows',7.25,[.018,.021,.015]);
      for(const {p,u,v,n} of toile(cloth,loin,wind,phase,offset)){
        const dir=unit([Math.abs(u)===1?u*.55:0,0,v]);
        const start=add(p,mul(n,.004)),end=[Math.abs(u)===1?u*.689:v*.079,.122,v*.310];
        const mid=add(mix(start,end,.47),add(mul(dir,.006),[.012*wind*Math.sin(phase+u),0,0]));
        tube(cord,loin?[start,end]:[start,mid,end],.008,loin?3:5,false);
        if(!loin){
          const tangent=unit(cross([0,1,0],dir)),vertical=unit(cross(dir,tangent));
          const center=add(p,mul(n,.004)),ring=[];
          for(let j=0;j<6;j++){const a=j*TAU/6;ring.push(add(center,add(mul(tangent,.013*Math.cos(a)),mul(vertical,.013*Math.sin(a)))));}
          // Anneau d'œillet : repère constant pour éviter une torsion du tube fermé.
          const pts=[],faces=[];
          for(let j=0;j<6;j++)for(let i=0;i<3;i++){const a=j*TAU/6,b=i*TAU/3,rad=add(mul(tangent,Math.cos(a)),mul(vertical,Math.sin(a)));pts.push(add(ring[j],add(mul(rad,.003*Math.cos(b)),mul(dir,-.003*Math.sin(b)))));}
          for(let j=0;j<6;j++)for(let i=0;i<3;i++){const a=j*3+i,b=j*3+(i+1)%3,c=((j+1)%6)*3+(i+1)%3,d=((j+1)%6)*3+i;faces.push([a,b,c],[a,c,d]);}
          emit(fer,pts,faces,normals(pts,faces));
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
