/*
 * Проигрыватель звука для Miyoo: читает сэмплы хоста из stdin (моно, 16 бит,
 * SAMPLE_RATE) и пишет их в /dev/dsp. Отдельная программа, а не часть хоста:
 * на Miyoo /dev/dsp — это библиотека прошивки libpadsp.so, которую Onion
 * подставляет через LD_PRELOAD, а в статический хост её не подставить.
 * Завершается сама, когда хост закрывает свой конец канала.
 */
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/soundcard.h>
#include <unistd.h>

#include "backend.h"

#define DEVICE_RATE 48000
#define CHANNELS 2
/* 4 куска по 2048 байт — около 40 мс: меньше запас — чаще обрывы. */
#define FRAGMENTS ((4 << 16) | 11)
#define LEAD_MS 40
/* Столько без сэмплов — звук кончился, а не задержался кадр. */
#define IDLE_MS 100
#define MAX_INPUT 1024
/* Больше стольких сэмплов устройства на один входной не бывает (24000 → 48000 — два). */
#define MAX_RATIO 2

static int dsp = -1;
static int device_rate = DEVICE_RATE;

static bool write_all(const void *data, size_t size) {
    const uint8_t *bytes = data;
    while (size > 0) {
        ssize_t n = write(dsp, bytes, size);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) {
            perror("звук: запись в /dev/dsp");
            return false;
        }
        bytes += n;
        size -= (size_t)n;
    }
    return true;
}

/*
 * libpadsp находит настоящую open, только когда открывают обычный файл, а для
 * /dev/dsp зовёт её, не проверив: если /dev/dsp открыть первым, это вызов по
 * нулевому адресу. Поэтому сначала открываем что угодно другое.
 */
static void prepare_libpadsp(void) {
    int fd = open("/dev/null", O_RDONLY);
    if (fd >= 0) close(fd);
}

static bool open_device(void) {
    prepare_libpadsp();
    dsp = open("/dev/dsp", O_WRONLY);
    if (dsp < 0) {
        perror("звук: /dev/dsp");
        return false;
    }
    int fragments = FRAGMENTS, format = AFMT_S16_LE, channels = CHANNELS;
    // Размер буфера — пожелание: без него звук лишь сильнее отстаёт.
    if (ioctl(dsp, SNDCTL_DSP_SETFRAGMENT, &fragments) < 0) perror("звук: размер буфера");
    if (ioctl(dsp, SNDCTL_DSP_SETFMT, &format) < 0 || format != AFMT_S16_LE ||
        ioctl(dsp, SNDCTL_DSP_CHANNELS, &channels) < 0 || channels != CHANNELS ||
        ioctl(dsp, SNDCTL_DSP_SPEED, &device_rate) < 0 || device_rate <= 0 ||
        device_rate > SAMPLE_RATE * MAX_RATIO) {
        fprintf(stderr, "звук: /dev/dsp не принял формат (%d каналов, %d Гц)\n", channels, device_rate);
        return false;
    }
    fprintf(stderr, "звук: /dev/dsp, %d Гц\n", device_rate);
    return true;
}

static bool write_silence(void) {
    static const int16_t silence[DEVICE_RATE * LEAD_MS / 1000 * CHANNELS];
    return write_all(silence, sizeof silence);
}

static bool write_samples(const int16_t *samples, int count) {
    static int16_t out[MAX_INPUT * MAX_RATIO * CHANNELS];
    // Сколько долей входного сэмпла (1/device_rate) пройдено: остаток переходит в следующую порцию.
    static int phase;
    int frames = 0;
    for (int i = 0; i < count; i++) {
        for (; phase < device_rate; phase += SAMPLE_RATE) {
            out[frames * CHANNELS] = out[frames * CHANNELS + 1] = samples[i];
            frames++;
        }
        phase -= device_rate;
    }
    return write_all(out, (size_t)frames * CHANNELS * sizeof out[0]);
}

int main(void) {
    if (!open_device()) return 1;
    struct pollfd input = {.fd = STDIN_FILENO, .events = POLLIN};
    int16_t samples[MAX_INPUT];
    size_t pending = 0; /* байт в samples: от прошлого чтения мог остаться один */
    bool playing = false;
    for (;;) {
        int ready = poll(&input, 1, playing ? IDLE_MS : -1);
        if (ready < 0 && errno == EINTR) continue;
        if (ready < 0) return 1;
        if (ready == 0) {
            // Дописываем тишину, чтобы устройство доиграло неполный кусок буфера.
            if (!write_silence()) return 1;
            playing = false;
            continue;
        }
        ssize_t n = read(STDIN_FILENO, (uint8_t *)samples + pending, sizeof samples - pending);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) return 0;
        pending += (size_t)n;
        if (!playing && !write_silence()) return 1;
        playing = true;
        int count = (int)(pending / sizeof samples[0]);
        if (!write_samples(samples, count)) return 1;
        size_t used = (size_t)count * sizeof samples[0];
        pending -= used;
        memmove(samples, (uint8_t *)samples + used, pending);
    }
}
