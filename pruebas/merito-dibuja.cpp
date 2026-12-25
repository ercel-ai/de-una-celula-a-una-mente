// ¿Cuánto mérito le toca a cada final cuando «La que dibuja» practica con premio? Inventa grupos de
// finales con sus notas, se los da a premio.h, que es lo que usó el entrenador, y escribe qué
// mérito les pone y de cuáles va a aprender. La cuenta la rehace aparte premio.test.mjs, que
// compila esto con compila.sh y lo lanza:
//   merito-dibuja comienzos [opciones de premio.h]
// Una línea por comienzo: si el último final es de la persona y, de cada final, nota, reconoce,
// foto, si acabó, su mérito y si se aprende de él. Si se premia que varíen (--pdist o --prasgo),
// inventa además las fotos, y escribe la clase del final y el principio de la suya, que es donde
// hay algo; y al final de la línea, lo que se aparta cada uno de cada uno en los rasgos del juez
#include "../dibujo/fuente/entrenador/premio.h"

constexpr int ENCENDIDOS = 12;  // de cada foto
constexpr int ZONA = 40;        // en qué parte de la foto: es pequeña para que coincidan algunos

struct PruebaDelMerito {
  OpcionesPremio opciones;
  Practica practica;
  Azar azar{26};

  // sin maestro, Practica no abre ninguna red
  PruebaDelMerito(int cuantas, char** palabras) : practica(opciones, 0) {
    opciones.comienzos = std::stoi(palabras[1]);
    opciones.con_persona = true;
    for (int i = 2; i + 1 < cuantas; i += 2)
      if (!opciones.lee(palabras[i], [&] { return std::string(palabras[i + 1]); })) exit(1);
    practica.comienzos.resize(opciones.comienzos);
    practica.finales.resize((size_t)opciones.comienzos * opciones.finales);
    practica.fotos.resize(practica.finales.size() * Practica::PIXELES_FOTO);
    if (varian()) practica.rasgos.resize(practica.finales.size() * opciones.finales);
  }
  bool varian() const { return opciones.peso_distinto > 0 || opciones.peso_rasgos > 0; }
  // De todo: grupos en que acaban todos, algunos o ninguno, y otros en que salen casi iguales
  void inventa(int comienzo) {
    practica.comienzos[comienzo].n_entero = azar.uniforme() < .5 ? 30 : 0;
    const double acaban = std::min(1., 1.2 * azar.uniforme());
    const double reparto = azar.uniforme() < .2 ? .01 : 1;
    const double nota = azar.uniforme(1, 2.5), reconoce = azar.uniforme(), foto = azar.uniforme();
    auto cerca = [&](double centro) { return centro + reparto * azar.uniforme(-1, 1); };
    for (int i = 0; i < opciones.finales; i++) {
      Final& f = practica.finales[comienzo * opciones.finales + i];
      f.nota = cerca(nota);
      f.reconoce = std::clamp(cerca(reconoce), 0., 1.);
      f.foto = std::clamp(cerca(foto), 0., 1.);
      f.acabado = azar.uniforme() < acaban;
    }
  }
  // Una de cada cuatro veces, de la clase del segundo maestro
  void inventa_fotos(int comienzo) {
    const int clase = azar.uniforme() < .25 ? opciones.clase2 : 7;
    for (int i = 0; i < opciones.finales; i++) {
      const size_t cual = comienzo * opciones.finales + i;
      practica.finales[cual].clase = clase;
      uint8_t* foto = &practica.fotos[cual * Practica::PIXELES_FOTO];
      for (int k = 0; k < ENCENDIDOS; k++) foto[azar.entero(ZONA)] = 1 + azar.entero(255);
      for (int j = 0; j < opciones.finales; j++)
        practica.rasgos[cual * opciones.finales + j] = azar.uniforme(0, 2);
    }
  }
  void escribe_foto(size_t cual) const {
    printf(",%d,[", practica.finales[cual].clase);
    const uint8_t* foto = &practica.fotos[cual * Practica::PIXELES_FOTO];
    for (int t = 0; t < ZONA; t++) printf("%s%d", t ? "," : "", foto[t]);
    printf("]");
  }
  void escribe(int comienzo, const std::vector<bool>& aprende) const {
    printf("[%d,[", practica.de_persona(comienzo));
    for (int i = 0; i < opciones.finales; i++) {
      const size_t cual = comienzo * opciones.finales + i;
      const Final& f = practica.finales[cual];
      printf("%s[%.9g,%.9g,%.9g,%d,%.9g,%d", i ? "," : "", f.nota, f.reconoce, f.foto, f.acabado,
             f.merito, (int)aprende[cual]);
      if (varian()) escribe_foto(cual);
      printf("]");
    }
    printf("]");
    if (varian()) {
      const int todos = opciones.finales * opciones.finales;
      for (int k = 0; k < todos; k++)
        printf("%s%.9g", k ? "," : ",[", practica.rasgos[(size_t)comienzo * todos + k]);
      printf("]");
    }
    printf("]\n");
  }
  void lanza() {
    for (int comienzo = 0; comienzo < opciones.comienzos; comienzo++) {
      inventa(comienzo);
      if (varian()) inventa_fotos(comienzo);
    }
    practica.reparte_merito(azar, 0);  // escribe además la línea del registro
    std::vector<bool> aprende(practica.finales.size());
    for (uint32_t cual : practica.orden) aprende[cual] = true;
    for (int comienzo = 0; comienzo < opciones.comienzos; comienzo++) escribe(comienzo, aprende);
  }
};

int main(int cuantas, char** palabras) {
  if (cuantas < 2) return 1;
  PruebaDelMerito(cuantas, palabras).lanza();
}
