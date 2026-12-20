/*
 * Нативный хост AGE: исполняет картридж в QuickJS — файл <игра>.age или
 * папку dist/carts/<игра>/ (для разработки).
 *   age <картридж> [--save файл] [--debug] [--stats] [--no-raster] [--frames N] [--dump файл]
 * --save — где хранить сохранение игры (папка должна существовать); без него сохранений нет.
 * --frames N — выйти после N кадров; --dump — записать последний кадр
 * (320×240, сырые байты RGBA) — для проверок без человека.
 * --stats — раз в 5 секунд печатать, на что уходит время кадра.
 * --no-raster — рисовать на JS, без циклов на C (для сравнения).
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#include <windows.h>
#endif

#include "backend.h"
#include "cart.h"
#include "js_host.h"

#define USAGE "Использование: age <картридж.age | папка> [--save файл] [--debug] [--stats] [--no-raster] [--frames N] [--dump файл]\n"
#define STATS_INTERVAL_MS 5000.0

typedef struct {
    const char *cart_path;
    const char *save_path;
    bool debug;
    bool stats;
    bool no_raster;
    long frames;
    const char *dump_path;
} Options;

/* Время кадра по частям: JS (update + draw), вывод на экран, ожидание. */
typedef struct {
    double window_start;
    long frames;
    double js_ms, present_ms, wait_ms, max_frame_ms;
} FrameStats;

static bool parse_options(int argc, char **argv, Options *options) {
    *options = (Options){0};
    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--debug") == 0) {
            options->debug = true;
        } else if (strcmp(argv[i], "--no-raster") == 0) {
            options->no_raster = true;
        } else if (strcmp(argv[i], "--stats") == 0) {
            options->stats = true;
        } else if (strcmp(argv[i], "--save") == 0 && i + 1 < argc) {
            options->save_path = argv[++i];
        } else if (strcmp(argv[i], "--frames") == 0 && i + 1 < argc) {
            options->frames = strtol(argv[++i], NULL, 10);
            if (options->frames <= 0) return false;
        } else if (strcmp(argv[i], "--dump") == 0 && i + 1 < argc) {
            options->dump_path = argv[++i];
        } else if (argv[i][0] == '-' || options->cart_path) {
            return false;
        } else {
            options->cart_path = argv[i];
        }
    }
    return options->cart_path != NULL;
}

static void stats_record(FrameStats *stats, double js_ms, double present_ms, double wait_ms) {
    stats->frames++;
    stats->js_ms += js_ms;
    stats->present_ms += present_ms;
    stats->wait_ms += wait_ms;
    double frame_ms = js_ms + present_ms + wait_ms;
    if (frame_ms > stats->max_frame_ms) stats->max_frame_ms = frame_ms;

    double now = backend_now_ms();
    double elapsed = now - stats->window_start;
    if (elapsed < STATS_INTERVAL_MS) return;
    double n = (double)stats->frames;
    char detail[128];
    backend_stats(detail, sizeof detail);
    fprintf(stderr, "кадров/с %.1f | JS %.1f мс | вывод %.1f мс%s | ожидание %.1f мс | макс. кадр %.1f мс\n",
            n * 1000.0 / elapsed, stats->js_ms / n, stats->present_ms / n, detail, stats->wait_ms / n,
            stats->max_frame_ms);
    fflush(stderr);
    *stats = (FrameStats){.window_start = now};
}

static bool dump_frame(const JsHost *host, const char *path) {
    const uint8_t *frame = js_host_last_frame(host);
    if (!frame) {
        fprintf(stderr, "--dump: картридж не показал ни одного кадра\n");
        return false;
    }
    FILE *file = fopen(path, "wb");
    size_t size = SCREEN_WIDTH * SCREEN_HEIGHT * 4;
    bool ok = file && fwrite(frame, 1, size, file) == size;
    if (file && fclose(file) != 0) ok = false;
    if (!ok) fprintf(stderr, "--dump: не удалось записать %s\n", path);
    return ok;
}

int main(int argc, char **argv) {
#ifdef _WIN32
    // Сообщения — UTF-8 (по-русски); иначе консоль Windows покажет кракозябры.
    SetConsoleOutputCP(CP_UTF8);
#endif
    Options options;
    if (!parse_options(argc, argv, &options)) {
        fprintf(stderr, USAGE);
        return 2;
    }

    Cart *cart = cart_open(options.cart_path);
    if (!cart) return 1;
    size_t length;
    char *source = cart_read(cart, "game.js", &length);
    if (!source) {
        fprintf(stderr, "В картридже %s нет game.js\n", options.cart_path);
        cart_close(cart);
        return 1;
    }

    char title[256];
    snprintf(title, sizeof title, "AGE - %s", cart_name(cart));
    if (!backend_init(title)) {
        free(source);
        cart_close(cart);
        return 1;
    }

    int status = 1;
    JsHost *host = js_host_create(cart, options.debug, !options.no_raster, options.save_path);
    if (!host) {
        fprintf(stderr, "Не удалось создать QuickJS\n");
    } else if (js_host_start(host, source, length)) {
        FrameStats stats = {.window_start = backend_now_ms()};
        js_host_take_present_ms(host);
        for (long frame = 0;; frame++) {
            double start = backend_now_ms();
            BackendInput input;
            backend_poll(&input);
            if (input.quit || (options.frames > 0 && frame >= options.frames)) {
                status = 0;
                break;
            }
            if (!js_host_frame(host, &input)) break;
            double after_step = backend_now_ms();
            backend_wait_frame();
            if (options.stats) {
                double present_ms = js_host_take_present_ms(host);
                stats_record(&stats, after_step - start - present_ms, present_ms, backend_now_ms() - after_step);
            }
        }
        if (status == 0 && options.dump_path && !dump_frame(host, options.dump_path)) status = 1;
    }

    js_host_destroy(host);
    backend_shutdown();
    free(source);
    cart_close(cart);
    return status;
}
