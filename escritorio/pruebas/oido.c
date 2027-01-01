// Lector mínimo para Mac, sin Studio 9:36 ni Electron: cuenta los pedazos que el sistema no alcanza a entregar. oido <segundos> <bloque>
// clang -O2 oido.c -framework CoreAudio -framework CoreFoundation -o oido
#include <CoreAudio/CoreAudio.h>
#include <CoreFoundation/CoreFoundation.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
static double sigue = -1, perdidas = 0, k, p, q; static long saltos, huecos, n, ultimo = -100000; static volatile int apuros;
static OSStatus oye(AudioObjectID d, const AudioTimeStamp *a, const AudioBufferList *l, const AudioTimeStamp *t, AudioBufferList *o, const AudioTimeStamp *u, void *x) {
  const AudioBuffer *b = l->mBuffers; if (!l->mNumberBuffers || !b->mData) return 0; int c = b->mNumberChannels, m = b->mDataByteSize / 4 / c; const float *f = b->mData;
  if (sigue >= 0 && fabs(t->mSampleTime - sigue) > .5) { saltos++; perdidas += t->mSampleTime - sigue; } sigue = t->mSampleTime + m;
  for (int i = 0; i < m; i++, n++) { double v = f[i * c + 1]; if (n > 4800 && fabs(v + q - k * p) > .002) { if (n - ultimo > 480) huecos++; ultimo = n; } q = p; p = v; } return 0;
}
static OSStatus apuro(AudioObjectID d, UInt32 c, const AudioObjectPropertyAddress *a, void *x) { apuros++; return 0; }
int main(int c, char **v) {
  int dura = atoi(v[1]); UInt32 bloque = atoi(v[2]), z; AudioObjectID l[64], d = 0; k = 2 * cos(2 * M_PI * 470 / 48000);
  AudioObjectPropertyAddress a = { kAudioHardwarePropertyDevices, kAudioObjectPropertyScopeGlobal, 0 }; z = sizeof l; AudioObjectGetPropertyData(kAudioObjectSystemObject, &a, 0, 0, &z, l);
  for (UInt32 i = 0; i < z / sizeof *l; i++) { CFStringRef s = 0; UInt32 y = sizeof s; char t[200] = ""; a.mSelector = kAudioObjectPropertyName; if (!AudioObjectGetPropertyData(l[i], &a, 0, 0, &y, &s) && s) { CFStringGetCString(s, t, 200, kCFStringEncodingUTF8); CFRelease(s); } if (strstr(t, "BlackHole")) d = l[i]; }
  if (!d) { puts("NATIVO sin aparato"); return 2; }
  a.mSelector = kAudioDevicePropertyBufferFrameSize; AudioObjectSetPropertyData(d, &a, 0, 0, sizeof bloque, &bloque); a.mSelector = kAudioDeviceProcessorOverload; AudioObjectAddPropertyListener(d, &a, apuro, 0);
  AudioDeviceIOProcID id; AudioDeviceCreateIOProcID(d, oye, 0, &id); AudioDeviceStart(d, id); sleep(dura); AudioDeviceStop(d, id);
  printf("NATIVO {\"bloque\":%u,\"segundos\":%.1f,\"huecos\":%ld,\"saltos\":%ld,\"perdidas\":%.0f,\"apuros\":%d}\n", bloque, n / 48000., huecos, saltos, perdidas, apuros); return 0;
}
