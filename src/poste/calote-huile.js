(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  // Placage sur le flanc droit d'un carter : X longitudinal, Y vertical,
  // Z sortant. L'origine est le pied du placage ; aucun carter n'est fourni.
  const placement={recul:[0,0],pas:.34,souplesse:0,rayon:.20,raccord:0};
  const palette={
    aureole:[17,[.128,.065,.028]],
    croute:[7,[.047,.023,.012]],
    brun:[17,[.072,.030,.011]],
    ambre:[17,[.10,.043,.013]],
    gras:[16,[.030,.015,.008]],
    glacis:[16,[.056,.025,.009]],
    poussiere:[18.125,[.155,.112,.073]],
    sable:[7,[.157,.112,.069]],
    suie:[7,[.067,.052,.036]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 145;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Film lenticulaire fermé : les deux éventails partagent un bord effilé.
  // Le pli du fond est séparé des normales lissées de la face visible.
  function tache(piece,r,n,x,y,rx,ry,z,h,angle,forme){
    const ca=Math.cos(angle),sa=Math.sin(angle),p=[];
    const phase=r()*TAU,phase2=r()*TAU,phase3=r()*TAU;
    const sommet=[x,y,z+h],fond=[x,y,0];
    for(let i=0;i<n;i++){
      const a=i*TAU/n,c=Math.cos(a),s=Math.sin(a);
      const irr=1+.15*Math.sin(3*a+phase)+.075*Math.cos(5*a+phase2)+.035*Math.sin(9*a+phase3);
      // Largeur des coulures variable le long de la gravité, pied effilé.
      const u=rx*irr*(c*(forme?.73+.26*s:1)+(forme?.16*s*s*s:0)),v=ry*s*irr;
      p.push([x+ca*u-sa*v,y+sa*u+ca*v,z]);
    }
    const normals=[],dessous=[];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      normals.push(unit(cross(sub(p[i],sommet),sub(p[j],sommet))));
      dessous.push(unit(cross(sub(p[j],fond),sub(p[i],fond))));
    }
    const top=normals.map((v,i)=>unit(add(v,normals[(i+n-1)%n])));
    const bot=dessous.map((v,i)=>unit(add(v,dessous[(i+n-1)%n])));
    const haut=unit(normals.reduce(add,[0,0,0])),bas=unit(dessous.reduce(add,[0,0,0]));
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      piece.tri.push([sommet,p[i],p[j],haut,top[i],top[j]],
        [fond,p[j],p[i],bas,bot[j],bot[i]]);
    }
  }
  B.poste['calote-huile']={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const pieces=[],parNom=Object.create(null);
    const piece=nom=>{
      if(!parNom[nom]){const [mat,couleur]=palette[nom];parNom[nom]={nom:'poste-calote-huile-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'calote-huile'};pieces.push(parNom[nom]);}
      return parNom[nom];
    };
    const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const nappes=[[-.077,.158,.068,.035,.15],[.043,.138,.050,.022,-.32],[.103,.187,.022,.014,-.40]];
    const centres=nappes.map(([x,y,rx,ry,a],i)=>{const r=tirage(1,i);return [x+.009*(r()-.5),y+.008*(r()-.5),rx*(.9+.15*r()),ry*(.9+.15*r()),a+.12*(r()-.5)];});
    centres.forEach(([x,y,rx,ry,a],i)=>{
      tache(piece(i===1?'ambre':'aureole'),tirage(2,i),loin?9:32,x,y,rx,ry,.00008,.00028,a,false);
      if(!loin||i!==2)tache(piece(i===1?'glacis':'gras'),tirage(3,i),loin?8:24,x-rx*.10,y+ry*.04,rx*.74,ry*.65,.00019,.00045,a+.13,false);
    });
    // Deux restes de film gras très étroits suivent les coulures anciennes.
    if(!loin){
      tache(piece('glacis'),tirage(3,3),12,-.101,.106,.0021,.032,.00032,.00048,.028,true);
      tache(piece('gras'),tirage(3,4),12,.034,.093,.0024,.025,.00032,.00054,.072,true);
    }
    const filets=[[-.101,.091,.0055,.057,.028],[-.046,.109,.0037,.043,-.055],[.034,.080,.0065,.054,.072],[.101,.151,.0035,.030,-.035]];
    filets.forEach(([x,y,rx,ry,a],i)=>{
      const r=tirage(4,i);if(loin&&i!==0&&i!==2)return;
      tache(piece(i%2?'ambre':'brun'),tirage(5,i),loin?9:24,x+.006*(r()-.5),y,rx*(.85+.22*r()),ry*(.92+.10*r()),.00009,.00039,a+.025*(r()-.5),true);
    });
    // Petits débordements séchés aux extrémités, dispersés autour des nappes.
    if(!loin)for(let i=0;i<8;i++){
      const r=tirage(10,i),[x,y,rx,ry,a]=centres[i%3];
      const t=TAU*(i*.381966+r()*.13),u=.78+.30*r(),w=.0015+.0045*r();
      const f=filets[i%4],X=i<4?f[0]+.006*(r()-.5):x+u*rx*Math.cos(t),Y=i<4?f[1]-f[3]*(.90+.14*r())-.006:y+u*ry*Math.sin(t);
      tache(piece(i%2?'ambre':'croute'),tirage(11,i),8,X,Y,w,w*(i<4?1.5:.35+.65*r()),.00012,.00032,i<4?.1:a+r()*TAU,i<4);
    }
    // Poussière fixée préférentiellement aux bords des nappes, zones mates
    // discontinues. Grains de dimensions millimétriques, jamais flottants.
    const nombre=loin?2:40;
    for(let i=0;i<nombre;i++){
      const r=tirage(6,i),[x,y,rx,ry,a]=centres[i%3];
      const t=TAU*(i*.381966+r()*.13)+.6*Math.sin(i),u=i%4===0?.34+.25*r():.62+.31*r();
      const X=x+u*rx*Math.cos(t),Y=y+u*ry*Math.sin(t);
      const w=.0010+.0039*r()*r();
      tache(piece(i%3===0?'poussiere':i%3===1?'suie':'sable'),tirage(7,i),5,X,Y,w,w*(.32+.62*r()),.00030,.00050,a+r()*TAU,false);
    }
    if(!loin)for(let i=0;i<10;i++){
      const r=tirage(8,i),[x,y,rx,ry]=centres[i%3],t=TAU*r(),u=.42+.42*r();
      const X=x+u*rx*Math.cos(t),Y=y+u*ry*Math.sin(t),w=.0007+.0018*r();
      tache(piece(i%2?'croute':'poussiere'),tirage(9,i),4,X,Y,w,w*(.4+.5*r()),.00036,.00052,r()*TAU,false);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
