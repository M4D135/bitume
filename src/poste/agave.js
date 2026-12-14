(function(B){
  'use strict';
  B.poste=B.poste||{};

  // Sierra, mètres : x avant, y haut, z droite. Couleurs déjà linéaires.
  // Types : 0 agave bleu ample, 1 agave vert compact, 2 figuier, 3 touffe sèche.
  // Chaque appel possède son générateur et ses maillages ; aucun état partagé.
  const PI=Math.PI, TAU=2*PI;
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return n>1e-20?mul(a,1/n):[0,1,0];};
  function hasard(graine){
    let s=graine>>>0;
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }

  B.poste['agave']={creer(options){
    const o=options&&typeof options==='object'?options:{};
    const type=Number.isFinite(o.type)?Math.max(0,Math.min(3,Math.trunc(o.type))):0;
    const niveau=Number.isFinite(o.niveau)&&o.niveau>=1?1:0;
    const graine=Number.isFinite(o.graine)?o.graine>>>0:43;
    const rnd=hasard(graine), pieces=[], lots=new Map();
    function lot(nom,couleur,mat=27){
      if(!lots.has(nom)){
        const p={nom:'poste-agave-'+type+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'agave'};
        lots.set(nom,p);pieces.push(p);
      }
      return lots.get(nom);
    }
    const sec=[lot('paille-ombre',[.22,.148,.073]),lot('paille',[.36,.259,.142]),
      lot('paille-claire',[.48,.367,.221]),lot('fibres',[.28,.197,.104])];
    const epine=lot('pointes',[.085,.057,.032],7);
    const liege=lot('souche',[.16,.112,.060],7);
    const bleus=[[.16,.255,.233],[.19,.286,.259],[.125,.211,.190],[.215,.305,.278]];
    const verts=[[.14,.213,.071],[.18,.259,.093],[.112,.181,.059],[.211,.276,.119]];
    const peau=(type===0?bleus:verts).map((c,i)=>lot('feuillage-'+i,c));

    // Maillages fermés. Lissage angulaire indépendant des séparations de couleur.
    function mailler(v,faces){
      const origine=v[0];
      let volume=0;
      for(const f of faces)volume+=dot(sub(v[f[0]],origine),cross(sub(v[f[1]],origine),sub(v[f[2]],origine)));
      if(volume<0)for(const f of faces){const t=f[1];f[1]=f[2];f[2]=t;}
      const normales=v.map(()=>[0,0,0]), normalesFaces=[];
      for(const f of faces){
        const n=unit(cross(sub(v[f[1]],v[f[0]]),sub(v[f[2]],v[f[0]])));
        normalesFaces.push(n);
        for(let j=0;j<3;j++){
          const a=sub(v[f[(j+1)%3]],v[f[j]]),b=sub(v[f[(j+2)%3]],v[f[j]]);
          const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
          normales[f[j]]=add(normales[f[j]],mul(n,angle));
        }
      }
      const ns=normales.map(unit);
      faces.forEach((f,i)=>{
        const n=normalesFaces[i];
        // Aux pointes très aiguës, garder la normale dans l'hémisphère extérieur.
        const lisses=f.slice(0,3).map(k=>dot(ns[k],n)<0? n:ns[k]);
        f[3].tri.push([v[f[0]],v[f[1]],v[f[2]],...lisses]);
      });
    }

    function cone(base,bout,rayon,p,segments=3){
      const d=unit(sub(bout,base)),u=unit(cross(d,Math.abs(d[1])<.9?[0,1,0]:[1,0,0])),w=cross(d,u);
      const v=[],f=[];
      for(let j=0;j<segments;j++)v.push(add(base,add(mul(u,rayon*Math.cos(j*TAU/segments)),mul(w,rayon*Math.sin(j*TAU/segments)))));
      v.push(bout);
      for(let j=0;j<segments;j++)f.push([j,(j+1)%segments,segments,p]);
      for(let j=1;j<segments-1;j++)f.push([0,j+1,j,p]);
      mailler(v,f);
    }
    function souche(hauteur,rayon){
      const n=niveau?4:8,v=[],f=[];
      for(let k=0;k<2;k++)for(let j=0;j<n;j++){
        const a=j*TAU/n,r=rayon*(k?.82:1);v.push([r*Math.cos(a),k*hauteur,r*Math.sin(a)]);
      }
      for(let j=0;j<n;j++){
        const k=(j+1)%n;f.push([j,j+n,k+n,liege],[j,k+n,k,liege]);
      }
      for(let j=1;j<n-1;j++)f.push([0,j,j+1,liege],[n,n+j+1,n+j,liege]);
      mailler(v,f);
    }

    function feuille(d,detail,seche=false){
      const r=[Math.cos(d.a),0,Math.sin(d.a)],u=[-r[2],0,r[0]];
      const etapes=detail?[0,.18,.38,.60,.81,.97]:[0,.49,.96];
      const n=detail?6:4,v=[],f=[];
      function section(t){
        const radial=d.base+d.portee*t;
        const y=d.y+(d.h-d.y)*t+d.arc*Math.sin(PI*t);
        const dy=d.h-d.y+d.arc*PI*Math.cos(PI*t);
        const normal=unit(add(mul(r,-dy),[0,d.portee,0]));
        const centre=add(add(mul(r,radial),[0,y,0]),mul(u,d.torsion*Math.sin(PI*t)*t));
        const largeur=d.largeur*(.36+.98*Math.sin(PI*Math.pow(t,.77)))*Math.pow(1-t,.56);
        const epaisseur=(.012+.075*d.largeur)*(1-.82*t)*(seche?.28:1);
        const creux=largeur*(seche?.08:.27);
        return {centre,normal,largeur,epaisseur,creux};
      }
      for(const t of etapes){
        const s=section(t),w=s.largeur,e=s.epaisseur,c=s.creux;
        const profil=detail?[[w,0],[0,-c],[-w,0],[-w,-e],[0,-c-e],[w,-e]]:
          [[w,0],[0,e*.22],[-w,0],[0,-c-e]];
        for(const [x,y] of profil)v.push(add(s.centre,add(mul(u,x),mul(s.normal,y))));
      }
      const bout=add(mul(r,d.base+d.portee),[0,d.h,0]),pointe=v.length;v.push(bout);
      for(let k=0;k<etapes.length-1;k++)for(let j=0;j<n;j++){
        const a=k*n+j,b=(k+1)*n+j,c=(k+1)*n+(j+1)%n,e=k*n+(j+1)%n;
        const p=seche?sec[d.teinte%4]:peau[d.teinte%4];
        f.push([a,b,c,p],[a,c,e,p]);
      }
      const dernier=(etapes.length-1)*n;
      for(let j=0;j<n;j++)f.push([dernier+j,pointe,dernier+(j+1)%n,seche?sec[d.teinte%4]:epine]);
      const p=seche?sec[d.teinte%4]:peau[d.teinte%4];
      if(detail)f.push([0,1,4,p],[0,4,5,p],[1,2,3,p],[1,3,4,p]);
      else f.push([0,1,2,p],[0,2,3,p]);
      mailler(v,f);
      if(detail&&!seche&&d.dents)for(const t of [.29,.50,.70]){
        const s=section(t);
        for(const signe of [-1,1]){
          const pied=add(s.centre,mul(u,signe*s.largeur));
          const pointeDent=add(pied,add(mul(u,signe*(.009+.045*d.largeur)),mul(r,.007)));
          cone(pied,pointeDent,.0028,epine);
        }
      }
    }

    function agave(){
      const rotation=rnd()*TAU,echelle=.92+.13*rnd();
      const retenues=new Set([0,1,2,3,4,5,6,7,12,17,22,25]);
      souche(.065*echelle,(type===0?.12:.09)*echelle);
      // Tirages identiques aux deux niveaux : le LOD ne change pas la plante.
      for(let i=0;i<26;i++){
        const age=i/25,ouverture=Math.pow(1-age,.78);
        const d={a:rotation+i*2.39996323+(rnd()-.5)*.17,
          base:.025+age*.015,y:.045+age*.09,
          portee:((type===0?1.06:.68)*ouverture+.055)*(.91+.15*rnd())*echelle,
          h:(.23+age*(type===0?.94:.87)+(rnd()-.5)*.07)*echelle,
          arc:(.27*ouverture+.015)*echelle,
          largeur:(type===0?.17:.095)*(.73+.34*rnd())*(1-.58*age)*echelle,
          torsion:(rnd()-.5)*.09,teinte:Math.floor(rnd()*4),dents:i<22};
        if(!niveau||retenues.has(i))feuille(d,!niveau);
      }
      if(!niveau)for(let i=0;i<3;i++)feuille({a:rotation+i*2.09+.4,base:.045,y:.045,
        portee:(type===0?.87:.60)*echelle,h:.065+i*.018,arc:.12,largeur:.043,
        torsion:.08,teinte:i},true,true);
    }

    function ellipsoide(base,d,u,w,h,largeur,profondeur,n,anneaux,p){
      const v=[base],f=[];
      for(let k=1;k<=anneaux;k++){
        const theta=PI*k/(anneaux+1),t=(1-Math.cos(theta))*.5;
        const s=Math.sin(theta),poire=.85+.23*t;
        for(let j=0;j<n;j++){
          const a=j*TAU/n;
          v.push(add(add(base,mul(d,h*t)),add(mul(u,largeur*s*poire*Math.cos(a)),mul(w,profondeur*s*Math.sin(a)))));
        }
      }
      const haut=v.length;v.push(add(base,mul(d,h)));
      for(let j=0;j<n;j++){
        const suivant=(j+1)%n;
        f.push([0,1+suivant,1+j,p]);
        for(let k=0;k<anneaux-1;k++){
          const a=1+k*n+j,b=1+k*n+suivant,c=b+n,e=a+n;
          f.push([a,b,c,p],[a,c,e,p]);
        }
        f.push([1+(anneaux-1)*n+j,1+(anneaux-1)*n+suivant,haut,p]);
      }
      mailler(v,f);
      return {v,f};
    }

    // Au loin, douze points de contour préservent l'ovale avec 24 triangles.
    function raquetteSimple(base,d,u,w,h,largeur,profondeur,p){
      const v=[],f=[];
      for(let j=0;j<12;j++){
        const a=j*TAU/12,t=(1-Math.cos(a))*.5;
        v.push(add(add(base,mul(d,h*t)),mul(u,largeur*Math.sin(a)*(.85+.23*t))));
      }
      v.push(add(add(base,mul(d,h*.5)),mul(w,profondeur)));
      v.push(add(add(base,mul(d,h*.5)),mul(w,-profondeur)));
      for(let j=0;j<12;j++)f.push([j,(j+1)%12,12,p],[(j+1)%12,j,13,p]);
      mailler(v,f);
    }

    // Intersection sur les vraies facettes, pour fixer les aréoles à la peau.
    function peauAuPoint(mesh,base,d,u,w,x,y,signe){
      let meilleur=-Infinity,resultat;
      for(const f of mesh.f){
        const q=f.slice(0,3).map(i=>sub(mesh.v[i],base));
        const a=q.map(p=>[dot(p,u),dot(p,d),dot(p,w)]);
        const ab=[a[1][0]-a[0][0],a[1][1]-a[0][1]],ac=[a[2][0]-a[0][0],a[2][1]-a[0][1]];
        const det=ab[0]*ac[1]-ab[1]*ac[0];if(Math.abs(det)<1e-14)continue;
        const dx=x-a[0][0],dy=y-a[0][1],b=(dx*ac[1]-dy*ac[0])/det,c=(ab[0]*dy-ab[1]*dx)/det;
        if(b< -1e-8||c< -1e-8||b+c>1+1e-8)continue;
        const z=a[0][2]*(1-b-c)+a[1][2]*b+a[2][2]*c;
        if(z*signe<=meilleur)continue;
        meilleur=z*signe;
        resultat={point:add(base,add(mul(d,y),add(mul(u,x),mul(w,z)))),
          normale:unit(cross(sub(q[1],q[0]),sub(q[2],q[0])))};
      }
      return resultat;
    }

    function figuier(){
      const rotation=rnd()*TAU,cs=Math.cos(rotation),sn=Math.sin(rotation);
      const tourner=p=>[p[0]*cs-p[2]*sn,p[1],p[0]*sn+p[2]*cs];
      const areole=lot('areoles',[.43,.345,.186]),fruit=lot('figues',[.255,.064,.051]);
      const spec=[[-1,0,0,.03,.57],[0,.77,-.42,-.57,.51],[0,.77,.44,.60,.55],
        [0,.91,.05,.06,.54],[1,.85,-.10,-.31,.40],[2,.84,.12,.43,.42],
        [3,.82,-.37,-.40,.43],[3,.87,.38,.46,.39],[2,.54,.67,.91,.35]];
      const pads=[];souche(.08,.063);
      for(let i=0;i<spec.length;i++){
        const [parent,at,cote,pente,taille]=spec[i];
        const ancetre=pads[parent];
        const base=ancetre?add(add(ancetre.base,mul(ancetre.d,ancetre.h*at)),mul(ancetre.u,ancetre.largeur*cote)):[0,.035,0];
        const d=unit(tourner([pente+(rnd()-.5)*.10,1,(rnd()-.5)*.20]));
        const pivot=(rnd()-.5)*.90,face=tourner([Math.sin(pivot),0,Math.cos(pivot)]);
        const u=unit(cross(d,face)),w=unit(cross(u,d));
        const h=taille*(.94+.10*rnd()),largeur=h*(.33+.045*rnd()),profondeur=.033+.012*rnd();
        const pad={base,d,u,w,h,largeur};pads.push(pad);
        if(niveau)raquetteSimple(base,d,u,w,h,largeur,profondeur,peau[i%4]);
        else{
          const mesh=ellipsoide(base,d,u,w,h,largeur,profondeur,14,5,peau[i%4]);
          // Flux réservé au détail : aucun tirage ne déplace les branches du LOD.
          const detail=hasard(graine^Math.imul(i+1,0x9e3779b9));
          for(const signe of [-1,1])for(let rangee=0;rangee<4;rangee++)for(let col=0;col<3;col++){
            const y=.20+rangee*.19+(detail()-.5)*.035;
            const x=(col-1)*.49+(rangee%2?.09:-.07)+(detail()-.5)*.08;
            const s=peauAuPoint(mesh,base,d,u,w,x*largeur*(.85+.23*y),h*y,signe);
            if(!s)continue;
            const pied=add(s.point,mul(s.normale,-.0015)),sommet=add(s.point,mul(s.normale,.0025));
            cone(pied,sommet,.0043,areole);
            if(col===1&&rangee%2===0){
              const depart=add(s.point,mul(s.normale,.002));
              cone(depart,add(depart,add(mul(s.normale,.022),mul(d,.008))),.0013,sec[2]);
            }
          }
        }
      }
      for(const i of [4,5,7]){
        const p=pads[i],base=add(p.base,mul(p.d,p.h*.96));
        ellipsoide(base,p.d,p.u,p.w,.105,.032,.031,niveau?4:8,niveau?1:2,fruit);
      }
    }

    function brin(d,detail,p){
      const r=[Math.cos(d.a),0,Math.sin(d.a)],u=[-r[2],0,r[0]];
      const ts=detail?[0,.29,.58,.82]:(d.tige?[0,.48,.80]:[0,.62]),v=[],f=[];
      for(const t of ts){
        const centre=add(d.base,add(mul(r,d.r*t*t),[0,d.h*(t-d.courbe*t*t),0]));
        const normal=unit(add(mul(r,-d.h*(1-2*d.courbe*t)),[0,2*d.r*t+.001,0]));
        const w=d.w*(1-t)*(.7+.5*t),ep=d.w*.14*(1-t);
        for(const [x,y] of [[w,0],[-w,0],[0,-ep]])v.push(add(centre,add(mul(u,x),mul(normal,y))));
      }
      const dernier=v.length;v.push(add(d.base,add(mul(r,d.r),[0,d.h*(1-d.courbe),0])));
      for(let k=0;k<ts.length-1;k++)for(let j=0;j<3;j++){
        const a=k*3+j,b=(k+1)*3+j,c=(k+1)*3+(j+1)%3,e=k*3+(j+1)%3;
        f.push([a,b,c,p],[a,c,e,p]);
      }
      f.push([0,1,2,p]);
      for(let j=0;j<3;j++)f.push([dernier-3+j,dernier,dernier-3+(j+1)%3,p]);
      mailler(v,f);
      return v[dernier];
    }

    function touffe(){
      const rotation=rnd()*TAU;
      for(let i=0;i<94;i++){
        const a=rotation+i*2.39996323+(rnd()-.5)*.30;
        const grand=i<14;
        const d={a,base:[.045*Math.cos(a*1.7),.007,.045*Math.sin(a*1.7)],
          r:(grand?.43:.12)+rnd()*(grand?.14:.29),h:(grand?.88:.38)+rnd()*.28,
          w:.0038+rnd()*.005,courbe:(grand?.60:.38)+rnd()*(grand?.12:.24)};
        const teinte=Math.floor(rnd()*4);
        if(!niveau||i<23)brin(d,!niveau,sec[teinte]);
      }
      const tiges=[];
      for(let i=0;i<6;i++){
        const a=rotation+i*2.39996323,d={a,base:[.018*Math.cos(a),.007,.018*Math.sin(a)],
          r:.08+.08*rnd(),h:1.28+.18*rnd(),w:.0019,courbe:.33,tige:true};
        tiges.push(d);
      }
      // Garder les plus hautes stabilise la silhouette, quelle que soit la graine.
      const hautes=new Set(tiges.slice().sort((a,b)=>b.h-a.h).slice(0,3));
      for(const d of tiges){
        if(niveau&&!hautes.has(d))continue;
        const sommet=brin(d,!niveau,sec[2]);
        if(!niveau)for(let j=0;j<5;j++){
          const angle=d.a+j*2.39996323,depart=add(sommet,[0,-.015-j*.022,0]);
          const bout=add(depart,[Math.cos(angle)*(.012+j*.006),.045,Math.sin(angle)*(.012+j*.006)]);
          cone(depart,bout,.001,sec[1]);
          ellipsoide(bout,[0,1,0],[1,0,0],[0,0,1],.028,.004,.0035,4,1,sec[j%3]);
        }
      }
    }

    if(type<2)agave();else if(type===2)figuier();else touffe();
    // Ancrage exact : les petites sections inclinées peuvent descendre de 1 mm.
    const points=new Set();let bas=Infinity;
    for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){points.add(t[i]);bas=Math.min(bas,t[i][1]);}
    for(const p of points)p[1]-=bas;
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
