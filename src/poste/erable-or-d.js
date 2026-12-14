(function(B){'use strict';B.poste=B.poste||{};
  const NOM='erable-or-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const hash=g=>{if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 542;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;};
  const rng=seed=>()=>{seed=(seed+0x6d2b79f5)>>>0;let t=Math.imul(seed^(seed>>>15),1|seed);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};
  const palette={printemps:[[.19,.28,.036],[.30,.40,.062],[.10,.17,.025],[.055,.10,.018],[.37,.40,.07]],
    ete:[[.062,.108,.018],[.115,.176,.025],[.038,.069,.010],[.022,.031,.007],[.145,.187,.034]],
    automne:[[.62,.36,.06],[.36,.196,.025],[.150,.096,.016],[.022,.031,.007],[.19,.073,.018]],
    hiver:[[.085,.052,.025],[.12,.074,.032],[.074,.042,.019],[.035,.035,.012],[.16,.085,.025]]};
  function frame(w){const u=unit(cross(Math.abs(w[1])>.94?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Tube fermé, repère transporté le long du bois, facettes de crevasses cohérentes.
  function tube(choisir,pts,rs,n,phase,rugos,cap){
    const rings=[],axes=[];let precedent;
    for(let k=0;k<pts.length;k++){
      const w=unit(sub(pts[Math.min(pts.length-1,k+1)],pts[Math.max(0,k-1)]));
      let u=precedent?unit(sub(precedent,mul(w,dot(precedent,w)))):frame(w)[0];
      if(!u.every(Number.isFinite))u=frame(w)[0];precedent=u;
      const v=cross(w,u),ring=[];axes.push(w);
      for(let j=0;j<n;j++){
        const a=phase+j*TAU/n, radial=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const creux=1+rugos*(.64*Math.sin(5*a+.19*k)+.36*Math.sin(9*a-.3*k));
        const p=add(pts[k],mul(radial,rs[k]*creux));if(p[1]<0)p[1]=0;
        ring.push(p);
      }rings.push(ring);
    }
    // Normales calculées à partir des faces latérales, sans mélanger les bouts plats.
    const sums=rings.map(r=>r.map(()=>[0,0,0])),faces=[];
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n;for(const ids of [[[k,j],[k,l],[k+1,l]],[[k,j],[k+1,l],[k+1,j]]]){
        const [a,b,c]=ids.map(([i,h])=>rings[i][h]);const f=cross(sub(b,a),sub(c,a));
        for(const [i,h] of ids)sums[i][h]=add(sums[i][h],unit(f));faces.push({ids,j,k,f});
      }
    }
    const smooth=sums.map(row=>row.map(unit));
    for(const {ids,j,k,f} of faces){const p=ids.map(([i,h])=>rings[i][h]),fn=unit(f);
      const ns=ids.map(([i,h])=>dot(smooth[i][h],fn)>.035?smooth[i][h]:fn);
      choisir(j,k).tri.push([...p,...ns]);}
    for(let j=0;j<n;j++){const l=(j+1)%n,top=pts.length-1;
      const a=mul(axes[0],-1),b=axes[top];
      choisir(j,0).tri.push([pts[0],rings[0][l],rings[0][j],a,a,a]);
      (cap||choisir(j,top-1)).tri.push([pts[top],rings[top][j],rings[top][l],b,b,b]);}
  }
  // Limbe palmé fermé très mince, cinq pointes et sinus irréguliers. Les
  // centres bombés donnent une nervure, les bords une légère torsion de dessiccation.
  function feuille(piece,p,dir,taille,roll,detail,r){
    const w=unit(dir),[u0,v0]=frame(w),u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(w,u);
    const contour=detail===2?[[0,0],[-.35,.10],[-.64,.42],[-.29,.40],[-.43,.79],[-.14,.63],[0,1],[.14,.64],[.43,.80],[.29,.40],[.63,.43],[.34,.10]]:detail===1?[[0,0],[-.65,.43],[-.22,.52],[0,1],[.22,.52],[.65,.43]]:[[0,0],[-.57,.43],[0,1],[.57,.43]];
    const pts=contour.map(([x,y],i)=>add(p,add(mul(w,y*taille),add(mul(u,x*taille*(.87+.22*r())),mul(v,taille*(.06*x*x+.06*(r()-.5)+(i%3===0?.025:0)))))));
    const centre=add(p,mul(w,taille*.44)),hauteur=taille*(detail?.045:.11),top=add(centre,mul(v,hauteur)),bas=add(centre,mul(v,-hauteur*.25));
    // Le contour est horaire dans (u,w), donc l'orientation vers +v est directe.
    for(const [c,sg] of [[top,1],[bas,-1]]){
      const normals=pts.map((p,i)=>{const q=pts[(i+sg+pts.length)%pts.length];return unit(cross(sub(p,c),sub(q,c)));});
      const centreN=unit(normals.reduce(add,[0,0,0]));
      for(let i=0;i<pts.length;i++){
        const j=(i+sg+pts.length)%pts.length,f=normals[i];
        const ni=unit(add(f,normals[(i-sg+pts.length)%pts.length])),nj=unit(add(f,normals[j]));
        const ok=n=>dot(n,f)>.04?n:f;
        piece.tri.push([c,pts[i],pts[j],ok(centreN),ok(ni),ok(nj)]);
      }
    }
  }
  function adoucir(p,rs){const pts=[p[0]],ray=[rs[0]];for(let i=1;i<p.length-1;i++){
    pts.push(mix(p[i-1],p[i],.77),add(mul(p[i],.80),mul(add(p[i-1],p[i+1]),.10)),mix(p[i],p[i+1],.23));
    ray.push(rs[i-1]*.23+rs[i]*.77,rs[i]*.8+.1*(rs[i-1]+rs[i+1]),rs[i]*.77+rs[i+1]*.23);}
    pts.push(p[p.length-1]);ray.push(rs[rs.length-1]);return [pts,ray];}
  function brindille(piece,a,b,rayon,az){const w=unit(sub(b,a)),[u,v]=frame(w),p=[];
    for(let i=0;i<3;i++){const t=az+i*TAU/3;p.push(add(a,add(mul(u,rayon*Math.cos(t)),mul(v,rayon*Math.sin(t)))));}
    for(const [x,y,z] of [[p[0],p[2],p[1]],[p[0],p[1],b],[p[1],p[2],b],[p[2],p[0],b]]){const n=unit(cross(sub(y,x),sub(z,x)));piece.tri.push([x,y,z,n,n,n]);}}
  const echant=(p,t)=>{const a=clamp(t,0,.999999)*(p.length-1),i=Math.floor(a);return mix(p[i],p[i+1],a-i);};
  function creer(options){
    const o=options&&typeof options==='object'?options:{},g=hash(o.graine),lod=o.niveau===2?2:o.niveau===1?1:0;
    const saison=Object.hasOwn(palette,o.saison)?o.saison:'automne',hiver=saison==='hiver';
    const r=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pieces=[],m={};const piece=(nom,mat,couleur)=>m[nom]||(m[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM},pieces.push(m[nom]),m[nom]);
    const bois=(i)=>piece('tronc-'+['ecorce','crevasses','relief'][i],26,[[.050,.036,.026],[.028,.020,.015],[.082,.060,.043]][i]);
    const branches=i=>piece('charpente-'+i,26,[[.054,.039,.027],[.083,.059,.038]][i]);
    const cicatrice=()=>piece('bois-nu',26,[.19,.132,.076]);
    const fol=i=>piece('feuilles-'+i,27,palette[saison][i]);
    const rep=r(1,0),az0=rep()*TAU,dx=Math.cos(az0),dz=Math.sin(az0),courbe=(.80+.35*rep());
    const tronc=[[0,0,0],[0,.58,0],[.035*dx,2.95,.035*dz],[.20*dx,4.6,.20*dz],[.48*dx,6.35,.48*dz],[courbe*dx,8.35,courbe*dz],[(courbe+.24)*dx,10.45,(courbe+.24)*dz],[(courbe+.10)*dx,12.12,(courbe+.10)*dz],[(courbe-.08)*dx,13.43,(courbe-.08)*dz]];
    const rayons=[.43,.33,.287,.245,.201,.15,.092,.049,.012];
    const ids=lod===2?[0,2,4,6,8]:lod===1?[0,1,2,4,6,8]:tronc.map((_,i)=>i);
    tube((j,k)=>bois(lod===0?((j+(k>3&&k%3===0?1:0))%7===2?1:(j+(k%4===0?1:0))%6===4?2:0):0),ids.map(i=>tronc[i]),ids.map(i=>rayons[i]),[14,8,5][lod],.15,.095);
    if(!lod)for(let i=0;i<5;i++){
      const t=r(2,i),a=az0+i*TAU/5+.32*t(),d=[Math.cos(a),0,Math.sin(a)],l=.6+.40*t();
      tube(()=>bois(i%3===1?1:0),[[0,.28,0],add(mul(d,.4),[0,.13,0]),add(mul(d,l),[0,.037,0])],[.17,.102,.018],6,a,.08);
    }
    // Huit départs étagés et une flèche, pas de verticille régulier. Chaque
    // branche se termine en rameaux divergents séparés par des fenêtres de ciel.
    const plans=[[3,0,3.8,7.55],[4,2.58,4.3,9.05],[4,4.73,3.75,9.55],[5,1.10,4.05,10.6],[5,3.57,4.0,11.35],[6,5.48,3.1,12.0],[6,2.08,3.05,12.6],[7,4.20,2.1,13.15],[7,.48,1.9,13.4]];
    
    plans.forEach(([depart,az,L,H],i)=>{
      const rr=r(3,i),a=az+az0+.32*(rr()-.5),d=[Math.cos(a),0,Math.sin(a)],s=[-d[2],0,d[0]],base=mix(tronc[depart],tronc[depart+1],.08+.22*rr());
      const len=L*(.87+.22*rr()),haut=H+.30*(rr()-.5),ond=.32*(rr()-.5),bend=.28*(rr()-.5);
      const path=[base,add(base,add(mul(d,len*.38),[0,(haut-base[1])*.13,0])),add(base,add(mul(d,len*.72),add(mul(s,ond),[0,(haut-base[1])*.57,0]))),add(base,add(mul(d,len),add(mul(s,bend),[0,haut-base[1],0])))];
      const rad=rayons[depart]*(.52+.13*rr());
      const k=lod===2?[0,2,3]:[0,1,2,3],radii=k.map(i=>rad*[1,.70,.38,.07][i]);
      const [courbeP,courbeR]=lod===0?adoucir(path,radii):[k.map(i=>path[i]),radii];
      tube((j)=>branches(!lod&&j%6===3?1:0),courbeP,courbeR,[8,5,3][lod],a,.07);
      const nsec=lod===2?2:5;
      for(let j=0;j<nsec;j++){
        const index=i*5+j,ss=r(4,index),t=.32+j*.145,ancre=echant(path,t),side=j%2===0?1:-1;
        let root=ancre;if(lod===0){let best=Infinity;for(let u=0;u<courbeP.length-1;u++){const p=courbeP[u],v=sub(courbeP[u+1],p),q=add(p,mul(v,clamp(dot(sub(ancre,p),v)/dot(v,v),0,1))),d2=dot(sub(q,ancre),sub(q,ancre));if(d2<best){best=d2;root=q;}}}
        const da=a+side*(.66+.78*ss()),dr=[Math.cos(da),0,Math.sin(da)],ls=(.95+1.00*ss())*(i>5?.68:1);
        const h=Math.min(13.71,root[1]+.65+.80*ss()),end=add(root,add(mul(dr,ls),[0,h-root[1],0]));
        const mid=add(mix(root,end,.55),add(mul(s,.13*(ss()-.5)),[0,-.13,0]));
        if(lod<2||j===0)tube(()=>branches(0),lod===2?[root,end]:[root,mid,end],lod===2?[rad*.24,.009]:[rad*.25,rad*.15,.006],[5,3,3][lod],da,.04);
        const sprays=lod===2?1:lod===1?2:3;
        for(let k=0;k<sprays;k++){
          const sid=index*3+k,sr=r(5,sid),origin=echant([root,mid,end],.52+k*.22),angle=da+(.9*(k-1)+.52*(sr()-.5));
          const outward=[Math.cos(angle),0,Math.sin(angle)],reach=.38+.38*sr(),tip=add(origin,add(mul(outward,reach),[0,.12+.23*sr(),0]));
          if(tip[1]>13.83)tip[1]=13.83;
          if(!lod)brindille(branches(0),origin,tip,.008,angle);
          if(lod===0&&sid%15===0&&(saison==='printemps'||saison==='ete')){
            const fruit=piece(saison==='ete'?'samares':'fleurs',27,saison==='ete'?[.18,.22,.038]:[.40,.43,.105]);
            for(let f=0;f<2;f++)feuille(fruit,tip,add(mul(outward,f?-.45:1),[0,-.6,0]),saison==='ete'?.075:.038,sr()*TAU,0,sr);
          }
          if(hiver){if(lod===0&&sid%6===0)feuille(fol(2),tip,add(outward,[0,.6,0]),.038,sr()*TAU,false,sr);continue;}
          const count=lod===2?1:lod===1?2:6;
          for(let l=0;l<count;l++){
            const lr=r(6,sid*7+l),f=(l+.8)/(count+.5),sg=l%2?1:-1,leafbase=mix(origin,tip,f);
            const z=angle+sg*(.50+1.08*lr()),dir=[Math.cos(z),-.52+1.25*lr(),Math.sin(z)];
            // Une feuille palmée, deux lobées et trois limbes recourbés par bouquet.
            // Les LOD distants conservent les ancrages plutôt qu’une boule.
            const detailed=lod===0?(l===0?2:l<3?1:0):0;
            const taille=lod===2?.68+.25*lr():lod===1?.41+.14*lr():.26+.12*lr();
            const choix=lr(),color=choix<.37?0:choix<.69?1:choix<.88?2:choix<.96?3:4;
            feuille(fol(color),leafbase,dir,Math.min(taille,Math.max(.09,14.05-leafbase[1])),lr()*TAU,detailed,lr);
          }
        }
        if(lod===0&&j===3&&i%3===0){const bout=add(mid,add(mul(s,.29*side),[0,.25,0]));tube(()=>branches(0),[mid,bout],[rad*.11,.008],5,da,.04,cicatrice());}
      }
    });
    // Flèche terminale : trois pousses fines, sommet à environ quatorze mètres.
    for(let j=0;j<(lod===2?1:3);j++){
      const q=r(7,j),a=az0+j*2.39,d=[Math.cos(a),0,Math.sin(a)],start=tronc[7],end=add(tronc[8],add(mul(d,.18+j*.20),[0,.30+.12*q(),0]));
      tube(()=>branches(0),[start,end],[.022,.003],[5,3,3][lod],a,0);
      if(!hiver)for(let k=0;k<(lod===2?1:lod===1?3:6);k++){const p=mix(start,end,.68+k*.05),b=a+k*2.4;feuille(fol(k%3),p,[Math.cos(b),.34,Math.sin(b)],lod===2?.38:.19+q()*.05,q()*TAU,lod===0?2:0,q);}
    }
    // Vent : cisaillement continu, identique sur les jonctions. Transformation
    // inverse-transposée des normales pour conserver le côté extérieur.
    const vent=o.vent,wx=typeof vent==='number'?vent:Array.isArray(vent)?vent[0]:vent&&vent.x,wz=Array.isArray(vent)?vent[1]:vent&&vent.z;
    const sx=Number.isFinite(wx)?clamp(wx,-1,1)*.34:0,sz=Number.isFinite(wz)?clamp(wz,-1,1)*.34:0;
    if(sx||sz){const points=new Map();for(const p of pieces)for(const tri of p.tri){for(let i=0;i<3;i++){
      const a=tri[i],y=a[1],f=(y/14)**3,k=3*y*y/2744,n=tri[i+3];if(!points.has(a))points.set(a,[a[0]+sx*f,y,a[2]+sz*f]);
      tri[i]=points.get(a);tri[i+3]=unit([n[0],n[1]-k*(sx*n[0]+sz*n[2]),n[2]]);
    }
      const f=unit(cross(sub(tri[1],tri[0]),sub(tri[2],tri[0])));
      for(let i=3;i<6;i++)if(dot(f,tri[i])<=.02)tri[i]=f;
    }}
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[2.8,7.5],pas:9.5,souplesse:.24,rayon:6.5,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
