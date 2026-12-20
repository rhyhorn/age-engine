/* fsync, fileno и strdup: с -std=c11 musl без этого их не объявляет. */
#define _POSIX_C_SOURCE 200809L

#include "files.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#include <io.h>
#include <windows.h>
#else
#include <fcntl.h>
#include <unistd.h>
#endif

#include <errno.h>

char *read_file(const char *path, size_t *length) {
    FILE *file = fopen(path, "rb");
    if (!file) return NULL;

    char *data = NULL;
    if (fseek(file, 0, SEEK_END) != 0) goto done;
    long size = ftell(file);
    if (size < 0 || fseek(file, 0, SEEK_SET) != 0) goto done;

    data = malloc((size_t)size + 1);
    if (!data) goto done;
    if (fread(data, 1, (size_t)size, file) != (size_t)size) {
        free(data);
        data = NULL;
        goto done;
    }
    data[size] = '\0';
    *length = (size_t)size;

done:
    fclose(file);
    return data;
}

static char *temp_path(const char *path) {
    size_t size = strlen(path) + sizeof ".tmp";
    char *temp = malloc(size);
    if (temp) snprintf(temp, size, "%s.tmp", path);
    return temp;
}

/* Дождаться, пока данные дойдут до носителя, а не останутся в кэше ОС. */
static bool sync_file(FILE *file) {
    if (fflush(file) != 0) return false;
#ifdef _WIN32
    return _commit(_fileno(file)) == 0;
#else
    return fsync(fileno(file)) == 0;
#endif
}

static bool replace_file(const char *from, const char *to) {
#ifdef _WIN32
    /* rename в Windows не заменяет существующий файл. */
    return MoveFileExA(from, to, MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH) != 0;
#else
    if (rename(from, to) != 0) return false;
    /* Подмена имени — запись в папку, её тоже нужно довести до карты. */
    char *dir = strdup(to);
    if (!dir) return true;
    char *slash = strrchr(dir, '/');
    if (slash) *slash = '\0';
    int fd = open(slash ? (dir[0] ? dir : "/") : ".", O_RDONLY);
    if (fd >= 0) {
        fsync(fd);
        close(fd);
    }
    free(dir);
    return true;
#endif
}

bool write_file_atomic(const char *path, const char *data, size_t length) {
    char *temp = temp_path(path);
    if (!temp) return false;
    FILE *file = fopen(temp, "wb");
    bool ok = file && fwrite(data, 1, length, file) == length && sync_file(file);
    if (file && fclose(file) != 0) ok = false;
    ok = ok && replace_file(temp, path);
    free(temp);
    return ok;
}

char *read_file_atomic(const char *path, size_t *length) {
    char *data = read_file(path, length);
    if (data) return data;
    char *temp = temp_path(path);
    if (!temp) return NULL;
    data = read_file(temp, length);
    free(temp);
    return data;
}

static bool remove_if_exists(const char *path) {
    return remove(path) == 0 || errno == ENOENT;
}

bool remove_file_atomic(const char *path) {
    char *temp = temp_path(path);
    if (!temp) return false;
    /* Сначала .tmp: иначе при обрыве стёртое сохранение вернулось бы из него. */
    bool ok = remove_if_exists(temp);
    free(temp);
    return remove_if_exists(path) && ok;
}

bool is_safe_cart_path(const char *path) {
    if (path[0] == '\0' || path[0] == '/' || path[0] == '\\') return false;
    if (strchr(path, ':')) return false;

    const char *segment = path;
    while (*segment) {
        size_t len = strcspn(segment, "/\\");
        if (len == 2 && segment[0] == '.' && segment[1] == '.') return false;
        segment += len;
        if (*segment) segment++;
    }
    return true;
}
