(function(B){'use strict';B.poste=B.poste||{};
  // Bouleau de lisière : fût argenté, charpente ascendante et rameaux retombants.
  const NOM='bouleau-or-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const polar=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Maillage fermé orienté ; normales pondérées par angle, pli local si nécessaire.
  function mesh(piece,p,f){const n=p.map(()=>[0,0,0]), faces=[];
    for(const ids of f){const [a,b,c]=ids.map(i=>p[i]);const v=unit(cross(sub(b,a),sub(c,a)));faces.push(v);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]);n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}}
    const smooth=n.map(unit);f.forEach((ids,i)=>{const v=faces[i];piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(smooth[j],v)>1e-5?smooth[j]:v)]);});}
  function tube(piece,path,radii,sides,phase=0,vertical=false){const p=[],f=[];
    const tang=path.map((_,k)=>vertical?[0,1,0]:unit(sub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)])));
    const ref=[[1,0,0],[0,1,0],[0,0,1]].sort((a,b)=>Math.max(...tang.map(w=>Math.abs(dot(w,a))))-Math.max(...tang.map(w=>Math.abs(dot(w,b)))))[0];
    for(let k=0;k<path.length;k++){const w=tang[k];
      const u=unit(cross(w,ref)),v=cross(w,u);
      for(let j=0;j<sides;j++){const a=phase+TAU*j/sides;p.push(add(path[k],mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),radii[k])));}}
    for(let k=0;k<path.length-1;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides;f.push([a,b,b+sides],[a,b+sides,a+sides]);}
    const low=p.length,high=low+1,last=(path.length-1)*sides;p.push(path[0],path[path.length-1]);
    for(let j=0;j<sides;j++){const k=(j+1)%sides;f.push([low,k,j],[high,last+j,last+k]);}mesh(piece,p,f);return p;}
  // Petite coque : contour dans un plan, deux crêtes opposées, sans carte plate.
  function lentille(piece,contour,haut,bas){const p=[...contour,haut,bas],f=[],n=contour.length;
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n],[j,i,n+1]);}mesh(piece,p,f);}
  const saisons={printemps:[[.27,.39,.045],[.39,.51,.075],[.17,.27,.030],[.095,.17,.020]],ete:[[.075,.18,.018],[.15,.28,.028],[.045,.105,.012],[.022,.031,.007]],automne:[[.62,.36,.06],[.35,.20,.025],[.150,.096,.016],[.095,.115,.014]],hiver:[]};
  B.poste[NOM]={placement:{recul:[2.8,12],pas:6.5,souplesse:.52,rayon:4.7,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
      const saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne',vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const tir=(fam,i)=>rng(g^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const pieces=[],map=Object.create(null),piece=(nom,mat,couleur)=>map[nom]||(map[nom]={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]},pieces.push(map[nom]),map[nom]);
      const tronc=piece('tronc-argent',26,[.56,.54,.46]),bois=piece('rameaux',26,[.085,.057,.039]),charp=piece('charpente',26,[.32,.30,.25]);
      const noir=piece('tronc-lenticelles',26,[.027,.023,.019]),gris=piece('tronc-cicatrices',26,[.16,.135,.105]);
      const r=tir(1,0),az=r()*TAU,phase=r()*TAU,osc=r()*TAU;
      const axe=y=>add(polar(az,.50*(y/13)**1.55,y),polar(az+1.57,.14*Math.sin(y*.56+osc)*Math.sin(y/13*Math.PI),0));
      const h=lod===0?[0,.22,.65,1.3,2.1,3,4,5,6,7,8,9,10,11,12,13]:lod===1?[0,.5,2,4,6,8,10,12,13]:[0,1,4,7,10,13];
      const rad=y=>.195*(1-y/13)**.87+.006+.065*Math.exp(-y*4);
      const ns=[12,8,5][lod],path=h.map(axe),rs=h.map(rad);
      const rings=tube(tronc,path,rs,ns,phase,true);
      // Coordonnées sur les facettes réelles du fût : marques en faible relief.
      function peau(y,a){let k=0;while(k<h.length-2&&h[k+1]<y)k++;const t=(y-h[k])/(h[k+1]-h[k]);
        let u=((a%ns)+ns)%ns,j=Math.floor(u);u-=j;const l=j===ns-1?0:j+1;
        return mix(mix(rings[k*ns+j],rings[k*ns+l],u),mix(rings[(k+1)*ns+j],rings[(k+1)*ns+l],u),t);}
      for(let i=0;i<[86,21,3][lod];i++){const rr=tir(2,i),y=.30+9.06*rr()**1.65,a=rr()*ns,large=(.22+.56*rr())*(lod===2?1.5:1),haut=(.006+.012*rr())*(i%9===0?7:1)*(lod===2?2:1);
        const c=peau(y,a),dir=unit([c[0]-axe(y)[0],0,c[2]-axe(y)[2]]);
        const contour=[peau(y,a-large),peau(y-haut*.65,a-large*.25),peau(y-haut,a+large*.65),peau(y+.15*haut,a+large),peau(y+haut,a+large*.35),peau(y+haut*.65,a-large*.48)];
        // Le repère circulaire du tube croît de +z vers +x ; vérifier le sens.
        if(dot(cross(sub(contour[1],contour[0]),sub(contour[2],contour[0])),dir)<0)contour.reverse();
        const base=contour.map(p=>add(p,mul(dir,.0035))),sommet=add(c,mul(dir,.005+(i%9===0?.01:0)));
        lentille(i%5===0?gris:noir,base,sommet,add(c,mul(dir,-.012)));}
      for(let i=0;i<[5,3,0][lod];i++){const a=az+i*TAU/5,rr=tir(3,i),p=[add(axe(.24),polar(a,.13,0)),polar(a,.32,.115),polar(a,.48+.15*rr(),.035)];tube(gris,p,[.09,.05,.018],lod?4:6,a);}
      function feuille(p,az,long,large,rr,detail){const incl=-.85+1.6*rr(),d=unit(polar(az,1,incl)),u=unit(cross([0,1,0],d)),n=cross(d,u),tour=(rr()-.5)*2.65;
        const v=add(mul(u,Math.cos(tour)),mul(n,Math.sin(tour))),up=cross(d,v);
        const pt=(t,w,b=0)=>add(p,add(mul(d,t*long),add(mul(v,w*large),mul(up,b*long))));
        let contour=lod===0&&detail?[pt(0,0),pt(.22,-.74),pt(.52,-1),pt(1,0,-.12),pt(.52,.92),pt(.23,.66)]:[pt(0,0),pt(.36,-1),pt(1,0,-.12),pt(.44,.92)];
        // contour suit d×v ; crête légère en V et pointe retombante.
        if(dot(cross(sub(contour[1],contour[0]),sub(contour[2],contour[0])),up)<0)contour.reverse();
        const c=pt(.42,0,.03),color=rr(),idx=color<.30?0:color<.65?1:color<.92?2:3;
        lentille(piece('feuilles-'+idx,27,saisons[saison][idx]),contour,add(c,mul(up,long*.07)),add(c,mul(up,-long*.035)));}
      // Douze étages hélicoïdaux irréguliers : lumière entre les bouquets.
      for(let i=0;i<12;i++){const rr=tir(4,i),y=4.20+i*.585,a=az+i*2.39996323+(rr()-.5)*.62;
        const largeur=(2.05+.77*rr())*Math.sin(Math.PI*(.15+.73*i/12))+.28;
        const p=axe(y),q=add(p,polar(a-.20,largeur*.37,.64+.48*rr())),t=add(p,polar(a+.14,largeur*.75,1.12+.55*rr())),tip=add(p,polar(a+.25,largeur,1.02+.46*rr()));
        const visible=lod!==2||i%2===0;
        if(visible)tube(i<6?charp:bois,lod!==2?[p,q,t,tip]:[p,q,tip],lod!==2?[.058*(1-i*.045),.039,.018,.006]:[.058*(1-i*.045),.035,.006],[6,4,3][lod],a);
        if(visible){const ir=tir(8,i),a2=a+(i%2?.83:-.91),p2=mix(q,t,.25),p3=add(p2,polar(a2,.40+.18*ir(),.24+.12*ir()));
          if(lod!==2)tube(bois,[p2,p3],[.008,.0018],3,a2);
          if(saison!=='hiver')for(let m=0;m<[5,2,0][lod];m++){const fr=tir(9,i*5+m),pos=mix(p2,p3,(m+.8)/[5,2,0][lod]),long=(.15+.09*fr())*[1,1.65,3.1][lod];
            feuille(pos,a2+m*2.39996323,long,long*.39,fr,false);}}
        for(let j=0;j<3;j++){const rr=tir(5,i*3+j),b=a+(j===0?-.92:j===1?.73:.15)+(rr()-.5)*.28;
          const debut=j===0?mix(p,q,.82):j===1?mix(q,lod===2?tip:t,lod===2?.35:.45):t;
          const len=.65+.65*rr(),mil=add(debut,polar(b,len*.65,.34+.34*rr())),fin=add(debut,polar(b,len,.38+.32*rr()));
          const actif=visible&&(lod===0||lod===1&&j!==0||lod===2&&j===1);
          if(actif)tube(bois,lod===2?[debut,fin]:[debut,mil,fin],lod===2?[.015,.0025]:[.019,.010,.0035],lod===0?4:3,b);
          for(let k=0;k<2;k++){const rr=tir(6,(i*3+j)*2+k),c=b+(k?-.6:.65)+(rr()-.5)*.55;
            const base=k?fin:lod===2?mix(debut,fin,.78):mix(mil,fin,.30+.19*rr()),len=.35+.33*rr(),chute=.54+.91*rr();
            const coude=add(base,polar(c,len*.67,-chute*.22)),bout=add(base,add(polar(c,len,-chute),[vent*.23,0,vent*.12]));
            if(!actif||(lod!==0&&k))continue;
            tube(bois,lod!==2?[base,coude,bout]:[base,bout],lod!==2?[.007,.004,.0014]:[.005,.0015],3,c);
            if(saison==='hiver')continue;
            const nb=[14,4,3][lod];for(let m=0;m<nb;m++){const lr=tir(7,((i*3+j)*2+k)*14+m),s=(m+.4)/nb;
              const u=Math.max(.02,Math.min(.98,s+(lr()-.5)*.11)),origine=lod===2?mix(base,bout,u):u<.4?mix(base,coude,u/.4):mix(coude,bout,(u-.4)/.6);
              const angle=c+m*2.39996323+(lr()-.5)*.85,ecart=(.008+.038*lr())*(lod===0?1:lod===1?2:4);
              const attache=add(origine,polar(angle,ecart,(lr()-.5)*.16));
              const longueur=(.155+.12*lr())*[1,1.65,3.1][lod];
              feuille(attache,angle,longueur,longueur*(.35+.11*lr()),lr,m%5===0);}
          }
        }
      }
      return pieces.filter(p=>p.tri.length);
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
