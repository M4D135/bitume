(function(B){'use strict';B.poste=B.poste||{};
  const NOM='camera-bord-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  // Prismes chanfreines: x longitudinal, section y/z en sens direct.
  function section(y,z,h,w,k){return [[y+h,z+w-k],[y+h-k,z+w],[y-h+k,z+w],[y-h,z+w-k],[y-h,z-w+k],[y-h+k,z-w],[y+h-k,z-w],[y+h,z-w+k]];}
  function rect(y,z,h,w){return [[y+h,z+w],[y-h,z+w],[y-h,z-w],[y+h,z-w]];}
  function coque(p,rings,ferme=true){
    const n=rings[0].length;
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;quad(p,rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]);
    }
    if(ferme)for(let i=1;i<n-1;i++){
      face(p,rings[0][0],rings[0][i+1],rings[0][i]);
      const q=rings[rings.length-1];face(p,q[0],q[i],q[i+1]);
    }
  }
  function boite(p,x0,x1,y,z,h,w,k=0){
    const s=k?section(y,z,h,w,k):rect(y,z,h,w);
    coque(p,[x0,x1].map(x=>s.map(q=>[x,...q])));
  }
  // Tubes continus: normale radiale lisse, bouchons a normales propres.
  function tube(p,pts,rs,n,plat=1){
    const dirs=pts.map((q,i)=>unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)])));
    const ref=Math.abs(dirs[0][1])>.87?[0,0,1]:[0,1,0];
    let u=unit(cross(dirs[0],ref));
    const rr=[],nn=[];
    for(let j=0;j<pts.length;j++){
      const w=dirs[j];u=unit(sub(u,mul(w,dot(w,u))));const v=cross(w,u);
      rr.push([]);nn.push([]);
      for(let i=0;i<n;i++){
        const a=i*TAU/n,c=Math.cos(a),s=Math.sin(a);
        rr[j].push(add(pts[j],add(mul(u,rs[j]*c),mul(v,rs[j]*plat*s))));
        nn[j].push(unit(add(mul(u,c),mul(v,s/plat))));
      }
    }
    for(let j=0;j<rr.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;quad(p,rr[j][i],rr[j][k],rr[j+1][k],rr[j+1][i],nn[j][i],nn[j][k],nn[j+1][k],nn[j+1][i]);
    }
    for(let i=1;i<n-1;i++){face(p,rr[0][0],rr[0][i+1],rr[0][i],...Array(3).fill(mul(dirs[0],-1)));const j=rr.length-1;face(p,rr[j][0],rr[j][i],rr[j][i+1],...Array(3).fill(dirs[j]));}
  }
  function graine(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  B.poste[NOM]={placement:{recul:[2.2,5.5],pas:75,souplesse:0,rayon:.86,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    let g=graine(o.graine);const r=()=>{g=(Math.imul(g,1664525)+1013904223)>>>0;return g/4294967296;};
    const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
    const jambes=p('jambes',7.125,[.034,.039,.045]), metal=p('colliers',1.125,[.19,.18,.16]), pieds=p('pieds',7.25,[.047,.049,.048]);
    const tete=p('tete',7.375,[.048,.052,.054]), corps=p('corps',17,[.13,.14,.145]), toile=p('housse',29.125,[.037,.048,.055]);
    const couture=p('coutures',29.125,[.078,.087,.091]), objectif=p('objectif',1.125,[.085,.087,.084]), pare=p('pare-soleil',7.375,[.026,.028,.031]);
    const verre=p('lentille',1.25,[.012,.045,.050]), cable=p('cable',7.25,[.023,.024,.021]), commandes=p('commandes',7,[.014,.016,.017]);
    const n=loin?4:10, fin=loin?4:8;
    // Trépied vidéo: pieds déportés, tubes télescopiques et entretoises.
    const phase=.22+(r()-.5)*.24;
    for(let i=0;i<3;i++){
      const a=phase+i*TAU/3, d=[Math.cos(a),0,Math.sin(a)];
      const haut=add(mul(d,.075),[0,1.30,0]), bas=add(mul(d,.58),[0,.045,0]), joint=mix(haut,bas,.58);
      tube(jambes,[haut,joint],[.025,.020],n);tube(jambes,[mix(haut,bas,.54),bas],[.016,.013],n);
      if(!loin){const lat=[-d[2]*.026,0,d[0]*.026];tube(jambes,[add(haut,lat),add(joint,lat)],[.013,.011],fin);}
      tube(metal,[mix(haut,bas,.53),mix(haut,bas,.60)],[.031,.028],fin);
      tube(pieds,[[bas[0],0,bas[2]],[bas[0],.019,bas[2]],[bas[0],.057,bas[2]]],[.037,.039,.025],n);
      tube(metal,[[0,.54,0],mix(haut,bas,.64)],[.009,.008],fin);
      if(!loin)boite(commandes,joint[0]-.028,joint[0]+.028,joint[1],joint[2],.015,.034);
    }
    tube(tete,[[0,1.25,0],[0,1.35,0]],[.095,.072],n);
    if(!loin){tube(metal,[[0,1.35,0],[0,1.385,0]],[.065,.083],12);tube(jambes,[[0,.53,0],[0,1.27,0]],[.015,.015],8);}
    boite(tete,-.15,.15,1.375,0,.026,.097,loin?0:.012);
    // Bloc capteur et housse étanche: plis en relief, volume fermé par-dessous.
    boite(corps,-.36,.16,1.49,0,.107,.099,loin?0:.019);
    const xs=loin?[-.385,.12]:[-.385,-.348,-.29,-.205,-.105,-.015,.074,.12];
    const rings=xs.map((x,j)=>{
      const f=loin?0:(j%2?.003:-.0015), bord=j===0||j===xs.length-1;
      const h=bord?.112:.121+f,w=bord?.108:.127+f;
      return (loin?rect(1.515,0,h,w):section(1.515,0,h,w,.023)).map(([y,z],i)=>[x,y+(loin?0:(i===0||i===7?.003*Math.sin(j*1.7):0)),z]);
    });
    coque(toile,rings);
    if(!loin){
      for(const s of [-1,1]){
        tube(couture,xs.map((x,i)=>[x,1.445+.006*Math.sin(i*1.6),s*(.109+(i%2?.014:.009))]),xs.map(()=>.0028),5);
        boite(couture,-.29,-.12,1.517,s*.130,.019,.002,.001);
        boite(commandes,-.33,-.28,1.54,s*.131,.013,.008,.003);
      }
      // Poignée sur le dessus, sommet 1,70 m.
      tube(tete,[[-.28,1.62,0],[-.25,1.686,0],[.015,1.686,0],[.045,1.62,0]],[.014,.014,.014,.014],8);
      tube(commandes,[[-.32,1.52,-.09],[-.40,1.55,-.15],[-.44,1.55,-.15],[-.462,1.55,-.15]],[.025,.027,.036,.034],12);
      tube(pieds,[[-.462,1.55,-.15],[-.478,1.55,-.15]],[.034,.030],12);
      tube(tete,[[.045,1.355,.075],[-.18,1.27,.20],[-.48,1.17,.23]],[.012,.012,.014],8);
      tube(pieds,[[-.36,1.21,.218],[-.50,1.16,.232]],[.021,.021],10);
    }else{boite(tete,-.24,.02,1.686,0,.014,.016);boite(tete,-.27,-.12,1.65,0,.025,.014);tube(tete,[[.045,1.355,.075],[-.48,1.17,.23]],[.012,.020],4);tube(commandes,[[-.32,1.52,-.09],[-.44,1.55,-.15]],[.025,.035],4);}
    const cy=1.515;
    // Fût optique et verre en retrait; bagues et intérieur du capot distincts.
    tube(objectif,[[.10,cy,0],[.26,cy,0],[.295,cy,0]],[.072,.075,.087],loin?8:24);
    if(!loin){for(let i=0;i<5;i++){const x=.13+i*.027;tube(commandes,[[x,cy,0],[x+.009,cy,0]],[.080,.080],20);}}
    if(loin)tube(verre,[[.293,cy,0],[.300,cy,0]],[.061,.063],6);
    else tube(verre,[[.292,cy,0],[.299,cy,0],[.305,cy,0],[.309,cy,0]],[.063,.063,.050,.025],32);
    const S=loin?rect:section;
    const ext0=S(cy,0,.084,.103,.015),ext1=S(cy,0,.113,.145,.019);
    const int0=S(cy,0,.071,.087,.012),int1=S(cy,0,.104,.136,.015);
    const ring=(x,s)=>s.map(q=>[x,...q]);
    const ar=ring(.24,ext0),av=ring(.49,ext1),iv=ring(.49,int1),ir=ring(.26,int0);
    // Boucle annulaire: surface externe, lèvre, paroi interne et retour arrière.
    if(loin)coque(pare,[ar,av,iv,ir,ar],false);
    else{const bord=ring(.492,S(cy,0,.114,.146,.020)), dedans=ring(.492,int1);coque(pare,[ar,av,bord,dedans,iv,ir,ar],false);}
    // Câble de transmission: descend à côté du montant puis repose au sol.
    const phi=phase+TAU/3,dx=Math.cos(phi),dz=Math.sin(phi);
    const chemin=[[-.36,1.45,.07],[-.43,1.34,.12],[-.36,1.12,.15],[dx*.31,.73,dz*.31],[dx*.49,.26,dz*.49],[dx*.60,.035,dz*.60],[dx*.67,.011,dz*.67]];
    if(!loin){for(let i=1;i<=15;i++){const a=i*.35,rad=.11;chemin.push([dx*(.67+rad*Math.sin(a))-dz*rad*(1-Math.cos(a)),.011,dz*(.67+rad*Math.sin(a))+dx*rad*(1-Math.cos(a))]);}}
    const trajet=loin?chemin.filter((_,i)=>i!==1&&i!==2):[chemin[0],...chemin.slice(0,-1).flatMap((q,i)=>[mix(q,chemin[i+1],.25),mix(q,chemin[i+1],.75)]),chemin[chemin.length-1]];
    tube(cable,trajet,trajet.map(()=>.008),loin?4:8);
    return pieces.filter(a=>a.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
