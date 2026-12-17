#pragma once
#import <JavaScriptCore/JavaScriptCore.h>
#import <Foundation/Foundation.h>
#include <chrono>
#include <cstring>
#include <string>
#include <stdexcept>

// Les réceptions de NSURLSession passent par la file principale. Aucune
// entrée dans JavaScriptCore depuis un rappel système.
@protocol BTCourrier <NSObject>
@property (nonatomic,readonly) BOOL ouvert;
@property (nonatomic,readonly) BOOL perdu;
@property (nonatomic,readonly) NSUInteger attente;
- (void)ouvrir;
- (void)envoyer:(NSURLSessionWebSocketMessage*)message;
- (NSArray<NSURLSessionWebSocketMessage*>*)recevoir;
- (void)fermer;
@end

@interface BTSalonSocket : NSObject <BTCourrier,NSURLSessionWebSocketDelegate>
@property (nonatomic,strong) NSURLSession *session;
@property (nonatomic,strong) NSURLSessionWebSocketTask *socket;
@property (nonatomic,strong) NSMutableArray<NSURLSessionWebSocketMessage*> *recus;
@property (nonatomic) BOOL ouvert;
@property (nonatomic) BOOL perdu;
@property (nonatomic) NSUInteger attente;
@property (nonatomic) NSUInteger volume;
@end
@implementation BTSalonSocket
- (void)ouvrir {
    _recus=[NSMutableArray new];
    auto config=NSURLSessionConfiguration.ephemeralSessionConfiguration;
    config.timeoutIntervalForRequest=15;
    _session=[NSURLSession sessionWithConfiguration:config delegate:self delegateQueue:NSOperationQueue.mainQueue];
    _socket=[_session webSocketTaskWithURL:[NSURL URLWithString:@"wss://bitume.estrasse.fr/salon"]];
    _socket.maximumMessageSize=65536;
    [_socket resume];
}
- (void)URLSession:(NSURLSession*)s webSocketTask:(NSURLSessionWebSocketTask*)t didOpenWithProtocol:(NSString*)p {
    if(t==_socket){_ouvert=YES;[self lire];}
}
- (void)URLSession:(NSURLSession*)s task:(NSURLSessionTask*)t didCompleteWithError:(NSError*)e {
    if(t==_socket)_perdu=YES;
}
- (void)URLSession:(NSURLSession*)s webSocketTask:(NSURLSessionWebSocketTask*)t
     didCloseWithCode:(NSURLSessionWebSocketCloseCode)c reason:(NSData*)r {
    if(t==_socket)_perdu=YES;
}
- (void)lire {
    __weak BTSalonSocket *faible=self;
    [_socket receiveMessageWithCompletionHandler:^(NSURLSessionWebSocketMessage *m,NSError *e){
        BTSalonSocket *canal=faible;
        if(!canal.socket)return;
        canal.volume+=m.data.length+2*m.string.length;
        if(e || !m || canal.volume>1024*1024 || canal.recus.count>=512){canal.perdu=YES;return;}
        [canal.recus addObject:m];
        [canal lire];
    }];
}
- (NSArray<NSURLSessionWebSocketMessage*>*)recevoir {
    if(!_recus.count)return nil;
    auto lot=_recus;_recus=[NSMutableArray new];_volume=0;return lot;
}
- (void)envoyer:(NSURLSessionWebSocketMessage*)message {
    const auto taille=message.data.length+2*message.string.length;
    if(_attente+taille>1024*1024){_perdu=YES;return;}
    _attente+=taille;
    __weak BTSalonSocket *faible=self;
    [_socket sendMessage:message completionHandler:^(NSError *err){
        BTSalonSocket *canal=faible;
        canal.attente-=taille;
        if(err)canal.perdu=YES;
    }];
}
- (void)fermer {
    [_socket cancelWithCloseCode:NSURLSessionWebSocketCloseCodeNormalClosure reason:nil];
    _socket=nil;[_session invalidateAndCancel];_session=nil;_ouvert=NO;
}
@end

