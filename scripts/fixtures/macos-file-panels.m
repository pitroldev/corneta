#import <AppKit/AppKit.h>
#include <stdio.h>
#include <stdlib.h>

// Only the disposable UI test executable links this observer. The system handles the actual panels.
__attribute__((constructor)) static void observePanels(void) {
    dispatch_async(dispatch_get_main_queue(), ^{
        __block __weak NSSavePanel *previous = nil;
        NSTimer *timer = [NSTimer timerWithTimeInterval:0.25 repeats:YES block:^(NSTimer *_) {
            for (NSWindow *window in NSApp.windows) {
                NSWindow *sheet = window.attachedSheet ?: window;
                if (![sheet isKindOfClass:[NSSavePanel class]] || !sheet.visible || sheet == previous)
                    continue;
                NSSavePanel *panel = (NSSavePanel *)sheet;
                previous = panel;
                FILE *log = fopen("observed-panels.txt", "a");
                if (!log) abort();
                if ([panel isKindOfClass:[NSOpenPanel class]]) {
                    fputs("open\n", log);
                } else {
                    fprintf(log, "save %s\n", panel.nameFieldStringValue.stringByDeletingPathExtension.UTF8String);
                }
                fclose(log);
                [panel cancel:panel];
                break;
            }
        }];
        [[NSRunLoop mainRunLoop] addTimer:timer forMode:NSRunLoopCommonModes];
    });
}
