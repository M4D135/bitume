(function(B){'use strict';B.poste=B.poste||{};
  // Afficheur mecanique Ferroview. Metres, RGB lineaire, lecture depuis -x.
  const palette={coque:[7.375,[.048,.038,.030]],liseret:[1.125,[.38,.22,.11]],
    facade:[17,[.070,.052,.040]],rouleaux:[7,[.022,.018,.015]],joues:[1.125,[.18,.105,.055]],
    chiffres:[16,[.94,.76,.53]],signe:[16,[1,.46,.085]],virgule:[16,[1,.46,.085]],unite:[17,[.62,.42,.23]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function mesh(piece,p,f,plat=false,orienter=true){
    const c=p.reduce((a,b)=>a.map((v,i)=>v+b[i]/p.length),[0,0,0]);
    const n=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{
      let v=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(orienter&&dot(v,sub(p[t[0]],c))<0){t=[t[0],t[2],t[1]];v=v.map(x=>-x);}
      v=unit(v);
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        n[i]=n[i].map((x,k)=>x+v[k]*angle);
      }
      return [t,v];
    });
    const l=n.map(unit);
    for(const [t,v] of faces)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>plat?v:(dot(l[i],v)>1e-8?l[i]:v))]);
  }
  // Anneaux convexes de meme nombre de sommets, fermes aux extremites.
  function loft(piece,rings,plat=false){
    const p=rings.flat(),n=rings[0].length,f=[];
    for(let i=1;i<n-1;i++)f.push([0,i,i+1]);
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const k=(rings.length-1)*n;
    for(let i=1;i<n-1;i++)f.push([k,k+i,k+i+1]);
    mesh(piece,p,f,plat);
  }
  function rect(x,y,z,w,h,r,k){
    if(!k)return [[x,y-h/2,z-w/2],[x,y-h/2,z+w/2],[x,y+h/2,z+w/2],[x,y+h/2,z-w/2]];
    const p=[];
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2,cx=z+(j===0||j===3?1:-1)*(w/2-r),cy=y+(j<2?1:-1)*(h/2-r);
      for(let i=0;i<=k;i++){
        const t=a+i*Math.PI/(2*k);p.push([x,cy+r*Math.sin(t),cx+r*Math.cos(t)]);
      }
    }
    return p;
  }
  function panneau(piece,y,z,w,h,r,front,back,k){
    if(!k){loft(piece,[rect(back,y,z,w,h,0,0),rect(front,y,z,w,h,0,0)],true);return;}
    const b=Math.min(.00065,(back-front)*.32,r*.45);
    loft(piece,[rect(back,y,z,w-2*b,h-2*b,r-b,k),rect(back-b,y,z,w,h,r,k),
      rect(front+b,y,z,w,h,r,k),rect(front,y,z,w-2*b,h-2*b,r-b,k)]);
  }
  const segs=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
  // Chaque tambour presente une portion cylindrique, axe horizontal z.
  function rouleau(piece,z,y,w,h,loin){
    const R=.024,face=dy=>.00125+R-Math.sqrt(R*R-dy*dy);
    if(loin){panneau(piece,y,z,w,h,0,.00165,.00355,0);return ()=>.00165;}
    const profil=[];
    for(let i=0;i<=8;i++){const dy=h*(i/8-.5);profil.push([face(dy),y+dy]);}
    profil.push([.0041,y+h/2],[.0041,y-h/2]);
    loft(piece,[-1,1].map(s=>profil.map(([x,v])=>[x,v,z+s*w/2])));
    return v=>face(v-y);
  }
  // Joue metallique continue, courbure echantillonnee pour ne pas traverser le tambour.
  function joue(piece,z,y,h,surface){
    const p=[],f=[],w=.00036,n=5;
    for(let i=0;i<n;i++){
      const v=y+h*.78*(i/(n-1)-.5),x=surface(v);
      p.push([x-.00019,v,z-w/2],[x-.00019,v,z+w/2],[x+.00010,v,z+w/2],[x+.00010,v,z-w/2]);
    }
    f.push([0,2,1],[0,3,2]);
    for(let j=0;j<n-1;j++)for(let i=0;i<4;i++){
      const a=4*j+i,b=4*j+(i+1)%4;f.push([a,b,b+4],[a,b+4,a+4]);
    }
    const k=4*(n-1);f.push([k,k+1,k+2],[k,k+2,k+3]);
    mesh(piece,p,f,false,false);
  }
  // Traits en relief, chanfreines au proche; pyramides fermees a face plane au loin.
  function trait(piece,a,b,t,surface,loin){
    const dz=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dz,dy),u=[dz/l,dy/l],v=[-u[1],u[0]];
    const m=[(a[0]+b[0])/2,(a[1]+b[1])/2],L=l/2,T=t/2;
    const contour=loin?[[-L,-T],[L,-T],[L,T],[-L,T]]:[[-L,0],[-L+T,-T],[L-T,-T],[L,0],[L-T,T],[-L+T,T]];
    const anneau=(echelle,relief)=>contour.map(([s,q])=>{
      const z=m[0]+echelle*(u[0]*s+v[0]*q),y=m[1]+echelle*(u[1]*s+v[1]*q);
      return [surface(y)+relief,y,z];
    });
    if(loin){const p=anneau(1,-.00032);p.push([surface(m[1])+.00020,m[1],m[0]]);
      mesh(piece,p,[[0,1,2],[0,2,3],[0,4,1],[1,4,2],[2,4,3],[3,4,0]],true);return;}
    loft(piece,[anneau(1,.00014),anneau(1,-.00018),anneau(.78,-.00043)]);
  }
  function glyph(piece,z,y,w,h,d,surface,loin){
    const t=w*.145;
    const hbar=(v)=>[[z-w*.39,y+v*h],[z+w*.39,y+v*h]];
    const vbar=(s,a,b)=>[[z+s*w*.46,y+a*h],[z+s*w*.46,y+b*h]];
    const bar={a:hbar(.46),g:hbar(0),d:hbar(-.46),b:vbar(1,.085,.38),c:vbar(1,-.38,-.085),
      e:vbar(-1,-.38,-.085),f:vbar(-1,.085,.38)};
    for(const c of segs[d])trait(piece,...bar[c],t,surface,loin);
  }
  const placement=Object.freeze({recul:Object.freeze([0,0]),pas:.09,souplesse:0,rayon:.045,raccord:0});
  B.poste['gap-display']={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    // Ecart signe en secondes, arrondi a la milliseconde; ecran X,Xxx s.
    // Saturation symetrique a 9,999 s pour garder les positions fixes.
    const ecart=Number.isFinite(o.ecart)?o.ecart:Number.isFinite(o.valeur)?o.valeur:1.234;
    const ms=Math.min(9999,Math.round(Math.min(9.999,Math.abs(ecart))*1000));
    const digits=[Math.floor(ms/1000),Math.floor(ms/100)%10,Math.floor(ms/10)%10,ms%10];
    const pieces=[],parNom=Object.create(null);
    const piece=nom=>{
      if(!parNom[nom]){const [mat,couleur]=palette[nom];const p={nom:'poste-gap-display-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'gap-display'};parNom[nom]=p;pieces.push(p);}
      return parNom[nom];
    };
    panneau(piece('coque'),.013,0,.084,.026,.004,.0033,.009,loin?0:4);
    if(!loin){panneau(piece('liseret'),.013,0,.082,.024,.0036,.00295,.004,3);
      panneau(piece('facade'),.013,0,.0802,.0222,.0030,.00255,.0034,3);}
    const positions=[[-.020,.013,.012,.018,.0085,.014],[-.001,.013,.012,.018,.0085,.014],
      [.012,.0108,.0088,.0136,.0061,.0104],[.022,.0108,.0088,.0136,.0061,.0104]];
    positions.forEach(([z,y,w,h,gw,gh],i)=>{
      const surface=rouleau(piece('rouleaux'),z,y,w,h,loin);
      glyph(piece('chiffres'),z,y,gw,gh,digits[i],surface,loin);
      if(!loin)for(const cote of [-1,1]){
        const bord=z+cote*(w/2-.00045);
        joue(piece('joues'),bord,y,h,surface);
      }
    });
    const fond=()=>loin?.0033:.00255;
    // Signe, virgule fixes hors tambours; unite en petit pictogramme s.
    trait(piece('signe'),[-.0357,.013],[-.0283,.013],.00145,fond,loin);
    if(!(ecart<0&&ms!==0))trait(piece('signe'),[-.032,.0093],[-.032,.0167],.00145,y=>fond(y)-.000055,loin);
    if(loin)trait(piece('virgule'),[-.0100,.0080],[-.0113,.0049],.00165,fond,true);
    else{
      trait(piece('virgule'),[-.0113,.0049],[-.0102,.00765],.00105,fond,false);
      trait(piece('virgule'),[-.01125,.00755],[-.00895,.00755],.00145,y=>fond(y)-.00008,false);
    }
    // s minuscule: trace oblique, et non le glyphe numerique 5.
    const s=[[.0351,.0129],[.0319,.0129],[.0311,.0113],[.0348,.0093],[.0342,.0076],[.0310,.0076]];
    for(let i=1;i<s.length;i++)trait(piece('unite'),s[i-1],s[i],.00072,y=>fond(y)-(i%2)*.000035,loin);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
