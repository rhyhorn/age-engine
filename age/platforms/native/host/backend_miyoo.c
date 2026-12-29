/*
 * Бэкенд для Miyoo Mini / Mini Plus (OnionOS): кадр пишется прямо в /dev/fb0,
 * кнопки читаются из evdev. GPU нет, поэтому масштаб, поворот и перестановка
 * каналов — здесь, на процессоре.
 *
 * Кнопки (коды из Onion, src/common/system/keymap_hw.h): крестовина — стрелки,
 * A — SPACE, B — LEFTCTRL, Start — ENTER, Select — RIGHTCTRL, L1 — E,
 * R1 — T, Menu — ESC.
 * Menu отдельно — выход в лаунчер, Menu + Select — режим отладки.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <signal.h>
#include <fcntl.h>
#include <linux/fb.h>
#include <linux/input.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

#include "backend.h"

#define FRAME_NS (1000000000L / 60)

/* Проигрыватель лежит рядом с хостом (почему отдельно — в miyoo_audio.c). */
#define AUDIO_PLAYER "age-audio"
/* Канал к нему — около 170 мс звука: он же не даёт звуку накопиться и отстать от картинки. */
#define AUDIO_PIPE_BYTES 8192
/* Запись до 4096 байт (PIPE_BUF) идёт в канал целиком или никак. */
#define AUDIO_CHUNK_BYTES 4096

static int fb_fd = -1;
static int input_fd = -1;
static int audio_fd = -1;
static pid_t audio_player = -1;
static struct fb_var_screeninfo vinfo;
static uint8_t *fb_memory;
static size_t fb_size;
static size_t fb_stride;
static int page_count;
static int back_page;
static int scale;
static int offset_x, offset_y;
// Панель Miyoo стоит вверх ногами относительно памяти fb0 (Onion пишет
// в буфер с поворотом). AGE_FB_ROTATE=0 отключает поворот.
static bool rotate_180 = true;
static struct timespec next_frame;
// Строка экрана, уже растянутая и (при повороте) отражённая, в обычной
// памяти. Видеопамять fb0 обычно некэшируемая: поштучная запись пикселей в
// неё медленная, а memcpy пишет её длинными пачками.
static uint32_t *scaled_line;
static int scaled_width;
static unsigned red_shift, green_shift, blue_shift;
static uint32_t alpha_bits;
// Для --stats: копирование кадра в fb0 и смена страницы — по отдельности.
static double copy_ms, flip_ms;
static long presented;

// Ждёт ли смена страницы (FBIOPAN_DISPLAY) обновления экрана. На Miyoo ждёт:
// тогда она сама держит 60 Гц, а таймер сверху только добавлял бы второе
// ожидание не в фазе с экраном. Решается по первым кадрам: если смена
// страницы в среднем дольше порога, кадры идут по экрану, а не по таймеру.
#define FLIP_PROBE_FRAMES 60
#define FLIP_WAITS_VSYNC_MS 1.0
static int probe_frames;
static double probe_flip_ms;
static bool flip_waits_vsync;

static uint32_t buttons;
static bool menu_down;
static bool menu_combo_used;
static bool debug_pressed;
static bool quit_requested;

static uint32_t to_fb_color(uint32_t rgba) {
    uint32_t r = rgba & 0xff;
    uint32_t g = (rgba >> 8) & 0xff;
    uint32_t b = (rgba >> 16) & 0xff;
    return (r << red_shift) | (g << green_shift) | (b << blue_shift) | alpha_bits;
}

static uint32_t *page_row(int page, int y) {
    return (uint32_t *)(fb_memory + ((size_t)page * vinfo.yres + (size_t)y) * fb_stride);
}

static void clear_all_pages(void) {
    for (int page = 0; page < page_count; page++) {
        for (unsigned y = 0; y < vinfo.yres; y++) memset(page_row(page, (int)y), 0, vinfo.xres * 4);
    }
}

