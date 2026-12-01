#import <AppKit/AppKit.h>
#include <string.h>
#import <IOKit/IOKitLib.h>
#import <Security/Security.h>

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
            if ([language isEqualToString:@"en"]) return 0;
        }
        return 0;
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
