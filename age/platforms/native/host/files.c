#include "files.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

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
