// Local AAC capture for timed speeches. No socket, persistent file or automatic microphone prompt.
#import <AVFoundation/AVFoundation.h>
static AVAudioRecorder *rec;
static AVAudioPlayer *player;
extern "C" void TrainSilence(void){
    [player stop];player=nil;
    [rec stop];rec=nil;
}
extern "C" int TrainCapture(const char *path){
    TrainSilence();
    if([AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio]!=AVAuthorizationStatusAuthorized)return 0;
#if TARGET_OS_IOS
    AVAudioSession *session=AVAudioSession.sharedInstance;
    if(![session setCategory:AVAudioSessionCategoryPlayAndRecord withOptions:AVAudioSessionCategoryOptionDefaultToSpeaker error:NULL]||![session setActive:YES error:NULL])return 0;
#endif
    NSURL *url=[NSURL fileURLWithPath:[NSString stringWithUTF8String:path]];
    NSDictionary *settings=@{AVFormatIDKey:@(kAudioFormatMPEG4AAC),AVSampleRateKey:@24000,AVNumberOfChannelsKey:@1,AVEncoderBitRateKey:@32000};
    rec=[[AVAudioRecorder alloc] initWithURL:url settings:settings error:NULL];
    return [rec recordForDuration:45]?1:0;
}
extern "C" int TrainReplay(const char *path){
    TrainSilence();
    NSData *data=[NSData dataWithContentsOfFile:[NSString stringWithUTF8String:path]];
    if(!data||data.length>524288)return 0;
    player=[[AVAudioPlayer alloc] initWithData:data error:NULL];
    return player.duration>0 && player.duration<=46 && [player play]?1:0;
}
