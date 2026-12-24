// Generador de mundos: suelo con islas de hueco, a veces retocado como lo haría un visitante.
// Siempre conexo (de cualquier sitio se llega a cualquier otro) y con más de 70 sitios.
// Usa Mundo y Azar: se incluye después de cerebro.h (o de arbol.h, que ya lo lleva).
template <class GeneradorAzar>
static void genera(Mundo& m, GeneradorAzar& azar) {
  static const int MEDIDAS[6][2] = {{18, 11}, {11, 18}, {18, 11}, {11, 18}, {16, 12}, {14, 14}};
  for (;;) {
    int medida = azar.entero(6);
    m.ancho = MEDIDAS[medida][0];
    m.alto = MEDIDAS[medida][1];
    int ancho = m.ancho, alto = m.alto;
    for (int i = 0; i < ancho * alto; i++) m.libre[i] = 1;
    static thread_local short isla[MAX_CELDAS];  // a qué isla pertenece cada celda; -1, a ninguna
    for (int i = 0; i < ancho * alto; i++) isla[i] = -1;
    int huecos = 0, esta_isla = 0;
    float densidad = .12f + .32f * azar.uniforme();
    int largo_maximo = 4 + azar.entero(11);
    int huecos_pedidos = densidad * ancho * alto;
    bool esquinas_redondas = azar.entero(2);
    if (esquinas_redondas)
      for (int i = 0; i < ancho * alto; i++) {
        float x = (i % ancho + .5f) / ancho * 2 - 1, y = (i / ancho + .5f) / alto * 2 - 1;
        if (x * x * x * x + y * y * y * y > 1.18f + .1f * azar.uniforme()) m.libre[i] = 0;
      }
    // cada isla es un camino torcido, de una celda de grueso o de dos
    for (int intento = 0; intento < 3000 && huecos < huecos_pedidos; intento++) {
      int largo = 3 + azar.entero(largo_maximo - 2), celda = azar.entero(ancho * alto);
      int direccion = azar.entero(6);
      short camino[64];
      int n = 0;
      bool gruesa = azar.entero(4) == 0;
      // suelo que no está en el borde ni toca otra isla
      auto vale = [&](int c) {
        if (c < 0 || !m.libre[c]) return false;
        int fila = c / ancho, columna = c % ancho;
        if (fila == 0 || columna == 0 || fila == alto - 1 || columna == ancho - 1) return false;
        if (isla[c] >= 0 && isla[c] != esta_isla) return false;
        for (int j = 0; j < 6; j++) {
          int vecina = Mundo::vecina(ancho, alto, c, j);
          if (vecina >= 0 && isla[vecina] >= 0 && isla[vecina] != esta_isla) return false;
        }
        return true;
      };
      for (int i = 0; i < largo; i++) {
        if (!vale(celda)) break;
        camino[n++] = celda;
        if (gruesa) {
          int al_lado = Mundo::vecina(ancho, alto, celda, (direccion + 1) % 6);
          if (vale(al_lado)) camino[n++] = al_lado;
        }
        int giro = azar.entero(10);
        if (giro < 2)
          direccion = (direccion + 1) % 6;
        else if (giro < 4)
          direccion = (direccion + 5) % 6;
        celda = Mundo::vecina(ancho, alto, celda, direccion);
      }
      if (n < 3) continue;
      for (int i = 0; i < n; i++)
        if (isla[camino[i]] != esta_isla) {
          isla[camino[i]] = esta_isla;
          huecos++;
        }
      esta_isla++;
    }
    for (int i = 0; i < ancho * alto; i++)
      if (isla[i] >= 0) m.libre[i] = 0;
    if (azar.entero(3) == 0) {  // retoques sueltos: suelo que pasa a hueco, o al revés
      int retoques = 1 + azar.entero(8);
      for (int i = 0; i < retoques; i++) {
        int celda = azar.entero(ancho * alto);
        m.libre[celda] ^= 1;
      }
    }
    if (m.cierra() && m.N > 70) return;
  }
}
