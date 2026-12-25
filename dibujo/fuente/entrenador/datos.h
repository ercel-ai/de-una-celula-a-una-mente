// Lotes al vuelo, con los aumentos y las probabilidades de datos.py
#pragma once
#include "red.h"
#include <fcntl.h>
#include <sys/stat.h>
#include <thread>
// Números al azar
struct Azar {  // xoshiro256+
  uint64_t estado[4];
  explicit Azar(uint64_t semilla) {  // splitmix64 llena el estado
    for (auto& palabra : estado) {
      semilla += 0x9e3779b97f4a7c15ull;
      uint64_t z = semilla;
      z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ull;
      z = (z ^ (z >> 27)) * 0x94d049bb133111ebull;
      palabra = z ^ (z >> 31);
    }
  }
  uint64_t crudo() {
    uint64_t res = estado[0] + estado[3], tmp = estado[1] << 17;
    estado[2] ^= estado[0];
    estado[3] ^= estado[1];
    estado[1] ^= estado[2];
    estado[0] ^= estado[3];
    estado[2] ^= tmp;
    estado[3] = (estado[3] << 45) | (estado[3] >> 19);
    return res;
  }
  double uniforme() { return (crudo() >> 11) * 0x1p-53; }  // en [0, 1)
  double uniforme(double desde, double hasta) { return desde + (hasta - desde) * uniforme(); }
  double normal(double desviacion) {
    double radio = sqrt(-2 * log(1 - uniforme()));
    return desviacion * radio * cos(2 * M_PI * uniforme());
  }
  // de 0 a n - 1
  uint32_t entero(uint32_t n) { return uint32_t(((crudo() >> 32) * (uint64_t)n) >> 32); }
};
// Todos los dibujos: el binario de a_bin.py proyectado en memoria. Los puntos de los dibujos van
// seguidos, y los dibujos, ordenados por clase
struct Banco {
  int64_t n_dibujos, n_puntos;
  const int64_t* inicio_clase;   // primer dibujo de cada clase; NUM_CLASES + 1
  const uint8_t *largo, *xy;     // puntos de cada dibujo; x e y de cada punto, de 0 a 255
  const uint8_t* salto;          // 1 bit por punto: se llega a él saltando
  std::vector<uint32_t> inicio;  // primer punto de cada dibujo
  // un byte por dibujo, o vacíos: nota (0 a 3, como en Dibujo), puntuación (1 a 255; 0, sin
  // ella) y, en los que terminó la red, cuántos puntos del principio no los puso ella
  std::vector<uint8_t> nota, puntuacion, puntos_ajenos;
  explicit Banco(const std::string& ruta) {
    int fichero = open(ruta.c_str(), O_RDONLY);
    struct stat info;
    if (fichero < 0 || fstat(fichero, &info)) {
      perror(ruta.c_str());
      exit(1);
    }
    const uint8_t* base = (const uint8_t*)mmap(0, info.st_size, PROT_READ, MAP_SHARED, fichero, 0);
    if (base == MAP_FAILED || memcmp(base, "DIB1", 4)) {
      fprintf(stderr, "%s no vale\n", ruta.c_str());
      exit(1);
    }
    n_dibujos = *(const int64_t*)(base + 8);
    n_puntos = *(const int64_t*)(base + 16);
    inicio_clase = (const int64_t*)(base + 24);
    size_t pos = 24 + 8 * (NUM_CLASES + 1);
    largo = base + pos;
    pos = (pos + n_dibujos + 63) & ~size_t(63);
    xy = base + pos;
    pos = (pos + 2 * n_puntos + 63) & ~size_t(63);
    salto = base + pos;
    inicio.resize(n_dibujos);
    uint32_t siguiente = 0;
    for (int64_t i = 0; i < n_dibujos; i++) {
      inicio[i] = siguiente;
      siguiente += largo[i];
    }
    if (siguiente != n_puntos) {
      fprintf(stderr, "índice roto\n");
      exit(1);
    }
    std::thread([=] {
      madvise((void*)base, info.st_size, 22 /*POPULATE_READ*/);
    }).detach();  // calienta la caché de disco sin esperar
  }
  int clase(uint32_t id) const {
    return int(std::upper_bound(inicio_clase, inicio_clase + NUM_CLASES + 1, (int64_t)id) -
               inicio_clase) -
           1;
  }
};
// Reparte los dibujos en lotes de longitud parecida con unas `fichas_lote` fichas: saca al azar
// `tam_trozo` dibujos, los ordena por longitud, los corta en lotes y baraja los lotes
struct Grupos {
  float flojos = 1;  // parte de los dibujos flojos (nota 3) que se queda
  const Banco& banco;
  std::vector<uint32_t> permitidos;  // dibujos entre los que se elige; vacío, todos
  int fichas_lote, tam_trozo;
  Azar azar;
  std::vector<uint64_t> trozo;             // clave de orden arriba, dibujo en los 32 bits de abajo
  std::vector<std::pair<int, int>> lotes;  // de qué a qué puesto del trozo va cada lote
  size_t siguiente = 0;                    // lote que toca
  Grupos(const Banco& banco, std::vector<uint32_t> permitidos, int fichas_lote, int tam_trozo,
         uint64_t semilla)
      : banco(banco),
        permitidos(std::move(permitidos)),
        fichas_lote(fichas_lote),
        tam_trozo(tam_trozo),
        azar(semilla),
        trozo(tam_trozo) {}
  void baraja() {
    uint32_t n = permitidos.empty() ? banco.n_dibujos : permitidos.size();
    for (auto& elegido : trozo) {
      uint32_t id = azar.entero(n);
      if (!permitidos.empty()) id = permitidos[id];
      while (flojos < 1 && banco.nota[id] == 3 && azar.uniforme() > flojos) {
        id = azar.entero(n);
        if (!permitidos.empty()) id = permitidos[id];
      }
      // la longitud con algo de azar; los bits de un float positivo se ordenan igual que él
      float clave = banco.largo[id] + azar.uniforme() * 3;
      uint32_t bits_clave;
      memcpy(&bits_clave, &clave, 4);
      elegido = (uint64_t)bits_clave << 32 | id;
    }
    std::sort(trozo.begin(), trozo.end());
    lotes.clear();
    for (int i = 0; i < tam_trozo;) {
      uint32_t id_largo = (uint32_t)trozo[std::min(i + 100, tam_trozo - 1)];
      int j = std::min(tam_trozo, i + fichas_lote / (banco.largo[id_largo] + 3));
      lotes.push_back({i, j});
      i = j;
    }
    for (size_t i = lotes.size() - 1; i > 0; i--) std::swap(lotes[i], lotes[azar.entero(i + 1)]);
    siguiente = 0;
  }
  // Pone en ids los dibujos del lote siguiente. Se salta los lotes de 30 dibujos o menos
  void da(std::vector<uint32_t>& ids) {
    for (;;) {
      if (siguiente >= lotes.size()) baraja();
      auto [desde, hasta] = lotes[siguiente++];
      if (hasta - desde > 30) {
        ids.resize(hasta - desde);
        for (int i = desde; i < hasta; i++) ids[i - desde] = (uint32_t)trozo[i];
        return;
      }
    }
  }
};
// Desde cuándo sabe la red qué clase se le pide: lo que salga en el sorteo de prepara_dibujo,
// nunca o desde el principio
enum Modo { MEZCLA, CIEGO, DICHO };
enum { NUNCA = 999 };  // para Dibujo::sabe_desde: más allá de la última ficha
// Lo que lleva letras o números no se pone del revés: despertador, reloj, calculadora,
// calendario, coche de policía y señal de stop (datos.py sí les da la vuelta)
static bool derecho(int clase) {
  return clase == 1 || clase == 29 || clase == 142 || clase == 143 || clase == 206 || clase == 232;
}
// Convierte en fichas el dibujo `id` del banco, deformado y colocado al azar en el lienzo
static void prepara_dibujo(const Banco& banco, uint32_t id, Azar& azar, Modo modo, Dibujo& d) {
  int n = banco.largo[id];  // puntos
  const uint32_t inicio = banco.inicio[id];
  const uint8_t* origen = banco.xy + 2 * (size_t)inicio;
  float x[MAX_FICHAS], y[MAX_FICHAS];
  uint8_t salto[MAX_FICHAS];
  // giro, espejo, estirón e inclinación
  double angulo = azar.normal(.07);
  double espejo = azar.uniforme() < .5 && !derecho(banco.clase(id)) ? -1 : 1;
  double estiron = exp(azar.normal(.07));
  float inclinacion = azar.normal(.05), coseno = cos(angulo), seno = sin(angulo);
  float factor_x = espejo * estiron;
  float min_x = 1e9, min_y = 1e9, max_x = -1e9, max_y = -1e9;
  for (int i = 0; i < n; i++) {
    // u, v: el punto contado desde el centro del cuadro de 256
    float u = (origen[2 * i] - 128.f) * factor_x, v = origen[2 * i + 1] - 128.f;
    u += inclinacion * v;
    x[i] = u * coseno - v * seno;
    y[i] = u * seno + v * coseno;
    min_x = std::min(min_x, x[i]);
    max_x = std::max(max_x, x[i]);
    min_y = std::min(min_y, y[i]);
    max_y = std::max(max_y, y[i]);
    uint32_t punto = inicio + i;
    salto[i] = banco.salto[punto >> 3] >> (punto & 7) & 1;
  }
  // tamaño y sitio en el lienzo
  float ancho = max_x - min_x, alto = max_y - min_y;
  float escala = azar.uniforme(85, 238) / std::max(std::max(ancho, alto), 1.f);
  ancho *= escala;
  alto *= escala;
  double sitio_x = azar.uniforme(), sitio_y = azar.uniforme();
  if (azar.uniforme() < .5) {
    sitio_x = .5 + (sitio_x - .5) * .35;
    sitio_y = .5 + (sitio_y - .5) * .35;
  }
  float izquierda = 6 + sitio_x * (256 - 12 - ancho), arriba = 6 + sitio_y * (256 - 12 - alto);
  for (int i = 0; i < n; i++) {
    x[i] = (x[i] - min_x) * escala + izquierda;
    y[i] = (y[i] - min_y) * escala + arriba;
  }
  // punto de más a mitad de un segmento
  int ajenos = banco.puntos_ajenos.empty() ? 0 : banco.puntos_ajenos[id];
  int sabe_en_extra = -1;
  bool con_extra = azar.uniforme() < .35;
  int extra = 1 + int(azar.uniforme() * (n - 1));
  if (con_extra && extra < n && !salto[extra]) {
    float parte = azar.uniforme(.15, .9);
    for (int k = n; k > extra; k--) {
      x[k] = x[k - 1];
      y[k] = y[k - 1];
      salto[k] = salto[k - 1];
    }
    x[extra] = x[extra - 1] * (1 - parte) + x[extra + 1] * parte;
    y[extra] = y[extra - 1] * (1 - parte) + y[extra + 1] * parte;
    salto[extra] = 0;
    n++;
    if (azar.uniforme() < .5) sabe_en_extra = extra + 1;
    if (extra < ajenos) ajenos++;
  }
  // fichas: inicio + puntos. Pluma: 0 línea, 1 salto, 2 inicio/fin
  d.n_fichas = n + 1;
  d.clase = banco.clase(id);
  d.xy[0][0] = d.xy[0][1] = d.inicio_trazo[0][0] = d.inicio_trazo[0][1] = 0;
  d.pluma[0] = 2;
  int inicio_trazo = 0;  // punto en el que empieza el trazo
  for (int k = 0; k < n; k++) {
    if (salto[k]) inicio_trazo = k;
    d.xy[k + 1][0] = x[k];
    d.xy[k + 1][1] = y[k];
    d.inicio_trazo[k + 1][0] = x[inicio_trazo];
    d.inicio_trazo[k + 1][1] = y[inicio_trazo];
    d.pluma[k + 1] = salto[k];
    d.obj_pluma[k] = salto[k];
    d.obj_xy[k][0] = std::clamp(x[k], 0.f, 255.f);
    d.obj_xy[k][1] = std::clamp(y[k], 0.f, 255.f);
  }
  d.obj_pluma[n] = 2;
  d.obj_xy[n][0] = d.obj_xy[n][1] = 0;
  d.nota = banco.nota.empty() || modo != MEZCLA || azar.uniforme() < .25 ? 0 : banco.nota[id];
  d.puntuacion = banco.puntuacion.empty() || !banco.puntuacion[id]
                     ? NAN
                     : (banco.puntuacion[id] - 1) * (5.f / 254) - 2.5f;  // en desviaciones típicas
  // relevo: a partir de la ficha sabe_desde la red sabe qué se le pide dibujar. Puede ser el punto
  // de más, el principio, nunca, el final de un trazo al azar o una ficha cualquiera
  double sorteo = azar.uniforme(), mejor = -1;
  int fin_de_trazo = 1, cualquiera = 1 + int(azar.uniforme() * n);
  for (int k = 0; k < n; k++)
    if (k == n - 1 || salto[k + 1]) {
      double v = azar.uniforme();
      if (v > mejor) {
        mejor = v;
        fin_de_trazo = k + 1;
      }
    }
  d.sabe_desde = sabe_en_extra > 0 ? sabe_en_extra
                 : sorteo < .17    ? 0
                 : sorteo < .37    ? NUNCA
                 : sorteo < .75    ? fin_de_trazo
                                   : cualquiera;
  if (modo == CIEGO) d.sabe_desde = NUNCA;
  if (modo == DICHO) d.sabe_desde = 0;
  d.cuenta_desde = 0;
  if (ajenos)  // lo practicado: solo se aprende de lo que añadió la red
    d.sabe_desde = d.cuenta_desde = std::min(ajenos, n - 1);
  d.peso = d.inv_temperatura = 1;  // el sitio pudo llevar antes algo practicado con premio
  d.log_prob_antes = nullptr;
}
// Sin deformar, centrado y a 170 de lado, con la cosa dicha desde el principio: para puntuarlo. No
// pone los objetivos
static void prepara_dibujo_fijo(const Banco& banco, uint32_t id, Dibujo& d) {
  int n = banco.largo[id];
  const uint32_t inicio = banco.inicio[id];
  const uint8_t* origen = banco.xy + 2 * (size_t)inicio;
  float min_x = 1e9, min_y = 1e9, max_x = -1e9, max_y = -1e9;
  for (int i = 0; i < n; i++) {
    min_x = std::min(min_x, (float)origen[2 * i]);
    max_x = std::max(max_x, (float)origen[2 * i]);
    min_y = std::min(min_y, (float)origen[2 * i + 1]);
    max_y = std::max(max_y, (float)origen[2 * i + 1]);
  }
  float escala = 170 / std::max(std::max(max_x - min_x, max_y - min_y), 1.f);
  float izquierda = 6 + .5f * (244 - (max_x - min_x) * escala);
  float arriba = 6 + .5f * (244 - (max_y - min_y) * escala);
  int inicio_trazo = 1;  // ficha en la que empieza el trazo
  d.n_fichas = n + 1;
  d.clase = banco.clase(id);
  d.sabe_desde = 0;
  d.nota = 0;
  d.xy[0][0] = d.xy[0][1] = d.inicio_trazo[0][0] = d.inicio_trazo[0][1] = 0;
  d.pluma[0] = 2;
  for (int k = 0; k < n; k++) {
    uint32_t punto = inicio + k;
    int salto = banco.salto[punto >> 3] >> (punto & 7) & 1;
    if (salto) inicio_trazo = k + 1;
    d.xy[k + 1][0] = (origen[2 * k] - min_x) * escala + izquierda;
    d.xy[k + 1][1] = (origen[2 * k + 1] - min_y) * escala + arriba;
    d.pluma[k + 1] = salto;
    d.inicio_trazo[k + 1][0] = d.xy[inicio_trazo][0];
    d.inicio_trazo[k + 1][1] = d.xy[inicio_trazo][1];
  }
}
// Lotes volcados desde Python (vuelca.py), para comprobar y para validar con los mismos dibujos. Si
// no está el fichero, ninguno
static std::vector<std::vector<Dibujo>> lee_lotes(const std::string& ruta) {
  std::vector<std::vector<Dibujo>> lotes;
  FILE* fichero = fopen(ruta.c_str(), "rb");
  if (!fichero) return lotes;
  int n;  // dibujos del lote
  auto lee = [&](void* destino, size_t bytes) {
    if (fread(destino, 1, bytes, fichero) != bytes) {
      fprintf(stderr, "%s cortado\n", ruta.c_str());
      exit(1);
    }
  };
  while (fread(&n, 4, 1, fichero) == 1) {
    lotes.emplace_back(n);
    for (auto& dibujo : lotes.back()) {
      // c es la cabecera del dibujo: fichas, clase y, juntos en c[2], sabe_desde (16 bits), la nota
      // (2 bits), la puntuación como la de Banco (8 bits; 0, sin ella), si es de los practicados (1)
      // y si detrás viene lo del premio (1): Dibujo::peso, inv_temperatura y log_prob_antes
      int c[3];
      lee(c, 12);
      dibujo.n_fichas = c[0];
      dibujo.clase = c[1];
      dibujo.sabe_desde = c[2] & 0xffff;
      dibujo.nota = c[2] >> 16 & 3;
      if (int punt = c[2] >> 18 & 255) dibujo.puntuacion = (punt - 1) * (5.f / 254) - 2.5f;
      if (c[2] >> 26 & 1) dibujo.cuenta_desde = std::min(dibujo.sabe_desde, dibujo.n_fichas - 1);
      lee(dibujo.xy, 8 * dibujo.n_fichas);
      lee(dibujo.inicio_trazo, 8 * dibujo.n_fichas);
      lee(dibujo.pluma, dibujo.n_fichas);
      lee(dibujo.obj_pluma, dibujo.n_fichas);
      lee(dibujo.obj_xy, 2 * dibujo.n_fichas);
      if (c[2] >> 27 & 1) {
        lee(&dibujo.peso, 4);
        lee(&dibujo.inv_temperatura, 4);
        auto* antes = new float[dibujo.n_fichas][3];  // para lo que dure el programa
        lee(antes, 12 * dibujo.n_fichas);
        dibujo.log_prob_antes = antes;
      }
    }
  }
  fclose(fichero);
  return lotes;
}
