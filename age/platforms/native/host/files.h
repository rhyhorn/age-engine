#ifndef AGE_FILES_H
#define AGE_FILES_H

#include <stdbool.h>
#include <stddef.h>

/* Читает файл целиком; в конце добавляет '\0' (удобно для исходников). NULL — ошибка. */
char *read_file(const char *path, size_t *length);

/* Записать файл так, чтобы обрыв не испортил прежний: сначала <путь>.tmp, потом подмена. */
bool write_file_atomic(const char *path, const char *data, size_t length);

/* Прочитать файл, записанный write_file_atomic: если подмена оборвалась, данные — в .tmp. */
char *read_file_atomic(const char *path, size_t *length);

/* Удалить файл и его .tmp. Отсутствие файла — не ошибка. */
bool remove_file_atomic(const char *path);

/* Путь внутри картриджа: относительный и без "..", чтобы игра не читала чужие файлы. */
bool is_safe_cart_path(const char *path);

#endif