static bool init_framebuffer(void) {
    fb_fd = open("/dev/fb0", O_RDWR);
    if (fb_fd < 0) {
        perror("/dev/fb0");
        return false;
    }
    struct fb_fix_screeninfo finfo;
    if (ioctl(fb_fd, FBIOGET_FSCREENINFO, &finfo) != 0 || ioctl(fb_fd, FBIOGET_VSCREENINFO, &vinfo) != 0) {
        perror("fb0 ioctl");
        return false;
    }
    if (vinfo.bits_per_pixel != 32) {
        fprintf(stderr, "fb0: %u бит на пиксель, поддерживается только 32\n", vinfo.bits_per_pixel);
        return false;
    }
    fb_stride = finfo.line_length;
    fb_size = finfo.smem_len;
    page_count = (int)(vinfo.yres_virtual / vinfo.yres);
    if ((size_t)page_count * vinfo.yres * fb_stride > fb_size) page_count = (int)(fb_size / (vinfo.yres * fb_stride));
    if (page_count < 1) {
        fprintf(stderr, "fb0: буфер меньше одного экрана\n");
        return false;
    }

    fb_memory = mmap(NULL, fb_size, PROT_READ | PROT_WRITE, MAP_SHARED, fb_fd, 0);
    if (fb_memory == MAP_FAILED) {
        perror("fb0 mmap");
        fb_memory = NULL;
        return false;
    }

    // Наибольший целый масштаб: 640×480 — ровно 2×, у Mini v4 (752×560) —
    // тоже 2× с чёрными полями.
    int sx = (int)vinfo.xres / SCREEN_WIDTH;
    int sy = (int)vinfo.yres / SCREEN_HEIGHT;
    scale = sx < sy ? sx : sy;
    if (scale < 1) {
        fprintf(stderr, "fb0: экран %ux%u меньше 320x240\n", vinfo.xres, vinfo.yres);
        return false;
    }
    offset_x = ((int)vinfo.xres - SCREEN_WIDTH * scale) / 2;
    offset_y = ((int)vinfo.yres - SCREEN_HEIGHT * scale) / 2;

    scaled_width = SCREEN_WIDTH * scale;
    scaled_line = malloc((size_t)scaled_width * sizeof *scaled_line);
    if (!scaled_line) return false;
    red_shift = vinfo.red.offset;
    green_shift = vinfo.green.offset;
    blue_shift = vinfo.blue.offset;
    alpha_bits = vinfo.transp.length ? 0xffu << vinfo.transp.offset : 0;

    const char *rotate = getenv("AGE_FB_ROTATE");
    if (rotate && strcmp(rotate, "0") == 0) rotate_180 = false;

    clear_all_pages();
    back_page = page_count > 1 ? 1 : 0;
    fprintf(stderr, "fb0: %ux%u, страниц %d, масштаб %d, поворот %s\n", vinfo.xres, vinfo.yres, page_count,
            scale, rotate_180 ? "180" : "нет");
    return true;
}

/* Путь к проигрывателю: папка хоста + имя. */
static bool audio_player_path(char *path, size_t size) {
    ssize_t length = readlink("/proc/self/exe", path, size - 1);
    if (length < 0) return false;
    path[length] = '\0';
    char *name = strrchr(path, '/');
    if (!name || (size_t)(name + 1 - path) + sizeof AUDIO_PLAYER > size) return false;
    strcpy(name + 1, AUDIO_PLAYER);
    return true;
}

/* Без звука играть можно, поэтому сбой здесь — только сообщение. */
static void init_audio(void) {
    char path[512];
    int pipe_fds[2];
    if (!audio_player_path(path, sizeof path) || pipe2(pipe_fds, O_CLOEXEC) != 0) {
        perror("звук");
        return;
    }
    // Проигрыватель мог закрыться: тогда запись вернёт EPIPE, а не убьёт хост.
    signal(SIGPIPE, SIG_IGN);
    audio_player = fork();
    if (audio_player == 0) {
        dup2(pipe_fds[0], STDIN_FILENO);
        execl(path, path, (char *)NULL);
        perror(path);
        _exit(127);
    }
    close(pipe_fds[0]);
    if (audio_player < 0) {
        perror("звук: fork");
        close(pipe_fds[1]);
        return;
    }
    audio_fd = pipe_fds[1];
    fcntl(audio_fd, F_SETPIPE_SZ, AUDIO_PIPE_BYTES);
    // Полный канал не должен задерживать кадр.
    fcntl(audio_fd, F_SETFL, O_NONBLOCK);
}

