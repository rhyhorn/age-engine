/*
 * ageHost.raster — внутренние циклы рисования FrameBuffer на C (интерфейс
 * Rasterizer в age/src/graphics/Rasterizer.ts). В интерпретаторе QuickJS
 * эти циклы — основная цена кадра. Обрезку по краям делает движок; здесь
 * только проверяется, что все индексы внутри массивов: ошибка в JS должна
 * стать исключением, а не порчей памяти.
 */
#include "raster.h"

#include <stdint.h>
#include <string.h>

#define GLYPH_HEIGHT 8
/* Единица координат в спрайте у affine: 1/131072 пикселя (AFFINE_ONE в transform.ts). */
#define AFFINE_SHIFT 17
#define OPAQUE_ALPHA 128
/* Единица положения линии у line: 1/65536 пикселя (LINE_ONE в FrameBuffer.ts). */
#define LINE_SHIFT 16

/* Данные типизированного массива с элементами нужного размера; NULL — исключение уже брошено. */
static void *typed_array(JSContext *ctx, JSValueConst value, size_t element_size, int64_t *count) {
    size_t offset, length, bytes_per_element;
    JSValue buffer = JS_GetTypedArrayBuffer(ctx, value, &offset, &length, &bytes_per_element);
    if (JS_IsException(buffer)) return NULL;
    size_t buffer_size;
    // Массив держит буфер сам, поэтому данные живы и после освобождения ссылки.
    uint8_t *data = JS_GetArrayBuffer(ctx, &buffer_size, buffer);
    JS_FreeValue(ctx, buffer);
    if (!data) return NULL;
    if (bytes_per_element != element_size) {
        JS_ThrowTypeError(ctx, "raster: ожидался массив с элементами по %zu байт", element_size);
        return NULL;
    }
    *count = (int64_t)(length / element_size);
    return data + offset;
}

/* Целые аргументы args[from .. from + n); false — исключение уже брошено. */
static bool int_args(JSContext *ctx, JSValueConst *argv, int from, int n, int32_t *out) {
    for (int i = 0; i < n; i++) {
        if (JS_ToInt32(ctx, &out[i], argv[from + i]) != 0) return false;
    }
    return true;
}

/* Прямоугольник [x0, x1) × [y0, y1) лежит внутри буфера ширины width из count пикселей. */
static bool rect_inside(int64_t x0, int64_t y0, int64_t x1, int64_t y1, int64_t width, int64_t count) {
    if (x0 < 0 || y0 < 0 || x0 > x1 || y0 > y1 || x1 > width) return false;
    return y1 == y0 || (y1 - 1) * width + x1 <= count;
}

static JSValue out_of_bounds(JSContext *ctx, const char *name) {
    return JS_ThrowRangeError(ctx, "raster.%s: выход за границы массива", name);
}

/* fill(dst, dstWidth, x0, y0, x1, y1, color) */
static JSValue raster_fill(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 7) return JS_ThrowTypeError(ctx, "raster.fill: мало аргументов");
    int64_t count;
    uint32_t *dst = typed_array(ctx, argv[0], 4, &count);
    int32_t a[6];
    if (!dst || !int_args(ctx, argv, 1, 6, a)) return JS_EXCEPTION;
    int32_t width = a[0], x0 = a[1], y0 = a[2], x1 = a[3], y1 = a[4];
    uint32_t color = (uint32_t)a[5];
    if (!rect_inside(x0, y0, x1, y1, width, count)) return out_of_bounds(ctx, "fill");

    for (int32_t y = y0; y < y1; y++) {
        uint32_t *row = dst + (int64_t)y * width;
        for (int32_t x = x0; x < x1; x++) row[x] = color;
    }
    return JS_UNDEFINED;
}

