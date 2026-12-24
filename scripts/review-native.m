#import <Foundation/Foundation.h>
#import <Vision/Vision.h>
#import <NaturalLanguage/NaturalLanguage.h>
#import <ImageIO/ImageIO.h>

static void sendJSON(id value) {
  NSData *json=[NSJSONSerialization dataWithJSONObject:value options:0 error:NULL];
  [[NSFileHandle fileHandleWithStandardOutput] writeData:json];
}
int main(int argc, char **argv) {
  @autoreleasepool {
    NSData *input=[[NSFileHandle fileHandleWithStandardInput] readDataToEndOfFile];
    if(argc!=2) return 1;
    if(!strcmp(argv[1],"ocr")){
      CGImageSourceRef src=CGImageSourceCreateWithData((__bridge CFDataRef)input,NULL);
      if(!src) return 2;
      NSDictionary *options=@{(__bridge NSString *)kCGImageSourceCreateThumbnailFromImageAlways:@YES,
        (__bridge NSString *)kCGImageSourceCreateThumbnailWithTransform:@YES,
        (__bridge NSString *)kCGImageSourceThumbnailMaxPixelSize:@3600};
      CGImageRef image=CGImageSourceCreateThumbnailAtIndex(src,0,(__bridge CFDictionaryRef)options);
      CFRelease(src);
      if(!image) return 2;
      VNRecognizeTextRequest *request=[VNRecognizeTextRequest new];
      request.recognitionLevel=VNRequestTextRecognitionLevelAccurate;
      request.recognitionLanguages=@[@"zh-Hans",@"en-US",@"zh-Hant"];
      VNImageRequestHandler *handler=[[VNImageRequestHandler alloc] initWithCGImage:image options:@{}];
      BOOL success=[handler performRequests:@[request] error:NULL];
      CGImageRelease(image);
      if(!success) return 3;
      NSMutableArray *lines=[NSMutableArray array];
      for(VNRecognizedTextObservation *obs in request.results){
        VNRecognizedText *t=[obs topCandidates:1].firstObject;
        if(t.string.length) [lines addObject:t.string];
      }
      sendJSON(@{@"text":[lines componentsJoinedByString:@"\n"]});
    } else {
      NSArray *lines=[NSJSONSerialization JSONObjectWithData:input options:0 error:NULL];
      if(![lines isKindOfClass:NSArray.class]||lines.count>200) return 4;
      NSArray *cn=@[@"危险挑战造成伤害，存在内容安全问题。",@"发布歧视言论引发舆论争议和抵制。",@"评论区出现大量投诉，观众持续表达不满。",@"广告未标明商业合作，夸大产品功效误导消费者。",@"账号疑似冒名、买粉或伪造数据。",@"长期停更并且多次延期，无法按期交付。",@"本人回应并致歉，澄清事实后完成整改。",@"正常发布日常内容、产品介绍和活动安排。"];
      NSArray *en=@[@"Dangerous stunts caused injury and safety concerns.",@"Offensive statements led to controversy and boycotts.",@"Audiences repeatedly complained in the comments.",@"Sponsored content was not disclosed and made misleading claims.",@"The account impersonated someone or inflated follower numbers.",@"The creator stopped posting and missed deadlines.",@"The creator apologized, clarified the situation and corrected the post.",@"Routine product information and everyday updates."];
      NLEmbedding *zh=[NLEmbedding sentenceEmbeddingForLanguage:NLLanguageSimplifiedChinese];
      NLEmbedding *eng=[NLEmbedding sentenceEmbeddingForLanguage:NLLanguageEnglish];
      if(!zh || !eng) return 5;
      NSMutableArray *result=[NSMutableArray array];
      for(NSString *line in lines) @autoreleasepool {
        if(![line isKindOfClass:NSString.class] || line.length>600) return 4;
        BOOL chinese=[line rangeOfString:@"[一-龥]" options:NSRegularExpressionSearch].location!=NSNotFound;
        NLEmbedding *model=chinese?zh:eng;
        NSArray *anchors=chinese?cn:en;
        double best=3, second=3; int pos=7;
        for(int i=0;i<anchors.count;i++){
          double d=[model distanceBetweenString:line andString:anchors[i] distanceType:NLDistanceTypeCosine];
          if(d<best){second=best;best=d;pos=i;} else if(d<second) second=d;
        }
        [result addObject:@{@"topic":@(pos),@"distance":@(best),@"margin":@(second-best)}];
      }
      sendJSON(result);
    }
  }
  return 0;
}
