#ifndef AGE_CART_H
#define AGE_CART_H

#include <stddef.h>

/*
 * Картридж: папка (dist/carts/<игра>/ — для разработки) или один файл .age
 * (так игры лежат на приставке). Формат .age — README.md платформы.
 */
typedef struct Cart Cart;

/* NULL — не удалось открыть; причина уже напечатана в stderr. */
Cart *cart_open(const char *path);
void cart_close(Cart *cart);

/* Копия файла картриджа с '\0' в конце (удобно для game.js); NULL — нет файла. Освобождать free. */
char *cart_read(const Cart *cart, const char *path, size_t *length);

/* Имя картриджа для заголовка окна: имя папки или файла без .age. */
const char *cart_name(const Cart *cart);

#endif
