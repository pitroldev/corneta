// The shell plugin can SIGKILL its direct child. A separate supervisor owns and reaps
// the media process when the launcher pipe closes, including after a Corneta crash.
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <mach-o/dyld.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/event.h>
#include <sys/wait.h>
#include <unistd.h>

static int watch(int queue, uintptr_t id, int16_t filter, uint32_t flags) {
    struct kevent event;
    EV_SET(&event, id, filter, EV_ADD | EV_ONESHOT, flags, 0, NULL);
    return kevent(queue, &event, 1, NULL, 0, NULL);
}

static int wait_status(pid_t child) {
    int status;
    while (waitpid(child, &status, 0) < 0)
        if (errno != EINTR) return EXIT_FAILURE;
    return WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status);
}

static int wait_event(int queue, struct kevent *event) {
    int result;
    do { result = kevent(queue, NULL, 0, event, 1, NULL); } while (result < 0 && errno == EINTR);
    return result;
}

static int supervise(int lifetime, const char *core, char **argv) {
    int queue = kqueue();
    if (queue < 0 || watch(queue, lifetime, EVFILT_READ, 0) < 0) return EXIT_FAILURE;
    pid_t child = fork();
    if (child < 0) return EXIT_FAILURE;
    if (child == 0) {
        close(lifetime);
        argv[0] = (char *)core;
        execv(core, argv);
        perror("Could not start bundled media tool");
        _exit(127);
    }
    close(STDIN_FILENO);
    close(STDOUT_FILENO);
    close(STDERR_FILENO);
    if (watch(queue, child, EVFILT_PROC, NOTE_EXIT) == 0) {
        struct kevent event;
        if (wait_event(queue, &event) != 1 || event.filter != EVFILT_PROC)
            kill(child, SIGKILL);
    } else if (errno != ESRCH) {
        kill(child, SIGKILL);
    }
    return wait_status(child);
}

int main(int argc, char **argv) {
    (void)argc;
    // Keep the lifetime pipe out of stdio slots even when the caller starts with a closed stream.
    for (int fd = 0; fd <= STDERR_FILENO; fd++) {
        if (fcntl(fd, F_GETFD) == -1 && errno == EBADF && open("/dev/null", O_RDWR) != fd)
            return EXIT_FAILURE;
    }
    char executable[PATH_MAX], core[PATH_MAX];
    uint32_t size = sizeof(executable);
    if (_NSGetExecutablePath(executable, &size) != 0 || !realpath(executable, core)) return EXIT_FAILURE;
    char *base = strrchr(core, '/');
    if (!base) return EXIT_FAILURE;
    base++;
    // The checkout uses target-suffixed names; Tauri strips the suffix inside the bundle.
    char *suffix = strchr(base, '-');
    if (!suffix) suffix = base + strlen(base);
    if (strlen(core) + sizeof("-core") > sizeof(core)) return EXIT_FAILURE;
    memmove(suffix + 5, suffix, strlen(suffix) + 1);
    memcpy(suffix, "-core", 5);

    pid_t parent = getppid();
    int queue = kqueue(), pipefd[2];
    if (parent <= 1 || queue < 0 || watch(queue, parent, EVFILT_PROC, NOTE_EXIT) < 0 ||
        getppid() != parent || pipe(pipefd) < 0) return EXIT_FAILURE;
    pid_t supervisor = fork();
    if (supervisor < 0) return EXIT_FAILURE;
    if (supervisor == 0) {
        close(pipefd[1]);
        _exit(supervise(pipefd[0], core, argv));
    }
    close(pipefd[0]);
    close(STDIN_FILENO);
    close(STDOUT_FILENO);
    close(STDERR_FILENO);
    if (watch(queue, supervisor, EVFILT_PROC, NOTE_EXIT) == 0) {
        struct kevent event;
        wait_event(queue, &event);
    }
    close(pipefd[1]);
    return wait_status(supervisor);
}
