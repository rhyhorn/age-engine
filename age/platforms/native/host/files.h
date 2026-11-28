#ifndef AGE_FILES_H
#define AGE_FILES_H

#include <stdbool.h>
#include <stddef.h>

/* Читает файл целиком; в конце добавляет '\0' (удобно для исходников). NULL — ошибка. */
char *read_file(const char *path, size_t *length);

/* Путь внутри картриджа: относительный и без "..", чтобы игра не читала чужие файлы. */
bool is_safe_cart_path(const char *path);

#endif
