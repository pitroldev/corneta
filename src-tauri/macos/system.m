#import <AppKit/AppKit.h>
#import <CoreText/CoreText.h>
#include <string.h>
#import <IOKit/IOKitLib.h>
#import <objc/message.h>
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

// One font family per line. The caller frees the text.
char *corneta_font_families(void) {
    @autoreleasepool {
        NSArray<NSString *> *names = CFBridgingRelease(CTFontManagerCopyAvailableFontFamilyNames());
        const char *text = [names componentsJoinedByString:@"\n"].UTF8String;
        return text ? strdup(text) : NULL;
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
// Clicks pass through the chat only while it is over a game, which keeps the keyboard too.
- (BOOL)canBecomeKeyWindow {
    return !self.ignoresMouseEvents;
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

// wry brings the app to the front for every page that it creates, which would take the screen from a game
// that has a Space of its own.
static _Atomic(BOOL) stays_behind;
static Class application;

static void activate(id app, SEL name) {
    if (stays_behind) return;
    struct objc_super original = {app, class_getSuperclass(application)};
    ((void (*)(struct objc_super *, SEL))objc_msgSendSuper)(&original, name);
}

static void activate_over_others(id app, SEL name, BOOL others) {
    if (stays_behind) return;
    struct objc_super original = {app, class_getSuperclass(application)};
    ((void (*)(struct objc_super *, SEL, BOOL))objc_msgSendSuper)(&original, name, others);
}

void corneta_stay_behind(bool on) {
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        application = [NSApp class];
        for (NSString *name in @[@"activate", @"activateIgnoringOtherApps:"]) {
            SEL selector = NSSelectorFromString(name);
            Method known = class_getInstanceMethod(application, selector);
            IMP quiet = [name hasSuffix:@":"] ? (IMP)activate_over_others : (IMP)activate;
            if (known) class_addMethod(application, selector, quiet, method_getTypeEncoding(known));
        }
    });
    stays_behind = on;
}

// tao puts off each of these changes to a later turn of the main thread, in which the chat could still
// take the keyboard.
void corneta_chat_over_game(void *handle, bool on) {
    static BOOL shadow;
    NSWindow *window = (__bridge NSWindow *)handle;
    if (on) shadow = window.hasShadow;
    window.ignoresMouseEvents = on;
    window.opaque = !on;
    window.backgroundColor = on ? NSColor.clearColor : NSColor.windowBackgroundColor;
    window.hasShadow = !on && shadow;
    if (!on) return;
    // Wine and some games fill the screen with a window above the level of a pinned one.
    window.level = NSScreenSaverWindowLevel;
    if (!window.keyWindow) return;
    // A window gives the keyboard back only when it leaves.
    [window orderOut:nil];
    [window orderFrontRegardless];
}

// The largest window of the app in front, in points from the top left of the main display: x, y, width and
// height.
bool corneta_front_window(double *frame) {
    @autoreleasepool {
        pid_t front = NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier;
        NSArray *windows = CFBridgingRelease(CGWindowListCopyWindowInfo(
            kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID));
        CGRect largest = CGRectZero;
        for (NSDictionary *window in windows) {
            CGRect bounds;
            CFDictionaryRef described = (__bridge CFDictionaryRef)window[(__bridge NSString *)kCGWindowBounds];
            if ([window[(__bridge NSString *)kCGWindowOwnerPID] intValue] != front || !described) continue;
            if (!CGRectMakeWithDictionaryRepresentation(described, &bounds)) continue;
            if (bounds.size.width * bounds.size.height > largest.size.width * largest.size.height) largest = bounds;
        }
        frame[0] = largest.origin.x;
        frame[1] = largest.origin.y;
        frame[2] = largest.size.width;
        frame[3] = largest.size.height;
        return !CGRectIsEmpty(largest);
    }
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

// A game may say nothing about itself. A program that says it is something else, or that opens web pages
// or documents, is not one.
static BOOL can_be_game(NSBundle *bundle) {
    NSDictionary *info = bundle.infoDictionary;
    NSString *category = info[@"LSApplicationCategoryType"];
    if ([category isKindOfClass:NSString.class] && category.length) return [category hasSuffix:@"games"];
    if ([info[@"CFBundleDocumentTypes"] count]) return NO;
    for (NSDictionary *type in info[@"CFBundleURLTypes"])
        if ([type[@"CFBundleURLSchemes"] containsObject:@"http"]) return NO;
    return YES;
}

// The app with this identifier, or the one that owns the window. NULL when it is gone or not a game. The
// caller frees the text.
char *corneta_captured_app(const char *bundle_id, uint32_t window) {
    @autoreleasepool {
        NSRunningApplication *app = nil;
        NSString *name = nil;
        if (bundle_id) {
            NSString *identifier = [NSString stringWithUTF8String:bundle_id];
            app = [NSRunningApplication runningApplicationsWithBundleIdentifier:identifier].firstObject;
        } else {
            NSArray *found = CFBridgingRelease(CGWindowListCopyWindowInfo(kCGWindowListOptionIncludingWindow, window));
            NSDictionary *info = found.firstObject;
            name = info[(__bridge NSString *)kCGWindowOwnerName];
            pid_t owner = [info[(__bridge NSString *)kCGWindowOwnerPID] intValue];
            if (owner) app = [NSRunningApplication runningApplicationWithProcessIdentifier:owner];
        }
        if (app.bundleURL && !can_be_game([NSBundle bundleWithURL:app.bundleURL])) return NULL;
        name = app.localizedName ?: name;
        return name.length ? strdup(name.UTF8String) : NULL;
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
