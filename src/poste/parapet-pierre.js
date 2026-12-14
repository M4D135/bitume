(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='parapet-pierre', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const PALETTE={
    joint:[23,[.073,.067,.053]], roche0:[23,[.172,.163,.143]], roche1:[23,[.218,.203,.174]],
    roche2:[23,[.139,.143,.134]], roche3:[23,[.191,.175,.150]], roche4:[23,[.116,.110,.095]],
    chaperon:[23,[.235,.218,.188]], lichen0:[18.125,[.203,.212,.159]], lichen1:[18.125,[.128,.144,.097]],
    mousse0:[27,[.047,.067,.024]], mousse1:[27,[.076,.091,.032]],
    herbe0:[27,[.101,.125,.032]], herbe1:[27,[.215,.169,.049]]
  };
  const SAISONS={printemps:[[.072,.152,.025],[.138,.211,.041],1.07],ete:[[.084,.115,.025],[.236,.195,.054],1],automne:[[.101,.125,.032],[.215,.169,.049],.88],hiver:[[.086,.092,.032],[.158,.122,.052],.62]};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;}
    return 103;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Faces orientées par construction ; normales pondérées par angle, pli
  // local si un éclat très aigu ferait passer une normale derrière sa face.
  function mesh(piece,p,f){
    const ns=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));fn.push(n);
      for(let j=0;j<3;j++){
        const k=t[j],a=sub(p[t[(j+1)%3]],p[k]),b=sub(p[t[(j+2)%3]],p[k]);
        ns[k]=add(ns[k],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const smooth=ns.map(unit), out=[];
    f.forEach((t,i)=>{
      const n=fn[i],tri=t.map(k=>p[k]).concat(t.map(k=>dot(n,smooth[k])>.24?unit(mix(smooth[k],n,piece.mat===23?.19:.12)):n));
      piece.tri.push(tri);out.push({tri,n});
    });
    return out;
  }
  // Assises ondulées, même profil aux deux raccords.
  const onde=(x,y)=>.032*Math.sin(Math.PI*y/.867)*(Math.sin((x+2)*TAU/4+y*9)+.45*Math.sin((x+2)*TAU/2-y*7));
  // Contour dans le plan x/y, traversant toute la largeur du mur. Les
  // quatre anneaux du LOD 0 donnent des chants cassés et des faces bombées.
  function bloc(piece,x0,x1,y0,y1,d,r,loin,cap=false){
    const cx=(x0+x1)/2,cy=(y0+y1)/2,w=(x1-x0)/2,h=(y1-y0)/2;
    const p=[],f=[],n=loin?4:8;
    const c=()=>.07+.38*r(),corners=loin?[[-1,-1],[1,-1],[1,1],[-1,1]]:[[-1+c(),-1],[1-c(),-1],[1,-1+c()],[1,1-c()],[1-c(),1],[-1+c(),1],[-1,1-c()],[-1,-1+c()]];
    const pente=(r()-.5)*.24;
    const ys=corners.map(v=>v[1]*(.78+.22*r())+pente*v[0]),xs=corners.map(v=>v[0]*(.90+.10*r()));
    const fac=loin?[-1,1]:[-1,-.77,.77,1];
    for(let k=0;k<fac.length;k++)for(let i=0;i<n;i++){
      const outer=k===0||k===fac.length-1, bevel=loin?1:outer?.95:1;
      let x=cx+w*xs[i]*bevel;
      if(x0===-2&&corners[i][0]<-.60)x=-2;
      if(x1===2&&corners[i][0]>.60)x=2;
      const y=y0===0&&corners[i][1]===-1?0:cy+h*Math.max(-1,Math.min(1,ys[i]*bevel));
      const z=fac[k]*d*(cap?1:1-.095*y)*(loin?1:.89+.11*r());
      p.push([x,y,z]);
    }
    for(let k=0;k<fac.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const end=(fac.length-1)*n;
    if(loin){f.push([0,2,1],[0,3,2],[end,end+1,end+2],[end,end+2,end+3]);}
    else{
      const a=p.length;p.push([cx+w*.22*(r()-.5),cy+h*.35*(r()-.5),-d*(cap?1:1-.095*cy)*(1+.025*r())]);
      const b=p.length;p.push([cx+w*.22*(r()-.5),cy+h*.35*(r()-.5),d*(cap?1:1-.095*cy)*(1+.025*r())]);
      for(let i=0;i<n;i++){let j=(i+1)%n;f.push([a,j,i],[b,end+i,end+j]);}
    }
    for(const q of p)q[1]+=onde(q[0],q[1]);
    return mesh(piece,p,f);
  }
  // Noyau sombre : continuité exacte des deux extrémités, joints en retrait.
  function noyau(piece){
    const p=[[-1.999,0,-.214],[1.999,0,-.214],[1.999,0,.214],[-1.999,0,.214],[-1.999,.79,-.193],[1.999,.79,-.193],[1.999,.79,.193],[-1.999,.79,.193]];
    mesh(piece,p,[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]]);
  }
  // Lichen et mousse : croûtes irrégulières fermées, ancrées dans leur face.
  function croute(piece,face,r,mousse){
    const [a,b,c]=face.tri,n=face.n,centre=mul(add(add(a,b),c),1/3);
    const u=unit(sub(b,a)),v=cross(n,u),p=[],f=[];
    const phase=r()*TAU,nombre=mousse?7:5;
    for(let i=0;i<nombre;i++){
      const t=phase+TAU*i/nombre,dir=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      let rad=mousse?.086:.061;
      for(const [q,z] of [[a,b],[b,c],[c,a]]){
        const e=sub(z,q),lim=-dot(cross(e,dir),n);
        if(lim>1e-10)rad=Math.min(rad,dot(cross(e,sub(centre,q)),n)/lim);
      }
      p.push(add(add(centre,mul(n,-.0005)),mul(dir,rad*(.40+.48*r()))));
    }
    p.push(add(centre,mul(n,mousse?.005+.005*r():.0012+.0015*r())),add(centre,mul(n,-.002)));
    for(let i=0;i<nombre;i++){let j=(i+1)%nombre;f.push([nombre,i,j],[nombre+1,j,i]);}
    mesh(piece,p,f);
  }
  // Une feuille étroite de graminée, à nervure saillante et pointe courbée.
  function brin(piece,a,angle,signe,h,l,r){
    const d=[Math.cos(angle),0,Math.sin(angle)],u=[-d[2],0,d[0]],v=[0,.0012,0];
    const b=add(a,add(mul(d,l*.35),[0,h*.64,signe*.012])),tip=add(a,add(mul(d,l),[0,h,signe*.034]));
    const w=.006+.006*r(),p=[add(a,mul(u,w)),add(a,mul(u,-w)),add(a,v),add(b,mul(u,w*.58)),add(b,mul(u,-w*.58)),add(b,v),tip];
    // Le premier anneau a une section non nulle ; orienter selon le volume.
    let f=[[0,2,1],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5],[3,4,6],[4,5,6],[5,3,6]];
    const vol=f.reduce((s,t)=>s+dot(sub(p[t[0]],a),cross(sub(p[t[1]],a),sub(p[t[2]],a))),0);
    if(vol<0)f=f.map(t=>[t[0],t[2],t[1]]);
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[.35,1.3],pas:4,souplesse:0,rayon:2.08,raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=Object.hasOwn(SAISONS,o.saison)?SAISONS[o.saison]:SAISONS.automne;
      const pieces=[],par=Object.create(null),tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const piece=nom=>{
        if(!par[nom]){const [mat,col]=PALETTE[nom];const couleur=(nom==='herbe0'?saison[0]:nom==='herbe1'?saison[1]:col).slice();par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(par[nom]);}
        return par[nom];
      };
      noyau(piece('joint'));
      const joints=[],hauteurs=[0,.205,.405,.599,.758,.867],nombres=[9,8,9,8,10];
      for(let row=0;row<5;row++){
        const cap=row===4,n=nombres[row],r=tirage(1,row),x=[-2];
        for(let i=1;i<n;i++)x.push(-2+4*i/n+(r()-.5)*.24+(row%2?.055:-.055));x.push(2);
        const y=hauteurs[row],Y=hauteurs[row+1];
        if(row<4){for(let j=0;j<3;j++){const i=1+Math.floor((j+.5)*(n-1)/3);joints.push([x[i],Y-.016,(row+j)%2?1:-1]);}}
        else{joints.push([x[2],y+.015,1],[x[7],y+.015,-1]);}
        const step=loin?2:1;
        for(let i=0;i<n;i+=step){
          const R=tirage(2,row*20+i),j=Math.min(i+step,n),l=i===0?-2:x[i]+.004+R()*.006,u=j===n?2:x[j]-.004-R()*.006;
          const low=y+(row===0?0:.002+R()*.009),high=Y-.002-R()*(cap?.025:.014);
          const depth=cap?.293+R()*.017:.271+R()*.023;
          const nom=cap&&i%3!==2?'chaperon':'roche'+Math.floor(R()*5);
          const faces=bloc(piece(nom),l,u,low,high,depth,R,loin,cap);
          if(loin)continue;
          const candidates=faces.filter(f=>Math.abs(f.n[2])>.64||cap&&f.n[1]>.6);
          for(let k=0;k<3;k++){
            let ix=Math.floor(R()*candidates.length);
            if(k===2){const z=candidates[ix].tri;const yM=(z[0][1]+z[1][1]+z[2][1])/3;
              const j=candidates.findIndex(q=>(q.tri[0][1]+q.tri[1][1]+q.tri[2][1])/3<yM-.025);if(j>=0)ix=j;}
            const f=candidates.splice(ix,1)[0];
            croute(piece(k===2?'mousse'+(i+row)%2:'lichen'+(i+k)%2),f,R,k===2);
          }
        }
      }
      joints.forEach(([x,y,s],i)=>{
        if(loin&&![0,3,4,7,8,11,12].includes(i))return;
        const r=tirage(3,i),a=[x,y+onde(x,y),s*(.248-.015*y)],h=(.125+.10*r())*saison[2];
        for(let k=0;k<(loin?3:6);k++){
          const t=s*1.57+(r()-.5)*2.1,base=add(a,[(r()-.5)*.028,(r()-.5)*.007,0]);
          brin(piece(k%3===0?'herbe1':'herbe0'),base,t,s,h*(.65+.35*r()),.092+.085*r(),r);
        }
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