static void shutdown_audio(void) {
    if (audio_fd >= 0) close(audio_fd);
    // Ждать его нельзя: он может стоять на записи в звуковое устройство.
    if (audio_player > 0) kill(audio_player, SIGTERM);
}

/* Канал закрыт — проигрыватель завершился; упавший сам о себе ничего не напишет. */
static void report_player_exit(void) {
    int status;
    if (waitpid(audio_player, &status, 0) != audio_player) {
        perror("звук: проигрыватель закрылся");
    } else if (WIFSIGNALED(status)) {
        fprintf(stderr, "звук: проигрыватель упал, сигнал %d\n", WTERMSIG(status));
    } else {
        fprintf(stderr, "звук: проигрыватель закрылся, код %d\n", WEXITSTATUS(status));
    }
    audio_player = -1;
}

void backend_submit_audio(const float *samples, size_t count) {
    int16_t pcm[AUDIO_CHUNK_BYTES / sizeof(int16_t)];
    if (audio_fd < 0) return;
    if (count > sizeof pcm / sizeof pcm[0]) count = sizeof pcm / sizeof pcm[0];
    for (size_t i = 0; i < count; i++) pcm[i] = (int16_t)(samples[i] * 32767.0f);
    if (write(audio_fd, pcm, count * sizeof pcm[0]) < 0 && errno != EAGAIN && errno != EINTR) {
        report_player_exit();
        close(audio_fd);
        audio_fd = -1;
    }
}

bool backend_init(const char *title) {
    (void)title;
    // До экрана и кнопок: дочернему процессу их дескрипторы не нужны.
    init_audio();
    if (!init_framebuffer()) return false;

    input_fd = open("/dev/input/event0", O_RDONLY | O_NONBLOCK);
    if (input_fd < 0) {
        perror("/dev/input/event0");
        return false;
    }
    clock_gettime(CLOCK_MONOTONIC, &next_frame);
    return true;
}

void backend_shutdown(void) {
    shutdown_audio();
    if (fb_memory) {
        // Лаунчер перерисует экран сам, но рассчитывает на нулевую страницу.
        clear_all_pages();
        vinfo.yoffset = 0;
        ioctl(fb_fd, FBIOPAN_DISPLAY, &vinfo);
        munmap(fb_memory, fb_size);
    }
    free(scaled_line);
    if (fb_fd >= 0) close(fb_fd);
    if (input_fd >= 0) close(input_fd);
}

void backend_present(const uint8_t *rgba) {
    const uint32_t *src = (const uint32_t *)rgba;
    // При повороте на 180° строка кадра y — это строка экрана снизу, а
    // пиксели в ней идут справа налево.
    int line_x = rotate_180 ? (int)vinfo.xres - offset_x - scaled_width : offset_x;
    double start = backend_now_ms();

    for (int y = 0; y < SCREEN_HEIGHT; y++) {
        const uint32_t *row = src + y * SCREEN_WIDTH;
        for (int x = 0; x < SCREEN_WIDTH; x++) {
            uint32_t color = to_fb_color(row[x]);
            int at = (rotate_180 ? SCREEN_WIDTH - 1 - x : x) * scale;
            for (int j = 0; j < scale; j++) scaled_line[at + j] = color;
        }
        for (int k = 0; k < scale; k++) {
            int screen_y = offset_y + y * scale + k;
            int fb_y = rotate_180 ? (int)vinfo.yres - 1 - screen_y : screen_y;
            memcpy(page_row(back_page, fb_y) + line_x, scaled_line, (size_t)scaled_width * sizeof *scaled_line);
        }
    }

    double copied = backend_now_ms();
    if (page_count > 1) {
        vinfo.yoffset = (unsigned)back_page * vinfo.yres;
        ioctl(fb_fd, FBIOPAN_DISPLAY, &vinfo);
        back_page = (back_page + 1) % page_count;
    }
    double flipped = backend_now_ms();
    copy_ms += copied - start;
    flip_ms += flipped - copied;
    presented++;

    if (page_count > 1 && probe_frames < FLIP_PROBE_FRAMES) {
        probe_flip_ms += flipped - copied;
        if (++probe_frames == FLIP_PROBE_FRAMES) {
            flip_waits_vsync = probe_flip_ms / FLIP_PROBE_FRAMES > FLIP_WAITS_VSYNC_MS;
            fprintf(stderr, "fb0: смена страницы %s обновления экрана — кадры %s\n",
                    flip_waits_vsync ? "ждёт" : "не ждёт", flip_waits_vsync ? "по экрану" : "по таймеру");
        }
    }
}

