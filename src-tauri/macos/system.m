#import <AppKit/AppKit.h>
#include <string.h>
#import <IOKit/IOKitLib.h>
#import <objc/runtime.h>
#import <Security/Security.h>
#import <WebKit/WebKit.h>

int corneta_user_keychain_locked(void) {
    // Match the keyring provider's user-domain file Keychain.
    SecKeychainRef keychain = NULL;
    if (SecKeychainCopyDomainDefault(kSecPreferencesDomainUser, &keychain) != errSecSuccess || !keychain)
        return 0;
    SecKeychainStatus state = 0;
    OSStatus result = SecKeychainGetStatus(keychain, &state);
    CFRelease(keychain);
    return result == errSecSuccess && !(state & kSecUnlockStateStatus);
}

int corneta_preferred_language(void) {
    @autoreleasepool {
        for (NSString *tag in NSLocale.preferredLanguages) {
            NSString *language = [NSLocale componentsFromLocaleIdentifier:tag][NSLocaleLanguageCode];
            if ([language isEqualToString:@"pt"]) return 1;
            if ([language isEqualToString:@"es"]) return 2;
            if ([language isEqualToString:@"en"]) return 0;
        }
        return 0;
    }
}

// Without an activity, App Nap slows Corneta whenever other windows cover it. The caller serializes.
void corneta_hold_activity(int live) {
    static id<NSObject> current;
    @autoreleasepool {
        NSActivityOptions options = live ? NSActivityUserInitiated | NSActivityLatencyCritical
                                         : NSActivityUserInitiatedAllowingIdleSystemSleep;
        NSString *reason = live ? @"Corneta is live" : @"Corneta answers in the background";
        id<NSObject> next = [NSProcessInfo.processInfo beginActivityWithOptions:options reason:reason];
        if (current) [NSProcessInfo.processInfo endActivity:current];
        current = next;
    }
}

static int (*may_quit)(void);

static NSApplicationTerminateReply answer_quit(__unused id delegate, __unused SEL command, __unused NSApplication *app) {
    return may_quit() ? NSTerminateNow : NSTerminateCancel;
}

// The application delegate belongs to tao, which leaves this question out.
void corneta_answer_quit(int (*answer)(void)) {
    may_quit = answer;
    class_addMethod([NSApp.delegate class], @selector(applicationShouldTerminate:), (IMP)answer_quit, "Q@:@");
}

static BOOL present(__unused id delegate, __unused SEL command, __unused id center, __unused id notification) {
    return YES;
}

// macOS shows no banner of the app in front unless the delegate asks, which the notification library
// leaves out. Corneta is in front when its window closes and a notification says where it went.
void corneta_notify_in_front(void) {
    class_addMethod(NSClassFromString(@"NotificationCenterDelegate"),
                    @selector(userNotificationCenter:shouldPresentNotification:), (IMP)present, "B@:@@");
}

// Both keys are private, so a macOS without them keeps the question that WebKit asks.
void corneta_allow_clipboard(void *webview) {
    WKPreferences *preferences = ((__bridge WKWebView *)webview).configuration.preferences;
    for (NSString *key in @[@"DOMPasteAllowed", @"javaScriptCanAccessClipboard"]) {
        @try {
            [preferences setValue:@YES forKey:key];
        } @catch (NSException *error) {
            NSLog(@"clipboard: %@", error.reason);
        }
    }
}

static const char original_class;

// Over another app in full screen, macOS shows only panels that do not activate their app, and tao
// makes plain windows.
@interface CornetaChatPanel : NSPanel
@end

@implementation CornetaChatPanel
- (BOOL)canBecomeKeyWindow {
    return YES;
}

- (void)setStyleMask:(NSWindowStyleMask)mask {
    super.styleMask = mask | NSWindowStyleMaskNonactivatingPanel;
}

// The pin of the chat changes its level and nothing else.
- (void)setLevel:(NSWindowLevel)level {
    super.level = level;
    NSWindowCollectionBehavior everywhere =
        NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorFullScreenAuxiliary;
    if (level > NSNormalWindowLevel) self.collectionBehavior |= everywhere;
    else self.collectionBehavior &= ~everywhere;
}

// tao, WebKit and key-value observing let go of the window that they know.
- (void)close {
    object_setClass(self, objc_getAssociatedObject(self, &original_class));
    [self close];
}
@end

void corneta_float_chat(void *handle) {
    NSWindow *window = (__bridge NSWindow *)handle;
    Class original = object_getClass(window);
    if (class_getInstanceSize(CornetaChatPanel.class) > class_getInstanceSize(original)) return;
    NSResponder *focus = window.firstResponder;
    objc_setAssociatedObject(window, &original_class, original, OBJC_ASSOCIATION_ASSIGN);
    object_setClass(window, CornetaChatPanel.class);
    window.hidesOnDeactivate = NO;
    // The new class acts on what tao chose before.
    [window setStyleMask:window.styleMask];
    [window setLevel:window.level];
    [window makeFirstResponder:focus];
}

double corneta_gpu_utilization(void) {
    @autoreleasepool {
        io_iterator_t devices = IO_OBJECT_NULL;
        if (IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching("IOAccelerator"), &devices) != KERN_SUCCESS)
            return -1;
        double busiest = -1;
        io_object_t device;
        while ((device = IOIteratorNext(devices))) {
            id stats = CFBridgingRelease(IORegistryEntryCreateCFProperty(device, CFSTR("PerformanceStatistics"), kCFAllocatorDefault, 0));
            IOObjectRelease(device);
            if (![stats isKindOfClass:NSDictionary.class]) continue;
            id value = stats[@"Device Utilization %"];
            if ([value isKindOfClass:NSNumber.class] && [value doubleValue] >= 0 && [value doubleValue] <= 100)
                busiest = MAX(busiest, [value doubleValue]);
        }
        IOObjectRelease(devices);
        return busiest;
    }
}

char *corneta_app_path(const char *bundle_id) {
    @autoreleasepool {
        NSURL *url = [NSWorkspace.sharedWorkspace URLForApplicationWithBundleIdentifier:[NSString stringWithUTF8String:bundle_id]];
        return url.fileSystemRepresentation ? strdup(url.fileSystemRepresentation) : NULL;
    }
}

int corneta_app_running(const char *bundle_id) {
    @autoreleasepool {
        NSString *identifier = [NSString stringWithUTF8String:bundle_id];
        return [NSRunningApplication runningApplicationsWithBundleIdentifier:identifier].count != 0;
    }
}

int corneta_volume_can_disconnect(const char *path) {
    @autoreleasepool {
        NSURL *url = [NSURL fileURLWithFileSystemRepresentation:path isDirectory:YES relativeToURL:nil];
        NSDictionary *values = [url.URLByResolvingSymlinksInPath resourceValuesForKeys:@[
            NSURLVolumeIsLocalKey, NSURLVolumeIsInternalKey, NSURLVolumeIsRemovableKey, NSURLVolumeIsEjectableKey
        ] error:NULL];
        return [values[NSURLVolumeIsLocalKey] isEqual:@NO] || [values[NSURLVolumeIsInternalKey] isEqual:@NO] ||
               [values[NSURLVolumeIsRemovableKey] isEqual:@YES] || [values[NSURLVolumeIsEjectableKey] isEqual:@YES];
    }
}
