(function(B){'use strict';B.poste=B.poste||{};
  // V6 60° biturbo de monoplace, ouvert, x avant / y haut / z droite.
  // Le décalage des bancs, les parcours de tuyaux et les attaches sont asymétriques.
  const N='moteur-v6-b',T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={alu:[1.125,[.37,.35,.32]],fonte:[7,[.125,.112,.097]],couvre:[17,[.072,.078,.081]],ailettes:[1.125,[.26,.25,.23]],trompettes:[1.25,[.57,.54,.48]],creux:[7,[.016,.014,.012]],collecteurs:[1.125,[.36,.205,.117]],turbos:[1.125,[.29,.29,.27]],chaud:[7,[.155,.095,.064]],vis:[1.25,[.46,.44,.40]],durites:[7.25,[.045,.049,.054]],faisceau:[7.375,[.018,.021,.024]],raccords:[17,[.19,.075,.035]],colliers:[1.125,[.51,.49,.45]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function creer(o){
    o=o&&typeof o==='object'?o:{};const loin=o.niveau===1;let etat=seed(o.graine);
    function rnd(){etat=(etat+0x6d2b79f5)>>>0;let t=Math.imul(etat^(etat>>>15),1|etat);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;}
    const pieces=[],registre={};
    function piece(k){if(!registre[k]){const [mat,couleur]=palette[k];registre[k]={nom:'poste-'+N+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:N};pieces.push(registre[k]);}return registre[k];}
    // Normales par sommet, pondérées par angle ; plis de fonderie et bouchons durs.
    function mesh(k,p,f){const ns=p.map(()=>[0,0,0]),faces=[];
      for(const ids of f){const [a,b,c]=ids.map(i=>p[i]),v=cross(sub(b,a),sub(c,a)),n=unit(v);faces.push(n);
        for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}}
      const normals=ns.map(v=>Math.hypot(...v)>1e-14?unit(v):[0,1,0]);
      const out=piece(k).tri;f.forEach((ids,j)=>out.push([...ids.map(i=>p[i]),...ids.map(i=>dot(normals[i],faces[j])>.04?normals[i]:faces[j])]));
    }
    function rings(k,r,loop=false,cap=true){const n=r[0].length,p=r.flat(),f=[];let count=r.length;
      for(let j=0;j<(loop?count:count-1);j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=((j+1)%count)*n+(i+1)%n,d=((j+1)%count)*n+i;f.push([a,b,c],[a,c,d]);}
      if(!loop&&cap){for(let j of [0,count-1]){const start=p.length;for(let v of r[j])p.push(v);for(let i=1;i<n-1;i++)f.push(j===0?[start,start+i+1,start+i]:[start,start+i,start+i+1]);}}
      mesh(k,p,f);
    }
    // Profil octogonal chanfreiné, avec ressauts de moulage aux deux extrémités.
    function box(k,c,l,h,w,ang=0,bevel=.18){const u=[0,Math.cos(ang),Math.sin(ang)],v=[0,-Math.sin(ang),Math.cos(ang)];
      const a=1-bevel,shape=[[1,a],[a,1],[-a,1],[-1,a],[-1,-a],[-a,-1],[a,-1],[1,-a]];
      const d=Math.min(l*.13,.012),prof=(loin||l<.02||h<.02)?[[-l/2,1],[l/2,1]]:[[-l/2,.86],[-l/2+d,1],[l/2-d,1],[l/2,.86]];
      rings(k,prof.map(([x,s])=>shape.map(([y,z])=>add(c,add([x,0,0],add(mul(u,y*h*.5*s),mul(v,z*w*.5*s)))))));
    }
    function frame(w,ref){const u=unit(cross(w,ref));return [u,cross(w,u)];}
    function lathe(k,c,axis,profile,n,loop=false,phase=0){const w=unit(axis),[u,v]=frame(w,Math.abs(w[1])>.9?[0,0,1]:[0,1,0]);
      rings(k,profile.map(([x,r])=>Array.from({length:n},(_,i)=>{const a=T*i/n+phase;return add(add(c,mul(w,x)),add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));})),loop);
    }
    // Tubes à repère transporté : pas de retournement du profil dans les coudes.
    function tube(k,path,r,n){let u;const rr=path.map((c,i)=>{const w=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
        u=u?unit(sub(u,mul(w,dot(u,w)))):frame(w,Math.abs(w[1])>.9?[0,0,1]:[0,1,0])[0];const v=cross(w,u),s=Array.isArray(r)?r[i]:r;
        return Array.from({length:n},(_,j)=>{const a=T*j/n;return add(c,add(mul(u,s*Math.cos(a)),mul(v,s*Math.sin(a))));});});rings(k,rr);}
    function courbe(p,steps){if(steps===1)return p;const out=[];for(let i=0;i<p.length-1;i++){const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(i+2,p.length-1)];for(let j=0;j<steps;j++){const t=j/steps,t2=t*t,t3=t2*t;out.push(b.map((v,k)=>.5*(2*v+(-a[k]+c[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t2+(-a[k]+3*v-3*c[k]+d[k])*t3)));}}out.push(p.at(-1));return out;}
    const n=loin?5:10,petit=loin?5:8;
    function boulon(p,axis,r){lathe('vis',p,axis,loin?[[0,r],[.004,r]]:[[0,r],[.006,r*.89]],6,false,rnd()*T);}
    // Bas moteur : carter sec, bloc, face distribution, cloche arrière.
    box('fonte',[.015,.034,0],.49,.068,.198,0,.30);
    box('alu',[.008,.109,0],.53,.145,.218,0,.23);
    box('alu',[.012,.192,0],.55,.105,.273,0,.20);
    box('ailettes',[.282,.162,0],.116,.246,.200,0,.30);
    lathe('alu',[-.275,.137,0],[-1,0,0],loin?[[0,.106],[.100,.088]]:[[0,.111],[.014,.125],[.030,.124],[.074,.095],[.100,.088]],loin?8:20);
    if(!loin){for(let i=0;i<5;i++)box('ailettes',[-.173+i*.086,.036,0],.012,.052,.223,0,.21);for(let s of [-1,1])for(let i=0;i<4;i++)boulon([-.209+i*.14,.128,s*.105],[0,0,s],.007);}
    // Trois cylindres par côté : culasses inclinées, couvre-culasses à nervures,
    // admissions individuelles à bord roulé et gorge réellement creuse.
    for(const s of [-1,1]){const dx=s<0?.009:-.013,ang=s*Math.PI/6,up=[0,Math.cos(ang),Math.sin(ang)];
      box('alu',[dx,.246,s*.102],.497,.142,.156,ang,.18);
      box('ailettes',[dx,.307,s*.139],.484,.045,.171,ang,.18);
      box('couvre',[dx,.352,s*.166],.471,.064,.148,ang,.23);
      if(!loin){for(let j=0;j<3;j++){const q=(j-1)*.040;box('ailettes',[dx+.003*j,.352+.034*.866-.5*q,s*(.166+.017+.866*q)],.420-j*.017,.009,.012,ang,.25);}for(let i=0;i<4;i++)for(let q of [-1,1])boulon([dx-.19+i*.124,.352+.033*.866-q*.026,s*(.166+.0165+q*.045)],up,.0063);}
      for(let j=0;j<3;j++){const x=dx-.167+j*.166,z=s*(.082+(j===2?.003:0)),y=.327;
        const axis=unit([.015*(j-1),1,s*.15]),base=[x,y,z],h=.103+.007*rnd()+(s>0?.003:0);
        const pr=loin?[[0,.023],[h*.70,.027],[h,.044],[h,.034],[0,.016]]:[[0,.022],[.012,.023],[h*.46,.024],[h*.73,.029],[h*.94,.041],[h,.044],[h+.002,.041],[h-.004,.035],[h*.73,.024],[.009,.016],[0,.016]];
        lathe('trompettes',base,axis,pr,n,true,j*.11);
        lathe('creux',add(base,mul(axis,.006)),axis,[[0,.015],[.003,.015]],loin?4:petit);
        if(!loin)lathe('raccords',base,axis,[[0,.028],[.008,.028]],8);
        // Tubulures primaires de longueur et courbure distinctes, vers le collecteur.
        const zz=s*(.198+.004*rnd()),xx=-.186+(s>0?.023:0)+(j-1)*.013,yy=.215+(j%2)*.018;
        const route=[[x,.282,zz],[x+.014*(j-1),.247,s*(.247+.009*j)],[mix([x,0,0],[xx,0,0],.55)[0],yy,s*(.277+.004*j)],[xx,.187+(s>0?.012:0),s*.288]];
        tube('collecteurs',courbe(loin?[route[0],route[2],route[3]]:route,loin?1:2),.0165+(j===1?.001:0),n);
        if(!loin){lathe('chaud',route[0],unit(sub(route[1],route[0])),[[0,.021],[.007,.021],[.007,.017],[0,.017]],6,true);boulon([x+.027,.284,zz],[0,0,s],.0048);}
      }
      // Volute d'échappement et compresseur : deux carters axialement distincts.
      const c=[-.166+(s>0?.023:0),.186+(s>0?.012:0),s*.288];
      function volute(k,center,rad,phase){const steps=loin?5:13,p=[],rs=[];for(let i=0;i<=steps;i++){const t=i/steps,a=phase+s*t*5.45,rr=rad*(.74+.32*t);p.push(add(center,[.012*t,rr*Math.cos(a),rr*Math.sin(a)]));rs.push(rad*(.19+.23*t));}const a=phase+s*5.45;p.push(add(p.at(-1),[.012,-s*.039*Math.sin(a),s*.039*Math.cos(a)]));rs.push(rad*.42);tube(k,p,rs,loin?5:10);}
      volute('chaud',add(c,[-.048,0,0]),.054,s*.52);
      volute('turbos',add(c,[.012,0,0]),.060,s*.64);
      lathe('turbos',c,[1,0,0],loin?[[-.051,.033],[.05,.041],[.055,.03],[-.051,.021]]:[[-.052,.032],[-.039,.044],[-.022,.052],[.012,.055],[.043,.044],[.060,.040],[.061,.031],[.043,.027],[-.052,.021]],loin?6:16,true);
      lathe('creux',add(c,[.025,0,0]),[1,0,0],[[0,.020],[.005,.020]],petit);
      if(!loin){
        // Roue visible en retrait derrière la lèvre du compresseur, six aubes décalées.
        lathe('ailettes',add(c,[.038,0,0]),[1,0,0],[[0,.008],[.010,.005]],8);
        for(let j=0;j<6;j++){const a=j*T/6+s*.17;const p=[ [.007,a-.12],[.024,a+.25],[.024,a+.34],[.007,a+.04] ];
          rings('ailettes',[.040,.049].map((x,i)=>p.map(([r,t])=>add(c,[x,r*Math.cos(t+i*.11),r*Math.sin(t+i*.11)]))));}
        lathe('colliers',add(c,[-.018,0,0]),[1,0,0],[[0,.052],[.005,.052],[.005,.048],[0,.048]],16,true);for(let j=0;j<4;j++){const a=j*T/4+.1;boulon(add(c,[.038,.039*Math.cos(a),.039*Math.sin(a)]),[1,0,0],.004);}}
      // Conduite de suralimentation et retour d'huile, avec colliers distincts.
      const p=[add(c,[.035,.037,s*.034]),[-.073,.281,s*.337],[.073,.291,s*.277],[.184,.244,s*.218]];
      tube('durites',courbe(loin?[p[0],p[1],p[3]]:p,loin?1:2),.020,n);
      const oil=[add(c,[-.027,-.035,-s*.010]),[-.205,.078,s*.214],[-.087,.065,s*.114]];
      if(!loin){tube('collecteurs',courbe(oil,2),.006,petit);for(let i of [0,3])lathe('colliers',p[i],unit(sub(p[i===0?1:3],p[i===0?0:2])),[[-.005,.021],[.005,.021]],12);}
      // Faisceau principal et dérivations aux trois bougies, gaines et connecteurs.
      const w=[[-.235,.342,s*.211],[-.090,.367,s*.239],[.095,.368+s*.004,s*.237],[.236,.343,s*.210]];
      tube('faisceau',courbe(loin?[w[0],w[1],w[3]]:w,loin?1:2),.009,petit);
      if(!loin)for(let j=0;j<3;j++){const x=dx-.167+j*.166,off=(rnd()-.5)*.021;const q=[[x+off,.367,s*.237],[x+.018,.391,s*.197],[x,.384,s*.176]];tube('faisceau',courbe(q,2),.0042,6);box('raccords',q[2],.019,.011,.014,ang,.2);}
    }
    // Poulies de distribution, courroie et pompe à eau sur la face avant.
    lathe('fonte',[.339,.115,0],[1,0,0],[[0,.051],[.024,.051]],loin?8:18);
    lathe('alu',[.363,.115,0],[1,0,0],[[0,.021],[.012,.021]],loin?5:12);
    if(!loin){for(let [y,z,r] of [[.244,-.044,.033],[.239,.057,.027],[.115,0,.038]]){lathe('ailettes',[.347,y,z],[1,0,0],[[0,r],[.015,r]],14);boulon([.362,y,z],[1,0,0],.008);}
      tube('durites',courbe([[.303,.214,-.089],[.342,.293,-.102],[.288,.336,-.128],[.210,.309,-.167]],2),.015,10);
      // Courroie : enveloppe convexe des trois poulies, bande à quatre surfaces.
      const pts=[];for(const [y,z,r] of [[.244,-.044,.033],[.239,.057,.027],[.115,0,.051]])for(let i=0;i<12;i++){const a=i*T/12;pts.push([y+r*Math.cos(a),z+r*Math.sin(a)]);}
      pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      const half=a=>{const h=[];for(const v of a){while(h.length>1&&turn(h.at(-2),h.at(-1),v)<=0)h.pop();h.push(v);}return h.slice(0,-1);};
      const outline=half(pts).concat(half(pts.slice().reverse()));const cy=.19;
      rings('durites',[[.350,1.035],[.361,1.035],[.361,.985],[.350,.985]].map(([x,k])=>outline.map(([y,z])=>[x,cy+(y-cy)*k,z*k])),true);
      for(const s of [-1,1])for(let i=0;i<3;i++)box('ailettes',[-.118+.127*i,.139,s*.112],.011,.092,.032,0,.23);
    }
    return pieces;
  }
  B.poste[N]={placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.58,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