void backend_stats(char *text, size_t size) {
    double n = presented > 0 ? (double)presented : 1.0;
    snprintf(text, size, " (копирование %.1f + смена страницы %.1f)", copy_ms / n, flip_ms / n);
    copy_ms = flip_ms = 0;
    presented = 0;
}

static uint32_t button_of(unsigned code) {
    switch (code) {
    case KEY_UP: return BUTTON_UP;
    case KEY_DOWN: return BUTTON_DOWN;
    case KEY_LEFT: return BUTTON_LEFT;
    case KEY_RIGHT: return BUTTON_RIGHT;
    case KEY_SPACE: return BUTTON_A;
    case KEY_LEFTCTRL: return BUTTON_B;
    case KEY_ENTER: return BUTTON_START;
    case KEY_RIGHTCTRL: return BUTTON_SELECT;
    case KEY_E: return BUTTON_L;
    case KEY_T: return BUTTON_R;
    case KEY_LEFTSHIFT: return BUTTON_X;
    case KEY_LEFTALT: return BUTTON_Y;
    default: return 0;
    }
}

static void handle_key(unsigned code, int value) {
    // value: 1 — нажата, 0 — отпущена, 2 — автоповтор (не нужен, движок считает сам).
    if (value == 2) return;
    bool pressed = value == 1;

    if (code == KEY_ESC) {
        if (pressed) {
            menu_down = true;
            menu_combo_used = false;
        } else {
            if (menu_down && !menu_combo_used) quit_requested = true;
            menu_down = false;
        }
        return;
    }
    if (pressed && menu_down) {
        menu_combo_used = true;
        if (code == KEY_RIGHTCTRL) debug_pressed = true;
    }

    uint32_t button = button_of(code);
    if (pressed) buttons |= button;
    else buttons &= ~button;
}

void backend_poll(BackendInput *input) {
    struct input_event events[32];
    for (;;) {
        ssize_t n = read(input_fd, events, sizeof events);
        if (n <= 0) break;
        for (size_t i = 0; i < (size_t)n / sizeof events[0]; i++) {
            if (events[i].type == EV_KEY) handle_key(events[i].code, events[i].value);
        }
    }
    // Пока зажата Menu, кнопки — её сочетания, а не игровые.
    input->buttons = menu_down ? 0 : buttons;
    input->debug_toggled = debug_pressed;
    input->quit = quit_requested;
    debug_pressed = false;
}

double backend_now_ms(void) {
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    return (double)now.tv_sec * 1000.0 + (double)now.tv_nsec / 1e6;
}

void backend_wait_frame(void) {
    if (flip_waits_vsync) return;
    // Иначе держим 60 Гц таймером по абсолютному сроку.
    next_frame.tv_nsec += FRAME_NS;
    if (next_frame.tv_nsec >= 1000000000L) {
        next_frame.tv_nsec -= 1000000000L;
        next_frame.tv_sec++;
    }
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    long long behind_ns = (long long)(now.tv_sec - next_frame.tv_sec) * 1000000000LL + (now.tv_nsec - next_frame.tv_nsec);
    // Отстали больше чем на кадр (тяжёлый кадр) — не догоняем пачкой.
    if (behind_ns > FRAME_NS) {
        next_frame = now;
        return;
    }
    while (clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &next_frame, NULL) == EINTR) {
    }
}
