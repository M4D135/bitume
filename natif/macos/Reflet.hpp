#pragma once
// Coordonnées de la passe principale, avant la symétrie du point de vue.
// Le reflet n’est échantillonné que sur la chaussée et les sols humides.
namespace bitume {
struct LimiteReflet {
    struct Triangle { V a,b,c; };
    struct Zone { V centre;float rayon;size_t debut,fin; };
    std::vector<Triangle> triangles;
    std::vector<Zone> zones;
    void preparer(const Decor& decor){
        triangles.clear();zones.clear();
        if(!decor.sommets||!decor.indices)return;
        auto donnees=static_cast<const uint8_t*>(decor.sommets.contents);
        auto indices=static_cast<const uint32_t*>(decor.indices.contents);
        auto point=[&](uint32_t i){
            float p[3];std::memcpy(p,donnees+20ul*i,sizeof p);
            return V{p[0],p[1],p[2]};
        };
        // Pour les quatre saisons, la recette 25 est un sol végétal.
        // Garder tout triangle mixte, y compris les bordures interpolées.
        auto sec=[&](uint32_t i){
            if(donnees[20ul*i+19]!=200)return false;
            if(decor.palettes){
                auto p=static_cast<const uint8_t*>(decor.palettes.contents)+4ul*i+3;
                for(int s=0;s<3;s++)if(p[s*decor.pasPalette]!=200)return false;
            }
            return true;
        };
        for(auto& l:decor.lots){
            if(l.type!=1)continue;
            size_t debut=triangles.size();
            for(size_t j=l.premier;j<size_t(l.premier)+l.nombre;j+=3){
                auto a=indices[j],b=indices[j+1],c=indices[j+2];
                if(sec(a)&&sec(b)&&sec(c))continue;
                triangles.push_back({point(a),point(b),point(c)});
            }
            if(debut<triangles.size())zones.push_back({V{l.x,l.y,l.z},l.rayon,debut,triangles.size()});
        }
    }
    NSUInteger premiereLigne(const Vue& v,NSUInteger hauteur)const{
        if(zones.empty())return 0;
        Champ champ(v);
        float pic=0;
        // projet() utilise la même focale et le même décalage temporel.
        // Le quotient y/z atteint son maximum sur un sommet pour z > 0.
        V haut=v.haut.xyz*v.haut.w+v.axe.xyz*v.decalage.y;
        for(const auto& l:zones){
            float portee=622.f+l.rayon;
            if(simd_length_squared(l.centre-v.oeil.xyz)>portee*portee||!champ.contient(l.centre,l.rayon))continue;
            for(size_t i=l.debut;i<l.fin;++i){
                auto& t=triangles[i];
                V a=t.a-v.oeil.xyz,b=t.b-v.oeil.xyz,c=t.c-v.oeil.xyz;
                V y={simd_dot(a,haut),simd_dot(b,haut),simd_dot(c,haut)};
                if(simd_reduce_max(y)<=0)continue;
                V z={simd_dot(a,v.axe.xyz),simd_dot(b,v.axe.xyz),simd_dot(c,v.axe.xyz)};
                if(simd_reduce_max(z)<=0)continue;
                // En cas de coupe par le plan proche, conserver tout le reflet.
                if(simd_reduce_min(z)<.05f)return 0;
                pic=std::max(pic,simd_reduce_max(y/z));
                if(pic>=1.f)return 0;
            }
        }
        // filmEau déplace la lecture verticale de 1,35 × 0,5 ×
        // (0,011 + 0,010 + 0,013) au plus. Ajouter quatre lignes
        // pour le filtrage bilinéaire, le MSAA et les arrondis.
        return NSUInteger(std::max(0.f,(.5f*(1.f-pic)-.024f)*hauteur-4.f));
    }
};
}
