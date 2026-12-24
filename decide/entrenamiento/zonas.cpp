// Un mundo del examen, resuelto: desde qué sitios se escapa con dos cuerpos y cuánto se aguanta
// con tres. Lo escribe en JSON.
//   ./zonas semilla mundo
#define main medir_main
#include "medir.cpp"
#undef main
int main(int argc, char** argv) {
  int semilla = atoi(argv[1]), cual = atoi(argv[2]);
  Azar azar;
  azar.estado = MEZCLA * semilla;
  for (int i = 0; i < 20; i++) azar.crudo();
  auto m = std::make_unique<Mundo>();
  for (int numero_mundo = 0; numero_mundo <= cual; numero_mundo++) {
    do {
      genera(*m, azar);
    } while (m->N > MAX_SITIOS_EXAMEN);
  }
  Exacto exacta(*m);
  Dos dos(*m);
  // nadie lo lee: se queda porque, sin él, el compilador coloca los datos de otra manera
  Azar sin_uso;
  sin_uso.estado = 12345;
  for (int i = 0; i < 20; i++) sin_uso.crudo();
  // los dos cuerpos, donde mejor se reparten el mundo: así el reparto no los perjudica. El
  // tercero, donde más quita
  int a = 0, b = 0;
  float mejor = 1e9;
  for (int i = 0; i < m->N; i++)
    for (int j = 0; j < i; j++) {
      float suma = 0;  // de los cuadrados de la distancia de cada sitio al más cercano de los dos
      for (int p = 0; p < m->N; p++) {
        int dist = minimo(m->distancia[i][p], m->distancia[j][p]);
        suma += dist * dist;
      }
      if (suma < mejor) {
        mejor = suma;
        a = i;
        b = j;
      }
    }
  int c = 0;
  float menos_aguanta = 1e9;
  for (int k = 0; k < m->N; k++) {
    float suma = 0;  // de lo que aguanta la presa en cada sitio
    for (int p = 0; p < m->N; p++) {
      Estado s{{(u8)a, (u8)b, (u8)k}, (u8)p, 0};
      suma += cazada(s) ? 0 : exacta.turnos(s);
    }
    if (suma < menos_aguanta) {
      menos_aguanta = suma;
      c = k;
    }
  }
  printf(
      "{\"semilla\":%d,\"mundo\":%d,\"ancho\":%d,\"alto\":%d,\"cuerpos\":[%d,%d,%d],"
      "\"casillas\":\"",
      semilla, cual, m->ancho, m->alto, m->celda_de[a], m->celda_de[b], m->celda_de[c]);
  for (int i = 0; i < m->ancho * m->alto; i++) putchar(m->libre[i] ? '1' : '0');
  // por celda. dos: 1, se escapa; 0, no; -, hueco. tres: turnos que aguanta; -1, hueco
  printf("\",\"dos\":\"");
  int escapan = 0;
  for (int i = 0; i < m->ancho * m->alto; i++) {
    if (!m->libre[i]) {
      putchar('-');
      continue;
    }
    bool escapa = !dos.L0[a * m->N + b][m->sitio_de[i]];
    escapan += escapa;
    putchar(escapa ? '1' : '0');
  }
  printf("\",\"tres\":[");
  for (int i = 0; i < m->ancho * m->alto; i++) {
    Estado s{{(u8)a, (u8)b, (u8)c}, (u8)(m->libre[i] ? m->sitio_de[i] : 0), 0};
    printf("%s%d", i ? "," : "", !m->libre[i] ? -1 : cazada(s) ? 0 : exacta.turnos(s));
  }
  printf("],\"sitios\":%d,\"escapan\":%d,\"escapa_todo\":%.4f}\n", m->N, escapan, dos.escapa);
}
