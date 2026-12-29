/*
 * Бэкенд для ПК на SDL2: окно с целым масштабом, клавиатура, часы.
 * Управление как в вебе: стрелки, Z = A, X = B, Enter = Start,
 * правый Shift = Select, Q = L, E = R, F3 — отладка, Esc — выход.
 */
#define SDL_MAIN_HANDLED
#include <SDL.h>
#include <stdio.h>

#include "backend.h"

#define WINDOW_SCALE 3
#define FRAME_MS (1000.0 / 60.0)
/* Запас перед первым сэмплом: кадры приходят неровно, без него звук рвётся. */
#define AUDIO_LEAD_MS 40
/* Если звук накопился сильнее, он заметно отстаёт от картинки — лишнее пропускаем. */
#define AUDIO_MAX_QUEUED_MS 150
#define AUDIO_BYTES(ms) ((Uint32)(SAMPLE_RATE * (ms) / 1000 * sizeof(float)))

static SDL_Window *window;
static SDL_Renderer *renderer;
static SDL_Texture *texture;
static SDL_AudioDeviceID audio;
static bool has_vsync;
static double next_frame_ms;
static bool debug_pressed;
static bool quit_requested;

/* Без звука играть можно, поэтому сбой здесь — только сообщение. */
static void init_audio(void) {
    SDL_AudioSpec want = {.freq = SAMPLE_RATE, .format = AUDIO_F32SYS, .channels = 1, .samples = 512};
    if (SDL_InitSubSystem(SDL_INIT_AUDIO) == 0) audio = SDL_OpenAudioDevice(NULL, 0, &want, NULL, 0);
    if (audio == 0) {
        fprintf(stderr, "Звука не будет: %s\n", SDL_GetError());
        return;
    }
    SDL_PauseAudioDevice(audio, 0);
}

bool backend_init(const char *title) {
    SDL_SetMainReady();
    if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_EVENTS) != 0) {
        fprintf(stderr, "SDL_Init: %s\n", SDL_GetError());
        return false;
    }
    window = SDL_CreateWindow(title, SDL_WINDOWPOS_CENTERED, SDL_WINDOWPOS_CENTERED,
                              SCREEN_WIDTH * WINDOW_SCALE, SCREEN_HEIGHT * WINDOW_SCALE,
                              SDL_WINDOW_RESIZABLE);
    if (!window) {
        fprintf(stderr, "SDL_CreateWindow: %s\n", SDL_GetError());
        return false;
    }
    renderer = SDL_CreateRenderer(window, -1, SDL_RENDERER_ACCELERATED | SDL_RENDERER_PRESENTVSYNC);
    if (!renderer) renderer = SDL_CreateRenderer(window, -1, SDL_RENDERER_SOFTWARE);
    if (!renderer) {
        fprintf(stderr, "SDL_CreateRenderer: %s\n", SDL_GetError());
        return false;
    }
    SDL_RendererInfo info;
    has_vsync = SDL_GetRendererInfo(renderer, &info) == 0 && (info.flags & SDL_RENDERER_PRESENTVSYNC);

    // Масштаб только целый и без сглаживания — пиксели остаются квадратными.
    SDL_SetHint(SDL_HINT_RENDER_SCALE_QUALITY, "nearest");
    SDL_RenderSetLogicalSize(renderer, SCREEN_WIDTH, SCREEN_HEIGHT);
    SDL_RenderSetIntegerScale(renderer, SDL_TRUE);

    // RGBA32 — байты R,G,B,A в памяти на любой архитектуре, как кадр движка.
    texture = SDL_CreateTexture(renderer, SDL_PIXELFORMAT_RGBA32, SDL_TEXTUREACCESS_STREAMING,
                                SCREEN_WIDTH, SCREEN_HEIGHT);
    if (!texture) {
        fprintf(stderr, "SDL_CreateTexture: %s\n", SDL_GetError());
        return false;
    }
    init_audio();
    next_frame_ms = backend_now_ms();
    return true;
}

void backend_shutdown(void) {
    if (audio) SDL_CloseAudioDevice(audio);
    if (texture) SDL_DestroyTexture(texture);
    if (renderer) SDL_DestroyRenderer(renderer);
    if (window) SDL_DestroyWindow(window);
    SDL_Quit();
}

