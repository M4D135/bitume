(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Coupe longitudinale : route du côté -z, terre derrière +z.
  const NOM = 'talus-racines', TAU = 2 * Math.PI;
  const profil = [[0,0],[.19,.055],[.40,.11],[.62,.16],[.85,.22],[1.07,.28],[1.29,.34],[1.46,.39],[1.50,.49],[1.50,1.24],[0,1.24]];
  const couleurs = {
    argile:[7,[.125,.077,.041]], limon:[7,[.145,.092,.053]], humus:[7,[.075,.046,.026]],
    ocre:[7,[.17,.107,.059]], racine:[26,[.083,.047,.022]], radicelle:[26,[.148,.091,.044]],
    schiste:[23,[.12,.125,.116]], silex:[23,[.21,.198,.164]], graviers:[23,[.087,.076,.059]]
  };
  const saisons = {
    printemps:[[.067,.135,.026],[.115,.196,.041],[.043,.088,.020]],
    ete:[[.075,.116,.024],[.133,.158,.037],[.047,.079,.016]],
    automne:[[.105,.113,.029],[.205,.161,.044],[.060,.073,.021]],
    hiver:[[.080,.072,.036],[.145,.109,.047],[.040,.054,.024]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){
    if(typeof v==='number' && Number.isFinite(v)) return v>>>0;
    if(typeof v==='string'){let h=2166136261; for(let i=0;i<v.length;i++) h=Math.imul(h^v.charCodeAt(i),16777619); return h>>>0;}
    return 97;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Les indices décrivent des volumes orientés. Lissage angulaire ; aux plis
  // extrêmes une normale de face évite les reflets inversés.
  function mesh(p,f,emit,fix){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]], q=unit(cross(sub(b,a),sub(c,a)));fn.push(q);
      for(let j=0;j<3;j++){const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);n[i]=add(n[i],mul(q,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
    }
    const ns=n.map((v,i)=>fix?.(i)||unit(v));
    f.forEach((t,i)=>emit(i,[...t.map(j=>p[j]),...t.map(j=>dot(ns[j],fn[i])>1e-6?ns[j]:fn[i])]));
  }
  function convex(p,f,piece){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length);
    for(const t of f) if(dot(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])),sub(p[t[0]],c))<0) [t[1],t[2]]=[t[2],t[1]];
    mesh(p,f,(_,t)=>piece.tri.push(t));
  }
  // Tube effilé : repère transporté le long du trajet, caps fermés.
  function tube(piece,pts,rs,sides,phase){
    const p=[],f=[];let u;
    for(let i=0;i<pts.length;i++){
      const w=unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)]));
      u=u?unit(sub(u,mul(w,dot(u,w)))):unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[0,1,0]));
      const v=cross(w,u);
      for(let j=0;j<sides;j++){const a=phase+j*TAU/sides; p.push(add(pts[i],add(mul(u,rs[i]*Math.cos(a)),mul(v,rs[i]*Math.sin(a)))));}
    }
    for(let i=0;i<pts.length-1;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides,c=b+sides,d=a+sides;f.push([a,b,d],[b,c,d]);
    }
    const end=(pts.length-1)*sides;for(let j=1;j<sides-1;j++)f.push([0,j+1,j],[end,end+j,end+j+1]);
    mesh(p,f,(_,t)=>piece.tri.push(t));
  }
  function pierre(piece,c,rx,ry,rz,r,loin){
    const p=[add(c,[0,ry,0]),add(c,[0,-ry,0])],f=[],n=loin?4:6;
    for(let j=0;j<n;j++){const a=j*TAU/n, k=.70+.30*r();p.push(add(c,[rx*k*Math.cos(a),ry*(r()-.5)*.45,rz*k*Math.sin(a)]));}
    for(let j=0;j<n;j++)f.push([0,2+j,2+(j+1)%n],[1,2+(j+1)%n,2+j]);
    convex(p,f,piece);
  }
  function brin(piece,a,b,c,w,az,loin){
    let direction=[Math.cos(az),.35*Math.sin(az),0]; const p=[],f=[];
    function ring(q,t,r){
      const w=unit(t);let u=sub(direction,mul(w,dot(w,direction)));
      if(Math.hypot(...u)<.001)u=cross(w,[0,1,0]);
      u=unit(u);direction=u;const v=cross(w,u);
      for(let j=0;j<3;j++){const a=j*TAU/3;p.push(add(q,add(mul(u,r*Math.cos(a)),mul(v,r*.16*Math.sin(a)))));}
    }
    ring(a,[0,0,-1],w);
    if(loin){p.push(c);f.push([0,2,1],[0,1,3],[1,2,3],[2,0,3]);}
    else{ring(b,[0,0,-1],w*.66);p.push(c);f.push([0,2,1],[3,4,6],[4,5,6],[5,3,6]);for(let j=0;j<3;j++){const k=(j+1)%3;f.push([j,k,j+3],[k,k+3,j+3]);}}
    mesh(p,f,(_,t)=>piece.tri.push(t));
  }
  B.poste[NOM]={
    placement:{recul:[.35,1.4],pas:6,souplesse:.08,rayon:3.35,raccord:6},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(saisons,o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[], index=Object.create(null);
      const piece=k=>{if(!index[k]){const [mat,col]=couleurs[k]||[27,saisons[saison][Number(k.slice(-1))]];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:col.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];};
      const tirage=(fam,i)=>rng(s^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      // Toutes les graines et les deux LOD ont exactement la même section
      // aux extrémités, avec une bande de transition sans déplacement.
      const nx=loin?6:48, m=profil.length,p=[],f=[],teintes=[];
      for(let i=0;i<=nx;i++){
        const x=-3+6*i/nx, bord=clamp((3-Math.abs(x)-.19)/.55,0,1);
        for(let j=0;j<m;j++){
          const r=tirage(1,i*31+j),[y,z]=profil[j];
          const relief=j>0&&j<=8?bord*(.043*Math.sin(x*4.1+j*.82)+.032*Math.sin(x*11.7-j*.47)+.044*(r()-.5)):0;
          p.push([x,y+(j>0&&j<=8?bord*(.045*(r()-.5)+(j===8?.022*Math.sin(x*8.2):0)):j===9?bord*.015*Math.sin(x*8.2):0),z+relief]);
        }
      }
      const teint=(i,j,k)=>{if(j===8)return 'herbe2';if(j===7||j===9)return 'humus';const r=tirage(2,i*43+j*2+k)();const v=j+.85*Math.sin(i/nx*13+j*.3)+.35*r;return j===0?'limon':v>5.8?'humus':v>3.9?'limon':v<2.1?'ocre':'argile';};
      for(let i=0;i<nx;i++)for(let j=0;j<m;j++){
        const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;
        f.push([a,b,d],[b,c,d]);teintes.push(teint(i,j,0),teint(i,j,1));
      }
      // Section concave : éventail depuis un point intérieur, caps orientés.
      for(const i of [0,nx]){const c=p.length;p.push([i?3:-3,.73,.85]);for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m;f.push(i?[c,a,b]:[c,b,a]);teintes.push('argile');}}
      mesh(p,f,(i,t)=>piece(teintes[i]).tri.push(t),i=>{
        if(i>=m&&i<nx*m||i>=(nx+1)*m)return null;
        const j=i%m,a=profil[(j+m-1)%m],b=profil[j],c=profil[(j+1)%m];
        return unit(add(unit([0,b[1]-a[1],a[0]-b[0]]),unit([0,c[1]-b[1],b[0]-c[0]])));
      });
      // Face interpolée aux mêmes abscisses et hauteurs que le corps du talus.
      function front(x,y){const k=clamp((x+3)*nx/6,0,nx-1e-8),i=Math.floor(k),t=k-i;let j=0;while(j<7&&y>profil[j+1][0])j++;const a=mix(p[i*m+j],p[(i+1)*m+j],t),b=mix(p[i*m+j+1],p[(i+1)*m+j+1],t);return mix(a,b,clamp((y-a[1])/(b[1]-a[1]),0,1))[2];}
      // Racines principales : départ sous l'humus, courbes sinueuses et
      // bifurcations qui s'affinent en suivant la coupe, avec des arcs décollés.
      for(let ii=0;ii<(loin?4:13);ii++){
        const i=loin?ii*4:ii;
        const r=tirage(3,i),x=-2.64+(i+.35)*5.28/13+.12*(r()-.5),h=.48+.83*r(),a=.16+.62*r(),phase=r()*TAU;
        const count=loin?3:9,pts=[],rs=[],base=.024+.041*r();
        for(let k=0;k<count;k++){const t=k/(count-1),y=1.48-h*t,xx=clamp(x+a*Math.sin(phase+t*4.4)*t,-2.91,2.91);pts.push([xx,y,front(xx,y)+.045*(1-t)-.12*Math.sin(Math.PI*t)-.018]);rs.push(base*(1-.91*t));}
        tube(piece('racine'),pts,rs,loin?3:5,phase);
        if(!loin)for(let k=1;k<=3;k++){
          const pos=k*2-1,q=pts[pos], rr=tirage(4,i*5+k),d=(k%2?1:-1)*(.13+.31*rr()),dy=.12+.26*rr(), branch=[q];
          for(let j=1;j<4;j++){const t=j/3,xx=clamp(q[0]+d*t,-2.96,2.96),yy=Math.max(.035,q[1]-dy*t);branch.push([xx,yy,front(xx,yy)-.025-.075*Math.sin(t*Math.PI)]);}
          tube(piece('radicelle'),branch,[rs[pos]*.56,rs[pos]*.34,rs[pos]*.17,.0014],4,phase);
        }
      }
      for(let i=0;i<(loin?12:52);i++){
        const r=tirage(5,i),x=-2.84+5.68*r(),y=.065+1.30*Math.pow(r(),1.35),rx=.025+.105*Math.pow(r(),2),ry=rx*(.48+.38*r()),rz=rx*(.44+.40*r());
        pierre(piece(['schiste','silex','graviers'][i%3]),[x,Math.max(ry,y),front(x,y)-rz*.22],rx,ry,rz,r,loin);
      }
      // Herbe ancrée sur la lèvre, quelques pointes pendantes au-dessus de la terre.
      // Mottes argileuses cassées, enfoncées dans le profil, de la taille d'un pouce.
      if(!loin)for(let i=0;i<22;i++){
        const r=tirage(7,i),x=-2.88+5.76*r(),y=.065+1.35*r(),rx=.018+.035*r(),ry=.55*rx,rz=.75*rx;
        pierre(piece(i%2?'argile':'limon'),[x,y,front(x,y)-rz*.12],rx,ry,rz,r,false);
      }
      const n=loin?28:140;
      for(let i=0;i<n;i++){
        const r=tirage(6,i),x=-2.91+5.82*(i+.35*r())/n,z=.37+.29*Math.pow(r(),2),az=r()*TAU,dx=.11*(r()-.5)+vent*.025;
        const a=[x,1.48,z],b=[clamp(x+dx*.5,-2.97,2.97),1.52+.045*r(),z-.055*r()];
        const c=[clamp(x+dx,-2.97,2.97),z<.51?1.36+.24*r():1.55+.05*r(),Math.max(.15,z-.055-.18*r())];
        b[2]=(a[2]+c[2])*.5;
        brin(piece('herbe'+i%3),a,b,c,.014+.016*r(),az,loin);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
