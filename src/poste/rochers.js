(function(B){'use strict';
  B.poste=B.poste||{};

  // Référence 02 : bancs obliques, grandes cassures et crêtes émoussées.
  // Cotes hors tout, éboulis compris : largeur × hauteur × profondeur (m).
  // La falaise présente sa paroi détaillée vers +z ; son dos est fermé.
  const COTES={bloc:[1.5,1.5,1.5],affleurement:[6,2,2.6],falaise:[12,6,3.6]};
  const ROCHE=[0.20,0.175,0.145], MOUSSE=[0.060,0.075,0.020];
  const PI=Math.PI;
  const borne=(x,a,b)=>Math.max(a,Math.min(b,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const moins=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const croix=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unitaire=a=>{const n=Math.hypot(...a);return n>1e-20?a.map(x=>x/n):[0,1,0];};

  function graineEntiere(valeur){
    if(typeof valeur==='number'&&Number.isFinite(valeur))return valeur>>>0;
    if(typeof valeur==='string'){
      let n=2166136261;
      for(let i=0;i<valeur.length;i++)n=Math.imul(n^valeur.charCodeAt(i),16777619);
      return n>>>0;
    }
    return 20261214;
  }
  function hasard(graine){
    return (x,y=0,z=0)=>{
      let h=graine^Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,1442695041);
      h=Math.imul(h^(h>>>13),1274126177);
      return ((h^(h>>>16))>>>0)/4294967296;
    };
  }
  function bruit(r,x,y,sel){
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    return mix(mix(r(ix,iy,sel),r(ix+1,iy,sel),sx),
      mix(r(ix,iy+1,sel),r(ix+1,iy+1,sel),sx),sy);
  }
  // Interpolation par plans : grandes facettes de fracture, adoucies ensuite
  // par les normales aux seules arêtes de faible angle.
  function plans(r,x,y,sel){
    const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
    const a=r(ix,iy,sel),b=r(ix+1,iy,sel),c=r(ix,iy+1,sel),d=r(ix+1,iy+1,sel);
    return u+v<1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  }
  function maillage(nom){return {nom,v:[],f:[]};}
  function sommet(m,p){m.v.push(p);return m.v.length-1;}
  function face(m,a,b,c,mousse=false){m.f.push({i:[a,b,c],mousse});}

  function massif(type,niveau,r){
    const [L,H,P]=COTES[type], m=maillage('massif');
    const bancs=type==='bloc'?3:type==='affleurement'?5:6;
    const pas=niveau===0?(type==='bloc'?12:10):4;
    const nx=niveau===2?5:bancs*pas;
    const ny=niveau===0?(type==='falaise'?32:36):niveau===1?9:3;
    // Les colonnes serrées de part et d'autre des joints donnent de vraies
    // fissures, et non des lignes noires plaquées sur une surface lisse.
    const profil0=[0,.025,.065,.13,.24,.39,.55,.72,.86,.95,1];
    const profilBloc=[0,.022,.055,.10,.18,.29,.43,.58,.73,.85,.93,.975,1];
    const profil1=[0,.09,.55,.93,1];
    const limites=Array.from({length:bancs+1},(_,i)=>
      i===0?0:i===bancs?1:(i+.45*(r(i,0,19)-.5))/bancs);
    const us=[];
    for(let i=0;i<=nx;i++){
      if(niveau===2){us.push(i/nx);continue;}
      const b=Math.min(bancs-1,Math.floor(i/pas));
      const j=i===nx?pas:i%pas;
      us.push(mix(limites[b],limites[b+1],(niveau===1?profil1:pas===12?profilBloc:profil0)[j]));
    }
    const couronne=u=>.70+.17*bruit(r,u*3.4,0,20)
      +.18*bruit(r,u*15.3,1,21)-.16*Math.pow(Math.abs(2*u-1),5);
    const surface=(u,v)=>{
      let b=0;
      while(b<bancs-1&&u>limites[b+1])b++;
      const f=(u-limites[b])/(limites[b+1]-limites[b]);
      const joint=Math.exp(-Math.pow(Math.min(f,1-f)/.045,2));
      const pente=.34+.18*r(1,0,22);
      const x=L*(u-.5)*(1-.11*Math.pow(2*v-1,6))
        -H*pente*(v-.5)*Math.sin(PI*u);
      const y=H*v*(couronne(u)-.035*joint*Math.pow(v,6));
      const pan=(f-.5)*(.12+.18*r(b,1,23))*(r(b,3,23)>.5?1:-1);
      const strate=v*3.1+u*.71+.22*bruit(r,u*3,v*2,24);
      const t=strate-Math.floor(strate);
      const replat=.012*(t-.5)-.014*Math.exp(-Math.pow((t-.16)/.06,2));
      const usure=.025*(plans(r,u*27+v*2,v*13,25)-.5);
      const grain=niveau===0?.009*(bruit(r,u*79,v*51,26)-.5):0;
      const z=P*(.40+pan+.18*(plans(r,u*11+v*.8,v*5,27)-.5)+replat+usure+grain
        -(.055+.055*r(b,2,28))*joint*(.34+.66*bruit(r,u*6,v*3,29))
        +.12*Math.pow(1-v,3)-.16*Math.pow(v,18)
        -.22*Math.pow(Math.abs(2*u-1),12));
      return [x,y,z];
    };
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)sommet(m,surface(us[i],j/ny));
    const id=(i,j)=>j*(nx+1)+i;
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
      if((i+j)%2){face(m,a,b,c);face(m,a,c,d);}
      else{face(m,a,b,d);face(m,b,c,d);}
    }
    const bord=[];
    for(let i=0;i<nx;i++)bord.push(id(i,0));
    for(let j=0;j<ny;j++)bord.push(id(nx,j));
    for(let i=nx;i>0;i--)bord.push(id(i,ny));
    for(let j=ny;j>0;j--)bord.push(id(0,j));
    const dos=bord.map(i=>sommet(m,[m.v[i][0]*.91,m.v[i][1]*(1-.10*Math.pow(m.v[i][1]/H,3)),-P*.46]));
    const centre=sommet(m,[0,H*.38,-P*.46]);
    const ponts=[bord],profondeurs=niveau===0?3:1;
    for(let d=1;d<profondeurs;d++)ponts.push(bord.map((v,k)=>{
      const p=m.v[v].map((x,axe)=>mix(x,m.v[dos[k]][axe],d/profondeurs));
      const sommetRelatif=m.v[v][1]/H;
      p[1]+=H*.055*Math.pow(sommetRelatif,4)*Math.sin(PI*d/profondeurs)
        *(plans(r,p[0]/L*12+6,d*.73,31)-.5);
      return sommet(m,p);
    }));
    ponts.push(dos);
    for(let k=0;k<bord.length;k++){
      const s=(k+1)%bord.length;
      for(let d=0;d<profondeurs;d++){
        face(m,ponts[d][k],ponts[d+1][k],ponts[d+1][s]);
        face(m,ponts[d][k],ponts[d+1][s],ponts[d][s]);
      }
      face(m,centre,dos[s],dos[k]);
    }
    // La mousse suit les faces porteuses : aucune nappe flottante, aucun
    // quadrilatère d'image. Les normales restent communes aux deux matières.
    let porteuse=null,meilleure=-1;
    for(const f of m.f){
      const [a,b,c]=f.i.map(i=>m.v[i]);
      const n=unitaire(croix(moins(b,a),moins(c,a)));
      const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
      const couverture=bruit(r,x/L*8+9,z/P*7+6,30);
      f.mousse=n[1]>.88&&y>H*.35&&couverture>.57;
      if(n[1]>meilleure){meilleure=n[1];porteuse=f;}
    }
    // Couverture commune aux deux triangles d'un replat : pas de dents
    // colorées alternées sur les grandes faces du toit aux faibles niveaux.
    for(let k=0;k<bord.length;k++)for(let d=0;d<profondeurs;d++){
      const i=2*nx*ny+k*(2*profondeurs+1)+2*d;
      m.f[i+1].mousse=m.f[i].mousse&&m.f[i+1].mousse;
      m.f[i].mousse=m.f[i+1].mousse;
    }
    if(porteuse)porteuse.mousse=true;
    return m;
  }

  // Blocs détachés fermés : trois couronnes irrégulières et deux sommets.
  function debris(m,r,index,cx,cz,largeur,hauteur,profondeur,niveau){
    const n=niveau===0?8:niveau===1?5:3;
    const anneaux=niveau===0?3:2;
    const angle=r(index,0,50)*PI*2, depart=m.v.length;
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const pose=(x,y,z)=>[cx+x*cos-z*sin,y,cz+x*sin+z*cos];
    for(let j=0;j<anneaux;j++)for(let i=0;i<n;i++){
      const a=2*PI*i/n+.16*(r(index,i,51)-.5);
      const rayon=(j===0?.72:j===anneaux-1?.58:1)*(.84+.16*r(index,i,52));
      const h=j===0?.045:j===anneaux-1?.80:.38;
      sommet(m,pose(Math.cos(a)*largeur*rayon,h*hauteur,
        Math.sin(a)*profondeur*rayon));
    }
    const pied=sommet(m,pose(-largeur*.07,0,profondeur*.04));
    const tete=sommet(m,pose(largeur*(r(index,4,53)-.5)*.4,hauteur,-profondeur*.08));
    for(let i=0;i<n;i++){
      const s=(i+1)%n;
      face(m,pied,depart+i,depart+s);
      for(let j=0;j<anneaux-1;j++){
        const a=depart+j*n+i,b=depart+j*n+s,c=depart+(j+1)*n+s,d=depart+(j+1)*n+i;
        face(m,a,d,c);face(m,a,c,b);
      }
      face(m,tete,depart+(anneaux-1)*n+s,depart+(anneaux-1)*n+i);
    }
  }

  function assembler(type,niveau,r){
    const [L,H,P]=COTES[type], corps=massif(type,niveau,r), talus=maillage('eboulis');
    const compte=niveau===2?2:niveau===1?4:type==='bloc'?10:type==='affleurement'?12:14;
    for(let i=0;i<compte;i++){
      const u=(i*.618033988749895+r(0,0,60))%1;
      const taille=Math.min(H*.13,P*.19)*(.42+.75*r(i,1,60));
      debris(talus,r,i,L*(u-.5)*.88,P*(.48+.23*r(i,2,60)),
        taille*(.8+.6*r(i,3,60)),taille*(.6+.7*r(i,4,60)),taille*.64,niveau);
    }
    // Les éclats les plus petits n'existent qu'au premier niveau.
    if(niveau===0)for(let i=0;i<16;i++){
      const taille=Math.min(H*.025,P*.038)*(.5+r(i,1,61));
      debris(talus,r,i+100,(r(i,2,61)-.5)*L*.96,P*(.55+.21*r(i,3,61)),
        taille*1.3,taille*.65,taille*.6,2);
    }
    return [corps,talus];
  }

  function terminer(maillages,type){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(const m of maillages)for(const p of m.v)for(let k=0;k<3;k++){
      lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);
    }
    const echelles=COTES[type].map((c,k)=>c/(hi[k]-lo[k]));
    const sorties=new Map();
    for(const m of maillages){
      for(const p of m.v)for(let k=0;k<3;k++)p[k]=(p[k]-(k===1?lo[k]:(lo[k]+hi[k])*.5))*echelles[k];
      const incidentes=m.v.map(()=>[]),normales=[];
      for(let i=0;i<m.f.length;i++){
        const f=m.f[i],a=m.v[f.i[0]],b=m.v[f.i[1]],c=m.v[f.i[2]];
        const n=croix(moins(b,a),moins(c,a));
        normales.push({n,u:unitaire(n)});
        for(const v of f.i)incidentes[v].push(i);
      }
      for(let i=0;i<m.f.length;i++){
        const f=m.f[i],nf=normales[i].u;
        const ns=f.i.map(v=>{
          const somme=[0,0,0];
          for(const j of incidentes[v])if(dot(nf,normales[j].u)>.72)
            for(let k=0;k<3;k++)somme[k]+=normales[j].n[k];
          return unitaire(somme);
        });
        const nom=f.mousse?'mousse-replats':m.nom;
        if(!sorties.has(nom))sorties.set(nom,{
          nom:'poste-rochers-'+type+'-'+nom,tri:[],mat:f.mousse?27.25:23,
          couleur:(f.mousse?MOUSSE:ROCHE).slice(),groupe:'rochers'
        });
        sorties.get(nom).tri.push([...f.i.map(v=>m.v[v].slice()),...ns]);
      }
    }
    return [...sorties.values()];
  }

  B.poste['rochers']={creer(options){
    const o=options&&typeof options==='object'?options:{};
    const type=Object.prototype.hasOwnProperty.call(COTES,o.type)?o.type:'bloc';
    const niveau=Number.isFinite(o.niveau)?borne(Math.floor(o.niveau),0,2):0;
    return terminer(assembler(type,niveau,hasard(graineEntiere(o.graine))),type);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
