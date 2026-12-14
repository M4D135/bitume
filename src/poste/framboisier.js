(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 38;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function face(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  // Cylindre conique à anneaux continus, normales radiales ; bouchons plans.
  function tube(p,pts,radii,n){const rings=[],norms=[];
    for(let k=0;k<pts.length;k++){
      const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(0,k-1)]));
      const u=unit(cross(w,Math.abs(w[0])<.9?[1,0,0]:[0,0,1])),v=cross(w,u);
      rings[k]=[];norms[k]=[];
      for(let j=0;j<n;j++){const a=j*TAU/n,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        let q=add(pts[k],mul(d,radii[k]));if(k===0&&pts[k][1]===0)q[1]=0;
        rings[k].push(q);norms[k].push(d);}
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n,a=rings[k][j],b=rings[k][l],c=rings[k+1][l],d=rings[k+1][j];
      const na=norms[k][j],nb=norms[k][l],nc=norms[k+1][l],nd=norms[k+1][j];
      face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);
    }
    const last=rings.length-1;
    for(const k of [0,last]){
      const q=rings[k],w=unit(cross(sub(q[1],q[0]),sub(q[2],q[0]))),nn=k===0?mul(w,-1):w;
      for(let j=1;j<n-1;j++)if(k===0)face(p,q[0],q[j+1],q[j],nn,nn,nn);else face(p,q[0],q[j],q[j+1],nn,nn,nn);
    }
  }
  // Octaèdre lissé pour une drupéole, un bouton ou un pétale.
  function ovo(p,c,x,y,z){const axes=[[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,-1,0],[0,0,-1]];
    const q=axes.map(a=>add(c,[a[0]*x,a[1]*y,a[2]*z]));
    const r=[0,5,3,2];for(let j=0;j<4;j++){const a=r[j],b=r[(j+1)%4];
      face(p,q[1],q[a],q[b],axes[1],axes[a],axes[b]);face(p,q[4],q[b],q[a],axes[4],axes[b],axes[a]);}
  }
  // Limbe fermé, denté, bombé sur sa nervure ; même bord sur les deux matières.
  // Les normales sont moyennées par face du limbe, pas à travers le pli du bord.
  function foliole(haut,bas,a,az,pente,L,W,loin,vrille){
    const d=unit([Math.cos(az),pente,Math.sin(az)]),s=unit(cross(d,[0,1,0])),u=cross(s,d);
    const v=add(mul(s,Math.cos(vrille)),mul(u,Math.sin(vrille))),n=cross(v,d);
    const profil=loin?[[0,0],[.44,1],[1,0],[.44,-1]]:
      [[0,0],[.19,.61],[.35,1],[.48,.64],[.68,.78],[1,0],[.69,-.79],[.48,-.66],[.35,-1],[.19,-.62]];
    const pts=profil.map(([t,w])=>add(a,add(mul(d,L*t),add(mul(v,W*w),mul(n,L*(.075*Math.sin(Math.PI*t)-.045*Math.abs(w)))))));
    const mid=add(a,add(mul(d,.43*L),mul(n,.105*L)));
    for(const [p,sign] of [[haut,1],[bas,-1]]){
      const c=add(mid,mul(n,sign*.00065)),f=[];
      for(let j=0;j<pts.length;j++){
        const k=(j+1)%pts.length;let normal=unit(cross(sub(pts[j],c),sub(pts[k],c)));
        f.push(mul(normal,sign));
      }
      const nc=unit(f.reduce(add,[0,0,0]));
      for(let j=0;j<pts.length;j++){
        const k=(j+1)%pts.length,na=unit(add(f[(j+pts.length-1)%pts.length],f[j])),nb=unit(add(f[j],f[k]));
        if(sign>0)face(p,c,pts[j],pts[k],nc,na,nb);else face(p,c,pts[k],pts[j],nc,nb,na);
      }
    }
  }
  const teintes={printemps:[[.075,.18,.034],[.105,.235,.047],[.139,.258,.063]],ete:[[.045,.123,.022],[.070,.158,.031],[.097,.184,.044]],automne:[[.13,.14,.026],[.225,.17,.035],[.15,.055,.021]]};
  B.poste['framboisier']={placement:{recul:[.65,3.8],pas:1.55,souplesse:.76,rayon:.93,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const hiver=saison==='hiver',p=[],registre=Object.create(null);
    function piece(nom,mat,couleur){if(!registre[nom]){registre[nom]={nom:'poste-framboisier-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'framboisier'};p.push(registre[nom]);}return registre[nom];}
    const tige=piece('cannes',26,hiver?[.116,.065,.038]:[.074,.095,.028]);
    const r0=rng(g),phase=r0()*TAU;
    for(let i=0;i<6;i++){
      const r=rng(g^Math.imul(i+1,0x9e3779b1)),az=phase+i*TAU/6+(r()-.5)*.49,d=radial(az),lat=radial(az+Math.PI/2);
      const H=i===0?1.5:1.16+.30*r(),ec=.38+.25*r(),root=add(mul(d,.035+.06*r()),mul(lat,(r()-.5)*.045));
      const canne=t=>add(root,add(mul(d,ec*t*t*t),add(mul(lat,.068*Math.sin(t*2.7)*(i%2?1:-1)),[vent*.12*t*t,H*(t+.21*Math.sin(Math.PI*t)),0])));
      const ts=loin?[0,.55,1]:[0,.25,.5,.75,1];
      const pts=ts.map(canne);
      tube(tige,pts,ts.map(t=>.008*(1-.82*t)),loin?3:5);
      const surCanne=t=>{const k=ts.findIndex(v=>v>=t);return k<1?pts[0]:mix(pts[k-1],pts[k],(t-ts[k-1])/(ts[k]-ts[k-1]));};
      if(!loin)for(let j=0;j<2;j++){
        const t=.18+j*.31,b=surCanne(t),a=az+j*2.4,dr=radial(a);
        const c=add(b,add(mul(dr,.015),[0,-.013,0]));
        // Aiguillons courts, recourbés vers le sol ; leur base est dans la canne.
        tube(tige,[b,c],[.0035,.0006],3);
      }
      if(hiver)continue;
      const nodes=loin?[.48,.79]:[.15,.31,.48,.65,.88];
      for(let j=0;j<nodes.length;j++){
        const t=nodes[j]+(loin?0:(r()-.5)*.045),a=surCanne(t),ang=az+(j%2?1:-1)*(.68+.65*r()),dr=radial(ang);
        const b=add(a,add(mul(dr,(loin?0:.082)*(.8+.3*r())),[0,loin?0:.018-.012*r(),0]));
        if(!loin)tube(tige,[a,b],[.0024,.0014],3);
        const L=(.164+.050*r())*(1-.32*t),w=.37+.05*r(),vr=(r()-.5)*1.48;
        const dessus=piece('feuille-'+(i+j)%3,27,teintes[saison][(i+j)%3]);
        const dessous=piece('revers',27,saison==='automne'?[.205,.213,.113]:[.22,.265,.182]);
        const fol=(base,angle,pente,long,larg,roll)=>foliole(dessus,dessous,base,angle,pente,long,larg,loin,roll);
        fol(b,ang,t>.81?-.15-.36*r():.04+.62*r(),L*1.12,L*w,vr);
        for(const sign of [-1,1]){
          fol(add(b,mul(dr,-.012)),ang+sign*(.93+.26*r()),-.36+.5*r(),L*.87,L*w*.80,vr+sign*.25);
          if(!loin&&(j===1||j===3))fol(mix(a,b,.64),ang+sign*(1.74+.21*r()),-.46+.40*r(),L*.65,L*w*.62,vr-sign*.23);
        }
      }
      if(saison==='printemps'||saison==='ete'||saison==='automne'){
        if(loin&&i%2)continue;
        if(saison==='automne'&&i%2)continue;
        const a=surCanne(.80),ang=az+.55*(i%2?1:-1),b=loin?a:add(a,add(mul(radial(ang),.115),[0,-.035,0]));
        if(!loin)tube(tige,[a,b],[.0019,.001],3);
        if(saison==='printemps'){
          const pet=piece('petales',27,[.72,.72,.56]);
          if(loin){ovo(pet,b,.012,.008,.012);continue;}
          const coeur=piece('coeur',27,[.31,.39,.073]);
          for(let k=0;k<5;k++){const a=k*TAU/5+az;ovo(pet,add(b,mul(radial(a),.008)),.006,.003,.006);}
          ovo(coeur,b,.005,.006,.005);
        }else{
          const fruit=piece('fruits',18.125,saison==='ete'?[.43,.017,.032]:[.29,.009,.023]);
          if(loin){ovo(fruit,add(b,[0,-.011,0]),.009,.013,.009);continue;}
          ovo(piece('calices',27,[.062,.121,.023]),b,.010,.0035,.010);
          // Douze drupéoles : couronne large, couronne décalée, deux au sommet pendant.
          for(let row=0;row<3;row++){
            const n=row===2?2:5,ray=row===0?.0077:row===1?.0066:.0035;
            const teinte=row===2?piece('fruits-ombre',18.125,saison==='ete'?[.32,.010,.025]:[.22,.006,.018]):fruit;
            for(let k=0;k<n;k++){const a=az+k*TAU/n+row*.61,rr=.0045+.0005*r();
              ovo(teinte,add(b,add(mul(radial(a),ray),[0,-.004-row*.0066,0])),rr,rr*1.12,rr);}
          }
        }
      }
    }
    return p;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
