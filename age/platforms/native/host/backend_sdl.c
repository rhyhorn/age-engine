/*
 * Бэкенд для ПК на SDL2: окно с целым масштабом, клавиатура, часы.
 * Управление как в вебе: стрелки, Z = A, X = B, Enter = Start,
 * правый Shift = Select, F3 — отладка, Esc — выход.
 */
#define SDL_MAIN_HANDLED
#include <SDL.h>
#include <stdio.h>

#include "backend.h"

#define WINDOW_SCALE 3
#define FRAME_MS (1000.0 / 60.0)

static SDL_Window *window;
static SDL_Renderer *renderer;
static SDL_Texture *texture;
static bool has_vsync;
static double next_frame_ms;
static bool debug_pressed;
static bool quit_requested;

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
    next_frame_ms = backend_now_ms();
    return true;
}

void backend_shutdown(void) {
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

static uint32_t read_buttons(void) {
    const Uint8 *keys = SDL_GetKeyboardState(NULL);
    uint32_t buttons = 0;
    if (keys[SDL_SCANCODE_UP]) buttons |= BUTTON_UP;
    if (keys[SDL_SCANCODE_DOWN]) buttons |= BUTTON_DOWN;
    if (keys[SDL_SCANCODE_LEFT]) buttons |= BUTTON_LEFT;
    if (keys[SDL_SCANCODE_RIGHT]) buttons |= BUTTON_RIGHT;
    if (keys[SDL_SCANCODE_Z]) buttons |= BUTTON_A;
    if (keys[SDL_SCANCODE_X]) buttons |= BUTTON_B;
    if (keys[SDL_SCANCODE_RETURN]) buttons |= BUTTON_START;
    if (keys[SDL_SCANCODE_RSHIFT]) buttons |= BUTTON_SELECT;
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
