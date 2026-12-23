// Lo que la red calcula que va a tardar, dicho antes de empezar cada partida del examen, para compararlo con lo que
// tarda de verdad (medidas/examen/*-partidas.csv).
//   ./dice semilla medidas/examen/semilla-trazas.txt pesos.bin futuros config > medidas/dice/semilla.csv
#define main medir_main
#include "medir.cpp"
#undef main
int main(int ac, char **av) {
  int semilla = atoi(av[1]), futuros = atoi(av[4]);
  Red *r = (Red *)aligned_alloc(64, sizeof(Red));
  FILE *q = fopen(av[3], "rb"), *ft = fopen(av[2], "r");
  if (!q || !ft || !fread(r, sizeof(Red), 1, q)) return fprintf(stderr, "falta un fichero\n"), 1;
  Azar z;
  z.s = 0x9E3779B97F4A7C15ull * semilla;
  for (int i = 0; i < 20; i++) z.n();
  vector<std::unique_ptr<Mundo>> M;
  for (int i = 0; i < 10; i++) {
    M.push_back(std::make_unique<Mundo>());
    do genera(*M.back(), z);
    while (M.back()->N > 158);
  }
  auto t = std::make_unique<A>();
  auto tr = std::make_unique<Traza>();
  auto H = std::make_unique<Historia>();
  Base *B = (Base *)aligned_alloc(64, sizeof(Base));
  printf("semilla,mundo,partida,dice\n");
  static char l[1 << 16], c[200];
  while (fgets(l, sizeof l, ft)) {
    int w, g, h[3], p;
    if (sscanf(l, "%d %d %199s %d.%d.%d.%d", &w, &g, c, h, h + 1, h + 2, &p) != 7 || std::string(c) != av[5])
      continue;
    const Mundo &m = *M[w];
    auto sitio = [&](int celda) {
      for (int i = 0; i < m.N; i++)
        if (m.celda[i] == celda) return i;
      return -1;
    };
    Estado s;
    for (int i = 0; i < 3; i++) s.h[i] = sitio(h[i]);
    s.p = sitio(p);
    s.tipo = 0;
    prepara(*r, m, *B);
    auto ev = [&](const Estado &e, float pol[3][7]) {
      int k = e.tipo == 1 ? 3 : 1;
      float v = adelante(*r, m, e, *tr, B);
      for (int i = 0; i < k; i++) A::blando(tr->lg[i], pol[i], m.nv[k == 3 ? e.h[i] : e.p]);
      return v;
    };
    H->limpia();
    H->mete(s);
    t->his = H.get();
    t->reinicia(m, s);
    for (int i = 0; i < futuros; i++)
      if (t->simula(m, ev) < 0) break;
    printf("%d,%d,%d,%.2f\n", semilla, w, g, t->valor());
  }
}
