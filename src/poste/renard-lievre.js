(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1));
  const palettes={
    renard:[[.38,.115,.035],[.59,.48,.34],[.036,.025,.019],[.012,.008,.005]],
    lievre:[[.235,.17,.105],[.46,.37,.25],[.072,.049,.034],[.013,.009,.006]],
    ecureuil:[[.30,.095,.037],[.56,.45,.32],[.19,.075,.031],[.012,.008,.005]]
  };
  const noms=['pelage','ventre','extremites','regard','jarres'];
  function alea(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};
  }
  // Balayage à sections elliptiques : deux pôles, anneaux non dégénérés.
  // x avant, y haut, z droite. Normales pondérées par angle, y compris
  // aux frontières de teinte (le maillage est construit avant son découpage).
  function atelier(pieces,animal,loin,saison){
    const par=[];
    const teinte=i=>{
      if(!par[i]){
        let couleur=(i===4?palettes[animal][0].map(c=>c*.72):palettes[animal][i]).slice();
        if((i===0||i===4)&&saison==='hiver')couleur=couleur.map((c,j)=>c*.78+[.08,.085,.081][j]);
        if((i===0||i===4)&&saison==='ete')couleur=couleur.map(c=>c*.92);
        if((i===0||i===4)&&saison==='printemps')couleur=couleur.map((c,j)=>c*.96+[.009,.008,.006][j]);
        par[i]={nom:'poste-renard-lievre-'+animal+'-'+noms[i],mat:7,couleur,groupe:'renard-lievre',tri:[]};pieces.push(par[i]);
      }return par[i];
    };
    function volume(profil,nb,choix,grain=0,pointu=false,poils=false){
      const p=[],f=[],anneaux=[];
      const n=loin?nb[1]:nb[0]+4;
      const rangs=[profil[0]];
      const cap=(a,b,t)=>a.map((v,k)=>k<3?v+(b[k]-v)*t:b[k]*Math.sqrt(t*(2-t)));
      if(!loin&&!pointu)rangs.push(cap(profil[0],profil[1],.38));
      for(let j=1;j<profil.length-1;j++){
        rangs.push(profil[j]);
        if(!loin&&j<profil.length-2){
          const a=profil[j-1],b=profil[j],c=profil[j+1],d=profil[j+2];
          rangs.push(b.map((v,k)=>(-a[k]+9*v+9*c[k]-d[k])/16));
        }
      }
      if(!loin&&!pointu)rangs.push(cap(profil.at(-1),profil.at(-2),.38));
      rangs.push(profil.at(-1));
      p.push(rangs[0].slice(0,3));
      for(let j=1;j<rangs.length-1;j++){
        const [x,y,z,h,l]=rangs[j];
        const w=unit(sub(rangs[j+1].slice(0,3),rangs[j-1].slice(0,3)));
        const u=unit(cross(Math.abs(w[2])>.94?[0,1,0]:[0,0,1],w)),v=cross(w,u);
        const ids=[];
        for(let k=0;k<n;k++){
          const a=k*TAU/n,ond=1+(loin?0:grain*(.6*Math.cos(3*a+j*.61)+.4*Math.sin(5*a-j*.79)));
          ids.push(p.length);p.push(add([x,y,z],add(mul(u,Math.cos(a)*Math.max(h,.0003)*ond),mul(v,Math.sin(a)*Math.max(l,.0003)*ond))));
        }anneaux.push(ids);
      }
      const fin=p.length;p.push(rangs.at(-1).slice(0,3));
      const col=(j,k)=>typeof choix==='function'?choix((j+.5)/anneaux.length,Math.cos((k+.5)*TAU/n),Math.sin((k+.5)*TAU/n)):choix;
      for(let k=0;k<n;k++){
        const m=(k+1)%n;f.push([0,anneaux[0][m],anneaux[0][k],col(0,k)]);
        for(let j=0;j<anneaux.length-1;j++){
          const a=anneaux[j][k],b=anneaux[j][m],c=anneaux[j+1][m],d=anneaux[j+1][k],t=col(j,k);
          f.push([a,b,c,t],[a,c,d,t]);
        }f.push([fin,anneaux.at(-1)[k],anneaux.at(-1)[m],col(anneaux.length-1,k)]);
      }
      const ns=p.map(()=>[0,0,0]);
      for(const [a,b,c] of f){
        const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
        for(const [i,j,k] of [[a,b,c],[b,c,a],[c,a,b]]){
          const u=sub(p[j],p[i]),v=sub(p[k],p[i]);
          ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
        }
      }
      const nn=ns.map(unit);
      // Les jarres sont des mèches courtes, tangentes à la surface, non des pics.
      // Échantillonnage stratifié indépendant du tirage d'orientation de l'animal.
      if(!loin&&poils){
        const accent=animal==='ecureuil'?2:4;
        let compteur=0;
        for(const [a,b,c,t] of f){
          if(t!==0||++compteur%4!==0)continue;
          const normal=unit(add(add(nn[a],nn[b]),nn[c]));
          const centre=mul(add(add(p[a],p[b]),p[c]),1/3);
          const tangente=unit(sub([-1,0,0],mul(normal,-normal[0])));
          if(Math.hypot(...tangente)<.1)continue;
          const cote=unit(cross(normal,tangente));
          const len=animal==='renard'?.019:animal==='lievre'?.011:.012, largeur=len*.10;
          const v=[add(centre,mul(cote,largeur)),add(centre,mul(cote,-largeur)),add(add(centre,mul(tangente,len)),mul(normal,len*.10)),add(centre,mul(normal,-len*.06))];
          for(const ids of [[0,1,2],[0,3,1],[0,2,3],[1,3,2]]){
            let [i,j,k]=ids;let n=unit(cross(sub(v[j],v[i]),sub(v[k],v[i])));
            const milieu=mul(v.reduce(add,[0,0,0]),.25);
            if(dot(n,sub(v[i],milieu))<0){[j,k]=[k,j];n=mul(n,-1);}
            teinte(accent).tri.push([v[i],v[j],v[k],n,n,n]);
          }
        }
      }
      for(const [a,b,c,t] of f){
        const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
        teinte(t).tri.push([p[a],p[b],p[c],...[a,b,c].map(i=>dot(nn[i],n)>1e-5?nn[i]:n)]);
      }
    }
    // Petits volumes lenticulaires, pointés dans le plan sagittal.
    const boule=(c,rx,ry,rz,teint,nb=[8,4])=>volume([
      [c[0]-rx,c[1],c[2],0,0],[c[0],c[1],c[2],ry,rz],[c[0]+rx,c[1],c[2],0,0]],nb,teint);
    function patte(chemin,teint,nb=[8,5]){volume(chemin,nb,teint,.025);}
    function oreille(a,b,base,ep,teint,nb=[10,5]){
      const d=sub(b,a), m=add(a,mul(d,.24)), k=add(a,mul(d,.70));
      volume([[...a,0,0],[...m,ep,base],[...k,ep*.63,base*.57],[...b,0,0]],nb,teint,.025,true);
    }
    return {volume,boule,patte,oreille};
  }
  const pied=(x,y,z)=>[x,y,z,0,0];
  function renard(a,fuite,loin){
    const {volume,boule,patte,oreille}=a, y=fuite?.37:.36;
    volume([[-.365,y-.025,0,0,0],[-.27,y,0,.105,.094],[-.14,y+.006,0,.119,.091],[.015,y+.015,0,.097,.076],[.14,y+.015,0,.124,.091],[.23,y+.045,0,.088,.069],[.31,y+.086,0,.072,.062],[.40,y+.066,0,.051,.041],[.49,y+.037,0,.025,.027],[.515,y+.034,0,0,0]], [14,6],(t,c,s)=>c<-.61+.065*Math.sin(t*56+s*12)||(t>.53&&c<-.18+.07*Math.sin(t*47+s*13))?1:0,.033,false,true);
    // Queue épaisse à la base moyenne, décroissante et pointe claire.
    const q=fuite?[[ -.24,y-.02,0,0,0],[-.39,y-.025,-.025,.062,.060],[-.57,y-.045,-.055,.084,.082],[-.75,y-.07,-.04,.061,.061],[-.88,y-.09,0,0,0]]:[[-.24,y-.02,0,0,0],[-.39,y-.04,-.015,.060,.056],[-.54,y-.12,-.06,.085,.078],[-.69,y-.20,-.11,.065,.060],[-.80,y-.22,-.13,0,0]];
    volume(q,[14,6],t=>t>.72?1:0,.12,false,true);
    for(const s of [-1,1]){
      const z=s*.069, p=s===1;
      const devant=fuite?(p?.38:.01):.17, arriere=fuite?(p?-.48:-.10):-.25;
      const lf=fuite&&!p?.095:0, lh=fuite&&p?.077:0;
      patte([[.16,y+.052,z,0,0],[.15,y-.065,z,.043,.039],[fuite?(p?.24:.08):.15,.16,z,.026,.025],[devant,.048+lf,z,.019,.019],[devant+.046,.021+lf,z,0,0]],(t)=>t>.39?2:0);
      patte([[-.22,y+.07,z,0,0],[-.21,y-.057,z,.060,.043],[-.14,.20,z,.035,.028],[arriere-.025,.096+lh,z,.023,.023],[arriere+.012,.021+lh,z,.021,.022],[arriere+.056,.021+lh,z,0,0]],t=>t>.48?2:0);
      oreille([.294,y+.101,s*.043],[.283,y+.252,s*.082],.046,.028,(t,c)=>t>.80||c>.35?2:c<-.55?1:0);
      boule([.369,y+.105,s*.050],.017,.010,.009,3);
      if(!loin){boule([.376,y+.108,s*.057],.0035,.0025,.0025,1,[6,3]);
        boule([devant+.020,.022+lf,z],.034,.018,.023,2,[8,4]);
        boule([arriere+.025,.020+lh,z],.034,.019,.023,2,[8,4]);
        for(let i=0;i<2;i++){
          const wx=.446+i*.015, wy=y+.044-i*.012, wz=s*(.038-i*.004);
          volume([[wx,wy,wz,0,0],[wx-.013,wy-.003,wz+s*.012,.00065,.00065],[wx-.035,wy-.010,wz+s*.025,0,0]],[4,3],2,0,true);
        }}
    }
    boule([.505,y+.034,0],.014,.016,.024,3);
  }
  function lievre(a,fuite,loin){
    const {volume,boule,patte,oreille}=a, y=fuite?.235:.215;
    volume([[-.245,y-.012,0,0,0],[-.179,y+.015,0,.120,.102],[-.07,y+.003,0,.104,.082],[.055,y+.012,0,.075,.062],[.117,y+(fuite?.045:.085),0,.072,.062],[.19,y+(fuite?.064:.126),0,.069,.056],[.246,y+(fuite?.047:.111),0,.037,.036],[.275,y+(fuite?.036:.098),0,0,0]],[14,6],(t,c)=>c<-.48?1:0,.045,false,true);
    volume([[-.176,y+.005,0,0,0],[-.245,y+.018,0,.044,.040],[-.284,y+.042,0,0,0]],[8,5],(t,c)=>c>.05?2:1,.08);
    for(const s of [-1,1]){
      const z=s*.064, p=s===1, x=fuite?(p?-.31:.10):-.09,lh=fuite&&p?.055:0;
      patte([[-.16,y+.065,z,0,0],[-.145,y-.008,z,.086,.051],[-.047,y-.063,z,.051,.039],[x-.048,.067+lh,z,.029,.026],[x+.026,.025+lh,z,.021,.026],[x+.097,.025+lh,z,0,0]],t=>t>.60?1:0,[10,5]);
      const fx=fuite?(p?.29:.12):.13,lf=fuite&&!p?.07:0;
      patte([[.085,y+.031,s*.045,0,0],[.094,y-.059,s*.047,.029,.024],[fx-.025,.065+lf,s*.052,.016,.017],[fx+.035,.018+lf,s*.052,0,0]],t=>t>.47?1:0,[8,5]);
      const base=[.155,y+(fuite?.111:.172),s*.035];
      const tip=fuite?[-.035,y+.205,s*.075]:[.121+(p?.027:-.01),y+.366,s*.052];
      oreille(base,tip,.014,.034,(t,c)=>t>.72?2:c<-.30?1:0,[12,5]);
      boule([.205,y+(fuite?.082:.145),s*.049],.017,.015,.008,3);
      if(!loin){boule([.209,y+(fuite?.087:.150),s*.055],.003,.003,.002,1,[6,3]);
        const wy=y+(fuite?.044:.106);
        for(let i=0;i<2;i++)volume([[.252-i*.006,wy-i*.006,s*.029,0,0],[.244-i*.009,wy-i*.008,s*.043,.0005,.0005],[.222-i*.007,wy-i*.012,s*.062,0,0]],[4,3],2,0,true);
      }
    }
    boule([.269,y+(fuite?.036:.098),0],.009,.008,.017,2);
  }
  function ecureuil(a,fuite,loin){
    const {volume,boule,patte,oreille}=a;
    const h=fuite?.125:.185;
    const corps=fuite?[[-.135,h,0,0,0],[-.085,h,0,.065,.057],[-.008,h+.012,0,.053,.045],[.07,h+.022,0,.045,.041],[.12,h+.04,0,.043,.038],[.164,h+.021,0,.022,.021],[.18,h+.018,0,0,0]]:[[-.115,.071,0,0,0],[-.07,.104,0,.069,.063],[-.036,.177,0,.064,.053],[.006,.235,0,.043,.041],[.061,.274,0,.048,.041],[.105,.271,0,.034,.030],[.143,.251,0,0,0]];
    volume(corps,[12,6],(t,c)=>c<-.28?1:0,.055,false,true);
    const q=fuite?[[-.10,h,0,0,0],[-.17,h+.026,0,.038,.033],[-.24,h+.08,-.012,.068,.052],[-.33,h+.08,-.021,.067,.051],[-.41,h+.055,-.035,.037,.031],[-.46,h+.032,-.041,0,0]]:[[-.09,.075,0,0,0],[-.17,.085,0,.039,.037],[-.225,.154,-.01,.066,.059],[-.245,.256,-.017,.078,.064],[-.224,.325,-.026,.061,.051],[-.170,.367,-.031,.039,.037],[-.120,.356,-.036,0,0]];
    volume(q,[14,6],(t,c)=>c<-.48?2:0,.15,false,true);
    for(const s of [-1,1]){
      const z=s*.047,p=s===1, x=fuite?(p?-.17:.025):.015;
      patte([[-.075,fuite?h+.025:.115,z,0,0],[-.063,fuite?h-.021:.065,z,fuite?.037:.045,.031],[x-.03,.038,z,.025,.024],[x+.044,.013,z,0,0]],0,[8,5]);
      const fx=fuite?(p?.18:.06):.097,fy=fuite?(p?.016:.052):.153;
      patte([[.032,fuite?h+.031:.219,s*.034,0,0],[.050,fuite?.081:.167,s*.048,.019,.018],[fx-.012,fy+.016,s*.032,.014,.013],[fx+.021,fy,s*.028,0,0]],t=>t>.55?2:0,[8,5]);
      const bx=fuite?.088:.050,by=fuite?h+.063:.305;
      oreille([bx,by,s*.024],[bx-.027,by+.051,s*.032],.017,.011,t=>t>.71?2:0,[8,4]);
      boule([fuite?.133:.092,fuite?h+.046:.286,s*.034],.011,.010,.006,3);
      if(!loin)boule([fuite?.136:.095,fuite?h+.049:.289,s*.038],.0025,.0025,.002,1,[6,3]);
    }
    boule([fuite?.174:.139,fuite?h+.018:.252,0],.008,.008,.013,3);
  }
  B.poste['renard-lievre']={
    placement:{recul:[2.5,9],pas:18,souplesse:0,rayon:1.55,raccord:0},
    // Trois individus à chaque appel ; pose 'fuite' ou 'arret' (défaut).
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,fuite=o.pose==='fuite';
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const r=alea(o.graine),pieces=[];
      for(const [animal,modele,x,z,az] of [['renard',renard,-.34,-.53,.08],['lievre',lievre,.45,.22,-.20],['ecureuil',ecureuil,-.18,.68,.34]]){
        const debut=pieces.length, a=atelier(pieces,animal,loin,saison);modele(a,fuite,loin);
        const lot=pieces.slice(debut),min=Math.min(...lot.flatMap(p=>p.tri.map(t=>Math.min(t[0][1],t[1][1],t[2][1]))));
        const angle=az+(r()-.5)*.12,co=Math.cos(angle),si=Math.sin(angle),s=.95+.10*r();
        const pos=(p,n)=>[p[0]*co-p[2]*si,p[1],p[0]*si+p[2]*co].map((v,i)=>n?v:i===0?v*s+x:i===1?(v-min)*s:v*s+z);
        for(const p of lot)p.tri=p.tri.map(t=>t.map((v,i)=>pos(v,i>=3)));
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
