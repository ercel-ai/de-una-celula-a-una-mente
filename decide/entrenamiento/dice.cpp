// Lo que la red calcula que va a tardar, dicho antes de empezar cada partida del examen, para
// compararlo con lo que tarda de verdad (medidas/examen/*-partidas.csv).
//   ./dice semilla medidas/examen/semilla-trazas.txt pesos.bin futuros config \
//       > medidas/dice/semilla.csv
// config: el nombre que tiene en las trazas la configuración que se mira
#define main medir_main
#include "medir.cpp"
#undef main
// Avisa y devuelve el código de salida que toca cuando el programa falla
static int falta_un_fichero() {
  fprintf(stderr, "falta un fichero\n");
  return 1;
}
int main(int argc, char** argv) {
  int semilla = atoi(argv[1]), futuros = atoi(argv[4]);
  Red* red = (Red*)aligned_alloc(64, sizeof(Red));
  FILE *fichero_red = fopen(argv[3], "rb"), *trazas = fopen(argv[2], "r");
  if (!fichero_red || !trazas || !fread(red, sizeof(Red), 1, fichero_red))
    return falta_un_fichero();
  // los mismos diez mundos que en el examen
  Azar azar;
  azar.estado = MEZCLA * semilla;
  for (int i = 0; i < 20; i++) azar.crudo();
  vector<std::unique_ptr<Mundo>> mundos;
  for (int i = 0; i < 10; i++) {
    mundos.push_back(std::make_unique<Mundo>());
    do {
      genera(*mundos.back(), azar);
    } while (mundos.back()->N > MAX_SITIOS_EXAMEN);
  }
  auto arbol = std::make_unique<Busqueda>();
  auto traza = std::make_unique<Traza>();
  auto historia = std::make_unique<Historia>();
  Base* base = (Base*)aligned_alloc(64, sizeof(Base));
  printf("semilla,mundo,partida,dice\n");
  static char linea[1 << 16], config[200];
  while (fgets(linea, sizeof linea, trazas)) {
    // de cada traza solo se lee la salida: las celdas de las tres cazadoras y la de la presa
    int mundo, partida, cazadora[3], presa;
    if (sscanf(linea, "%d %d %199s %d.%d.%d.%d", &mundo, &partida, config, cazadora, cazadora + 1,
               cazadora + 2, &presa) != 7 ||
        std::string(config) != argv[5])
      continue;
    const Mundo& m = *mundos[mundo];
    auto sitio_de = [&](int celda) {
      for (int i = 0; i < m.N; i++)
        if (m.celda_de[i] == celda) return i;
      return -1;
    };
    Estado s;
    for (int i = 0; i < 3; i++) s.cazadora[i] = sitio_de(cazadora[i]);
    s.presa = sitio_de(presa);
    s.tipo = 0;
    prepara(*red, m, *base);
    auto evaluador = [&](const Estado& e, float politica[3][7]) {
      int cuerpos = e.tipo == 1 ? 3 : 1;
      float turnos = adelante(*red, m, e, *traza, base);
      for (int i = 0; i < cuerpos; i++)
        Busqueda::a_probabilidades(traza->preferencia[i], politica[i],
                                   m.n_vecinos[cuerpos == 3 ? e.cazadora[i] : e.presa]);
      return turnos;
    };
    historia->limpia();
    historia->mete(s);
    arbol->historia = historia.get();
    arbol->reinicia(m, s);
    for (int i = 0; i < futuros; i++)
      if (arbol->simula(m, evaluador) < 0) break;
    printf("%d,%d,%d,%.2f\n", semilla, mundo, partida, arbol->turnos());
  }
}
