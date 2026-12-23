// Un mundo del examen, resuelto: desde qué sitios se escapa con dos cuerpos y cuánto se aguanta con tres.
//   ./zonas semilla mundo
#define main medir_main
#include "medir.cpp"
#undef main
int main(int ac, char **av) {
  int semilla = atoi(av[1]), cual = atoi(av[2]);
  Azar z;
  z.s = 0x9E3779B97F4A7C15ull * semilla;
  for (int i = 0; i < 20; i++) z.n();
  auto m = std::make_unique<Mundo>();
  for (int q = 0; q <= cual; q++) do
      genera(*m, z);
    while (m->N > 158);
  Exacto X(*m);
  Dos dos(*m);
  Azar y;
  y.s = 12345;
  for (int i = 0; i < 20; i++) y.n();
  // los dos cuerpos, donde mejor se reparten el mundo: así el reparto no los perjudica. El tercero, donde más quita
  int a = 0, b = 0;
  float mejor = 1e9;
  for (int i = 0; i < m->N; i++)
    for (int j = 0; j < i; j++) {
      float s = 0;
      for (int p = 0; p < m->N; p++) {
        int d = mn(m->D[i][p], m->D[j][p]);
        s += d * d;
      }
      if (s < mejor) mejor = s, a = i, b = j;
    }
  int c = 0;
  float peor = 1e9;
  for (int k = 0; k < m->N; k++) {
    float s = 0;
    for (int p = 0; p < m->N; p++) {
      Estado e{{(u8)a, (u8)b, (u8)k}, (u8)p, 0};
      s += fin(e) ? 0 : X.t(e);
    }
    if (s < peor) peor = s, c = k;
  }
  printf("{\"semilla\":%d,\"mundo\":%d,\"ancho\":%d,\"alto\":%d,\"cuerpos\":[%d,%d,%d],"
         "\"casillas\":\"",
         semilla, cual, m->W, m->H, m->celda[a], m->celda[b], m->celda[c]);
  for (int i = 0; i < m->W * m->H; i++) putchar(m->libre[i] ? '1' : '0');
  printf("\",\"dos\":\"");
  int esc = 0;
  for (int i = 0; i < m->W * m->H; i++) {
    if (!m->libre[i]) {
      putchar('-');
      continue;
    }
    bool e = !dos.L0[a * m->N + b][m->id[i]];
    esc += e;
    putchar(e ? '1' : '0');
  }
  printf("\",\"tres\":[");
  for (int i = 0; i < m->W * m->H; i++) {
    Estado e{{(u8)a, (u8)b, (u8)c}, (u8)(m->libre[i] ? m->id[i] : 0), 0};
    printf("%s%d", i ? "," : "", !m->libre[i] ? -1 : fin(e) ? 0 : X.t(e));
  }
  printf("],\"sitios\":%d,\"escapan\":%d,\"escapa_todo\":%.4f}\n", m->N, esc, dos.escapa);
}
