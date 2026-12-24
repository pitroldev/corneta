#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/syscall.h>
#include <sys/wait.h>
#include <unistd.h>

static int pidfd(pid_t pid) {
    return (int)syscall(SYS_pidfd_open, pid, 0);
}

static int wait_status(pid_t child) {
    int status;
    while (waitpid(child, &status, 0) < 0) {
        if (errno != EINTR) return EXIT_FAILURE;
    }
    return WIFEXITED(status) ? WEXITSTATUS(status) : EXIT_FAILURE;
}

static void close_stdio(void) {
    close(STDIN_FILENO);
    close(STDOUT_FILENO);
    close(STDERR_FILENO);
}

/* The supervisor reaps the tool even if the shell plugin kills the launcher. */
static int supervise(int parent_fd, int lifetime, char *core, char **argv) {
    pid_t child = fork();
    if (child < 0) return EXIT_FAILURE;
    if (child == 0) {
        close(parent_fd);
        close(lifetime);
        argv[0] = core;
        execv(core, argv);
        perror("Could not start bundled media tool");
        _exit(127);
    }

    close_stdio();
    int child_fd = pidfd(child);
    if (child_fd >= 0) {
        struct pollfd events[] = {
            {child_fd, POLLIN, 0}, {parent_fd, POLLIN, 0}, {lifetime, POLLIN, 0}
        };
        int ready;
        do { ready = poll(events, sizeof(events) / sizeof(events[0]), -1); }
        while (ready < 0 && errno == EINTR);
        close(child_fd);
        if (ready > 0 && (events[0].revents & POLLIN)) return wait_status(child);
    }
    kill(child, SIGKILL);
    wait_status(child);
    return EXIT_FAILURE;
}

static int core_path(char *path, size_t size) {
    ssize_t length = readlink("/proc/self/exe", path, size - 1);
    if (length < 0 || (size_t)length >= size - sizeof("-core")) return -1;
    path[length] = '\0';
    char *name = strrchr(path, '/');
    if (name == NULL || strncmp(name, "/corneta-", 9) != 0) return -1;
    /* Tauri strips the target suffix when it installs the two executables. */
    char *suffix = strchr(name + 9, '-');
    if (suffix == NULL) suffix = path + length;
    memmove(suffix + 5, suffix, strlen(suffix) + 1);
    memcpy(suffix, "-core", 5);
    return 0;
}

static void leave_out_bundled_paths(const char *appdir) {
    const char *value = getenv("LD_LIBRARY_PATH");
    if (value == NULL) return;
    char *paths = strdup(value), *kept = calloc(1, strlen(value) + 1), *state = NULL;
    if (paths != NULL && kept != NULL) {
        size_t length = strlen(appdir);
        for (char *path = strtok_r(paths, ":", &state); path; path = strtok_r(NULL, ":", &state)) {
            char next = strncmp(path, appdir, length) == 0 ? path[length] : ':';
            if (next == '/' || next == '\0') continue;
            if (*kept) strcat(kept, ":");
            strcat(kept, path);
        }
        if (*kept) setenv("LD_LIBRARY_PATH", kept, 1);
        else unsetenv("LD_LIBRARY_PATH");
    }
    free(paths);
    free(kept);
}

/* The libva inside the AppImage looks for GPU drivers only where Ubuntu keeps them and refuses
   drivers newer than itself, so other distributions would encode on the CPU. The bundled copy
   stays as the fallback, and the tools find their other libraries next to themselves. */
static void prefer_system_drivers(void) {
    static const char *const directories[] = {
        "/usr/lib64",
#if defined(__x86_64__)
        "/usr/lib/x86_64-linux-gnu",
#elif defined(__aarch64__)
        "/usr/lib/aarch64-linux-gnu",
#endif
        "/usr/lib"
    };
    const char *appdir = getenv("APPDIR"), *chosen = getenv("LD_PRELOAD");
    if (appdir == NULL || *appdir == '\0') return;
    leave_out_bundled_paths(appdir);
    for (size_t i = 0; i < sizeof(directories) / sizeof(directories[0]); i++) {
        char libva[64], libva_drm[64], preload[PATH_MAX];
        snprintf(libva, sizeof(libva), "%s/libva.so.2", directories[i]);
        snprintf(libva_drm, sizeof(libva_drm), "%s/libva-drm.so.2", directories[i]);
        if (access(libva, R_OK) != 0 || access(libva_drm, R_OK) != 0) continue;
        int length = snprintf(preload, sizeof(preload), "%s:%s%s%s", libva, libva_drm,
                              chosen ? ":" : "", chosen ? chosen : "");
        if (length > 0 && (size_t)length < sizeof(preload)) setenv("LD_PRELOAD", preload, 1);
        return;
    }
}

int main(int argc, char **argv) {
    (void)argc;
    /* Lifetime descriptors must never reuse an absent standard stream. */
    for (int fd = 0; fd <= STDERR_FILENO; fd++) {
        if (fcntl(fd, F_GETFD) < 0 && errno == EBADF && open("/dev/null", O_RDWR) != fd)
            return EXIT_FAILURE;
    }
    char core[PATH_MAX];
    if (core_path(core, sizeof(core)) != 0) return EXIT_FAILURE;
    prefer_system_drivers();

    /* pidfds observe process exit rather than the death of the spawning thread. */
    pid_t parent = getppid();
    if (parent <= 1) return EXIT_FAILURE;
    int parent_fd = pidfd(parent), lifetime[2];
    if (parent_fd < 0 || getppid() != parent || pipe2(lifetime, O_CLOEXEC) < 0)
        return EXIT_FAILURE;

    pid_t supervisor = fork();
    if (supervisor < 0) return EXIT_FAILURE;
    if (supervisor == 0) {
        close(lifetime[1]);
        _exit(supervise(parent_fd, lifetime[0], core, argv));
    }
    close(parent_fd);
    close(lifetime[0]);
    close_stdio();
    int result = wait_status(supervisor);
    close(lifetime[1]);
    return result;
}