/* copy(dst, dstWidth, src, srcWidth, srcX, srcY, dstX, dstY, w, h) */
static JSValue raster_copy(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 10) return JS_ThrowTypeError(ctx, "raster.copy: мало аргументов");
    int64_t dst_count, src_count;
    uint32_t *dst = typed_array(ctx, argv[0], 4, &dst_count);
    if (!dst) return JS_EXCEPTION;
    uint32_t *src = typed_array(ctx, argv[2], 4, &src_count);
    int32_t dst_width, src_width, a[6];
    if (!src || JS_ToInt32(ctx, &dst_width, argv[1]) != 0 || JS_ToInt32(ctx, &src_width, argv[3]) != 0 ||
        !int_args(ctx, argv, 4, 6, a)) {
        return JS_EXCEPTION;
    }
    int32_t src_x = a[0], src_y = a[1], dst_x = a[2], dst_y = a[3], w = a[4], h = a[5];
    if (!rect_inside(dst_x, dst_y, (int64_t)dst_x + w, (int64_t)dst_y + h, dst_width, dst_count) ||
        !rect_inside(src_x, src_y, (int64_t)src_x + w, (int64_t)src_y + h, src_width, src_count)) {
        return out_of_bounds(ctx, "copy");
    }

    for (int32_t row = 0; row < h; row++) {
        memcpy(dst + ((int64_t)dst_y + row) * dst_width + dst_x, src + ((int64_t)src_y + row) * src_width + src_x,
               (size_t)w * sizeof *dst);
    }
    return JS_UNDEFINED;
}

/* copySpans(dst, dstWidth, src, srcWidth, srcX, srcY, rowStart, spans, dx, dy, x0, y0, x1, y1) */
static JSValue raster_copy_spans(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 14) return JS_ThrowTypeError(ctx, "raster.copySpans: мало аргументов");
    int64_t dst_count, src_count, row_count, span_count;
    uint32_t *dst = typed_array(ctx, argv[0], 4, &dst_count);
    if (!dst) return JS_EXCEPTION;
    uint32_t *src = typed_array(ctx, argv[2], 4, &src_count);
    if (!src) return JS_EXCEPTION;
    uint32_t *row_start = typed_array(ctx, argv[6], 4, &row_count);
    if (!row_start) return JS_EXCEPTION;
    uint16_t *spans = typed_array(ctx, argv[7], 2, &span_count);
    if (!spans) return JS_EXCEPTION;
    int32_t dst_width, src_width, src_x, src_y, a[6];
    if (JS_ToInt32(ctx, &dst_width, argv[1]) != 0 || JS_ToInt32(ctx, &src_width, argv[3]) != 0 ||
        JS_ToInt32(ctx, &src_x, argv[4]) != 0 || JS_ToInt32(ctx, &src_y, argv[5]) != 0 ||
        !int_args(ctx, argv, 8, 6, a)) {
        return JS_EXCEPTION;
    }
    int32_t dx = a[0], dy = a[1], x0 = a[2], y0 = a[3], x1 = a[4], y1 = a[5];
    // Видимая часть спрайта: строки [y0 - dy, y1 - dy), столбцы [x0 - dx, x1 - dx).
    int64_t first_row = (int64_t)y0 - dy, last_row = (int64_t)y1 - dy;
    int64_t visible_left = (int64_t)x0 - dx, visible_right = (int64_t)x1 - dx;
    if (!rect_inside(x0, y0, x1, y1, dst_width, dst_count) || first_row < 0 || visible_left < 0 ||
        last_row + 1 > row_count || src_x < 0 || src_y < 0) {
        return out_of_bounds(ctx, "copySpans");
    }

    for (int64_t row = first_row; row < last_row; row++) {
        int64_t from = row_start[row], to = row_start[row + 1];
        if (from > to || to > span_count) return out_of_bounds(ctx, "copySpans");
        int64_t src_row = ((int64_t)src_y + row) * src_width + src_x;
        uint32_t *dst_row = dst + (row + dy) * dst_width + dx;
        for (int64_t i = from; i + 1 < to; i += 2) {
            int64_t start = spans[i] > visible_left ? spans[i] : visible_left;
            int64_t end = spans[i + 1] < visible_right ? spans[i + 1] : visible_right;
            if (start >= end) continue;
            if (src_x + end > src_width || src_row + end > src_count) return out_of_bounds(ctx, "copySpans");
            memcpy(dst_row + start, src + src_row + start, (size_t)(end - start) * sizeof *dst);
        }
    }
    return JS_UNDEFINED;
}

