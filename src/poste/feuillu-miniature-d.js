(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='feuillu-miniature-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 607;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Coeur à l'ombre, feuilles intermédiaires, pointes éclaircies, poussière sèche.
  const saisons={
    automne:[[.022,.031,.007],[.061,.070,.013],[.150,.096,.016],[.34,.213,.033],[.48,.285,.052],[.17,.102,.039]],
    printemps:[[.025,.046,.012],[.057,.095,.023],[.105,.161,.035],[.19,.25,.057],[.29,.34,.087],[.19,.15,.075]],
    ete:[[.018,.034,.008],[.033,.061,.012],[.068,.105,.018],[.109,.15,.024],[.162,.19,.035],[.12,.106,.039]],
    hiver:[[.055,.043,.018],[.085,.057,.024],[.13,.081,.027],[.19,.105,.035],[.22,.13,.048],[.14,.097,.045]]
  };
  // Chaque bouquet est un petit volume fermé. Normales pondérées par angle,
  // indépendantes entre bouquets, sans lissage à travers une intersection.
  function mesh(piece,p,f,tronc=false){
    const centre=mul(p.reduce(add,[0,0,0]),1/p.length), acc=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{
      let [i,j,k]=t, n=cross(sub(p[j],p[i]),sub(p[k],p[i]));
      if(tronc||dot(n,sub(p[i],centre))<0){[j,k]=[k,j];n=mul(n,-1);}
      n=unit(n);const ids=[i,j,k];
      for(let m=0;m<3;m++){
        const a=ids[m], u=sub(p[ids[(m+1)%3]],p[a]), v=sub(p[ids[(m+2)%3]],p[a]);
        acc[a]=add(acc[a],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
      return {ids,n};
    });
    const normals=acc.map(unit);
    for(const {ids,n} of faces)piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(normals[i],n)>1e-8?normals[i]:n)]);
  }
  // Ellipsoïde lobé : anneaux aux latitudes régulières, pôles décentrés,
  // variation contenue pour préserver la topologie même à très bas LOD.
  function bouquet(piece,c,ray,n,m,az,r,ir=.13,penche=0){
    const p=[], f=[], cs=Math.cos(az), sn=Math.sin(az);
    const cp=Math.cos(penche),sp=Math.sin(penche);
    function pos(x,y,z){const xx=x*cp+y*sp;return add(c,[xx*cs-z*sn,y*cp-x*sp,xx*sn+z*cs]);}
    p.push(pos(ray[0]*(.26*r()-.13),-ray[1],ray[2]*(r()-.5)*.24),pos(ray[0]*(r()-.5)*.30,ray[1],ray[2]*(r()-.5)*.30));
    const phases=Array.from({length:n},()=>1+ir*(2*r()-1));
    for(let k=1;k<=m;k++){
      const a=-Math.PI/2+k*Math.PI/(m+1), h=Math.cos(a), y=Math.sin(a);
      for(let j=0;j<n;j++){
        const t=TAU*j/n, s=phases[j]*(1+ir*.45*(2*r()-1));
        p.push(pos(ray[0]*h*Math.cos(t)*s,ray[1]*(y+.095*(r()-.5)),ray[2]*h*Math.sin(t)*s));
      }
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n;f.push([0,2+j,2+k],[1,2+(m-1)*n+k,2+(m-1)*n+j]);
      for(let l=0;l<m-1;l++){const a=2+l*n+j,b=2+l*n+k;f.push([a,b,b+n],[a,b+n,a+n]);}
    }
    mesh(piece,p,f);
  }
  // Bois à section irrégulière, fuseau effilé et capuchons triangulés.
  function branche(piece,a,b,ra,rb,n,r){
    const w=unit(sub(b,a)), u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u);
    const p=[],f=[],phase=r()*TAU;
    const rad=Array.from({length:n},()=>.89+.22*r());
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){
      const t=phase+j*TAU/n;
      p.push(add(k?b:a,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),rad[j]*(k?rb:ra))));
    }
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[n,n+j,n+j+1]);
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,k,k+n],[j,k+n,j+n]);}
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[1.2,8],pas:.68,souplesse:.20,rayon:.43,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(saisons,o.saison)?o.saison:'automne';
      const hiver=saison==='hiver', pal=saisons[saison], pieces=[], index=Object.create(null);
      const tir=(fam,i)=>rng(s^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const piece=(nom,mat,couleur)=>index[nom]||(pieces.push(index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM}),index[nom]);
      const bois=piece('tronc',26,[.050,.036,.026]), sec=()=>piece('bois-sec',26,[.078,.056,.038]);
      const feuille=i=>piece(['olive-profond','olive','or-ombre','or-patine','or-pointes','poussiere'][i],27,pal[i]);
      const r=tir(1,0), rot=r()*TAU, incl=.015+.018*r(), cx=Math.cos(rot), cz=Math.sin(rot);
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const orient=p=>[p[0]*cx-p[2]*cz+incl*p[1]+vent*.025*p[1]*p[1],p[1],p[0]*cz+p[2]*cx];
      const centres=[[-.122,.59,-.045],[.118,.665,.045],[-.045,.80,.015]].map((p,i)=>orient([p[0]+(r()-.5)*.035,p[1]+(i===2?0:(r()-.5)*.04),p[2]+(r()-.5)*.045]));
      const axes=[[.158,.158,.136],[.146,.153,.134],[.125,.153,.128]];
      // Tronc : pied vertical pour un ancrage rigoureusement à zéro.
      const p0=[0,0,0], p1=orient([0,.31,0]), p2=orient([-.012,.54,.008]), p3=orient([-.034,hiver?.97:.86,.012]);
      const tr=tir(2,0), rad=.026+.007*tr();
      // Une seule peau continue, avec une base évasée et des sections décalées.
      const nc=loin?4:6, path=loin?[p0,p2,p3]:[p0,[0,.09,0],p1,p2,p3];
      const rr=loin?[rad*1.22,rad*.48,.0045]:[rad*1.22,rad*.85,rad*.66,rad*.48,.0045];
      const tp=[],tf=[],phase=tr()*TAU, ec=Array.from({length:nc},()=>.89+.22*tr());
      path.forEach((v,k)=>{for(let j=0;j<nc;j++){const a=phase+j*TAU/nc;tp.push(add(v,[Math.cos(a)*rr[k]*ec[j],0,Math.sin(a)*rr[k]*ec[j]]));}});
      for(let j=1;j<nc-1;j++)tf.push([0,j+1,j],[(path.length-1)*nc,(path.length-1)*nc+j,(path.length-1)*nc+j+1]);
      for(let k=0;k<path.length-1;k++)for(let j=0;j<nc;j++){const a=k*nc+j,b=k*nc+(j+1)%nc;tf.push([a,b,b+nc],[a,b+nc,a+nc]);}
      // La peau du tronc est orientée par sa topologie, non par son centre global.
      mesh(bois,tp,tf,true);
      for(let i=0;i<3;i++){
        const q=tir(3,i), c=centres[i], depart=i===0?p1:p2;
        branche(bois,depart,c,.013-i*.002,.0035,3,q);
        if(!loin){
          for(let j=0;j<2;j++){
            const a=q()*TAU, d=[Math.cos(a)*.12,.065+q()*.055,Math.sin(a)*.12];
            branche(sec(),add(c,[0,-.055,0]),add(c,d),.005,.0019,3,q);
          }
        }
      }
      if(!loin)for(let i=0;i<3;i++){
        const q=tir(4,i), a=rot+i*TAU/3+.3*q(), d=.049+.018*q();
        branche(sec(),[0,.045,0],[d*Math.cos(a),.008,d*Math.sin(a)],.011,.003,3,q);
      }
      for(let i=0;i<3;i++){
        const c=centres[i], q=tir(5,i), a=rot+i*1.9, base=axes[i].map(v=>v*(.95+.1*q()));
        if(hiver){
          // Feuilles marcescentes rares, petits amas secs sur branches dénudées.
          const pos=add(c,[.035*Math.cos(a),.035,.035*Math.sin(a)]);
          bouquet(feuille(5),pos,[.047,.042,.034],loin?4:5,1,a,q,.15);
          continue;
        }
        bouquet(feuille(i===2||loin&&i===1?1:0),c,base.map(v=>v*(loin?1.04:.76)),loin?5:6,2,a,q,.18,.13*(q()-.5));
        if(loin&&i===2){
          const u=tir(7,i), t=a+1.6;
          bouquet(feuille(4),add(c,[.065*Math.cos(t),.105,.065*Math.sin(t)]),[.048,.042,.042],3,1,t,u,.18,.4);
        }
        const n=loin?2:9;
        for(let j=0;j<n;j++){
          const u=tir(6,i*11+j), az=a+j*2.39996323+.35*(u()-.5);
          const haut=loin?(j===0?.60:-.08):.88-1.70*(j+.5)/n+.10*(u()-.5);
          const d=[Math.cos(az)*Math.sqrt(1-haut*haut),haut,Math.sin(az)*Math.sqrt(1-haut*haut)];
          const pos=add(c,d.map((v,k)=>v*base[k]*(loin?.69:.79)));
          const taille=(loin?.095:.059+.027*u());
          const col=haut>.3?2+(j+i)%2:1+(j+i)%2;
          const rond=!loin&&j%3===0;
          bouquet(feuille(col),pos,[taille,taille*.88,taille*.82],loin?3:rond?4:6,rond?2:1,az,u,.21,(u()-.5)*.85);
          if(loin)continue;
          const count=j<4?2:1;
          for(let k=0;k<count;k++){
            const t=az+(k-.35)*1.3, h=.15+.75*(u()-.5);
            const bout=add(pos,[Math.cos(t)*taille*.68,taille*h,Math.sin(t)*taille*.68]);
            const f=.023+.023*u(), col2=(j===7&&i!==1)?5:(haut>.25&&(k+i+j)%3!==0?4:1+(j+k+i)%3);
            bouquet(feuille(col2),bout,[f,f*(.64+.28*u()),f*.72],4,1,t,u,.26,(u()-.5)*1.8);
          }
        }
      }
      // Calage à 1 m : y=0 reste fixe, la cime conserve sa forme relative.
      // Les normales subissent la transposée inverse de cette mise à l'échelle.
      let h=0;for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)h=Math.max(h,t[i][1]);
      const facteur=1/h, sommets=new Set(), normales=new Set();
      for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){
        const v=t[i], n=t[i+3];if(!sommets.has(v)){v[1]*=facteur;sommets.add(v);}
        if(!normales.has(n)){const u=unit([n[0],n[1]*h,n[2]]);n[0]=u[0];n[1]=u[1];n[2]=u[2];normales.add(n);}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
