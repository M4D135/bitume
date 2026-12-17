window.__analysePrairie=()=>{
  'use strict';
  const M=window.__prairie,decor=BITUME_JEU.scene.decor;
  const erreurs=[],resume={},images=[],exemples=[];
  const limites=[];
  const groupes=['324a7','13m','11m','reprise','virages'];
  const graine=(x,z)=>{
    let h=Math.imul(x,0x9e3779b1)^Math.imul(z,0x85ebca77);
    h=Math.imul(h^h>>>16,0x7feb352d);return(h^h>>>15)>>>0;
  };
  const clamp=x=>Math.max(0,Math.min(1,x)),lisse=x=>{const t=clamp(x);return t*t*(3-2*t)};
  const dedans=(u,x,y,z)=>{
    const w=u[3]*x+u[7]*y+u[11]*z+u[15];
    return w>2 && Math.abs(u[0]*x+u[4]*y+u[8]*z+u[12])<.97*w &&
                 Math.abs(u[1]*x+u[5]*y+u[9]*z+u[13])<.97*w;
  };
  const grille=()=>({images:0,pasMax:0,capMax:0,tuilesMax:0,comparaisons:0,brutes20:0,hausses20:0,apparitions35:0,nettes35:0,maximum:0,maxHausse:0,picTranche5m:0,
    pieds24:0,brins24:0,trous24:0,manques24:0,horsCarte24:0,retard22:0,comparaisons22:0,maxHausse22:0,maxArret:0});
  const large=()=>({images:0,tuilesMax:0,allocationMax:0,occupationMax:0,saturation:0,coupees:0,pieds:0,actifMax:0,
    candidats130:0,valides130:0,extremite133:0,controle133:0,defaut133:0,horsCarte133:0,bord133:0,sansTuile133:0,
    suivis:0,hausse20:0,maxHausse:0,apparitions:0,relatives20:0,maxRelative:0,masquesFaibles:0,pleinFaibleMax:0,largeurFaibleMax:0,
    normalisees:0,hausses20Normales:0,maxNormale:0,ecartMax:0,hauteursNulles:0});
  const largeurs={};
  const etat=decor.niveauEauA?{}:{rayonPied:0},habitat={};
  const memoire=new Map();
  function racine(x,z,cle){
    if(memoire.has(cle))return memoire.get(cle);
    const g=graine(x,z),X=(x+((g&255)+.5)/256)*.45,Z=(z+(((g>>>8)&255)+.5)/256)*.45;
    const sol=decor.surfaceHerbe(X,Z,etat);
    let p=null;
    if(sol){
      let densite=decor.ecologie?decor.ecologie.echantillonner(X,Z,habitat).herbe:1;
      if(sol.type==='accotement')densite=Math.max(.26,densite);
      const plein=lisse(densite/.32);
      if(plein>.00105)p={X,Y:sol.y,Z,plein,rx:sol.normal[0],rz:sol.normal[2],rayon:sol.rayonPied||0};
    }
    memoire.set(cle,p);
    return p;
  }
  let ancien;
  for(const v of M.vues){
    const {i,l,u,largeurs:w}=v,t=M.route.suite[i],s=resume[t.id]??=grille(),f=grille();
    if(ancien?.t.id!==t.id){ancien=null;memoire.clear()}
    const dx=ancien?Math.hypot(u[32]-ancien.u[32],u[34]-ancien.u[34]):0;
    const dc=ancien?t.yaw-ancien.t.yaw:0;
    const cap=Math.abs(Math.atan2(Math.sin(dc),Math.cos(dc)));
    if(Math.abs(dx-t.d)>.001||Math.hypot(u[32]-t.x,u[33]-t.y,u[34]-t.z)>.001||Math.abs((u[35]-100)-i/7)>.0001)erreurs.push('Pose '+i);
    if(u[193]!==1||Math.round(1/u[60])!==3420||Math.round(1/u[61])!==2146)erreurs.push('Profil '+i);
    if(w.length!==l.length*64)erreurs.push('Lecture '+i);
    const tuile=new Map();
    for(let n=0;n<l.length;n+=4){
      const cle=(l[n]>>3)*1048576+(l[n+1]>>3);
      let tab=tuile.get(cle);if(!tab){tab=[-1,-1,-1,-1];tuile.set(cle,tab)}
      const b=[0,1,3,4].indexOf(l[n+2]&255);
      if(b<0||tab[b]>=0)erreurs.push('Tuile '+i);
      tab[b]=n*64;
    }
    const cx=Math.floor(u[32]/.45),cz=Math.floor(u[34]/.45),pieds=new Map();
    const g=large(), cum=largeurs[t.id]??=large();
    g.images=1;g.tuilesMax=l.length/4;g.allocationMax=v.tampon;
    g.occupationMax=g.tuilesMax/v.limite;
    g.saturation=+(g.tuilesMax>=v.limite);
    g.coupees=+(v.n>v.tampon);
    let signature=2166136261;
    const totaux=new Float64Array(16),effectifs=new Uint32Array(16);
    const noter=(type,x,z,b,k,a,b2,d)=>{
      if(exemples.length<24)exemples.push({type,i,x,z,b,k,a,apres:b2,d});
    };
    f.images=1;f.pasMax=dx;f.capMax=cap;f.tuilesMax=l.length/4;
    for(let z=cz-328;z<=cz+328;z++)for(let x=cx-328;x<=cx+328;x++){
      const d2=(z-cz)**2+(x-cx)**2;
      if(d2>328**2 || d2>89**2&&((x|z)&3))continue;
      const cle=x*1048576+z,p=racine(x,z,cle);
      if(!p||!dedans(u,p.X,p.Y,p.Z))continue;
      const dist=Math.hypot(p.X-u[32],p.Y-u[33],p.Z-u[34]);
      if(dist>146.5)continue;
      signature=Math.imul(signature^graine(x,z)^Math.round(p.plein*1e5),16777619)>>>0;
      const tab=tuile.get((x>>3)*1048576+(z>>3));
      const hors=x<u[52]||x>=u[54]||z<u[53]||z>=u[55];
      const actuel=new Float32Array(16),precedent=ancien?.pieds.get(cle);
      if(dist<=24){
        f.pieds24++;
        if(hors)f.horsCarte24++;
      }
      const offset=4*((z&7)*8+(x&7)),classe=Math.min(15,Math.floor(dist/5));
      // Contrôle indépendant du brin 0 de la première bande, seul susceptible
      // d'atteindre 133 m. Reconstruire son décalage sur le plan tangent.
      if(dist>80 && dist<=134){
        g.pieds++;
        const a=graine(x+71,z+29),d=graine(x+457,z+73),rnd=graine(x+17,z+43);
        const dx=((((a&255)+.5)/512-.5)*.84+(((d&255)+.5)/256-.5)*.56)*p.rayon;
        const dz=(((((a>>>8)&255)+.5)/512-.5)*.84+((((d>>>8)&255)+.5)/256-.5)*.56)*p.rayon;
        const dy=-(dx*p.rx+dz*p.rz)/Math.sqrt(Math.max(.01,1-p.rx*p.rx-p.rz*p.rz));
        const R=Math.hypot(p.X+dx-u[32],p.Y+dy-u[33],p.Z+dz-u[34]);
        const P=.60*512*.215*(.90+.10*((rnd&255)+.5)/256);
        const attendu=p.plein*clamp(1-(R-P)/67),bord=Math.min(x+.5-u[52],z+.5-u[53],u[54]-x-.5,u[55]-z-.5);
        const base=tab?.[0]??-1,val=base>=0?w[base+offset]:0;
        if(val>0)g.actifMax=Math.max(g.actifMax,R);
        if(R>=130 && R<=133.05){
          g.candidats130++;
          if(val>0)g.valides130++;
          if(R>=132.5 && val>0)g.extremite133++;
        }
        if(attendu>.0011){
          g.controle133++;
          if(hors)g.horsCarte133++;
          if(bord<u[63])g.bord133++;
          if(base<0)g.sansTuile133++;
          if(!val)g.hauteursNulles++;
          const diff=Math.abs(val-attendu);
          g.ecartMax=Math.max(g.ecartMax,diff);
          if(diff>.0001){
            g.defaut133++;
            if(limites.length<10)limites.push({i,x,z,R,attendu,val,bord,base});
          }
        }
      }
      for(let b=0;b<4;b++){
        const debut=tab?.[b]??-1;
        if(dist<=24&&debut<0)f.manques24++;
        for(let k=0;k<4;k++){
          const idx=4*b+k;
          const val=debut>=0?w[debut+offset+k]:0;
          actuel[idx]=val;
          if(!Number.isFinite(val)||val<0||val>1.00001){if(erreurs.length<15)erreurs.push('Largeur invalide '+i);continue}
          if(dist<=24){
            f.brins24++;
            if(val<=0){f.trous24++;noter('trou',x,z,b,k,null,val,dist)}
            if(dist<=22&&val<p.plein-.0001){f.retard22++;noter('retard',x,z,b,k,p.plein,val,dist)}
          }
          if(!precedent||dist>133.05||dist>24&&((x|z)&3))continue;
          const old=precedent[idx],a=old/p.plein,b2=val/p.plein,dif=b2-a;
          g.suivis++;
          if(val-old>.2)g.hausse20++;
          g.maxHausse=Math.max(g.maxHausse,val-old);
          if(old<.05&&val>=.35)g.apparitions++;
          if(dif>.2){g.relatives20++;if(limites.length<14)limites.push({i,x,z,b,k,dist,old,val,plein:p.plein,a,b2,ancien:ancien.u[63],bord:Math.min(x+.5-u[52],z+.5-u[53],u[54]-x-.5,u[55]-z-.5)})}
          g.maxRelative=Math.max(g.maxRelative,dif);
          if(p.plein>=.02){
            g.normalisees++;
            if(dif>.2)g.hausses20Normales++;
            g.maxNormale=Math.max(g.maxNormale,dif);
          }else if(dif>.2){
            g.masquesFaibles++;g.pleinFaibleMax=Math.max(g.pleinFaibleMax,p.plein);
            g.largeurFaibleMax=Math.max(g.largeurFaibleMax,val);
          }
          if(dist>80)continue;
          f.comparaisons++;
          totaux[classe]+=dif;effectifs[classe]++;
          f.maximum=Math.max(f.maximum,val-old);f.maxHausse=Math.max(f.maxHausse,dif);
          if(t.d===0)f.maxArret=Math.max(f.maxArret,Math.abs(dif));
          if(dist<=22){f.comparaisons22++;f.maxHausse22=Math.max(f.maxHausse22,dif)}
          if(val-old>.2)f.brutes20++;
          if(dif>.2)f.hausses20++;
          if(a<.05&&b2>=.35){f.apparitions35++;noter('apparition',x,z,b,k,old,val,dist)}
          if(old<.05&&val>=.35)f.nettes35++;
        }
      }
      pieds.set(cle,actuel);
    }
    for(let j=0;j<16;j++)if(effectifs[j])f.picTranche5m=Math.max(f.picTranche5m,totaux[j]/effectifs[j]);
    for(const k of Object.keys(s))s[k]=/Max$|^max|^pic/.test(k)?Math.max(s[k],f[k]):s[k]+f[k];
    for(const k of Object.keys(cum))cum[k]=/Max$|^max/.test(k)?Math.max(cum[k],g[k]):cum[k]+g[k];
    images.push({i,id:t.id,signature,g,limiteTuiles:v.limite,pieds:pieds.size,plage:Math.max(u[192],u[194])-u[195],...f});
    ancien={t,u,pieds};
    v.largeurs=null;
  }
  for(const id of groupes){
    const s=resume[id];
    if(!s||!s.pieds24||!s.comparaisons||!s.comparaisons22){erreurs.push('Échantillon incomplet '+id);continue}
    if(s.trous24||s.manques24||s.horsCarte24||s.retard22)erreurs.push('Trou ou déficit proche '+id);
    if(id==='virages'&&s.capMax<.02)erreurs.push('Aucun virage');
  }
  return {resume,largeurs,limites,images,exemples,erreurs};
};
