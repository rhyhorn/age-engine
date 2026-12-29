#include "js_host.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "cart.h"
#include "files.h"
#include "quickjs.h"
#include "raster.h"

#define FRAME_BYTES (SCREEN_WIDTH * SCREEN_HEIGHT * 4)

struct JsHost {
    JSRuntime *rt;
    JSContext *ctx;
    const Cart *cart;
    const char *save_path;
    JSValue step;
    bool has_step;
    BackendInput input;
    /* Копия последнего кадра — для --dump. */
    uint8_t last_frame[FRAME_BYTES];
    bool has_frame;
    double present_ms;
    /* Отказ промиса без обработчика. QuickJS сообщает о нём сразу, а
       обработчик могут повесить чуть позже, поэтому проверяем после задач. */
    JSValue unhandled;
    bool has_unhandled;
    bool failed;
};

static JsHost *host_of(JSContext *ctx) {
    return JS_GetContextOpaque(ctx);
}

static void print_value(JSContext *ctx, const char *prefix, JSValueConst value) {
    const char *text = JS_ToCString(ctx, value);
    fprintf(stderr, "%s%s\n", prefix, text ? text : "(не удалось преобразовать в строку)");
    JS_FreeCString(ctx, text);

    if (JS_IsError(value)) {
        JSValue stack = JS_GetPropertyStr(ctx, value, "stack");
        if (!JS_IsUndefined(stack)) {
            const char *trace = JS_ToCString(ctx, stack);
            if (trace) fprintf(stderr, "%s\n", trace);
            JS_FreeCString(ctx, trace);
        }
        JS_FreeValue(ctx, stack);
    }
}

static void report_exception(JsHost *host) {
    JSValue exception = JS_GetException(host->ctx);
    print_value(host->ctx, "Ошибка JS: ", exception);
    JS_FreeValue(host->ctx, exception);
    host->failed = true;
}

static void track_rejection(JSContext *ctx, JSValueConst promise, JSValueConst reason,
                            bool is_handled, void *opaque) {
    JsHost *host = opaque;
    if (!is_handled) {
        if (host->has_unhandled) return;
        print_value(ctx, "Необработанный отказ промиса: ", reason);
        host->unhandled = JS_DupValue(ctx, promise);
        host->has_unhandled = true;
    } else if (host->has_unhandled && JS_IsStrictEqual(ctx, promise, host->unhandled)) {
        JS_FreeValue(ctx, host->unhandled);
        host->has_unhandled = false;
    }
}

static bool run_pending_jobs(JsHost *host) {
    JSContext *job_ctx;
    for (;;) {
        int result = JS_ExecutePendingJob(host->rt, &job_ctx);
        if (result == 0) break;
        if (result < 0) {
            report_exception(host);
            break;
        }
    }
    if (host->has_unhandled) {
        JS_FreeValue(host->ctx, host->unhandled);
        host->has_unhandled = false;
        host->failed = true;
    }
    return !host->failed;
}

/* ---- ageHost ---- */

static JSValue host_present(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 1) return JS_ThrowTypeError(ctx, "present: нужен кадр");

    size_t offset, length, element_size;
    JSValue buffer = JS_GetTypedArrayBuffer(ctx, argv[0], &offset, &length, &element_size);
    if (JS_IsException(buffer)) return buffer;

    size_t buffer_size;
    uint8_t *bytes = JS_GetArrayBuffer(ctx, &buffer_size, buffer);
    JS_FreeValue(ctx, buffer);
    if (!bytes) return JS_EXCEPTION;
    if (length != FRAME_BYTES) {
        return JS_ThrowRangeError(ctx, "present: кадр %zu байт, ожидалось %d", length, FRAME_BYTES);
    }

    JsHost *host = host_of(ctx);
    memcpy(host->last_frame, bytes + offset, FRAME_BYTES);
    host->has_frame = true;
    double start = backend_now_ms();
    backend_present(host->last_frame);
    host->present_ms += backend_now_ms() - start;
    return JS_UNDEFINED;
}

