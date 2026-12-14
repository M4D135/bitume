(function(B){'use strict';B.poste=B.poste||{};
  const NOM='mat-drapeau-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=x=>Math.max(0,Math.min(1,x));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function phase(g){let h=Math.imul(g^0x9e3779b9,0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return ((h^(h>>>16))>>>0)/4294967296*TAU;}
  function face(p,a,b,c){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,n,n,n]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){p.tri.push([a,b,c,na,nb,nc],[a,c,d,na,nc,nd]);}
  // Profil axial fermé, rayons positifs, normales radiales continues et bouts plats.
  function tube(p,origine,axe,profil,n){
    const w=unit(axe),u=unit(cross(Math.abs(w[1])>.9?[0,0,1]:[0,1,0],w)),v=cross(w,u);
    const r=[],q=[];
    for(let i=0;i<n;i++){const a=TAU*i/n;r.push(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))));}
    for(const [h,rayon] of profil)q.push(r.map(d=>add(add(origine,mul(w,h)),mul(d,rayon))));
    for(let k=0;k<q.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,q[k][i],q[k][j],q[k+1][j],q[k+1][i],r[i],r[j],r[j],r[i]);}
    const fin=q[q.length-1];for(let i=1;i<n-1;i++){face(p,q[0][0],q[0][i+1],q[0][i]);face(p,fin[0],fin[i],fin[i+1]);}
  }
  function barre(p,a,b,r,n){const d=sub(b,a);tube(p,a,d,[[0,r],[Math.hypot(...d),r]],n);}
  // Tresse continue : anneaux dans le plan normal à la tangente locale.
  function corde(p,pts,r,n,ref=[0,0,1]){
    const rings=[],norm=[];
    for(let k=0;k<pts.length;k++){
      const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      const u=unit(cross(cross(w,ref),w)),v=cross(w,u);const ns=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(TAU*i/n)),mul(v,Math.sin(TAU*i/n))));
      norm.push(ns);rings.push(ns.map(d=>add(pts[k],mul(d,r))));
    }
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],norm[k][i],norm[k][j],norm[k+1][j],norm[k+1][i]);}
    const a=rings[0],b=rings[rings.length-1];for(let i=1;i<n-1;i++){face(p,a[0],a[i+1],a[i]);face(p,b[0],b[i],b[i+1]);}
  }
  // Chaque rangée de la toile conserve 1,50 m de longueur développée.
  // Deux modes de pli, déphasés en hauteur ; la chute reste libre.
  function toile(p,nu,nv,f,ph,ourlet){
    const grille=[],norm=[],longueur=1.5;
    for(let j=0;j<=nv;j++){
      const v=j/nv,ligne=[];
      let x=.078,y=4.94+.9*v,z=0;
      ligne.push([x,y,z]);
      // Integrer sur un pas commun : les deux LOD gardent la meme silhouette.
      for(let k=1;k<=70;k++){
        const u=(k-.5)/70,env=Math.sin(u*Math.PI/2),angle=TAU*(1.12*u+.30*v)+ph;
        const lacet=env*((.80+.35*f)*Math.cos(angle)+.20*Math.cos(2*angle+.8)*u)+.20*Math.sin(Math.PI*u)+.27*u*u*Math.sin(2*angle+v*1.1);
        const pente=-(.13+.56*(1-f))*u+env*(.10*Math.sin(angle+.5)+.07*(2*v-1))+.16*u*u*Math.sin(2*angle+.9);
        const ds=longueur/70;
        x+=ds*Math.cos(pente)*Math.cos(lacet);y+=ds*Math.sin(pente);z+=ds*Math.cos(pente)*Math.sin(lacet);
        if(k%(70/nu)===0)ligne.push([x,y,z]);
      }grille.push(ligne);
    }
    for(let j=0;j<=nv;j++)norm.push(grille[j].map((_,i)=>unit(cross(sub(grille[j][Math.min(nu,i+1)],grille[j][Math.max(0,i-1)]),sub(grille[Math.min(nv,j+1)][i],grille[Math.max(0,j-1)][i])))));
    const devant=grille.map(l=>l.map(a=>add(a,[0,0,.0013]))),derriere=grille.map(l=>l.map(a=>add(a,[0,0,-.0013])));
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      const a=norm[j][i],b=norm[j][i+1],c=norm[j+1][i+1],d=norm[j+1][i];
      quad(p,devant[j][i],devant[j][i+1],devant[j+1][i+1],devant[j+1][i],a,b,c,d);
      quad(p,derriere[j][i],derriere[j+1][i],derriere[j+1][i+1],derriere[j][i+1],mul(a,-1),mul(d,-1),mul(c,-1),mul(b,-1));
    }
    const bord=(i,j,k,l)=>{const a=devant[j][i],b=devant[l][k],c=derriere[l][k],d=derriere[j][i];face(p,b,a,d);face(p,b,d,c);};
    for(let i=0;i<nu;i++){bord(i,0,i+1,0);bord(i+1,nv,i,nv);}
    for(let j=0;j<nv;j++){bord(nu,j,nu,j+1);bord(0,j+1,0,j);}
    if(ourlet){for(const j of [0,nv])corde(ourlet,grille[j].filter((_,i)=>i%2===0),.004,3,[0,1,0]);}
  }
  B.poste[NOM]={placement:{recul:[2,4],pas:18,souplesse:.12,rayon:1.6,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const f=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(Math.abs(o.vent)):.7,ph=phase(seed(o.graine));
    const pieces=[];
    const p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
    const mat=p('mat',1.125,[.32,.29,.25]);
    tube(mat,[0,0,0],[0,1,0],loin?[[.12,.13],[.15,.064],[6,.024]]:[[.12,.13],[.135,.13],[.15,.064],[4.75,.043],[5.88,.033],[5.97,.033],[6,.024]],loin?6:10);
    const socle=p('socle',23,[.16,.145,.12]);
    tube(socle,[0,0,0],[0,1,0],loin?[[0,.20],[.12,.17]]:[[0,.20],[.085,.20],[.12,.17]],loin?6:10);
    if(!loin){const ancrage=p('ancrage',1.125,[.18,.16,.13]);for(let i=0;i<4;i++){const a=TAU*(i+.125)/4;tube(ancrage,[.102*Math.cos(a),.135,.102*Math.sin(a)],[0,1,0],[[0,.013],[.012,.013]],4);}}
    const poulie=p('poulie',1.25,[.27,.23,.19]);
    tube(poulie,[.061,5.91,.025],[0,0,1],loin?[[0,.035],[.034,.035]]:[[0,.036],[.008,.036],[.012,.025],[.022,.025],[.026,.036],[.034,.036]],loin?5:7);
    if(!loin){const axe=p('axe',1.125,[.18,.16,.13]);tube(axe,[.061,5.91,.020],[0,0,1],[[0,.013],[.044,.013]],6);barre(axe,[0,5.91,0],[.061,5.91,.042],.009,4);}
    const drisse=p('drisse',29.125,[.43,.37,.27]);
    if(loin){barre(drisse,[.083,1.15,.036],[.030,5.91,.042],.004,3);barre(drisse,[.030,5.91,.042],[.091,5.947,.042],.004,3);barre(drisse,[.091,5.947,.042],[.083,1.15,.036],.004,3);}
    else{corde(drisse,[[.083,1.15,.036],[.031,5.75,.042],[.026,5.91,.042],[.040,5.938,.042],[.080,5.942,.042],[.097,5.91,.042],[.078,5.84,0],[.078,4.94,0],[.083,1.15,.036]],.004,4);
      const acc=p('taquet',1.125,[.23,.20,.17]);barre(acc,[.044,1.18,.024],[.092,1.18,.044],.014,6);barre(acc,[.092,1.10,.044],[.092,1.26,.044],.009,6);
    }
    const toileRouge=p('toile',29.125,[.33,.038,.023]);
    const ourlet=loin?null:p('ourlets',29.125,[.245,.029,.019]);
    toile(toileRouge,loin?5:14,loin?2:8,f,ph,ourlet);
    // Bande de guindant en sangle ecrue, distincte de la drisse ronde.
    const sangle=p('sangle',29.125,[.47,.40,.29]);
    const q=[[.075,4.94,-.0035],[.099,4.94,-.0035],[.099,5.84,-.0035],[.075,5.84,-.0035],[.075,4.94,.0035],[.099,4.94,.0035],[.099,5.84,.0035],[.075,5.84,.0035]];
    for(const [a,b,c,d] of [[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){face(sangle,q[a],q[b],q[c]);face(sangle,q[a],q[c],q[d]);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
