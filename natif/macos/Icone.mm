// Source vectorielle de l'icône du bundle. Les petites tailles sont
// rastérisées à leur résolution de destination par CoreGraphics.
#import <AppKit/AppKit.h>
static bool dessiner(int n, NSString* path) {
    auto espace=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    auto c=CGBitmapContextCreate(nullptr,n,n,8,4*n,espace,kCGImageAlphaPremultipliedLast);
    if(!c){CGColorSpaceRelease(espace);return false;}
    CGContextTranslateCTM(c,0,n);CGContextScaleCTM(c,n/1024.,-n/1024.);
    auto plaque=CGPathCreateWithRoundedRect(CGRectMake(91,91,842,842),192,192,nullptr);
    CGContextAddPath(c,plaque);CGContextClip(c);
    CGFloat fond[]={.46,.20,.11,1,.21,.115,.084,1,.065,.043,.039,1,.22,.102,.049,1};
    auto grad=CGGradientCreateWithColorComponents(espace,fond,nullptr,4);
    CGContextDrawLinearGradient(c,grad,{512,91},{512,933},0);CGGradientRelease(grad);
    // Deux bandes de livrée courent sous le monogramme.
    for(int k=0;k<2;k++){
        CGContextSetRGBFillColor(c,k?1:.87,k?.62:.162,k?.18:.047,1);
        CGFloat y=k?838:716;
        CGContextMoveToPoint(c,65,y);
        CGContextAddCurveToPoint(c,352,y-21,645,y+10,954,y-195);
        CGContextAddLineToPoint(c,954,y-(k?173:92));
        CGContextAddCurveToPoint(c,671,y+(k?20:98),351,y+(k?0:80),65,y+(k?19:96));
        CGContextClosePath(c);CGContextFillPath(c);
    }
    CGContextSetRGBStrokeColor(c,1,.78,.49,.5);CGContextSetLineWidth(c,11);
    CGContextAddPath(c,plaque);CGContextStrokePath(c);
    CGPathRelease(plaque);
    auto police=CTFontCreateWithName(CFSTR("AvenirNext-Heavy"),595,nullptr);
    UniChar lettre='B';CGGlyph glyphe;
    CTFontGetGlyphsForCharacters(police,&lettre,&glyphe,1);
    auto forme=CTFontCreatePathForGlyph(police,glyphe,nullptr);
    auto r=CGPathGetBoundingBox(forme);
    CGContextTranslateCTM(c,514,462);
    CGContextConcatCTM(c,CGAffineTransformMake(466/r.size.width,0,108/r.size.height,-422/r.size.height,0,0));
    CGContextTranslateCTM(c,-CGRectGetMidX(r),-CGRectGetMidY(r));
    CGContextSetRGBFillColor(c,1,.921,.814,1);
    CGContextSetShadow(c,CGSizeMake(0,n*.012),n*.011);
    CGContextAddPath(c,forme);CGContextFillPath(c);
    CGPathRelease(forme);CFRelease(police);
    auto image=CGBitmapContextCreateImage(c);
    auto png=[[[NSBitmapImageRep alloc] initWithCGImage:image] representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
    bool ok=[png writeToFile:path atomically:YES];
    CGImageRelease(image);CGContextRelease(c);CGColorSpaceRelease(espace);
    return ok;
}
int main(int argc,char** argv){
    @autoreleasepool {
        if(argc!=2)return 1;
        for(int n=16;n<=512;n*=2)if(n!=64){
            for(int e=1;e<=2;e++){
                auto nom=[NSString stringWithFormat:@"%s/icon_%dx%d%s.png",argv[1],n,n,e==2?"@2x":""];
                if(!dessiner(n*e,nom))return 2;
            }
        }
        return 0;
    }
}
