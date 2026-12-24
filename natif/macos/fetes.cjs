/* BITUME natif. Les décors de fête des saisons (David, 28/11/2026) : l'hiver,
   sapins de Noël illuminés, bonhommes de neige et guirlandes d'ampoules ;
   l'été, guirlandes de fanions. Chaque saison a sa petite archive au format du
   décor, <circuit>-hiver.btd et <circuit>-ete.btd, avec ses propres formes.
   Rien ici n'entre dans PhysX : aucune pièce sur la chaussée ni dans les stands.

   node fetes.cjs <dossier Resources> [circuit]   sans refaire tout l'export. */
'use strict';
const assert=require('node:assert/strict');
const FANIONS=[[.85,.09,.06],[.95,.62,.05],[.06,.27,.72],[.06,.48,.16],[.93,.93,.90],[.93,.30,.03]];
const AMPOULES=[[1,.012,.006],[1,.34,.02],[.012,.72,.045],[.02,.12,1],[1,.02,.20],[1,.60,.22]];
const TRICOTS=[[.62,.045,.035],[.03,.22,.52],[.05,.33,.10],[.78,.38,.03],[.42,.05,.30]];
const NEIGE=[.93,.95,.98],BOIS=[.16,.095,.045],CHARBON=[.022,.022,.025];

