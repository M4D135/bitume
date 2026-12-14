(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='branche-or-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const palettes={
    automne:[[.150,.096,.016],[.36,.205,.031],[.62,.36,.06],[.255,.093,.019],[.110,.052,.017]],
    printemps:[[.112,.192,.025],[.205,.320,.047],[.345,.435,.070],[.125,.180,.027],[.084,.130,.018]],
    ete:[[.040,.085,.012],[.074,.136,.019],[.155,.232,.033],[.022,.031,.007],[.055,.083,.012]],
    hiver:[[.096,.049,.018],[.15,.077,.023],[.24,.115,.033],[.10,.044,.014],[.060,.032,.014]]
  };
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle, séparées aux bords des limbes et aux coupes du bois.
  function surface(piece,p,faces){
    const sums=p.map(()=>[0,0,0]), normals=[];
    for(const f of faces){
      const n=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));normals.push(n);
      for(let j=0;j<3;j++){
        const a=sub(p[f[(j+1)%3]],p[f[j]]),b=sub(p[f[(j+2)%3]],p[f[j]]);
        sums[f[j]]=add(sums[f[j]],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    faces.forEach((f,i)=>{const n=normals[i];piece.tri.push([...f.map(j=>p[j]),...f.map(j=>{const a=sums[j];return Math.hypot(...a)>1e-12&&dot(n,a)>.18*Math.hypot(...a)?unit(a):n;})]);});
  }
  function tube(piece,centres,rayons,n,phase,rug){
    const p=[],faces=[],last=centres.length-1;
    for(let k=0;k<=last;k++){
      const w=unit(sub(centres[Math.min(k+1,last)],centres[Math.max(0,k-1)]));
      const u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[0,0,1],w)),v=cross(w,u);
      for(let i=0;i<n;i++){
        const a=i*TAU/n+phase,rr=rayons[k]*(1+rug*(.62*Math.sin(3*a+phase+.3*k)+.38*Math.cos(5*a-.2*k)));
        p.push(add(centres[k],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));
      }
      if(k)for(let i=0;i<n;i++){
        const a=(k-1)*n+i,b=(k-1)*n+(i+1)%n,c=k*n+(i+1)%n,d=k*n+i;
        faces.push([a,b,c],[a,c,d]);
      }
    }
    surface(piece,p,faces);
    for(const k of [0,last]){
      const ring=p.slice(k*n,k*n+n),f=[];ring.push(centres[k]);
      for(let i=0;i<n;i++)f.push(k?[n,i,(i+1)%n]:[n,(i+1)%n,i]);
      surface(piece,ring,f);
    }
  }
  function petiole(piece,a,b,r){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[0,0,1],w)),v=cross(w,u);
    const p=[a,b];for(let j=0;j<3;j++){const t=j*TAU/3;p.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    // La base est fermée par un triangle, pointe sous le limbe.
    surface(piece,p,[[2,3,1],[3,4,1],[4,2,1],[2,4,3]]);
  }
  const contour=[[-180,.38],[-152,.31],[-126,.42],[-105,.32],[-87,.30],[-69,.49],[-57,.60],[-31,.36],[0,.62],[31,.36],[57,.60],[69,.49],[87,.30],[105,.32],[126,.42],[152,.31]];
  const contourLoin=contour.filter(([a])=>Math.abs(a)!==69&&Math.abs(a)!==105);
  function feuille(piece,base,direction,az,longueur,r,loin,usee){
    const v=unit(direction),u=unit(cross(v,[Math.cos(az),.18,Math.sin(az)])),n=cross(u,v);
    const centre=add(base,mul(v,longueur*.38)),forme=loin?contourLoin:contour;
    const p=[],f=[],asym=.8+.36*r(),cambrure=.025+.075*r();
    for(let i=0;i<forme.length;i++){
      const [deg,rayon]=forme[i],a=deg*Math.PI/180;
      const pointe=deg===0||Math.abs(deg)===57||Math.abs(deg)===126;
      const usure=usee&&pointe&&i%3===0?.81:1;
      const rr=rayon*usure*(i===0?1:.91+.18*r());
      const x=Math.sin(a)*rr*(deg<0?asym:2-asym),y=Math.cos(a)*rr;
      const h=i===0?0:cambrure*(.35+.65*Math.abs(x)*2)*rr+(pointe?.035*rr:0)+(usee?.13*x+.19*x*x: .032*x);
      p.push(add(centre,mul(add(add(mul(u,x),mul(v,y)),mul(n,h)),longueur)));
    }
    // Épaisseur très faible, arête commune; deux faces lissées indépendamment.
    const m=p.length,haut=add(centre,mul(n,longueur*.014)),bas=add(centre,mul(n,-longueur*.011));
    for(let i=0;i<m;i++)f.push([m,(i+1)%m,i]);
    surface(piece,[...p,haut],f);
    surface(piece,[...p,bas],f.map(t=>[t[0],t[2],t[1]]));
  }
  B.poste[NOM]={placement:{recul:[1.4,4.2],pas:8.5,souplesse:.62,rayon:1.55,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne',hiver=saison==='hiver';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[],parNom=Object.create(null);
      function piece(nom,mat,couleur){if(!parNom[nom]){parNom[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[nom]);}return parNom[nom];}
      const bois=piece('bois',26,[.050,.036,.026]),rameau=piece('rameaux',26,[.075,.048,.026]);
      const tiges=piece('petioles',26,saison==='printemps'||saison==='ete'?[.084,.106,.030]:[.126,.065,.022]);
      const r=alea(g^0xa4195ef7),tirage=i=>alea(g^Math.imul(i+1,0x85ebca6b));
      const axe=[[-1.3,.80,.015],[-.98,.88,.035],[-.62,.94,-.025],[-.30,1.02,.04],[.06,1.045,.075],[.40,1.12,-.015],[.79,1.13,.055],[1.30,1.04,.105]];
      for(let i=1;i<axe.length-1;i++){axe[i][1]+=(r()-.5)*.043;axe[i][2]+=(r()-.5)*.055;}
      const rayons=[.053,.046,.039,.034,.027,.019,.012,.003];
      const ids=loin?[0,2,4,6,7]:[0,1,2,3,4,5,6,7];
      const centres=[],rads=[];
      for(const i of ids){
        centres.push(axe[i]);rads.push(rayons[i]);
        if(!loin&&(i===1||i===3||i===5)){
          centres.push(add(mix(axe[i],axe[i+1],.5),mul(sub(sub(axe[i+1],axe[i-1]),sub(axe[i+2],axe[i])),.0625)));
          rads.push((rayons[i]+rayons[i+1])*.5);
        }
      }
      tube(bois,centres,rads,loin?5:9,.37,.20);
      const nombres=[6,8,7,10,5,9,11],cotes=[1,-1,1,1,-1,1,-1];
      const bouts=[.41,.56,.45,.28,.48,.42,.34];
      for(let i=0;i<7;i++){
        const q=tirage(i),s=cotes[i],a=mix(axe[i],axe[i+1],.22+.24*q());
        const b=add(a,[.13+.08*q(),.015+.05*q(),s*(.12+.05*q())]);
        const c=add(a,[.24+.07*q(),-.045-.10*q(),s*(bouts[i]*.78)]);
        const d=add(a,[.35+.09*q(),-.10-.13*q(),s*bouts[i]]);
        const ligne=[a,b,c,d],radius=.014-.0012*i;
        tube(rameau,loin?[a,d]:ligne,loin?[radius,.002]:[radius,radius*.73,radius*.42,.0018],loin?3:5,q()*TAU,.13);
        const branches=[];
        for(let k=0;k<2;k++){
          const debut=mix(ligne[k+1],ligne[k+2],.24+.10*q());
          const milieu=add(debut,[.075+.05*q(),-.055-.045*q(),s*(k?-.055:.09)]);
          const fin=add(milieu,[.07+.055*q(),-.045-.055*q(),s*(k?-.09:.06)]);
          branches.push([debut,milieu,fin]);
          if(!loin)tube(rameau,[debut,milieu,fin],[.0045,.0029,.0009],4,q()*TAU,.08);
        }
        const n=nombres[i];
        for(let j=0;j<n;j++){
          const f=tirage(100+i*20+j),k=j%2,side=j%4<2?1:-1;
          const t=.14+.76*(Math.floor(j/2)+.32*f())/Math.ceil(n/2);
          const branche=branches[k],p=loin?mix(a,d,t):j<2?mix(b,c,.24+.4*f()):t<.5?mix(branche[0],branche[1],t*2):mix(branche[1],branche[2],2*t-1);
          const az=f()*TAU,ang=az+side*.4;
          const direction=[.57*Math.cos(ang)+side*.24,-.60-.40*f(),.60*Math.sin(ang)+s*.18];
          const base=add(p,[.023*side+.028*Math.cos(az),-.025-.023*f(),.032*Math.sin(az)]);
          const longueur=(.14+.085*f())*(saison==='printemps'?.73:1);
          const teinte=f(),idx=teinte<.20?0:teinte<.56?1:teinte<.83?2:teinte<.95?3:4;
          if(hiver|| (loin&&j!==0&&(j!==Math.floor(n/2)||i===3||i===6)))continue;
          petiole(tiges,p,base,.0014);
          feuille(piece('feuilles-'+idx,27,palettes[saison][idx]),base,direction,az,longueur,f,loin,saison==='automne'&&idx>=3);
        }
        // Bourgeons d'hiver, fleurs discrètes au printemps, samares appariées ensuite.
        if(hiver||saison==='printemps'||saison==='ete'||saison==='automne'){
          if(!loin||hiver){
            const bge=piece(hiver?'bourgeons':saison==='printemps'?'fleurs':'samares',27,hiver?[.105,.050,.025]:saison==='printemps'?[.26,.225,.043]:saison==='ete'?[.14,.20,.027]:[.25,.13,.032]);
            if(hiver||saison==='printemps'||i%2===0){
              for(const signe of [-1,1]){
                const fin=add(d,[.018*signe,-.022,s*.011]);
                petiole(bge,d,fin,hiver?.004:.006);
                if(!hiver&&saison!=='printemps')petiole(bge,fin,add(fin,[.014*signe,-.045,.009*signe]),.006);
              }
            }
          }
        }
        if(!loin&&i<5){
          // Courts moignons cicatrisés, bois clair exposé au fond de la casse.
          const scar=piece('cicatrices',26,[.195,.128,.071]);
          const p=mix(axe[i],axe[i+1],.72),fin=add(p,[.014,.042+q()*.025,-s*.025]);
          tube(bois,[p,fin],[radius*.93,radius*.60],4,q()*TAU,.19);
          petiole(scar,fin,add(fin,[.001,.005,-s*.002]),radius*.56);
        }
      }
      // Déformation légère et cohérente au vent, puis cotes métriques exactes.
      const actifs=pieces.filter(p=>p.tri.length),points=new Set(),normales=new Map();
      for(const p of actifs)for(const t of p.tri)for(let j=0;j<3;j++)points.add(t[j]);
      let xmin=Infinity,xmax=-Infinity,ymin=Infinity;
      for(const p of points){xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);ymin=Math.min(ymin,p[1]);}
      const scale=2.6/(xmax-xmin),milieu=(xmin+xmax)/2;
      // Le cisaillement dépend de x : transformation inverse transposée des normales.
      for(const p of points){p[0]=(p[0]-milieu)*scale;p[1]-=ymin;p[2]+=vent*.055*(p[0]+1.3);}
      for(const p of actifs)for(const t of p.tri)for(let j=3;j<6;j++){
        const n=t[j];if(!normales.has(n))normales.set(n,unit([n[0]/scale-vent*.055*n[2],n[1],n[2]]));t[j]=normales.get(n);
      }
      return actifs;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
