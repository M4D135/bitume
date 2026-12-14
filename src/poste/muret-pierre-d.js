(function(B){'use strict';B.poste=B.poste||{};
  const nom='muret-pierre-d';
  // Schiste et grès patinés : couleurs linéaires, sans mortier ni texture.
  const palette=[[.159,.148,.130],[.125,.119,.110],[.190,.174,.149],[.104,.103,.096],
    [.155,.132,.104],[.215,.201,.174],[.139,.145,.132],[.092,.081,.065]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), normals=[];
    for(const t of f){const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));normals.push(face);
      for(let j=0;j<3;j++){const a=sub(p[t[(j+1)%3]],p[t[j]]),b=sub(p[t[(j+2)%3]],p[t[j]]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));for(let k=0;k<3;k++)n[t[j]][k]+=face[k]*angle;}}
    const smooth=n.map(unit);
    // Une normale interpolée par sommet, rabattue vers la facette seulement
    // aux arêtes de clivage : évite le rendu de galets en plastique.
    f.forEach((t,i)=>{const a=normals[i];const ns=t.map(j=>{const b=smooth[j],w=dot(a,b)>.25?.63:.22;return unit(a.map((v,k)=>v*(1-w)+b[k]*w));});
      piece.tri.push([...t.map(j=>p[j]),...ns]);});
  }
  function pierre(piece,r,d,loin){
    const {x0,x1,y0,y1,z0,z1}=d, h=y1-y0,cx=(x0+x1)/2,cz=(z0+z1)/2;
    const rx=(x1-x0)/2,rz=(z1-z0)/2, edgeL=d.edgeL,edgeR=d.edgeR;
    const ca=.09+.39*r(),cb=.07+.30*r(),cc=.07+.40*r(),cd=.07+.30*r();
    const corners=loin?[[-1,-1],[1,-1],[1,1],[-1,1]]:[[-1+ca,-1],[1-cb,-1],[1,-1+cb],[1,1-cc],[1-cc,1],[-1+cd,1],[-1,1-cd],[-1,-1+ca]];
    const p=[],f=[],N=corners.length,levels=loin?[0,1]:!d.calage?[0,.12+.10*r(),.39+.20*r(),.74+.13*r(),1]:[0,.14+.08*r(),.73+.11*r(),1];
    const xTilt=.28*(r()-.5),zTilt=.28*(r()-.5), angle=d.angle||0;
    const wiggle=corners.map(()=>[.22*(r()-.5),.19*(r()-.5),.12*(r()-.5)]);
    levels.forEach((t,k)=>{const cap=k===0||k===levels.length-1;
      const sx=cap?(loin?.92:.74+.22*r()):k===1?1:.86+.14*r(),sz=cap?(loin?.88:.68+.26*r()):k===1?1:.84+.16*r();
      corners.forEach(([u,v],j)=>{let x=rx*(u*sx+wiggle[j][0]*(1-.6*Math.abs(u))+xTilt*(t-.5));
        let z=rz*(v*sz+wiggle[j][1]*(1-.6*Math.abs(v))+zTilt*(t-.5));
        if(edgeL&&u===-1)x=-rx;if(edgeR&&u===1)x=rx;
        x=Math.max(-rx,Math.min(rx,x));z=Math.max(-rz,Math.min(rz,z));
        const pente=u*((d.basPente||0)*(1-t)+(d.hautPente||0)*t);
        const yy=(cap?(t===0?y0:y1-h*(.012+.075*r())):y0+h*(t+wiggle[j][2]))+pente;
        p.push([cx+x*Math.cos(angle)-z*Math.sin(angle),yy,cz+x*Math.sin(angle)+z*Math.cos(angle)]);});});
    const top=(levels.length-1)*N;
    for(let k=0;k<levels.length-1;k++)for(let j=0;j<N;j++){
      const a=k*N+j,b=k*N+(j+1)%N,c=b+N,e=a+N;
      if((j+k)%2)f.push([a,e,b],[b,e,c]);else f.push([a,e,c],[a,c,b]);}
    if(loin){f.push([0,1,2],[0,2,3],[top,top+2,top+1],[top,top+3,top+2]);
      // Une arête supérieure atteint la cote nominale, même au LOD.
      p[top][1]=y1-(d.hautPente||0);
    }else{const bas=p.push([cx,y0,cz])-1,haut=p.push([cx+.10*rx*(r()-.5),y1,cz+.10*rz*(r()-.5)])-1;
      for(let j=0;j<N;j++){const k=(j+1)%N;f.push([bas,j,k],[haut,top+k,top+j]);}}
    mesh(piece,p,f);
  }
  B.poste[nom]={placement:{recul:[1.1,2.4],pas:3,souplesse:0,rayon:1.6,raccord:3},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1,pieces=[],cache=[];
    const piece=i=>cache[i]||(cache[i]={nom:'poste-'+nom+'-pierre-'+i,tri:[],mat:23,couleur:palette[i].slice(),groupe:nom},pieces.push(cache[i]),cache[i]);
    const tirage=(a,b)=>rng(g^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
    // Appareil irrégulier à cinq assises, joints décalés et fruit de 7 cm.
    const counts=[6,7,6,7,6],ys=[0,.205,.405,.585,.765,.9];
    const phase=tirage(11,0)()*6.28318530718;
    const lit=(row,x)=>ys[row]+(row===0||row===5?0:.036*Math.sin(x*3.1+row*.86+phase)+.014*Math.sin(x*7.2-row*1.6));
    for(let row=0;row<5;row++){
      const r=tirage(row,99),n=counts[row],bounds=[-1.5];
      for(let i=1;i<n;i++)bounds.push(-1.5+3*(i+.94*(r()-.5)+(row%2?.24:-.24))/n);bounds.push(1.5);
      for(let i=0;i<n;i++){
        const q=tirage(row,i),left=i===0,right=i===n-1;
        const x0=bounds[i]+(left?0:.002+.004*q()),x1=bounds[i+1]-(right?0:.002+.004*q());
        const cx=(x0+x1)/2;
        const y0=row===0?0:lit(row,cx)-.017+.012*q(),y1=row===4?(i===2?.9:.867+.029*q()):lit(row+1,cx)+.008+.025*(q()-.5);
        const basPente=row===0?0:(lit(row,x1)-lit(row,x0))*.5,hautPente=row===4?0:(lit(row+1,x1)-lit(row+1,x0))*.5;
        const half=.242-.015*row,shift=.050*(q()-.5),z0=-half+shift+.055*(q()-.5),z1=half+shift+.055*(q()-.5);
        const d={x0,x1,y0,y1,z0,z1,edgeL:left,edgeR:right,basPente,hautPente};
        const col=Math.floor(q()*7);pierre(piece(col),q,d,loin);
      }
    }
    // Deux pierres descellées, décalées vers l'accotement, posées au sol.
    for(let i=0;i<2;i++){
      const r=tirage(7,i),x=i?.78:-.69,z=i?.49:.38,w=.25+.10*r(),l=.20+.05*r();
      pierre(piece(i?2:4),r,{x0:x-w/2,x1:x+w/2,y0:0,y1:.095+.045*r(),z0:z-l/2,z1:z+l/2,angle:(i?-.47:.38)+.12*r()},loin);
    }
    // Calages minces, encastrés dans les lits : rien de collé en surface.
    if(!loin)for(let i=0;i<12;i++){
      const r=tirage(8,i),row=1+i%4,x=-1.24+2.48*(i+.3*r())/12,z=(i%2?1:-1)*(.220-.015*row);
      const w=.065+.067*r(),h=.018+.024*r();
      pierre(piece(i%3===0?5:7),r,{x0:x-w/2,x1:x+w/2,y0:lit(row,x)-.018,y1:lit(row,x)-.018+h,z0:z-.028,z1:z+.028,angle:.16*(r()-.5),calage:true},false);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
