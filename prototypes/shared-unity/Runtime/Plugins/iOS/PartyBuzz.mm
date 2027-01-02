// Short taps on an iPhone: 1 light, 2 medium, 3 heavy. iPads have no motor and ignore them.
#import <UIKit/UIKit.h>
extern "C" void PartyBuzzPlay(int strength){
#if TARGET_OS_IOS
    static UIImpactFeedbackGenerator *taps[3];
    if(strength<1||strength>3)return;
    if(!taps[0]){
        taps[0]=[[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleLight];
        taps[1]=[[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleMedium];
        taps[2]=[[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleHeavy];
    }
    [taps[strength-1] impactOccurred];
    [taps[strength-1] prepare];
#endif
}