/* Целые аргументы args[from .. from + n) как int64: координаты в спрайте у affine — в 1/131072 пикселя. */
static bool int64_args(JSContext *ctx, JSValueConst *argv, int from, int n, int64_t *out) {
    for (int i = 0; i < n; i++) {
        if (JS_ToInt64(ctx, &out[i], argv[from + i]) != 0) return false;
    }
    return true;
}

/* affine(dst, dstWidth, src, srcWidth, srcX, srcY, w, h, flipX, x0, y0, x1, y1, u0, v0, duX, dvX, duY, dvY) */
static JSValue raster_affine(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 19) return JS_ThrowTypeError(ctx, "raster.affine: мало аргументов");
    int64_t dst_count, src_count;
    uint32_t *dst = typed_array(ctx, argv[0], 4, &dst_count);
    if (!dst) return JS_EXCEPTION;
    uint32_t *src = typed_array(ctx, argv[2], 4, &src_count);
    if (!src) return JS_EXCEPTION;
    int32_t dst_width, a[10];
    int64_t f[6];
    if (JS_ToInt32(ctx, &dst_width, argv[1]) != 0 || !int_args(ctx, argv, 3, 10, a) || !int64_args(ctx, argv, 13, 6, f)) {
        return JS_EXCEPTION;
    }
    int32_t src_width = a[0], src_x = a[1], src_y = a[2], w = a[3], h = a[4], flip_x = a[5];
    int32_t x0 = a[6], y0 = a[7], x1 = a[8], y1 = a[9];
    int64_t u0 = f[0], v0 = f[1], du_x = f[2], dv_x = f[3], du_y = f[4], dv_y = f[5];
    if (!rect_inside(x0, y0, x1, y1, dst_width, dst_count) ||
        !rect_inside(src_x, src_y, (int64_t)src_x + w, (int64_t)src_y + h, src_width, src_count)) {
        return out_of_bounds(ctx, "affine");
    }

    for (int32_t y = y0; y < y1; y++) {
        int64_t u = u0 + (int64_t)(y - y0) * du_y;
        int64_t v = v0 + (int64_t)(y - y0) * dv_y;
        uint32_t *dst_row = dst + (int64_t)y * dst_width;
        for (int32_t x = x0; x < x1; x++, u += du_x, v += dv_x) {
            // Отрицательные u, v — за левым/верхним краем спрайта; сдвиг для них не нужен.
            if (u < 0 || v < 0) continue;
            int64_t col = u >> AFFINE_SHIFT, row = v >> AFFINE_SHIFT;
            if (col >= w || row >= h) continue;
            if (flip_x) col = w - 1 - col;
            uint32_t color = src[((int64_t)src_y + row) * src_width + src_x + col];
            if ((color >> 24) >= OPAQUE_ALPHA) dst_row[x] = color;
        }
    }
    return JS_UNDEFINED;
}

/* glyph(dst, dstWidth, columns, offset, x, y, colFrom, colTo, rowFrom, rowTo, color) */
static JSValue raster_glyph(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 11) return JS_ThrowTypeError(ctx, "raster.glyph: мало аргументов");
    int64_t dst_count, column_count;
    uint32_t *dst = typed_array(ctx, argv[0], 4, &dst_count);
    if (!dst) return JS_EXCEPTION;
    uint8_t *columns = typed_array(ctx, argv[2], 1, &column_count);
    int32_t dst_width, a[8];
    if (!columns || JS_ToInt32(ctx, &dst_width, argv[1]) != 0 || !int_args(ctx, argv, 3, 8, a)) {
        return JS_EXCEPTION;
    }
    int32_t offset = a[0], x = a[1], y = a[2], col_from = a[3], col_to = a[4], row_from = a[5], row_to = a[6];
    uint32_t color = (uint32_t)a[7];
    if (col_from >= col_to || row_from >= row_to) return JS_UNDEFINED;
    if (offset < 0 || col_from < 0 || row_from < 0 || row_to > GLYPH_HEIGHT || (int64_t)offset + col_to > column_count ||
        !rect_inside((int64_t)x + col_from, (int64_t)y + row_from, (int64_t)x + col_to, (int64_t)y + row_to, dst_width,
                     dst_count)) {
        return out_of_bounds(ctx, "glyph");
    }

    for (int32_t col = col_from; col < col_to; col++) {
        uint8_t bits = columns[offset + col];
        for (int32_t row = row_from; row < row_to; row++) {
            if (bits & (1u << row)) dst[((int64_t)y + row) * dst_width + x + col] = color;
        }
    }
    return JS_UNDEFINED;
}

