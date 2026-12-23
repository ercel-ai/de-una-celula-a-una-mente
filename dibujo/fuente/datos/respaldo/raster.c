// Pinta dibujos a 28x28 en grises: encaja en 24 px y deja 2 de margen. Con f<1 solo se ve esa parte
// de la longitud, como en el examen
#include <math.h>
#include <stdint.h>
#include <string.h>
#define LA 28
static void uno(const float* x, const float* y, const uint8_t* p, int n, float g, uint8_t* o) {
  float a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (int i = 0; i < n; i++) {
    a = fminf(a, x[i]);
    b = fminf(b, y[i]);
    c = fmaxf(c, x[i]);
    d = fmaxf(d, y[i]);
  }
  float w = fmaxf(fmaxf(c - a, d - b), 1), e = 23.f / w, ox = 2.5f + .5f * (23 - (c - a) * e),
        oy = 2.5f + .5f * (23 - (d - b) * e), t[LA * LA];
  memset(t, 0, sizeof t);
  for (int i = 0; i < n; i++) {
    int j = (i && p[i] != 1) ? i - 1 : i;
    if (j == i && i + 1 < n && p[i + 1] != 1) continue;
    float x0 = (x[j] - a) * e + ox, y0 = (y[j] - b) * e + oy, x1 = (x[i] - a) * e + ox,
          y1 = (y[i] - b) * e + oy, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
    int u0 = fmaxf(0, floorf(fminf(x0, x1) - g - 1)),
        u1 = fminf(LA - 1, ceilf(fmaxf(x0, x1) + g + 1)),
        v0 = fmaxf(0, floorf(fminf(y0, y1) - g - 1)),
        v1 = fminf(LA - 1, ceilf(fmaxf(y0, y1) + g + 1));
    for (int v = v0; v <= v1; v++)
      for (int u = u0; u <= u1; u++) {
        float qx = u + .5f - x0, qy = v + .5f - y0, k = l2 > 1e-9f ? (qx * dx + qy * dy) / l2 : 0;
        k = k < 0 ? 0 : k > 1 ? 1 : k;
        float ex = qx - k * dx, ey = qy - k * dy, m = g + .5f - sqrtf(ex * ex + ey * ey);
        m = m < 0 ? 0 : m > 1 ? 1 : m;
        if (m > t[v * LA + u]) t[v * LA + u] = m;
      }
  }
  for (int i = 0; i < LA * LA; i++) o[i] = (uint8_t)(t[i] * 255);
}
// X: x,y seguidos (bytes), P: 1 si el punto abre trazo; el dibujo k va de O[k] a O[k+1]
void pinta(const uint8_t* X, const uint8_t* P, const int64_t* O, const int64_t* ids, int64_t n,
           float f, float g, uint8_t* out) {
  static __thread float x[4096], y[4096];
  for (int64_t r = 0; r < n; r++) {
    int64_t k = ids[r], o = O[k];
    int l = O[k + 1] - o;
    if (l > 159) l = 159;
    for (int i = 0; i < l; i++) {
      x[i] = X[2 * (o + i)];
      y[i] = X[2 * (o + i) + 1];
    }
    const uint8_t* p = P + o;
    if (f < 1) {
      double t = 0, q = 0;
      for (int i = 1; i < l; i++)
        if (p[i] != 1) t += hypotf(x[i] - x[i - 1], y[i] - y[i - 1]);
      int c = l;
      for (int i = 0; i < l; i++) {
        if (i && p[i] != 1) q += hypotf(x[i] - x[i - 1], y[i] - y[i - 1]);
        if (q >= f * t - 1e-6) {
          c = i + 1;
          break;
        }
      }
      l = c;
    }
    uno(x, y, p, l, g, out + r * LA * LA);
  }
}
// lo mismo con coordenadas en coma flotante (los dibujos que hace la red)
void pintaf(const float* XY, const uint8_t* P, const int64_t* O, int64_t n, float g, uint8_t* out) {
  static __thread float x[4096], y[4096];
  for (int64_t k = 0; k < n; k++) {
    int64_t o = O[k];
    int l = O[k + 1] - o;
    for (int i = 0; i < l; i++) {
      x[i] = XY[2 * (o + i)];
      y[i] = XY[2 * (o + i) + 1];
    }
    uno(x, y, P + o, l, g, out + k * LA * LA);
  }
}