function alea(graine){
  let e=graine>>>0||1;
  return ()=>{e=(e+0x6d2b79f5)>>>0;let t=e;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
}
// Formes absentes de FERRO : positions, puis triangles à normales franches.
function facettes(points,triangles){
  const s=[];
  for(const t of triangles){
    const [a,b,c]=t.map(i=>points[i]),u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
    for(const p of [a,b,c])s.push([...p,...n.map(x=>x/l)]);
  }
  return s;
}
const FORMES={
  // Pan isocèle, pointe en bas : deux faces écartées, aucune tranche.
  fanion:()=>facettes([[-.5,0,.5],[.5,0,.5],[0,-1,.5],[-.5,0,-.5],[.5,0,-.5],[0,-1,-.5]],[[0,2,1],[3,4,5]]),
  // Charbon : vingt faces lissées, au lieu des 288 triangles de la sphère.
  bille:()=>{
    const f=(1+Math.sqrt(5))/2,l=2*Math.hypot(1,f),p=[];
    for(const i of [-1,1])for(const j of [-f,f])p.push([0,i,j],[i,j,0],[j,0,i]);
    const s=[],cote=2.0001;
    for(let a=0;a<12;a++)for(let b=a+1;b<12;b++)for(let c=b+1;c<12;c++){
      const d=(i,j)=>Math.hypot(...p[i].map((x,k)=>x-p[j][k]));
      if(d(a,b)>cote||d(b,c)>cote||d(a,c)>cote)continue;
      const u=p[b].map((x,k)=>x-p[a][k]),v=p[c].map((x,k)=>x-p[a][k]);
      const dehors=(u[1]*v[2]-u[2]*v[1])*p[a][0]+(u[2]*v[0]-u[0]*v[2])*p[a][1]+(u[0]*v[1]-u[1]*v[0])*p[a][2]>0;
      for(const i of dehors?[a,b,c]:[a,c,b])s.push([...p[i].map(x=>x/l),...p[i].map(x=>2*x/l)]);
    }
    return s;
  },
  carotte:()=>{
    const p=[[0,0,1]],t=[];
    for(let i=0;i<8;i++)p.push([.5*Math.cos(i*Math.PI/4),.5*Math.sin(i*Math.PI/4),0]);
    for(let i=0;i<8;i++)t.push([1+i,1+(i+1)%8,0]);
    return facettes(p,t);
  },
  etoile:()=>{
    const p=[[0,0,.5],[0,0,-.5]],t=[];
    for(let i=0;i<10;i++){const r=i%2?.21:.5,a=Math.PI/2+i*Math.PI/5;p.push([r*Math.cos(a),r*Math.sin(a),0]);}
    for(let i=0;i<10;i++){const a=2+i,b=2+(i+1)%10;t.push([a,b,0],[b,a,1]);}
    return facettes(p,t);
  }
};

module.exports=({B,Archive,R,terrainDessine})=>{
  function forme(archive,nom){
    archive.formes??=new Map();
    if(archive.formes.has(nom))return archive.formes.get(nom);
    let sommets;
    if(FORMES[nom])sommets=FORMES[nom]();
    else{
      const plage=R.ranges[nom];assert(plage&&plage.count>0,'Forme absente '+nom);
      sommets=Array.from({length:plage.count},(_,i)=>{const k=R.indices[plage.offset/4+i];return [...R.vertices.subarray(k*6,k*6+6)];});
    }
    const ref=new Map(),uniques=[],indices=sommets.map(s=>{
      const cle=s.join();
      if(!ref.has(cle)){ref.set(cle,uniques.length);uniques.push(s);}
      return ref.get(cle);
    });
    const g={rayon:Math.max(...uniques.map(s=>Math.hypot(s[0],s[1],s[2]))),plage:archive.ajouter(uniques.length,indices,i=>[...uniques[i],0])};
    archive.formes.set(nom,g);
    return g;
  }
  // Un lot par forme et par scène : une scène hors du champ ne coûte rien.
  function scene(archive,objets){
    const parForme=new Map();
    for(const o of objets){if(!parForme.has(o.shape))parForme.set(o.shape,[]);parForme.get(o.shape).push(o);}
    for(const [nom,liste] of parForme){
      const g=forme(archive,nom),centre=[0,1,2].map(j=>liste.reduce((t,o)=>t+o.p[j],0)/liste.length);
      const rayon=Math.max(...liste.map(o=>Math.hypot(...o.p.map((x,j)=>x-centre[j]))+g.rayon*Math.max(...o.s)));
      archive.lots.push([...centre,rayon,...g.plage,archive.poses.length,liste.length,4]);
      archive.poses.push(...liste);
    }
  }
  function cylindre(a,b,d,mat,color){
    const v=b.map((x,i)=>x-a[i]),l=Math.hypot(...v);
    return {shape:'cylinder',p:a.map((x,i)=>(x+b[i])/2),s:[d,l,d],r:[Math.acos(Math.max(-1,Math.min(1,v[1]/l))),Math.atan2(v[0],v[2]),0],mat,color};
  }
  // Bonhomme tourné vers la piste (fx,fz unitaires), haut de 1,95 m à l'échelle 1.
  function bonhomme(r,x,y,z,fx,fz,e){
    const tricot=TRICOTS[Math.floor(r()*TRICOTS.length)],haut=r()<.45,o=[];
    const q=(avant,h,cote=0)=>[x+e*(fx*avant-fz*cote),y+e*h,z+e*(fz*avant+fx*cote)];
    const boule=(h,d,ecrase=.94)=>o.push({shape:'sphere',p:q(0,h),s:[e*d,e*d*ecrase,e*d],mat:3,color:NEIGE});
    boule(.44,1.06);boule(1.10,.76);boule(1.62,.54);
    o.push({shape:'carotte',p:q(.24,1.64),s:[e*.085,e*.085,e*.34],r:[-.10,Math.atan2(fx,fz),0],mat:16,color:[.95,.24,.012]});
    for(const c of [-1,1]){
      o.push({shape:'bille',p:q(.235,1.74,c*.105),s:[e*.068,e*.075,e*.05],mat:7,color:CHARBON});
      o.push(cylindre(q(.02,1.16,c*.32),q(.16,1.50,c*.86),e*.042,14,BOIS));
      o.push(cylindre(q(.12,1.40,c*.70),q(.22,1.64,c*.74),e*.030,14,BOIS));
    }
    for(let i=-2;i<=2;i++)o.push({shape:'bille',p:q(.245-.018*Math.abs(i),1.535+.012*i*i,i*.052),s:[e*.036,e*.036,e*.036],mat:7,color:CHARBON});
    for(const [h,a] of [[1.30,.335],[1.12,.372],[.94,.345]])o.push({shape:'bille',p:q(a,h),s:[e*.075,e*.075,e*.05],mat:7,color:CHARBON});
    o.push({shape:'ring',p:q(0,1.385),s:[e*.60,e*1.15,e*.60],mat:16,color:tricot});
    o.push(cylindre(q(.27,1.40,.13),q(.41,1.02,.19),e*.115,16,tricot));
    if(haut){
      o.push({shape:'cylinder',p:q(-.02,1.865),s:[e*.62,e*.035,e*.62],mat:7,color:CHARBON});
      o.push({shape:'cylinder',p:q(-.02,2.03),s:[e*.40,e*.32,e*.40],mat:7,color:CHARBON});
      o.push({shape:'cylinder',p:q(-.02,1.915),s:[e*.412,e*.07,e*.412],mat:16,color:tricot});
    }else{
      o.push({shape:'sphere',p:q(-.03,1.82),s:[e*.50,e*.40,e*.50],mat:16,color:tricot});
      o.push({shape:'ring',p:q(-.03,1.795),s:[e*.60,e*.95,e*.60],mat:3,color:[.90,.90,.88]});
      o.push({shape:'sphere',p:q(-.03,2.06),s:[e*.15,e*.15,e*.15],mat:3,color:[.90,.90,.88]});
    }
    return o;
  }
  // Demi-largeur du feuillage d'un épicéa par seizième de hauteur, en parts de
  // sa largeur : silhouettes de Realisateur.hpp, lissées de bas en haut.
  const PROFIL=[0,0,.30,.31,.30,.275,.26,.23,.21,.185,.155,.135,.105,.075,.045,.01];
  const demi=v=>{const u=Math.max(0,Math.min(14.999,16*v-.5)),i=Math.floor(u);return PROFIL[i]+(PROFIL[i+1]-PROFIL[i])*(u-i);};
  // Ampoules en spirale autour d'un épicéa natif et étoile à la cime.
  function guirlandes(r,x,y,z,h,l,fx,fz){
    const o=[],tours=5.2,n=Math.round(30+7*h),sens=r()<.5?-1:1,depart=6.283*r();
    let teinte=Math.floor(6*r());
    for(let i=0;i<n;i++){
      // Écart constant le long de la spirale : plus serrée vers la cime.
      const u=1-Math.sqrt(1-(i+.5)/n*.985),v=.17+.76*u,a=depart+sens*6.283*tours*u,d=l*demi(v)*(.93+.10*r())+.03;
      const t=.105+.03*r();
      o.push({shape:'octa',p:[x+d*Math.cos(a),y+h*v-.04*h*Math.abs(Math.sin(3*a)),z+d*Math.sin(a)],s:[t,t*1.25,t],mat:5,clignote:true,color:AMPOULES[teinte++%6]});
    }
    const e=.09*h+.12;
    o.push({shape:'etoile',p:[x+.05*fx,y+h*.985+.20*e,z+.05*fz],s:[e,e,.22*e],r:[0,Math.atan2(fx,fz),0],mat:5,emissive:1,color:[1,.60,.10]});
    return o;
  }
  // Câble tendu entre deux points, avec ses fanions ou ses ampoules.
  function cable(r,a,b,fleche,ete){
    const o=[],l=Math.hypot(...b.map((x,i)=>x-a[i])),n=Math.max(8,Math.round(l/2.4));
    const point=u=>a.map((x,i)=>x+(b[i]-x)*u-(i===1?4*fleche*u*(1-u):0));
    for(let i=0;i<n;i++)o.push(cylindre(point(i/n),point((i+1)/n),.034,7,[.05,.05,.055]));
    const pas=ete?.62:.80,m=Math.floor((l-1)/pas),cap=Math.atan2(-(b[2]-a[2]),b[0]-a[0]);
    let teinte=Math.floor(6*r());
    for(let i=0;i<=m;i++){
      const p=point((.5+i*pas+(l-1-m*pas)/2)/l);
      if(ete)o.push({shape:'fanion',p:[p[0],p[1]-.012,p[2]],s:[.46,.60,.018],r:[(r()-.5)*.5,cap,0],mat:16,color:FANIONS[teinte++%6]});
      else o.push({shape:'octa',p:[p[0],p[1]-.11,p[2]],s:[.15,.20,.15],mat:5,clignote:true,color:AMPOULES[teinte++%6]});
    }
    return o;
  }
  function terrain(c,decor){
    const proche=B.decor.indexAxe(c),dessine=terrainDessine(decor);
    const occupe=(x,z,rayon,y0,y1)=>decor.obstacles.some(o=>{
      if(o.ymax<y0||o.ymin>y1)return false;
      const prisme=o.type==='prism',dx=x-(prisme?o.p[0]:o.x),dz=z-(prisme?o.p[2]:o.z);
      if(o.type==='circle')return Math.hypot(dx,dz)<o.r+rayon;
      if(prisme)return Math.hypot(dx,dz)<Math.hypot(o.s[0],o.s[2])/2+rayon;
      const ca=Math.cos(o.angle||0),sa=Math.sin(o.angle||0);
      return Math.abs(dx*ca+dz*sa)<o.hx+rayon&&Math.abs(dz*ca-dx*sa)<o.hz+rayon;
    });
    // Sol sec et presque plat, à moins de 3 m de la hauteur de la chaussée. La
    // hauteur est celle des triangles affichés : rien ne flotte ni ne s'enfonce.
    const hauteur=(x,z)=>dessine(x,z)??decor.sol(x,z);
    const sol=(x,z,yPiste,pente=.55)=>{
      const y=hauteur(x,z),eau=decor.niveauEauA?decor.niveauEauA(x,z):decor.niveauEau;
      if(!Number.isFinite(y)||Number.isFinite(eau)&&y<eau+.8||Math.abs(y-yPiste)>3)return NaN;
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!(Math.abs(hauteur(x+dx,z+dz)-y)<pente))return NaN;
      return y;
    };
    const tour=s=>c.ouvert?s:((s%c.longueur)+c.longueur)%c.longueur;
    const permis=(s,d,marge)=>!B.circuit.dansCouvert(c,s,22)&&!(c.stands&&[0,c.longueur].some(t=>B.circuit.empriseStands(c,s+t,d,marge)))&&
      (!c.ouvert||s>8&&s<c.longueur-8);
    const bord=(s,cote)=>B.circuit.largeurA(c,s,cote);
    // Emplacement à « recul » mètres du bord, du côté donné, ou null.
    const place=(s,cote,recul,rayon,haut)=>{
      s=tour(s);
      const d=cote*(bord(s,cote)+recul);
      if(!permis(s,d,rayon+2))return null;
      const p=B.circuit.point(c,s,d),axe=B.circuit.point(c,s,0),q=proche(p[0],p[2],120,true);
      // Une autre branche du tracé ne doit pas passer plus près.
      if(!q||q.i<0||q.d<bord(s,cote)+Math.min(recul,4.8)-.4)return null;
      const y=sol(p[0],p[2],axe[1]);
      if(!Number.isFinite(y)||occupe(p[0],p[2],rayon,y+.1,y+haut))return null;
      // De face pour les voitures qui arrivent, trente mètres avant.
      const f=B.circuit.point(c,tour(s-30),0),l=Math.hypot(f[0]-p[0],f[2]-p[2]);
      return {x:p[0],y,z:p[2],fx:(f[0]-p[0])/l,fz:(f[2]-p[2])/l,s,d};
    };
    return {occupe,place,tour};
  }
  function construire(c,decor,saison){
    const ete=saison==='ete',T=terrain(c,decor),r=alea(Math.imul(c.graine||1,7919)+(ete?4271:9161));
    const archive=new Archive(),sapins=[],reserves=[],compte={sapins:0,bonhommes:0,traversees:0,guirlandes:0};
    const neige=B.saisons.profil('hiver',c.theme).neige;
    const reserver=(x,z,rayon)=>reserves.push({debut:x,fin:z,mur:rayon,type:'ouvert'});
    // Trouée dans le sous-bois natif, vers la chaussée et vers les voitures qui
    // arrivent : la scène se découvre une cinquantaine de mètres à l'avance.
    const degager=(m,rayon)=>{
      reserver(m.x,m.z,rayon);
      const p=B.circuit.point(c,T.tour(m.s-52),0),l=Math.hypot(p[0]-m.x,p[2]-m.z);
      for(let u=3.5;u<24;u+=4)reserver(m.x+(p[0]-m.x)*u/l,m.z+(p[2]-m.z)*u/l,2.6);
      reserver(m.x+m.fx*3.5,m.z+m.fz*3.5,3);
    };
    // Abords du départ, plus courts sur les petits tracés.
    const enceinte=c.ouvert?[30,190]:[-Math.min(150,.05*c.longueur),Math.min(300,.11*c.longueur)];
    // Guirlandes au-dessus de la piste, de mât à mât, sept mètres au plus bas.
    const traversee=s=>{
      for(const decalage of [0,9,-9,18,-18]){
        const cotes=[-1,1].map(cote=>{
          for(const recul of [4.4,5.4,6.6,8.2,10,12.5])
            {const m=T.place(s+decalage,cote,recul,.5,7);if(m)return m;}
          return null;
        });
        if(cotes.some(m=>!m))continue;
        const y=B.circuit.point(c,T.tour(s+decalage),0)[1],[a,b]=cotes.map(m=>[m.x,Math.max(y,m.y)+8.3,m.z]);
        const l=Math.hypot(a[0]-b[0],a[2]-b[2]),fleche=Math.min(1.25,.036*l);
        let libre=true;
        for(let k=1;k<12&&libre;k++){
          const u=k/12,h=a[1]+(b[1]-a[1])*u-4*fleche*u*(1-u);
          libre=!T.occupe(a[0]+(b[0]-a[0])*u,a[2]+(b[2]-a[2])*u,.5,h-.9,h+.4);
        }
        if(!libre)continue;
        const mats=cotes.flatMap((m,i)=>{
          const haut=[a,b][i];
          return [cylindre([m.x,m.y-.4,m.z],[m.x,haut[1]+.25,m.z],.17,ete?16:7,ete?[.88,.88,.85]:[.03,.16,.07]),
            {shape:'sphere',p:[m.x,haut[1]+.36,m.z],s:[.30,.30,.30],mat:16,color:ete?[.93,.55,.05]:[.75,.42,.06]}];
        });
        scene(archive,[...mats,...cable(r,a,b,fleche,ete)]);
        for(const m of cotes)degager(m,4.2);
        compte.traversees++;
        return true;
      }
      return false;
    };
    const [debut,fin]=enceinte;
    for(let s=debut+22;s<fin-10;s+=ete?38:46)traversee(s);
    for(let s=fin+420;s<c.longueur-260;s+=ete?760:980){traversee(s);traversee(s+34);}
    // Guirlandes basses, le long de la ligne droite, comme sur la page Web.
    for(let s=debut+8;s<fin-20;s+=30)for(const cote of [-1,1]){
      for(const recul of [6,9,12.5,17,22]){
        const a=T.place(s,cote,recul,.6,5),b=T.place(s+17,cote,recul,.6,5);
        if(!a||!b)continue;
        if([.25,.5,.75].some(u=>T.occupe(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u,1,Math.min(a.y,b.y)+2.4,Math.max(a.y,b.y)+4.6)))continue;
        const hauts=[a,b].map(m=>[m.x,m.y+4.3,m.z]);
        scene(archive,[...[a,b].map((m,i)=>cylindre([m.x,m.y-.3,m.z],hauts[i],.10,ete?16:7,ete?[.88,.88,.85]:[.03,.16,.07])),...cable(r,...hauts,.75,ete)]);
        reserver(a.x,a.z,3);reserver(b.x,b.z,3);
        compte.guirlandes++;break;
      }
    }
    if(!ete){
      const sapin=(s,cote,recul,h)=>{
        const l=h*(.66+.10*r()),m=T.place(s,cote,recul,1.1,h);
        if(!m)return null;
        // Le pied s'enfonce de trente centimètres dans la neige.
        sapins.push([m.x,m.y-.3,m.z,h,6.283*r(),l/h]);
        scene(archive,guirlandes(r,m.x,m.y-.3,m.z,h,l,m.fx,m.fz));
        degager(m,Math.max(3.4,.34*l+2.4));compte.sapins++;
        return m;
      };
      const bonshommes=(s,cote,recul,famille)=>{
        const m=neige&&T.place(s,cote,recul,1.3,2.6);
        if(!m)return null;
        const o=bonhomme(r,m.x,m.y-.05,m.z,m.fx,m.fz,1.12+.22*r());
        if(famille)for(const k of r()<.5?[-1]:[-1,1]){
          const n=T.place(s+k*(1.9+.4*r()),cote,recul-.5+.6*r(),.7,2);
          if(n)o.push(...bonhomme(r,n.x,n.y-.05,n.z,n.fx,n.fz,.60+.16*r()));
        }
        scene(archive,o);degager(m,3.4);compte.bonhommes++;
        return m;
      };
      // Dense autour du départ, puis une scène tous les cent cinquante mètres.
      let cote=r()<.5?-1:1;
      const poser=(s,reculs)=>{
        for(const essai of [cote,-cote])for(const recul of reculs){
          const tirage=r(),h=4.6+3.2*r();
          const m=tirage<.42||!neige?sapin(s,essai,recul+.8,h):bonshommes(s,essai,recul,tirage>.70);
          if(!m)continue;
          if(tirage>.30&&tirage<.42)bonshommes(s+3.4,essai,recul-.2,true);
          cote=-essai;
          return;
        }
      };
      for(let s=debut;s<fin;s+=27+9*r())poser(s,[6,8.5,11.5,15,19]);
      for(let s=fin+50;s<c.longueur+debut-50;s+=85+45*r())poser(s,[5.4,7,9.2,12]);
    }
    if(sapins.length){
      const poses=sapins.map(([x,y,z,h,cap,l])=>({p:[x,y,z],s:[h*l,h,.02],r:[0,cap,0],mat:0,color:[0,0,0],emissive:1}));
      const centre=[0,1,2].map(j=>poses.reduce((t,o)=>t+o.p[j],0)/poses.length);
      const rayon=Math.max(...poses.map(o=>Math.hypot(...o.p.map((x,j)=>x-centre[j]))+o.s[1]));
      // Dernier lot, au format des arbres de bord : Rendu les joint aux arbres.
      archive.lots.push([...centre,rayon,0,0,archive.poses.length,poses.length,8]);
      archive.poses.push(...poses);
    }
    return {archive,reserves,compte};
  }
  return {
    construire,
    ecrire(k,c,decor){
      for(const saison of ['ete','hiver']){
        const {archive,reserves,compte}=construire(c,decor,saison);
        if(!archive.lots.length)continue;
        archive.ecrire(k.id+'-'+saison,reserves);
        console.log(JSON.stringify({id:k.id+'-'+saison,...compte}));
      }
    }
  };
};
if(require.main===module){
  const {catalogue,circuit,paysage,fetes}=require('./decor.cjs');
  const choix=process.argv[3];
  for(const k of catalogue)if(!choix||k.id===choix){const c=circuit(k);fetes.ecrire(k,c,paysage(c,'automne'));}
}