static JSValue host_submit_audio(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 1 || JS_GetTypedArrayType(argv[0]) != JS_TYPED_ARRAY_FLOAT32) {
        return JS_ThrowTypeError(ctx, "submitAudio: нужен Float32Array");
    }
    size_t offset, length, element_size;
    JSValue buffer = JS_GetTypedArrayBuffer(ctx, argv[0], &offset, &length, &element_size);
    if (JS_IsException(buffer)) return buffer;

    size_t buffer_size;
    uint8_t *bytes = JS_GetArrayBuffer(ctx, &buffer_size, buffer);
    JS_FreeValue(ctx, buffer);
    if (!bytes) return JS_EXCEPTION;
    backend_submit_audio((const float *)(bytes + offset), length / sizeof(float));
    return JS_UNDEFINED;
}

static JSValue host_buttons(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val; (void)argc; (void)argv;
    return JS_NewUint32(ctx, host_of(ctx)->input.buttons);
}

static JSValue host_debug_toggled(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val; (void)argc; (void)argv;
    JsHost *host = host_of(ctx);
    bool toggled = host->input.debug_toggled;
    host->input.debug_toggled = false;
    return JS_NewBool(ctx, toggled);
}

static JSValue host_read_file(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 1) return JS_ThrowTypeError(ctx, "readFile: нужен путь");
    const char *path = JS_ToCString(ctx, argv[0]);
    if (!path) return JS_EXCEPTION;

    JSValue result;
    size_t length;
    char *data = NULL;
    if (!is_safe_cart_path(path)) {
        result = JS_ThrowTypeError(ctx, "readFile: путь \"%s\" вне картриджа", path);
    } else if (!(data = cart_read(host_of(ctx)->cart, path, &length))) {
        result = JS_ThrowReferenceError(ctx, "readFile: нет файла \"%s\"", path);
    } else {
        result = JS_NewArrayBufferCopy(ctx, (const uint8_t *)data, length);
    }

    free(data);
    JS_FreeCString(ctx, path);
    return result;
}

static JSValue host_read_save(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val; (void)argc; (void)argv;
    const char *path = host_of(ctx)->save_path;
    size_t length;
    char *data = path ? read_file_atomic(path, &length) : NULL;
    if (!data) return JS_NULL;
    JSValue result = JS_NewStringLen(ctx, data, length);
    free(data);
    return result;
}

static JSValue host_write_save(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 1) return JS_ThrowTypeError(ctx, "writeSave: нужны данные или null");
    const char *path = host_of(ctx)->save_path;
    if (!path) return JS_UNDEFINED;

    if (JS_IsNull(argv[0])) {
        if (!remove_file_atomic(path)) fprintf(stderr, "Не удалось стереть сохранение %s\n", path);
        return JS_UNDEFINED;
    }
    size_t length;
    const char *data = JS_ToCStringLen(ctx, &length, argv[0]);
    if (!data) return JS_EXCEPTION;
    double start = backend_now_ms();
    if (write_file_atomic(path, data, length)) {
        /* Время видно в log.txt: запись на карту может задержать кадр. */
        fprintf(stderr, "сохранение: %zu байт, %.1f мс\n", length, backend_now_ms() - start);
    } else {
        fprintf(stderr, "Не удалось записать сохранение %s\n", path);
    }
    fflush(stderr);
    JS_FreeCString(ctx, data);
    return JS_UNDEFINED;
}

static JSValue host_now(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val; (void)argc; (void)argv;
    return JS_NewFloat64(ctx, backend_now_ms());
}

static JSValue host_memory_usage(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val; (void)argc; (void)argv;
    JSMemoryUsage usage;
    JS_ComputeMemoryUsage(JS_GetRuntime(ctx), &usage);
    return JS_NewFloat64(ctx, (double)usage.malloc_size);
}

static JSValue host_run(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 1 || !JS_IsFunction(ctx, argv[0])) return JS_ThrowTypeError(ctx, "run: нужна функция");
    JsHost *host = host_of(ctx);
    if (host->has_step) JS_FreeValue(ctx, host->step);
    host->step = JS_DupValue(ctx, argv[0]);
    host->has_step = true;
    return JS_UNDEFINED;
}

static JSValue host_fatal(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    print_value(ctx, "Ошибка картриджа: ", argc > 0 ? argv[0] : JS_UNDEFINED);
    host_of(ctx)->failed = true;
    return JS_UNDEFINED;
}

