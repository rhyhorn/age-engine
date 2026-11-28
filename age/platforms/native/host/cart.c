#include "cart.h"

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

#include "files.h"

#define MAGIC "AGECART1"
#define MAGIC_LENGTH 8
#define NAME_MAX_LEN 256

typedef struct {
    char *name;
    uint32_t offset;
    uint32_t size;
} Entry;

struct Cart {
    char name[NAME_MAX_LEN];
    /* Папка: путь к ней; файл .age: NULL. */
    char *dir;
    /* Файл .age целиком и его оглавление. */
    uint8_t *data;
    size_t data_size;
    Entry *entries;
    uint32_t entry_count;
};

static void set_name(Cart *cart, const char *path) {
    const char *name = path;
    for (const char *p = path; *p; p++) {
        if ((*p == '/' || *p == '\\') && p[1]) name = p + 1;
    }
    snprintf(cart->name, sizeof cart->name, "%s", name);
    size_t len = strcspn(cart->name, "/\\");
    cart->name[len] = '\0';
    if (len > 4 && strcmp(cart->name + len - 4, ".age") == 0) cart->name[len - 4] = '\0';
}

static uint32_t read_u32(const uint8_t *p) {
    return (uint32_t)p[0] | (uint32_t)p[1] << 8 | (uint32_t)p[2] << 16 | (uint32_t)p[3] << 24;
}

static uint16_t read_u16(const uint8_t *p) {
    return (uint16_t)(p[0] | p[1] << 8);
}

/* Разбор оглавления .age; каждое поле проверяется по размеру файла. */
static bool parse_archive(Cart *cart, const char *path) {
    const uint8_t *data = cart->data;
    size_t size = cart->data_size;
    if (size < MAGIC_LENGTH + 4 || memcmp(data, MAGIC, MAGIC_LENGTH) != 0) {
        fprintf(stderr, "%s: не картридж AGE (нет подписи %s)\n", path, MAGIC);
        return false;
    }
    cart->entry_count = read_u32(data + MAGIC_LENGTH);
    size_t at = MAGIC_LENGTH + 4;
    if (cart->entry_count > size / 10) goto broken;
    cart->entries = calloc(cart->entry_count ? cart->entry_count : 1, sizeof *cart->entries);
    if (!cart->entries) goto broken;

    for (uint32_t i = 0; i < cart->entry_count; i++) {
        if (at + 2 > size) goto broken;
        uint16_t name_length = read_u16(data + at);
        at += 2;
        if (at + name_length + 8 > size) goto broken;
        Entry *entry = &cart->entries[i];
        entry->name = malloc((size_t)name_length + 1);
        if (!entry->name) goto broken;
        memcpy(entry->name, data + at, name_length);
        entry->name[name_length] = '\0';
        at += name_length;
        entry->offset = read_u32(data + at);
        entry->size = read_u32(data + at + 4);
        at += 8;
        if ((uint64_t)entry->offset + entry->size > size) goto broken;
    }
    return true;

broken:
    fprintf(stderr, "%s: повреждённое оглавление картриджа\n", path);
    return false;
}

Cart *cart_open(const char *path) {
    Cart *cart = calloc(1, sizeof *cart);
    if (!cart) return NULL;
    set_name(cart, path);

    struct stat info;
    if (stat(path, &info) != 0) {
        fprintf(stderr, "Картридж не найден: %s\n", path);
        free(cart);
        return NULL;
    }
    if (S_ISDIR(info.st_mode)) {
        cart->dir = malloc(strlen(path) + 1);
        if (!cart->dir) {
            free(cart);
            return NULL;
        }
        strcpy(cart->dir, path);
        return cart;
    }

    cart->data = (uint8_t *)read_file(path, &cart->data_size);
    if (!cart->data) {
        fprintf(stderr, "Не удалось прочитать %s\n", path);
        free(cart);
        return NULL;
    }
    if (!parse_archive(cart, path)) {
        cart_close(cart);
        return NULL;
    }
    return cart;
}

void cart_close(Cart *cart) {
    if (!cart) return;
    if (cart->entries) {
        for (uint32_t i = 0; i < cart->entry_count; i++) free(cart->entries[i].name);
        free(cart->entries);
    }
    free(cart->data);
    free(cart->dir);
    free(cart);
}

char *cart_read(const Cart *cart, const char *path, size_t *length) {
    if (cart->dir) {
        if (!is_safe_cart_path(path)) return NULL;
        size_t full_length = strlen(cart->dir) + 1 + strlen(path) + 1;
        char *full = malloc(full_length);
        if (!full) return NULL;
        snprintf(full, full_length, "%s/%s", cart->dir, path);
        char *data = read_file(full, length);
        free(full);
        return data;
    }

    for (uint32_t i = 0; i < cart->entry_count; i++) {
        const Entry *entry = &cart->entries[i];
        if (strcmp(entry->name, path) != 0) continue;
        char *copy = malloc((size_t)entry->size + 1);
        if (!copy) return NULL;
        memcpy(copy, cart->data + entry->offset, entry->size);
        copy[entry->size] = '\0';
        *length = entry->size;
        return copy;
    }
    return NULL;
}

const char *cart_name(const Cart *cart) {
    return cart->name;
}
