(function(B){'use strict';B.poste=B.poste||{};
  // Disque sur axe z, centre à 140 mm du sol. Deux pistes séparées par des ailettes.
  const N='disque-etrier-e', T=2*Math.PI, C=.14;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const P=(r,a,z)=>[r*Math.cos(a),C+r*Math.sin(a),z];
  const Z=s=>[0,0,s];
  function tri(p,a,b,c,na,nb=na,nc=na){
    const n=cross(sub(b,a),sub(c,a));
    if(dot(n,na)+dot(n,nb)+dot(n,nc)<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb=na,nc=na,nd=na){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  const avecZ=(p,z)=>[p[0],p[1],z];
  function face(p,a,b,c,sign){tri(p,a,b,c,Z(sign));}
  // Le polygone XY est convexe, CCW ; chanfrein facultatif sur ses deux lèvres.
  function bloc(p,poly,z0,z1,biseau=0){
    const n=poly.length, centre=[poly.reduce((s,v)=>s+v[0],0)/n,poly.reduce((s,v)=>s+v[1],0)/n];
    const rings=biseau?[[z0,.91],[z0+biseau,1],[z1-biseau,1],[z1,.91]]:[[z0,1],[z1,1]];
    const pts=rings.map(([z,s])=>poly.map(v=>[centre[0]+(v[0]-centre[0])*s,centre[1]+(v[1]-centre[1])*s,z]));
    for(let i=1;i<n-1;i++){face(p,pts[0][0],pts[0][i],pts[0][i+1],-1);face(p,pts.at(-1)[0],pts.at(-1)[i],pts.at(-1)[i+1],1);}
    for(let k=0;k<pts.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=pts[k][i],b=pts[k][j],c=pts[k+1][j],d=pts[k+1][i];
      const normal=unit(cross(sub(b,a),sub(d,a)));
      if(!biseau){quad(p,a,b,c,d,normal);continue;}
      const bord=i=>{const e=sub(poly[(i+1)%n],poly[i]);return unit([e[1],-e[0],0]);};
      const lisse=i=>{const u=bord((i+n-1)%n),v=bord(i);return unit([u[0]+v[0],u[1]+v[1],2*normal[2]]);};
      quad(p,a,b,c,d,lisse(i),lisse(j),lisse(j),lisse(i));
    }
  }
  const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  function cyl(p,x,y,r,z0,z1,n,biseau=0){
    const pos=(i,z,r)=>([x+r*Math.cos(i*T/n),y+r*Math.sin(i*T/n),z]);
    const prof=biseau?(z0>0?[[z0,r],[z1-biseau,r],[z1,r*.82]]:[[z0,r*.82],[z0+biseau,r],[z1,r]]):[[z0,r],[z1,r]];
    for(let k=0;k<prof.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,[z,ra]=prof[k],[w,rb]=prof[k+1];
      const norm=i=>unit([(w-z)*Math.cos(i*T/n),(w-z)*Math.sin(i*T/n),ra-rb]);
      quad(p,pos(i,z,ra),pos(j,z,ra),pos(j,w,rb),pos(i,w,rb),norm(i),norm(j),norm(j),norm(i));
    }
    for(let i=1;i<n-1;i++)for(const [k,s] of [[0,-1],[prof.length-1,1]]){
      const [z,r]=prof[k];face(p,pos(0,z,r),pos(i,z,r),pos(i+1,z,r),s);
    }
  }
  // Profil annulaire fermé (r,z). Chaque changement de plan est un pli usiné.
  function anneau(p,profil,n){
    for(let k=0;k<profil.length;k++){
      const [r,z]=profil[k],[s,w]=profil[(k+1)%profil.length];
      for(let i=0;i<n;i++){
        const a=i*T/n,b=((i+1)%n)*T/n;
        const norm=t=>unit([(w-z)*Math.cos(t),(w-z)*Math.sin(t),r-s]);
        quad(p,P(r,a,z),P(r,b,z),P(s,b,w),P(s,a,w),norm(a),norm(b),norm(b),norm(a));
      }
    }
  }
  // Cellules polaires à trou réel : la paroi de perçage relie les deux faces.
  // Les rainures sont des poches borgnes, inclinées et enfoncées de 0,7 mm.
  function piste(p,usinage,n,detail,z0,z1,phase,grooves){
    const inner=.077,outer=.14,half=detail?2:1,step=T/n;
    for(let i=0;i<n;i++){
      const a=i*step,b=(i+1)*step,m=(a+b)/2;
      const angles=detail?[a,m,b]:[a,b];
      const base=[...angles.map(t=>P(outer,t,0)),...angles.slice().reverse().map(t=>P(inner,t,0))];
      const hole=detail?i%3===0:i%6===0;
      const groove=detail&&grooves&&i%4===2&&!hole;
      const mid=P(.111,m+phase,0), ring=base.map((v,j)=>{
        const t=m+(detail?-T/6:-T/8)+j*T/base.length;
        return [mid[0]+.0048*Math.cos(t),mid[1]+.0048*Math.sin(t),0];
      });
      // Rainure elliptique mince orientée de manière tangentielle/radiale.
      const gmid=P(.108,m,0), gd=[Math.cos(m+.24),Math.sin(m+.24)], gt=[-gd[1],gd[0]];
      const gr=[[.017,-.00165],[.020,0],[.017,.00165],[-.017,.00165],[-.020,0],[-.017,-.00165]].map(([u,w])=>[gmid[0]+gd[0]*u+gt[0]*w,gmid[1]+gd[1]*u+gt[1]*w,0]);
      for(const [z,s] of [[z0,-1],[z1,1]]){
        const rim=base.map(v=>avecZ(v,z));
        const cut=hole?ring:groove?gr:null;
        if(!cut){for(let j=1;j<rim.length-1;j++)face(p,rim[0],rim[j],rim[j+1],s);continue;}
        const bord=cut.map(v=>avecZ(v,z));
        for(let j=0;j<rim.length;j++){
          const k=(j+1)%rim.length,a=rim[j],b=rim[k],c=bord[k],d=bord[j];
          const aire=(a,b,c)=>cross(sub(b,a),sub(c,a))[2];
          if(aire(a,b,c)>0&&aire(a,c,d)>0)quad(p,a,b,c,d,Z(s));
          else {face(p,a,b,d,s);face(p,b,c,d,s);}
        }
        if(!hole){
          const fond=avecZ(gmid,z-s*.0007);
          for(let j=0;j<bord.length;j++){
            const k=(j+1)%bord.length,norm=unit(cross(sub(bord[k],bord[j]),sub(fond,bord[j]))).map(v=>v*s);
            tri(usinage,bord[j],bord[k],fond,norm);
          }
        }
      }
      if(hole)for(let j=0;j<ring.length;j++){
        const k=(j+1)%ring.length,v=ring[j],w=ring[k];
        const norm=unit([mid[0]-(v[0]+w[0])/2,mid[1]-(v[1]+w[1])/2,0]);
        quad(usinage,avecZ(v,z0),avecZ(w,z0),avecZ(w,z1),avecZ(v,z1),norm);
      }
      for(let j=0;j<half;j++)for(const [r,s] of [[outer,1],[inner,-1]]){
        const u=angles[j],v=angles[j+1],nu=[s*Math.cos(u),s*Math.sin(u),0],nv=[s*Math.cos(v),s*Math.sin(v),0];
        quad(p,P(r,u,z0),P(r,v,z0),P(r,v,z1),P(r,u,z1),nu,nv,nv,nu);
      }
    }
  }
  // Tuyau suivant une polyligne lissée dans le plan xy, repère à chaque section.
  function flexible(p,pts,r,n){
    const tang=pts.map((v,i)=>unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)])));
    const norm=(i,a)=>{const t=tang[i];return [-t[1]*Math.cos(a),t[0]*Math.cos(a),Math.sin(a)];};
    const pos=(i,a,rayon=r)=>pts[i].map((v,j)=>v+norm(i,a)[j]*rayon);
    for(let k=0;k<pts.length-1;k++)for(let i=0;i<n;i++){
      const a=i*T/n,b=((i+1)%n)*T/n;
      quad(p,pos(k,a),pos(k,b),pos(k+1,b),pos(k+1,a),norm(k,a),norm(k,b),norm(k+1,b),norm(k+1,a));
    }
    for(let i=0;i<n;i++)for(const k of [0,pts.length-1])tri(p,pts[k],pos(k,i*T/n),pos(k,((i+1)%n)*T/n),tang[k].map(v=>v*(k?1:-1)));
    return {pos,norm};
  }
  function hash(x){if(typeof x==='number'&&Number.isFinite(x))return x>>>0;if(typeof x!=='string')return 46;let h=2166136261;for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);return h>>>0;}
  B.poste[N]={placement:{recul:[0,0],pas:.36,souplesse:0,rayon:.17,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,seed=hash(o.graine);
    const phase=((seed%997)/996-.5)*.012, pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+N+'-'+nom,tri:[],mat,couleur,groupe:N};pieces.push(p);return p;};
    const disque=piece('pistes-percees',1.125,[.37,.38,.39]);
    const usinage=piece('usinage-creux',1.125,[.105,.112,.12]);
    if(loin)piste(disque,usinage,12,false,-.012,.012,phase,false);
    else {piste(disque,usinage,24,true,-.012,-.005,phase,true);piste(disque,usinage,24,true,.005,.012,phase,true);}
    const centre=piece('bol-moyeu',1.125,[.16,.17,.18]);
    anneau(centre,loin?[[.034,-.012],[.078,-.012],[.078,.012],[.034,.026]]:[[.034,-.012],[.078,-.012],[.078,.012],[.058,.026],[.034,.026]],loin?8:16);
    if(!loin){
      const ailettes=piece('ailettes',7,[.075,.079,.082]);
      for(let i=0;i<8;i++){
        const a=i*T/8,poly=[P(.078,a-.04,0),P(.138,a+.08,0),P(.138,a+.12,0),P(.078,a+.005,0)];
        bloc(ailettes,poly,-.005,.005);
      }
    }else{
      // LOD : gorge périphérique évoquant l'entrefer, sans ailettes internes.
      const gorge=piece('entrefer-lointain',7,[.075,.079,.082]);
      const bord=(a,z)=>{const v=P(.14015,a,z);v[1]=Math.max(0,Math.min(.28,v[1]));return v;};
      for(let i=0;i<12;i++){const a=i*T/12,b=((i+1)%12)*T/12;quad(gorge,bord(a,-.004),bord(b,-.004),bord(b,.004),bord(a,.004),[Math.cos(a),Math.sin(a),0],[Math.cos(b),Math.sin(b),0],[Math.cos(b),Math.sin(b),0],[Math.cos(a),Math.sin(a),0]);}
    }
    const gold=piece('etrier-or',17,[.47,.29,.075]);
    const shape=loin?[[.102,.103],[.125,.091],[.157,.117],[.157,.163],[.125,.189],[.102,.177]]:[[.102,.103],[.125,.091],[.146,.100],[.154,.110],[.157,.125],[.157,.155],[.154,.170],[.146,.180],[.125,.189],[.102,.177]];
    bloc(gold,shape,-.038,-.015,loin?0:.003);bloc(gold,shape,.015,.038,loin?0:.003);
    bloc(gold,rect(.143,.121,.156,.159),-.016,.016);
    const pistons=piece('quatre-pistons',1.125,[.29,.21,.08]);
    for(const y of [.119,.161])for(const s of [-1,1])cyl(pistons,.125,y,.012, s<0?-.044:.038,s<0?-.038:.044,loin?4:8,loin?0:.002);
    if(!loin){
      const pads=piece('plaquettes',7,[.045,.038,.031]);
      for(const s of [-1,1])bloc(pads,rect(.102,.108,.13,.172),s<0?-.015:.0125,s<0?-.0125:.015);
      const boulons=piece('fixations',1.25,[.28,.27,.25]);
      for(let i=0;i<4;i++){const a=i*T/4;cyl(boulons,.052*Math.cos(a),C+.052*Math.sin(a),.004,.026,.031,5);}
    }
    const hose=piece('durite',7,[.115,.12,.125]);
    const path=loin?[[.137,.182,.026],[.113,.216,.026],[.073,.246,.026]]:[[.137,.182,.026],[.135,.199,.026],[.119,.218,.026],[.096,.234,.026],[.073,.246,.026]];
    const f=flexible(hose,path,.0035,loin?4:6);
    if(!loin){
      // Tresse métallique : deux familles de brins croisés, plaquées à la gaine.
      const braid=piece('tresse',1.125,[.39,.38,.35]);
      const mix=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t);
      const sample=(k,t,a)=>mix(f.pos(k,a,.00375),f.pos(k+1,a,.00375),t);
      const normale=(k,t,a)=>unit(mix(f.norm(k,a),f.norm(k+1,a),t));
      for(const sens of [-1,1])for(let q=0;q<2;q++)for(let k=0;k<path.length-1;k++)for(let j=0;j<2;j++){
        const t=j/2,u=(j+1)/2,a=q*T/2+sens*(2*k+j)*.96,b=a+sens*.96;
        const n=normale(k,t,a),m=normale(k,u,b);
        quad(braid,sample(k,t,a),sample(k,t,a+.24),sample(k,u,b+.24),sample(k,u,b),n,n,m,m);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
