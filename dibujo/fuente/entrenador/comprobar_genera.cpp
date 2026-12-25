// Termina dibujos como al practicar (genera.h) y mira si las cuentas son las de entrenar (red.h).
// Lo compila y lo lanza comprobar_genera.py:
//   comprobar_genera pesos.bin examen25600.bin finales.json
#include "comun.h"
#include "genera.h"
#include "premio.h"
constexpr int COMIENZOS = 32, VECES = 4;  // en total, tantos finales como ramas caben a la vez
constexpr float INV_TEMPERATURA = 1 / .62f;

// Comienzos repartidos por todo el examen: el primer tercio de los puntos de cada dibujo. El
// fichero lleva, de cada uno, clase, cuántos puntos, x e y de cada punto y 1 si se llega saltando
static std::vector<Comienzo> lee_comienzos(const char* ruta) {
  FILE* fichero = fopen(ruta, "rb");
  if (!fichero) {
    perror(ruta);
    exit(1);
  }
  std::vector<Comienzo> todos;
  uint8_t cabecera[2], xy[2 * 255], salto[255];
  while (fread(cabecera, 1, 2, fichero) == 2) {
    const size_t n = cabecera[1];
    if (fread(xy, 2, n, fichero) != n || fread(salto, 1, n, fichero) != n) break;
    if (n < 9) continue;
    Comienzo c{};
    c.clase = cabecera[0];
    c.n_puntos = n / 3;
    for (int k = 0; k < c.n_puntos; k++) {
      c.xy[k][0] = xy[2 * k];
      c.xy[k][1] = xy[2 * k + 1];
      c.salto[k] = salto[k] == 1;
    }
    todos.push_back(c);
  }
  fclose(fichero);
  std::vector<Comienzo> elegidos;
  for (int i = 0; i < COMIENZOS; i++) elegidos.push_back(todos[todos.size() / COMIENZOS * i]);
  return elegidos;
}

// Lo que comprobar_genera.js le pregunta luego al motor de la página
static void guarda_finales(const char* ruta, const std::vector<Final>& finales) {
  FILE* fichero = fopen(ruta, "w");
  if (!fichero) {
    perror(ruta);
    exit(1);
  }
  fprintf(fichero, "[\n");
  for (const Final& f : finales) {
    fprintf(fichero, "%s{\"clase\":%d,\"ajenos\":%d,\"acabado\":%d,\"puntos\":[",
            &f == &finales[0] ? "" : ",\n", f.clase, f.puntos_ajenos, f.acabado);
    for (int k = 0; k < f.n_puntos; k++)
      fprintf(fichero, "%s[%.9g,%.9g,%d]", k ? "," : "", f.xy[k][0], f.xy[k][1], f.salto[k]);
    fprintf(fichero, "],\"logProb\":[");
    for (int k = f.puntos_ajenos; k < f.n_puntos + f.acabado; k++) {
      const bool fin = k == f.n_puntos;  // al acabar no hay x ni y
      fprintf(fichero, "%s[%.9g,%.9g,%.9g]", k > f.puntos_ajenos ? "," : "", f.log_prob[k][0],
              fin ? 0 : f.log_prob[k][1], fin ? 0 : f.log_prob[k][2]);
    }
    fprintf(fichero, "]}");
  }
  fprintf(fichero, "\n]\n");
  fclose(fichero);
}

