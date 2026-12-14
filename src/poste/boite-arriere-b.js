(function(B){'use strict';B.poste=B.poste||{};
  // Boîte-pont de monoplace : magnésium moulé, x avant, y haut, z droite.
  const NOM='boite-arriere-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Anneaux ordonnés dans le plan direct de l'axe ; capots fermés.
  // Normales pondérées par angle, repli sur la face aux plis concaves.
  function mesh(piece,rings,closed=false){
    const n=rings[0].length,k=rings.length,p=rings.flat(),f=[];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;if(!closed&&i>0&&i<n-1)f.push([0,j,i],[(k-1)*n,(k-1)*n+i,(k-1)*n+j]);
      for(let l=0;l<(closed?k:k-1);l++){const a=l*n+i,b=l*n+j,c=((l+1)%k)*n+j,d=((l+1)%k)*n+i;f.push([a,b,c],[a,c,d]);}
    }
    const ns=p.map(()=>[0,0,0]), nf=[];
    for(const ids of f){const [a,b,c]=ids.map(i=>p[i]),q=unit(cross(sub(b,a),sub(c,a)));nf.push(q);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(q,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=ns.map(v=>Math.hypot(...v)>1e-12?unit(v):[1,0,0]);
    for(let i=0;i<f.length;i++){const ids=f[i],q=nf[i];piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>!closed&&(ids.every(v=>v<n)||ids.every(v=>v>=(k-1)*n))?q:dot(smooth[j],q)>1e-6?smooth[j]:q)]);}
  }
  // Tube ou arbre usiné, sections coniques et chanfreins réels.
  function tube(piece,a,b,n,profile,phase=0,oval=1){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    mesh(piece,profile.map(([t,r])=>Array.from({length:n},(_,i)=>{const a0=phase+TAU*i/n;return add(mix(a,b,t),add(mul(u,r*Math.cos(a0)),mul(v,r*oval*Math.sin(a0))));})));
  }
  // x, axe vertical, demi-hauteur, demi-largeur, axe latéral.
  function loft(piece,profile,n,phase,cast=0,boxy=false,closed=false){
    mesh(piece,profile.map(([x,y,ry,rz,z])=>Array.from({length:n},(_,i)=>{
      const a=TAU*i/n,c=Math.cos(a),s=Math.sin(a),w=1+cast*(.55*Math.sin(3*a+phase)+.28*Math.cos(5*a-phase))*(1+c);
      const sh=v=>boxy?Math.sign(v)*Math.pow(Math.abs(v),.83):v;
      return [x,y+ry*sh(c)*w,z+rz*sh(s)*w];
    })),closed);
  }
  function radiusAt(profile,x){let i=0;while(i<profile.length-2&&profile[i+1][0]<x)i++;const a=profile[i],b=profile[i+1];return mix(a,b,clamp((x-a[0])/(b[0]-a[0]),0,1));}
  function rib(piece,profile,start,end,a,width,h,phase,loin){
    const ts=loin?[0,.5,1]:[0,...profile.map(q=>(q[0]-start)/(end-start)).filter(t=>t>0&&t<1),1];
    mesh(piece,ts.map(t=>{const x=start+(end-start)*t,[,y,ry,rz,z]=radiusAt(profile,x);
      const ang=a+.025*Math.sin(t*4+phase),e=.38+.62*Math.sin(Math.PI*t),d=width*(.72+.28*e);
      const sh=v=>Math.sign(v)*Math.pow(Math.abs(v),.83);
      const p=(ang,extra)=>[x,y+(ry+extra)*sh(Math.cos(ang)),z+(rz+extra)*sh(Math.sin(ang))];
      return [p(ang-d,-.010),p(ang-d*.48,h*(.8+.2*e)),p(ang+d*.48,h*(.8+.2*e)),p(ang+d,-.010)];
    }));
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.9,souplesse:0,rayon:.39,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),phase=r()*TAU;
      const pieces=[],p=(nom,mat,couleur)=>{const q={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(q);return q;};
      const mag=p('carter-magnesium',7,[.165,.151,.126]);
      const nerv=p('nervures-fonderie',7,[.191,.175,.146]);
      const face=p('flasques-usinees',1.125,[.32,.30,.26]);
      const seal=p('joints-soufflets',7.25,[.034,.037,.039]);
      const steel=p('cardans-acier',1.125,[.23,.25,.26]);
      const bolts=p('boulonnerie',1.25,[.29,.29,.27]);
      const arms=p('triangles-suspension',7,[.065,.070,.075]);
      const mounts=p('ancrages-fonderie',7,[.19,.18,.16]);
      const plug=p('bouchons-et-rondelles',1.125,[.28,.25,.21]);
      const dz=(r()-.5)*.004;
      const full=[[-.237,.151,.078,.073,.003],[-.222,.151,.096,.088,.003],[-.190,.151,.110,.106,.002],[-.146,.151,.125,.129,.001],[-.096,.151,.141,.143,0],[-.044,.151,.144,.139,dz],[.018,.151,.151,.128,dz],[.078,.151,.151,.124,dz],[.145,.151,.146,.119,0],[.202,.151,.134,.125,0],[.245,.151,.129,.132,0]];
      const prof=loin?full.filter((_,i)=>[0,2,4,7,10].includes(i)):full;
      loft(mag,prof,loin?10:28,phase,.009,true);
      // Plan de joint avant, collerette de cloche et couvercle arrière démontable.
      loft(seal,[[.238,.151,.133,.135,0],[.244,.151,.133,.135,0]],loin?5:16,0);
      loft(face,[[.244,.151,.133,.135,0],[.250,.151,.143,.143,0],[.269,.151,.143,.143,0],[.275,.151,.137,.137,0],[.275,.151,.116,.116,0],[.269,.151,.112,.112,0],[.244,.151,.112,.112,0]],loin?8:28,0,0,false,true);
      // Alésage ouvert de cloche et axe primaire dans son roulement.
      tube(steel,[.242,.151,0],[.273,.151,0],loin?6:16,loin?[[0,.040],[1,.018]]:[[0,.043],[.16,.043],[.24,.032],[.36,.031],[.49,.018],[1,.018]]);
      if(!loin)tube(plug,[.247,.151,0],[.258,.151,0],20,[[0,.036],[1,.036]]);
      loft(face,[[-.271,.151,.066,.059,.004],[-.266,.151,.081,.075,.004],[-.247,.151,.085,.081,.003],[-.237,.151,.082,.077,.003]],loin?5:16,0);
      tube(plug,[-.275,.151,.004],[-.269,.151,.004],loin?8:20,[[0,.029],[1,.032]]);
      // Nervures non équidistantes, départs décalés et extrémités raccordées.
      const angles=[-.11,.47,1.02,1.61,2.24,3.98,4.52,5.04,5.62];
      for(let i=0;i<angles.length;i++){
        const a=angles[i]+.055*(r()-.5),s=-.222+.035*r(),e=.226-.025*r(),h=.014+.009*r();
        if(!loin||[0,3,6,8].includes(i))rib(nerv,loin?prof:full,s,e,a,.038+.019*r(),h,phase+i,loin);
      }
      // Renfort transversal du différentiel, fondu dans les nervures longues.
      loft(nerv,[[-.081,.151,.144,.146,.001],[-.074,.151,.149,.151,.001],[-.063,.151,.147,.147,.001]],loin?6:20,phase,0,true);
      // Deux sorties de différentiel et arbres articulés ; un décalage d'usinage
      // et des soufflets légèrement différents rompent le miroir parfait.
      for(const side of [-1,1]){
        const x=-.098+(side>0?.006:-.003)+.004*(r()-.5),y=.153+(side>0?.003:-.002),s=side;
        const z0=s*.118,z1=s*.179,z2=s*(.332+(r()-.5)*.009);
        const a=[x,y,z0],b=[x,y,z1],c=[x-.013+(r()-.5)*.009,y-.014,z2];
        tube(mag,a,b,loin?6:18,loin?[[0,.054],[1,.041]]:[[0,.054],[.18,.065],[.62,.060],[.78,.045],[1,.045]],phase);
        tube(face,mix(a,b,.72),mix(a,b,.96),loin?5:16,[[0,.047],[1,.047]]);
        tube(steel,b,c,loin?3:8,loin?[[0,.020],[1,.016]]:[[0,.020],[.12,.021],[.2,.013],[.81,.013],[.88,.019],[1,.018]]);
        const boot=loin?[[0,.028],[1,.016]]:[[0,.029],[.11,.029],[.20,.021],[.31,.027],[.41,.020],[.52,.025],[.65,.018],[.77,.021],[.91,.015],[1,.015]];
        tube(seal,mix(b,c,.04),mix(b,c,.46),loin?5:10,boot);
        if(!loin){tube(plug,mix(b,c,.04),mix(b,c,.065),14,[[0,.030],[1,.030]]);tube(plug,mix(b,c,.43),mix(b,c,.46),12,[[0,.016],[1,.016]]);}
        // Deux vrais triangles superposés, fourches au carter, convergence
        // sur le porte-moyeu. Les diagonales ne sont pas un dessin de surface.
        for(const upper of [false,true]){
          const yy=upper?.220:.076,zz=upper?.102:.111;
          const front=[upper?.056:.095,yy,s*zz],rear=[-.206,yy+(upper?-.012:.008),s*(zz-.017)];
          const tip=[c[0]+(upper?-.009:.008),c[1]+(upper?.045:-.048),c[2]+s*.008];
          for(const [j,root] of [front,rear].entries()){
            const out=add(root,[0,0,s*.029]);
            tube(mounts,root,out,loin?3:8,loin?[[0,.019],[1,.016]]:[[0,.021],[.22,.024],[.76,.020],[1,.017]],phase);
            tube(arms,out,tip,loin?3:8,loin?[[0,.010],[1,.008]]:[[0,.013],[.12,.011],[.82,.008],[1,.010]],phase+j,.67);
            if(!loin)tube(bolts,add(out,[-.010,0,0]),add(out,[.010,0,0]),6,[[0,.009],[1,.009]],phase+j);
          }
        }
        tube(steel,[c[0],c[1]-.065,c[2]],[c[0]-.008,c[1]+.065,c[2]],loin?3:8,[[0,.014],[1,.014]]);
      }
      // Vis hexagonales distinctes, rondelles et filets masqués dans le plan de joint.
      function vis(x,y,z,dir,rad,i){const a=[x,y,z],b=add(a,[dir*.007,0,0]);
        if(!loin)tube(plug,add(a,[-dir*.002,0,0]),a,8,[[0,rad*1.35],[1,rad*1.35]]);
        tube(bolts,a,b,6,[[0,rad],[1,rad*.86]],phase+i*.69);
      }
      // Les têtes restent en retrait des extrémités nominales de 55 cm.
      for(let i=0;i<(loin?3:12);i++){
        const a=TAU*i/(loin?3:12)+.06,cy=Math.cos(a),sz=Math.sin(a);
        // Vis sur le côté moteur, non sur la face extrême.
        vis(.244,.151+.139*cy,.139*sz,-1,.008,i);
      }
      for(let i=0;i<(loin?2:8);i++){
        const a=TAU*i/(loin?2:8)+.22;
        vis(-.268,.151+.072*Math.cos(a),.004+.068*Math.sin(a),-1,.0065,i+12);
      }
      // Reniflard, bouchon de remplissage et bossage irrégulier de sélection.
      const aa=[-.16,.236,-.051],bb=[-.165,.270,-.056];
      tube(mounts,aa,bb,loin?4:8,[[0,.018],[1,.013]]);
      tube(plug,bb,add(bb,[0,.008,0]),6,[[0,.013],[1,.012]],phase);
      if(!loin){tube(mounts,[.045,.244,.068],[.042,.274,.087],12,[[0,.026],[.28,.026],[1,.015]]);tube(plug,[.042,.274,.087],[.041,.281,.091],6,[[0,.015],[1,.014]],phase);}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
