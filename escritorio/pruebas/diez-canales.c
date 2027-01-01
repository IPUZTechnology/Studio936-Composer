// Solo para las pruebas en Linux: PulseAudio no acepta más de 6 canales si no le dicen cuál es cuál, y RtAudio no se lo dice. En Windows y Mac no hace falta.
// gcc -shared -fPIC -o diez.so diez-canales.c -ldl
#define _GNU_SOURCE
#include <dlfcn.h>
#include <stddef.h>
typedef struct { int format; unsigned rate; unsigned char channels; } spec;
typedef struct { unsigned char channels; int map[32]; } mapa;
static const int cual[10] = { 1, 2, 5, 6, 3, 7, 10, 11, 12, 13 };
void *pa_simple_new(const char *s, const char *n, int dir, const char *dev, const char *t, const spec *ss, const mapa *m, const void *a, int *e) {
  void *(*de)(const char *, const char *, int, const char *, const char *, const spec *, const mapa *, const void *, int *) = dlsym(dlopen("libpulse-simple.so.0", RTLD_LAZY), "pa_simple_new"); mapa x;
  if (!m && ss->channels == 10) { x.channels = 10; for (int i = 0; i < 10; i++) x.map[i] = cual[i]; m = &x; }
  return de(s, n, dir, dev, t, ss, m, a, e);
}
// Y en Linux Electron trae su propia memoria, que no perdona que audify devuelva un bloque diciendo otro tamaño. Windows y Mac usan la del sistema.
#include <stdlib.h>
void _ZdlPvx(void *p, size_t n) { free(p); }
