#ifndef AGE_BACKEND_H
#define AGE_BACKEND_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define SCREEN_WIDTH 320
#define SCREEN_HEIGHT 240

/* Как SAMPLE_RATE в age/src/audio/Sound.ts. */
#define SAMPLE_RATE 24000

/* Биты совпадают с Button в age/src/input/InputState.ts. */
enum {
    BUTTON_UP = 1 << 0,
    BUTTON_DOWN = 1 << 1,
    BUTTON_LEFT = 1 << 2,
    BUTTON_RIGHT = 1 << 3,
    BUTTON_A = 1 << 4,
    BUTTON_B = 1 << 5,
    BUTTON_START = 1 << 6,
    BUTTON_SELECT = 1 << 7,
    BUTTON_L = 1 << 8,
    BUTTON_R = 1 << 9,
    BUTTON_X = 1 << 10,
    BUTTON_Y = 1 << 11,
};

typedef struct {
    uint32_t buttons;
    /* Системная клавиша отладки нажата с прошлого опроса. */
    bool debug_toggled;
    /* Пользователь закрыл окно или вышел в лаунчер. */
    bool quit;
} BackendInput;

/*
 * Бэкенд — всё, что зависит от устройства: экран, кнопки, звук, часы.
 * Реализации: backend_sdl.c (ПК), backend_miyoo.c.
 */
bool backend_init(const char *title);
void backend_shutdown(void);

/* Кадр 320×240, байты R,G,B,A. Бэкенд копирует его сразу. */
void backend_present(const uint8_t *rgba);

/* Проиграть сэмплы (моно, SAMPLE_RATE, от -1 до 1) сразу за прежними; копирует их.
 * Не ждёт: если звука уже накопилось много или его нет вовсе, сэмплы пропадают. */
void backend_submit_audio(const float *samples, size_t count);

/* Опрос событий; вызывается один раз за кадр дисплея. */
void backend_poll(BackendInput *input);

/* Монотонное время, мс. */
double backend_now_ms(void);

/* Дождаться следующего кадра дисплея, если present сам не ждёт vsync. */
void backend_wait_frame(void);

/* Подробности о выводе для --stats (средние с прошлого вызова); пустая строка — нечего сказать. */
void backend_stats(char *text, size_t size);

#endif
