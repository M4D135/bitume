(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='hetre-futaie-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 451;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])>.91?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Triangulation fermee. Normales lissees par angle, sans fusion entre organes.
  function mesh(piece,p,f,feuillage=false){
    const ns=p.map(()=>[0,0,0]), underside=p.map(()=>[0,0,0]), normals=[];
    for(const t of f){
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));normals.push(n);
      const accum=feuillage&&normals.length%2===0?underside:ns;
      for(let j=0;j<3;j++){const a=sub(p[t[(j+1)%3]],p[t[j]]),b=sub(p[t[(j+2)%3]],p[t[j]]);const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));accum[t[j]]=add(accum[t[j]],mul(n,angle));}
    }
    const smooth=ns.map(a=>Math.hypot(...a)>0?unit(a):[0,1,0]), smooth2=underside.map(a=>Math.hypot(...a)>0?unit(a):[0,1,0]);
    f.forEach((t,i)=>{const n=normals[i],s=feuillage&&i%2?smooth2:smooth;piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(s[j],n)>1e-6?s[j]:n)]);});
  }
  // Futs et rameaux continus : anneaux elliptiques, empattement, plis d'ecorce.
  function tube(piece,centres,rayons,n,phase,bark){
    const p=[],f=[],m=centres.length;
    const dir=unit(sub(centres[m-1],centres[0])),ref=Math.abs(dir[1])>.72?[1,0,0]:[0,1,0];
    for(let k=0;k<m;k++){
      const w=unit(sub(centres[Math.min(k+1,m-1)],centres[Math.max(0,k-1)]));
      const u=bark?[1,0,0]:unit(cross(ref,w)),v=bark?[0,0,-1]:cross(w,u);
      for(let j=0;j<n;j++){
        const a=TAU*j/n, y=centres[k][1];
        const relief=bark?1+.035*Math.sin(5*a+phase+.38*y)+.019*Math.sin(9*a-1.7*y)+.045*Math.sin(13*y+3*a)*Math.exp(-Math.pow((y-5.2)/2.9,2))+.20*Math.exp(-y/.48)*Math.cos(6*a+phase):1+.035*Math.sin(3*a+phase+k*.42);
        p.push(add(centres[k],add(mul(u,rayons[k]*relief*Math.cos(a)),mul(v,rayons[k]*relief*Math.sin(a)*.95))));
      }
    }
    for(let k=0;k<m-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n,c=a+n,d=b+n;f.push([a,b,d],[a,d,c]);}
    p.push(centres[0],centres[m-1]);for(let j=0;j<n;j++){const i=(j+1)%n;f.push([m*n,i,j],[m*n+1,(m-1)*n+j,(m-1)*n+i]);}
    mesh(piece,p,f);
  }
  // Feuille ovale pliee sur une nervure, bords ondules et dessous bombe.
  // A distance, le meme bouquet devient une feuille composite volumique.
  function feuille(piece,a,d,L,W,phase,n){
    const w=unit(d),[u0,v0]=frame(w),u=add(mul(u0,Math.cos(phase)),mul(v0,Math.sin(phase))),v=cross(w,u);
    const pt=(t,x,z)=>add(a,add(mul(w,L*t),add(mul(u,W*x),mul(v,L*z))));
    const p=n===6?[pt(0,0,0),pt(.26,.39,-.025),pt(.64,.50,.015),pt(1,0,-.10),pt(.67,-.46,-.025),pt(.29,-.40,.035)]:[pt(0,0,0),pt(.48,.50,-.04),pt(1,0,-.11),pt(.56,-.49,.025)];
    p.push(pt(.45,0,.052),pt(.49,0,-.035));const f=[];
    // La normale de la boucle est -v (w x u = v); les deux coques sont opposees.
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([n,k,j],[n+1,j,k]);}mesh(piece,p,f,true);
  }
  const palettes={
    printemps:[[.073,.115,.021],[.129,.204,.039],[.219,.292,.061],[.047,.082,.017]],
    ete:[[.031,.057,.012],[.064,.104,.019],[.107,.145,.028],[.022,.031,.007]],
    automne:[[.150,.096,.016],[.36,.196,.035],[.62,.36,.06],[.105,.050,.020]],
    hiver:[[.105,.054,.022],[.177,.081,.027],[.249,.121,.037],[.062,.034,.016]]
  };
  B.poste[NOM]={placement:{recul:[3.8,14],pas:5.7,souplesse:.20,rayon:5.0,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],table=Object.create(null),tir=(a,b)=>rng(g^Math.imul(a,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      function piece(n,mat,couleur){if(!table[n]){table[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[n]);}return table[n];}
      const r=tir(1,0),phase=r()*TAU,dx=(r()-.5)*.24,dz=(r()-.5)*.24;
      const axe=y=>[dx*(y/20)**1.4+.045*Math.sin(y*.45)*y/20,y,dz*(y/20)**1.4+.035*Math.sin(y*.52)*y/20];
      const rad=y=>.305*(1-y/20)**.71+.017+.14*Math.exp(-y/.27);
      const ys=lod===0?[0,.13,.35,.65,1.05,1.7,2.6,3.05,3.8,5.1,5.45,6.6,7.3,8.0,9.0,10.5,12,13.6,15.2,16.9,18.3,20]:lod===1?[0,.35,1.7,5,9,12.5,16.5,20]:[0,.5,9,15.5,20];
      const tronc=piece('tronc',26,[.112,.105,.093]);
      tube(tronc,ys.map(axe),ys.map(rad),[16,8,5][lod],phase,true);
      const bois=piece('charpente',26,[.082,.071,.055]);
      const sites=[];
      for(let i=0;i<12;i++){
        const q=tir(2,i),y=9.12+i*.655+.16*q(),a=phase+i*2.39996323+.48*(q()-.5);
        const l=(1.68+.98*Math.sin(Math.PI*(i+.7)/13))*(.87+.22*q()),h=.78+1.00*q();
        const a0=axe(y),a1=add(a0,radial(a,.20*l,.13)),a2=add(a0,radial(a+.12,.52*l,h*.31));
        const a3=add(a0,radial(a+.18,.79*l,h*.63)),a4=add(a0,radial(a+.24,l,h));
        const path=[a0,a1,a2,a3,a4],rr=(.113-.0035*i)*(.89+.2*q());
        if(lod===0)tube(bois,path,[rr,rr*.83,rr*.56,rr*.32,.014],7,a,false);
        else if(lod===1)tube(bois,[a0,a2,a4],[rr,rr*.56,.014],4,a,false);
        else if(i%2===0)tube(bois,[a0,a4],[rr,.014],3,a,false);
        for(let j=0;j<3;j++){
          const s=tir(3,i*3+j),base=path[j+1],b=a+(j%2?1:-1)*(.64+.55*s()),len=(.76+.47*s())*(1-.025*i);
          const mid=add(base,radial(b,len*.58,.40+.24*s())),end=add(base,radial(b,len,.81+.43*s()));
          if(lod===0)tube(bois,[base,mid,end],[rr*.43,rr*.24,.009],5,b,false);
          else if(lod===1)tube(bois,[base,end],[rr*.39,.009],3,b,false);
          for(let k=0;k<2;k++){
            const z=tir(4,i*6+j*2+k),c=b+(k?1.56:-.76)+.65*(z()-.5),start=k?mid:end;
            const fin=add(start,radial(c,.60+.35*z(),.20+.50*z()));
            if(lod===0)tube(bois,[start,fin],[.013,.0035],3,c,false);
            sites.push({start,fin,a:c,bas:i});
          }
        }
      }
      // Fleche de la cime : six petites pousses terminales, raccordees au leader.
      for(let i=0;i<6;i++){
        const q=tir(5,i),y=17.85+i*.245,a=phase+i*2.39996323+.4*q(),start=axe(y),fin=add(start,radial(a,.65-.047*i,.53+.11*q()));
        if(lod===0)tube(bois,[start,fin],[.025,.004],3,a,false);
        sites.push({start,fin,a,bas:12});
      }
      for(let i=0;i<sites.length;i++){
        if(lod===2&&i%2)continue;
        const site=sites[i],count=[13,3,1][lod];
        for(let j=0;j<count;j++){
          const q=tir(6,i*13+j),keep=q();
          if(saison==='hiver'&&(site.bas>5||keep>.30))continue;
          const t=lod===2?.69:(j+.2+.63*q())/count;
          const a=site.a+(q()-.5)*2.95+.32*Math.sin(j*2.4);
          const base=add(mix(site.start,site.fin,t),radial(a+1.57,(q()-.5)*.43,(q()-.5)*.34));
          const len=[j%2?.54:.76,1.05,1.40][lod]*(.72+.48*q());
          const d=radial(a,1,(-.67+1.42*q())*(site.bas===12?.4:1));d[0]+=.16*vent;
          const teinte=Math.min(3,Math.floor(q()*4));
          const p=piece('feuilles-'+teinte,27,palettes[saison][teinte]);
          feuille(p,base,d,len,len*(.62+.23*q()),2.8*(q()-.5)+.46,lod===0&&j%2===0?6:4);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
