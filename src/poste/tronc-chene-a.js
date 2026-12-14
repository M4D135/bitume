(function(B){'use strict';
  B.poste=B.poste||{};
  // Chêne de lisière, maquettes 01/05 : brun charbon en ombre,
  // longues plaques fendues et contreforts noyés dans le terrain.
  const NOM='tronc-chene-a', TAU=2*Math.PI;
  const Y=[0,.04,.12,.23,.38,.55,.78,1.02,1.28,1.54,1.8,2.1,2.4,2.7,3,3.3,3.65,4,4.35,4.67,5];
  const PALETTE=[ [.019,.013,.009], [.032,.023,.016], [.050,.036,.026], [.066,.048,.034], [.073,.056,.043], [.045,.038,.030], [.034,.031,.018], [.056,.044,.032] ];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function hash(s,a,b,c=0){
    let t=s^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b)^Math.imul(c+1,0xc2b2ae35);
    t=Math.imul(t^(t>>>16),0x7feb352d);t=Math.imul(t^(t>>>15),0x846ca68b);
    return ((t^(t>>>16))>>>0)/4294967296;
  }
  B.poste[NOM]={
    placement:{recul:[1.2,4.8],pas:7.5,souplesse:0,rayon:.99,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const pieces=[], parTeinte=[];
      function piece(k){
        if(!parTeinte[k]){
          const couleur=PALETTE[k].slice();
          // Bois sans feuillage : seules les traces d'humidité au pied varient.
          if(k===6){const f=saison==='printemps'?1.12:saison==='ete'?.86:saison==='hiver'?.78:1;couleur[1]*=f;}
          const noms=['crevasses','flancs','ecorce','plaques-claires','aretes-usees','plaques-grises','patine-pied','bois-coupe'];
          parTeinte[k]={nom:'poste-'+NOM+'-'+noms[k],tri:[],mat:26,couleur,groupe:NOM};pieces.push(parTeinte[k]);
        }
        return parTeinte[k];
      }
      // 16 plaques de largeur différente, 5 points par section : fond de
      // crevasse, paroi, épaule, crête, rebord. Pas de plaques superposées.
      const largeurs=Array.from({length:16},(_,i)=>.67+.66*hash(s,i,0));
      const total=largeurs.reduce((a,b)=>a+b,0), angles=[hash(s,0,1)*TAU];
      for(const w of largeurs)angles.push(angles[angles.length-1]+TAU*w/total);
      const racines=Array.from({length:6},(_,i)=>({a:angles[0]+i*TAU/6+.30*(hash(s,i,2)-.5),l:.30+.24*hash(s,i,3),w:.095+.085*hash(s,i,4),h:.31+.55*hash(s,i,5)}));
      const lignes=loin?[0,2,4,6,9,12,15,18,20]:Y.map((_,i)=>i);
      const colonnes=loin?Array.from({length:32},(_,i)=>5*(i>>1)+(i%2?3:0)):Array.from({length:80},(_,i)=>i);
      const n=colonnes.length, m=lignes.length, p=[], faces=[];
      const phase=TAU*hash(s,2,7), courbe=.034*(hash(s,3,7)-.5), courbeZ=.032*(hash(s,4,7)-.5);
      function point(j,k){
        const i=Math.floor(k/5), q=k%5, y0=Y[j];
        // Des fissures longitudinales serpentent et les joints de plaques
        // se décalent en hauteur (jamais une grille horizontale régulière).
        const ond=(i,y)=>.046*Math.sin(y*2.7+TAU*hash(s,i%16,8))+.027*Math.sin(y*6.1+TAU*hash(s,i%16,9));
        const a0=angles[i]+ond(i,y0), a1=angles[i+1]+ond(i+1,y0);
        const t=[0,.10,.34,.64,.90][q]+(q===0?0:.045*(2*hash(s,k,j,18)-1));
        const a=mix(a0,a1,t), marge=j===0||j===20?0:Math.min(y0-Y[j-1],Y[j+1]-y0);
        const y=y0+marge*.46*(2*hash(s,i,j,10)-1)+marge*.19*(2*hash(s,k,j,11)-1);
        // Diamètre 0,70 m à hauteur de poitrine, léger défilement.
        const corps=.353-.009*y+.009*Math.sin(a*3+phase)+.005*Math.sin(a*5-y*.8);
        let emp=.035*Math.exp(-y/.25);
        for(const r of racines){const d=Math.atan2(Math.sin(a-r.a),Math.cos(a-r.a));
          emp+=r.l*Math.exp(-.5*(d/r.w)**2)*Math.pow(Math.max(0,1-y/r.h),1.7);}
        const profondeur=.030+.018*hash(s,i,12);
        const usure=.32+.68*Math.sin(y0*3.9+TAU*hash(s,i,13))**2;
        const joint=hash(s,i,j,14)<.28?.037:0;
        const fourche=hash(s,i,Math.floor(j/2),19)<.24&&q===2?.023:0;
        const relief=[-profondeur*usure,-.009,.013,.024,.002][q]-joint*(q===0?.1:1)-fourche;
        const rad=corps+emp+relief*(loin?.70:1)+.010*(2*hash(s,k,j,15)-1); 
        const cx=courbe*y+.017*Math.sin(y*.75), cz=courbeZ*y+.014*Math.sin(y*1.1);
        return [cx+rad*Math.cos(a),y,cz+rad*Math.sin(a)];
      }
      for(const j of lignes)for(const k of colonnes)p.push(point(j,k));
      function teinte(j,k){
        const i=Math.floor(k/5), q=k%5;
        const r=hash(s,i,Math.floor(j/3),16), v=hash(s,k,j,17);
        if(j<5&&q>0&&q<4&&v<.17)return 6;
        if(loin){if(r<.19)return 1;if(r>.86)return 3;return 2;}
        if(q===0||q===4)return v<.49?0:v<.83?1:2;
        if(q===1)return r<.38?1:2;
        if(q===3)return r>.86&&v>.35?4:r<.19?5:r>.49?3:2;
        return hash(s,i,j,14)<.28?1:r<.20?5:r>.73?3:2;
      }
      const normals=p.map(()=>[0,0,0]);
      function face(a,b,c,k){
        const ids=[a,b,c], f=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
        faces.push({ids,f,k});
        for(let l=0;l<3;l++){
          const u=sub(p[ids[(l+1)%3]],p[ids[l]]),v=sub(p[ids[(l+2)%3]],p[ids[l]]);
          const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
          for(let d=0;d<3;d++)normals[ids[l]][d]+=f[d]*w;
        }
      }
      for(let j=0;j<m-1;j++)for(let k=0;k<n;k++){
        const a=j*n+k,b=j*n+(k+1)%n,c=b+n,d=a+n;
        // theta croissant autour de y : haut puis theta = normale extérieure.
        const col=teinte(lignes[j],colonnes[k]);
        const col2=!loin&&hash(s,colonnes[k],lignes[j],20)<.13&&col===2?3:col;
        if((j+k)%2){face(a,d,b,col);face(b,d,c,col2);}else{face(a,d,c,col);face(a,c,b,col2);}
      }
      const smooth=normals.map(unit);
      for(const {ids,f,k} of faces){
        const ns=ids.map(i=>{const u=smooth[i],d=dot(u,f);return d>.08?u:unit(u.map((v,a)=>v+(.14-d)*f[a]));});
        piece(k).tri.push([...ids.map(i=>p[i]),...ns]);
      }
      // Fermetures planes séparées pour ne pas arrondir les bouts du fût.
      for(const haut of [false,true]){
        const j=haut?m-1:0, pts=p.slice(j*n,(j+1)*n);
        const centre=[0,haut?5:0,0];for(const v of pts){centre[0]+=v[0]/n;centre[2]+=v[2]/n;}
        const normal=[0,haut?1:-1,0];
        for(let k=0;k<n;k++){
          const a=pts[k],b=pts[(k+1)%n];
          piece(haut?7:1).tri.push([centre,haut?b:a,haut?a:b,normal,normal,normal]);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