void backend_present(const uint8_t *rgba) {
    SDL_UpdateTexture(texture, NULL, rgba, SCREEN_WIDTH * 4);
    SDL_SetRenderDrawColor(renderer, 0, 0, 0, 255);
    SDL_RenderClear(renderer);
    SDL_RenderCopy(renderer, texture, NULL, NULL);
    SDL_RenderPresent(renderer);
}

void backend_submit_audio(const float *samples, size_t count) {
    static const float silence[SAMPLE_RATE * AUDIO_LEAD_MS / 1000];
    if (audio == 0) return;
    Uint32 queued = SDL_GetQueuedAudioSize(audio);
    if (queued > AUDIO_BYTES(AUDIO_MAX_QUEUED_MS)) return;
    if (queued == 0) SDL_QueueAudio(audio, silence, sizeof silence);
    SDL_QueueAudio(audio, samples, (Uint32)(count * sizeof *samples));
}

/*
 * Раскладка: какие клавиши нажимают кнопку консоли. На одну кнопку можно
 * повесить несколько клавиш — кнопка нажата, пока нажата хоть одна. Та же
 * раскладка, что в браузере (age/platforms/web/bindings.ts).
 */
static const struct {
    uint32_t button;
    SDL_Scancode keys[2];
} BINDINGS[] = {
    {BUTTON_UP, {SDL_SCANCODE_UP, SDL_SCANCODE_W}},
    {BUTTON_DOWN, {SDL_SCANCODE_DOWN, SDL_SCANCODE_S}},
    {BUTTON_LEFT, {SDL_SCANCODE_LEFT, SDL_SCANCODE_A}},
    {BUTTON_RIGHT, {SDL_SCANCODE_RIGHT, SDL_SCANCODE_D}},
    {BUTTON_A, {SDL_SCANCODE_Z, SDL_SCANCODE_SPACE}},
    {BUTTON_B, {SDL_SCANCODE_X}},
    {BUTTON_START, {SDL_SCANCODE_RETURN}},
    {BUTTON_SELECT, {SDL_SCANCODE_RSHIFT}},
    {BUTTON_L, {SDL_SCANCODE_Q}},
    {BUTTON_R, {SDL_SCANCODE_E}},
    {BUTTON_X, {SDL_SCANCODE_C}},
    {BUTTON_Y, {SDL_SCANCODE_V, SDL_SCANCODE_Y}},
};

/* Состояние клавиатуры опрашивается целиком на каждом кадре, поэтому кнопка
 * собирается заново из всех её клавиш — отпускание одной не мешает другой. */
static uint32_t read_buttons(void) {
    const Uint8 *keys = SDL_GetKeyboardState(NULL);
    uint32_t buttons = 0;
    for (size_t i = 0; i < sizeof BINDINGS / sizeof BINDINGS[0]; i++) {
        for (size_t k = 0; k < sizeof BINDINGS[i].keys / sizeof BINDINGS[i].keys[0]; k++) {
            // Пустые места в списке клавиш — нули, SDL_SCANCODE_UNKNOWN.
            SDL_Scancode key = BINDINGS[i].keys[k];
            if (key != SDL_SCANCODE_UNKNOWN && keys[key]) buttons |= BINDINGS[i].button;
        }
    }
    return buttons;
}

void backend_poll(BackendInput *input) {
    SDL_Event event;
    while (SDL_PollEvent(&event)) {
        if (event.type == SDL_QUIT) quit_requested = true;
        if (event.type == SDL_KEYDOWN && !event.key.repeat) {
            if (event.key.keysym.scancode == SDL_SCANCODE_F3) debug_pressed = true;
            if (event.key.keysym.scancode == SDL_SCANCODE_ESCAPE) quit_requested = true;
        }
    }
    input->buttons = read_buttons();
    input->debug_toggled = debug_pressed;
    input->quit = quit_requested;
    debug_pressed = false;
}

double backend_now_ms(void) {
    return (double)SDL_GetPerformanceCounter() * 1000.0 / (double)SDL_GetPerformanceFrequency();
}

void backend_wait_frame(void) {
    if (has_vsync) return;
    next_frame_ms += FRAME_MS;
    double now = backend_now_ms();
    if (next_frame_ms < now) {
        next_frame_ms = now;
        return;
    }
    SDL_Delay((Uint32)(next_frame_ms - now));
}

void backend_stats(char *text, size_t size) {
    if (size > 0) text[0] = '\0';
}