static void define_host_object(JsHost *host, bool debug, bool raster) {
    JSContext *ctx = host->ctx;
    JSValue object = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx, object, "debug", JS_NewBool(ctx, debug));
    JS_SetPropertyStr(ctx, object, "present", JS_NewCFunction(ctx, host_present, "present", 1));
    JS_SetPropertyStr(ctx, object, "buttons", JS_NewCFunction(ctx, host_buttons, "buttons", 0));
    JS_SetPropertyStr(ctx, object, "debugToggled", JS_NewCFunction(ctx, host_debug_toggled, "debugToggled", 0));
    JS_SetPropertyStr(ctx, object, "submitAudio", JS_NewCFunction(ctx, host_submit_audio, "submitAudio", 1));
    JS_SetPropertyStr(ctx, object, "readFile", JS_NewCFunction(ctx, host_read_file, "readFile", 1));
    JS_SetPropertyStr(ctx, object, "readSave", JS_NewCFunction(ctx, host_read_save, "readSave", 0));
    JS_SetPropertyStr(ctx, object, "writeSave", JS_NewCFunction(ctx, host_write_save, "writeSave", 1));
    JS_SetPropertyStr(ctx, object, "now", JS_NewCFunction(ctx, host_now, "now", 0));
    JS_SetPropertyStr(ctx, object, "memoryUsage", JS_NewCFunction(ctx, host_memory_usage, "memoryUsage", 0));
    JS_SetPropertyStr(ctx, object, "run", JS_NewCFunction(ctx, host_run, "run", 1));
    JS_SetPropertyStr(ctx, object, "fatal", JS_NewCFunction(ctx, host_fatal, "fatal", 1));
    if (raster) raster_define(ctx, object);

    JSValue global = JS_GetGlobalObject(ctx);
    JS_SetPropertyStr(ctx, global, "ageHost", object);
    JS_FreeValue(ctx, global);
}

/* ---- жизненный цикл ---- */

JsHost *js_host_create(const Cart *cart, bool debug, bool raster, const char *save_path) {
    JsHost *host = calloc(1, sizeof *host);
    if (!host) return NULL;
    host->cart = cart;
    host->save_path = save_path;

    host->rt = JS_NewRuntime();
    host->ctx = host->rt ? JS_NewContext(host->rt) : NULL;
    if (!host->ctx) {
        if (host->rt) JS_FreeRuntime(host->rt);
        free(host);
        return NULL;
    }
    JS_SetContextOpaque(host->ctx, host);
    JS_SetHostPromiseRejectionTracker(host->rt, track_rejection, host);
    define_host_object(host, debug, raster);
    return host;
}

void js_host_destroy(JsHost *host) {
    if (!host) return;
    if (host->has_step) JS_FreeValue(host->ctx, host->step);
    if (host->has_unhandled) JS_FreeValue(host->ctx, host->unhandled);
    JS_FreeContext(host->ctx);
    JS_FreeRuntime(host->rt);
    free(host);
}

bool js_host_start(JsHost *host, const char *source, size_t length) {
    JSValue result = JS_Eval(host->ctx, source, length, "game.js", JS_EVAL_TYPE_GLOBAL);
    if (JS_IsException(result)) {
        report_exception(host);
        return false;
    }
    JS_FreeValue(host->ctx, result);

    if (!run_pending_jobs(host)) return false;
    if (!host->has_step) {
        fprintf(stderr, "Картридж не вызвал ageHost.run\n");
        return false;
    }
    return true;
}

bool js_host_frame(JsHost *host, const BackendInput *input) {
    bool toggled = host->input.debug_toggled || input->debug_toggled;
    host->input = *input;
    host->input.debug_toggled = toggled;

    JSValue result = JS_Call(host->ctx, host->step, JS_UNDEFINED, 0, NULL);
    if (JS_IsException(result)) {
        report_exception(host);
        return false;
    }
    JS_FreeValue(host->ctx, result);
    return run_pending_jobs(host);
}

double js_host_take_present_ms(JsHost *host) {
    double ms = host->present_ms;
    host->present_ms = 0;
    return ms;
}

const uint8_t *js_host_last_frame(const JsHost *host) {
    return host->has_frame ? host->last_frame : NULL;
}