/* line(dst, dstWidth, dstHeight, steep, from, to, position, step, size, color) */
static JSValue raster_line(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 10) return JS_ThrowTypeError(ctx, "raster.line: мало аргументов");
    int64_t count, position, step;
    uint32_t *dst = typed_array(ctx, argv[0], 4, &count);
    int32_t a[5], b[2];
    if (!dst || !int_args(ctx, argv, 1, 5, a) || JS_ToInt64(ctx, &position, argv[6]) != 0 ||
        JS_ToInt64(ctx, &step, argv[7]) != 0 || !int_args(ctx, argv, 8, 2, b)) {
        return JS_EXCEPTION;
    }
    int32_t width = a[0], height = a[1], steep = a[2], from = a[3], to = a[4], size = b[0];
    uint32_t color = (uint32_t)b[1];
    if (!rect_inside(0, 0, width, height, width, count) || from < 0 || from > to || to > (steep ? height : width)) {
        return out_of_bounds(ctx, "line");
    }

    int64_t limit = steep ? width : height;
    for (int32_t along = from; along < to; along++, position += step) {
        // Сдвиг отрицательного числа вправо округляет вниз, как Math.floor в JS.
        int64_t start = position >> LINE_SHIFT;
        int64_t end = start + size;
        if (start < 0) start = 0;
        if (end > limit) end = limit;
        if (steep) {
            uint32_t *row = dst + (int64_t)along * width;
            for (int64_t x = start; x < end; x++) row[x] = color;
        } else {
            for (int64_t y = start; y < end; y++) dst[y * width + along] = color;
        }
    }
    return JS_UNDEFINED;
}

/* recolor(dst, src, fromColors, toColors) */
static JSValue raster_recolor(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    if (argc < 4) return JS_ThrowTypeError(ctx, "raster.recolor: мало аргументов");
    uint32_t *arrays[4];
    int64_t counts[4];
    for (int i = 0; i < 4; i++) {
        arrays[i] = typed_array(ctx, argv[i], 4, &counts[i]);
        if (!arrays[i]) return JS_EXCEPTION;
    }
    if (counts[0] != counts[1] || counts[2] != counts[3]) return out_of_bounds(ctx, "recolor");
    uint32_t *dst = arrays[0];
    const uint32_t *src = arrays[1], *from = arrays[2], *to = arrays[3];

    // Соседние пиксели чаще одного цвета: для них замена уже найдена.
    uint32_t last = 0, replaced = 0;
    for (int64_t i = 0; i < counts[0]; i++) {
        if (i == 0 || src[i] != last) {
            last = replaced = src[i];
            for (int64_t k = 0; k < counts[2]; k++) {
                if (from[k] == last) {
                    replaced = to[k];
                    break;
                }
            }
        }
        dst[i] = replaced;
    }
    return JS_UNDEFINED;
}

void raster_define(JSContext *ctx, JSValueConst host_object) {
    JSValue raster = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx, raster, "fill", JS_NewCFunction(ctx, raster_fill, "fill", 7));
    JS_SetPropertyStr(ctx, raster, "copy", JS_NewCFunction(ctx, raster_copy, "copy", 10));
    JS_SetPropertyStr(ctx, raster, "copySpans", JS_NewCFunction(ctx, raster_copy_spans, "copySpans", 14));
    JS_SetPropertyStr(ctx, raster, "affine", JS_NewCFunction(ctx, raster_affine, "affine", 19));
    JS_SetPropertyStr(ctx, raster, "line", JS_NewCFunction(ctx, raster_line, "line", 10));
    JS_SetPropertyStr(ctx, raster, "recolor", JS_NewCFunction(ctx, raster_recolor, "recolor", 4));
    JS_SetPropertyStr(ctx, raster, "glyph", JS_NewCFunction(ctx, raster_glyph, "glyph", 11));
    JS_SetPropertyStr(ctx, host_object, "raster", raster);
}
