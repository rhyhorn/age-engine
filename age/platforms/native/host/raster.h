#ifndef AGE_RASTER_H
#define AGE_RASTER_H

#include "quickjs.h"

/* Добавляет в объект ageHost поле raster с циклами рисования на C. */
void raster_define(JSContext *ctx, JSValueConst host_object);

#endif
