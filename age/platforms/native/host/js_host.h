#ifndef AGE_JS_HOST_H
#define AGE_JS_HOST_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#include "backend.h"
#include "cart.h"

typedef struct JsHost JsHost;

/* Создаёт QuickJS и глобальный ageHost (контракт — README.md платформы).
   Картридж должен жить дольше хоста: readFile читает из него.
   raster — дать ли картриджу циклы рисования на C (ageHost.raster).
   save_path — файл сохранения или NULL: тогда сохранений нет. Живёт дольше хоста. */
JsHost *js_host_create(const Cart *cart, bool debug, bool raster, const char *save_path);
void js_host_destroy(JsHost *host);

/* Исполнить game.js и дождаться, пока картридж вызовет ageHost.run. */
bool js_host_start(JsHost *host, const char *source, size_t length);

/* Один кадр дисплея: передать ввод, вызвать step, выполнить отложенные задачи. */
bool js_host_frame(JsHost *host, const BackendInput *input);

/* Сколько мс ушло на вывод кадров (backend_present) с прошлого вызова — для --stats. */
double js_host_take_present_ms(JsHost *host);

/* Последний показанный кадр (320×240 RGBA) или NULL, если present ещё не вызывался. */
const uint8_t *js_host_last_frame(const JsHost *host);

#endif