int main(int argc, char** argv) {
  if (argc != 4) {
    fprintf(stderr, "comprobar_genera pesos.bin examen25600.bin finales.json\n");
    return 1;
  }
  amx_pide_permiso();
  amx_configura();
  float* pesos = reserva<float>(TABLA.total);
  carga(argv[1], pesos);
  const Paquetes& paquetes = *empaqueta_red(pesos);
  const std::vector<Comienzo> comienzos = lee_comienzos(argv[2]);

  // --- punto a punto. estados: el de cada ficha procesada de cada final
  Generador gen;
  Azar azar(3);
  std::vector<Final> finales(COMIENZOS * VECES);
  std::vector<std::vector<float>> estados(finales.size());
  std::vector<Dibujo> dibujos(8);
  for (int primero = 0; primero < COMIENZOS; primero += 8) {
    for (int i = 0; i < 8; i++) {
      const Comienzo& c = comienzos[primero + i];
      en_fichas(c.xy, c.salto, c.n_puntos, true, dibujos[i]);
      dibujos[i].clase = 0;
      dibujos[i].sabe_desde = NUNCA;
    }
    gen.lee(paquetes, pesos, dibujos, 8);
    for (int i = 0; i < 8 * VECES; i++) {
      const Comienzo& c = comienzos[primero + i / VECES];
      Final& f = finales[primero * VECES + i];
      f.clase = c.clase;
      f.puntos_ajenos = f.n_puntos = c.n_puntos;
      memcpy(f.xy, c.xy, sizeof c.xy);
      memcpy(f.salto, c.salto, sizeof c.salto);
      gen.nace(i / VECES, f, primero * VECES + i);
    }
  }
  while (!gen.ramas.empty()) {
    const std::vector<Generador::Rama> antes = gen.ramas;
    gen.paso(paquetes, pesos, finales, INV_TEMPERATURA, azar);
    for (size_t i = 0; i < antes.size(); i++) {
      const float* estado = gen.flujo + i * ANCHO;
      auto& suyos = estados[antes[i].cual];
      suyos.insert(suyos.end(), estado, estado + ANCHO);
    }
  }

  // --- los mismos dibujos, enteros y de una vez, con la pérdida de entrenar
  double resta2 = 0, norma2 = 0, peor = 0, resta_lp = 0, suma_lp = 0;
  double decisiones = 0, frenadas = 0;
  size_t fichas = 0;
  // los prepara premio.h, como al practicar, con un mérito cualquiera
  const OpcionesPremio op;
  Practica practica(op, 0);
  for (size_t cual = 0; cual < finales.size(); cual++) {
    finales[cual].merito = cual % 2 ? 1.5f : -.5f;
    practica.orden.push_back(cual);
  }
  practica.finales = finales;
  bool con_su_merito = true;
  for (size_t cual = 0; cual < finales.size(); cual++) {
    const Final& f = finales[cual];
    Dibujo& d = dibujos[0];
    practica.prepara(cual, d);
    con_su_merito &= d.peso == f.merito;
    const Dibujo* lista = &d;
    Hilo& red = gen.red;
    red.perdidas = Perdidas();
    red.pasa(paquetes, pesos, &lista, 1, 1, 0, false);
    const size_t suyas = estados[cual].size() / ANCHO;
    for (size_t k = 0; k < suyas; k++) {
      double resta2_ficha = 0, norma2_ficha = 0;
      for (int j = 0; j < ANCHO; j++) {
        const double entero = red.estado[(f.puntos_ajenos + k) * ANCHO + j];
        const double a_trozos = estados[cual][k * ANCHO + j];
        resta2_ficha += (entero - a_trozos) * (entero - a_trozos);
        norma2_ficha += entero * entero;
      }
      resta2 += resta2_ficha;
      norma2 += norma2_ficha;
      peor = std::max(peor, sqrt(resta2_ficha / norma2_ficha));
    }
    fichas += suyas;
    double log_prob = 0;
    for (int k = f.puntos_ajenos; k < f.n_puntos + f.acabado; k++)
      for (int cosa = 0; cosa < (k == f.n_puntos ? 1 : 3); cosa++) log_prob += f.log_prob[k][cosa];
    const double perdida = red.perdidas.pluma + red.perdidas.x + red.perdidas.y;
    resta_lp += fabs(perdida + log_prob);
    suma_lp += perdida;
    decisiones += red.perdidas.decisiones;
    frenadas += red.perdidas.frenadas;
  }
  guarda_finales(argv[3], finales);
  const double diferencia = sqrt(resta2 / norma2), separa_lp = resta_lp / finales.size();
  printf("%zu finales, %zu fichas\n", finales.size(), fichas);
  printf(
      "estado, punto a punto contra el dibujo entero: se separa un %.2f %%; en la peor ficha, "
      "un %.2f %%\n",
      100 * diferencia, 100 * peor);
  printf("pérdida de un dibujo: %.2f de media, y se separa %.3f de lo que apuntó al hacerlo\n",
         suma_lp / finales.size(), separa_lp);
  printf("con la misma red, el freno para %.0f decisiones de %.0f\n", frenadas, decisiones);
  fflush(stdout);
  _exit(diferencia < .02 && peor < .1 && separa_lp < .15 && frenadas == 0 && con_su_merito ? 0 : 1);
}
