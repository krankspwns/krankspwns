// Opens the system share sheet with the scoreboard picture. Instagram appears there when it is installed.
#import <UIKit/UIKit.h>
extern UIViewController* UnityGetGLViewController(void);
extern "C" void CrownSharePicture(const char* path) {
    NSString* file = [NSString stringWithUTF8String:path];
    dispatch_async(dispatch_get_main_queue(), ^{
        UIImage* picture = [UIImage imageWithContentsOfFile:file];
        UIViewController* page = UnityGetGLViewController();
        if (!picture || !page || page.presentedViewController) return;
        UIActivityViewController* share = [[UIActivityViewController alloc] initWithActivityItems:@[picture] applicationActivities:nil];
        UIPopoverPresentationController* pop = share.popoverPresentationController;
        pop.sourceView = page.view;
        pop.sourceRect = CGRectMake(CGRectGetMidX(page.view.bounds), CGRectGetMidY(page.view.bounds), 1, 1);
        pop.permittedArrowDirections = 0;
        [page presentViewController:share animated:YES completion:nil];
    });
}