namespace bitume {
struct EtatSalon {
    bool ouvert=false,hote=false,connecte=false,confirmation=false,pret=false,depart=false,course=false;
    std::string code,message;
    int pilotes=0,machines=0,prets=0,joueurs=1,circuit=0,tours=3,difficulte=1,saison=2,vent=0,moment=1;
    float pluie=1;
};

class LiaisonSalon {
    id<BTCourrier> canal=nil;
    JSValue *gestion=nil;
    JSValue *appeler(NSString* fonction,NSArray* args=@[]) {
        JSValue *v=[gestion invokeMethod:fonction withArguments:args];
        if (JSValue *e=gestion.context.exception) {
            gestion.context.exception=nil;
            throw std::runtime_error(std::string("Salon BITUME : ")+e.toString.UTF8String+"\n"+e[@"stack"].toString.UTF8String);
        }
        return v;
    }
    void livrer(NSURLSessionWebSocketMessage *m) {
        if(m.string){appeler(@"entree",@[m.string]);return;}
        NSData *d=m.data;
        if (d.length<2 || d.length>65536)return;
        auto contexte=gestion.context.JSGlobalContextRef;
        auto t=JSObjectMakeTypedArray(contexte,kJSTypedArrayTypeUint8Array,d.length,nullptr);
        void *p=t?JSObjectGetTypedArrayBytesPtr(contexte,t,nullptr):nullptr;
        if (!p)throw std::runtime_error("Réception de la trame réseau impossible");
        std::memcpy(p,d.bytes,d.length);
        appeler(@"entree",@[[JSValue valueWithJSValueRef:t inContext:gestion.context]]);
    }
    void distribuer() {
        auto liste=appeler(@"sorties");
        int n=[liste[@"length"] toInt32];
        for(int i=0;i<n;++i){
            JSValue *m=liste[i];
            if (m.isString) {
                [canal envoyer:[[NSURLSessionWebSocketMessage alloc]initWithString:m.toString]];
            } else {
                const auto contexte=gestion.context.JSGlobalContextRef;
                auto t=JSValueToObject(contexte,m.JSValueRef,nullptr);
                auto taille=t?JSObjectGetTypedArrayByteLength(contexte,t,nullptr):0;
                void *p=taille?JSObjectGetTypedArrayBytesPtr(contexte,t,nullptr):nullptr;
                if(!p||taille>65536)throw std::runtime_error("Émission de la trame réseau impossible");
                auto data=[NSData dataWithBytes:p length:taille];
                [canal envoyer:[[NSURLSessionWebSocketMessage alloc]initWithData:data]];
            }
        }
    }
    NSArray *pneusSalon() const {return @[@(pneusDepart[0]),@(pneusDepart[1])];}
    static double maintenant(){
        return std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count();
    }
protected:
    void preparerSalon(JSContext *ctx) {gestion=ctx[@"salonMetal"];}
    void salonEnPiste() {if(salon.depart){salon.depart=false;salon.course=true;}}
public:
    EtatSalon salon;
    std::array<int,4> pneusDepart{-1,-1,-1,-1};
    ~LiaisonSalon(){[canal fermer];}
    void ouvrirSalon(std::string nom,std::string code="",int locaux=1,id<BTCourrier> transport=nil) {
        fermerSalon();
        for(char& c:code)if(c>='a'&&c<='z')c=char(c-32);
        if(!code.empty() && (code.size()!=4 || code.find_first_not_of("ABCDEFGHJKLMNPQRSTUVWXYZ")!=std::string::npos)){
            salon.message="Code de quatre lettres attendu";return;
        }
        if(locaux<1||locaux>2){salon.message="Un ou deux pilotes locaux";return;}
        canal=transport?:[BTSalonSocket new];
        salon.ouvert=true;salon.joueurs=locaux;salon.hote=code.empty();
        salon.message="Connexion…";
        appeler(@"ouvrir",@[@(nom.c_str()),@(code.c_str()),@(locaux),pneusSalon()]);
        [canal ouvrir];
    }
    void fermerSalon() {
        if(canal){
            [canal fermer];canal=nil;
            appeler(@"fermer");
        }
        salon={};
    }
    void annoncer(int circuit,int tours,int difficulte,float pluie,int saison,int vent,int moment){
        appeler(@"annoncer",@[@(circuit),@(tours),@(difficulte),@(pluie),@(saison),@(vent),@(moment)]);
    }
    void pretSalon(){if(canal)appeler(@"pret",@[pneusSalon()]);}
    bool actualiserSalon(double t=maintenant()){
        if(!canal)return false;
        @autoreleasepool {
            if(canal.perdu){fermerSalon();salon.message="Liaison interrompue";return true;}
            for(NSURLSessionWebSocketMessage *m in [canal recevoir])livrer(m);
            JSValue *v=appeler(@"actualiser",@[@(t),@(canal.ouvert),@(canal.attente)]);
            distribuer();
            if(v.isUndefined)return false;
            if([v[@"erreur"] toBool]){
                std::string raison=v[@"message"].toString.UTF8String;
                fermerSalon();salon.message=raison;return true;
            }
            salon.ouvert=[v[@"ouvert"] toBool];salon.hote=[v[@"hote"] toBool];
            salon.connecte=[v[@"connecte"] toBool];salon.confirmation=[v[@"confirmation"] toBool];
            salon.pret=[v[@"pret"] toBool];salon.depart=[v[@"depart"] toBool];salon.course=[v[@"course"] toBool];
            salon.code=v[@"code"].toString.UTF8String;salon.message=v[@"message"].toString.UTF8String;
            salon.pilotes=[v[@"pilotes"] toInt32];salon.machines=[v[@"machines"] toInt32];
            salon.prets=[v[@"prets"] toInt32];salon.joueurs=[v[@"joueurs"] toInt32];
            salon.circuit=[v[@"circuit"] toInt32];salon.tours=[v[@"tours"] toInt32];
            salon.difficulte=[v[@"difficulte"] toInt32];salon.pluie=[v[@"pluie"] toDouble];
            salon.saison=[v[@"saison"] toInt32];salon.vent=[v[@"vent"] toInt32];salon.moment=[v[@"moment"] toInt32];
            return true;
        }
    }
    int pasSalon(){return salon.course?[appeler(@"retard") toInt32]:0;}
};
} // namespace bitume
