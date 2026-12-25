// Lo que comparten entrenador.cpp, premio.h y comprobar_genera.cpp: el reloj, la barrera de los
// hilos, los pesos en disco y la cabeza que pone nota
#pragma once
#include "red.h"
#include <atomic>
#include <chrono>
#include <sched.h>
using Reloj = std::chrono::steady_clock;
static double ahora() {  // en segundos
  return std::chrono::duration<double>(Reloj::now().time_since_epoch()).count();
}

// Nadie pasa de espera() hasta que han llegado los n hilos
struct Barrera {  // espera activa y, si se alarga, cede el núcleo
  const int n;
  alignas(64) std::atomic<int> llegados{0};
  alignas(64) std::atomic<unsigned> vuelta{0};  // cuántas veces se ha abierto
  explicit Barrera(int n) : n(n) {}
  void espera() {
    unsigned esta = vuelta.load();
    if (llegados.fetch_add(1) + 1 == n) {
      llegados = 0;
      vuelta.store(esta + 1);
      return;
    }
    for (int i = 0; vuelta.load(std::memory_order_acquire) == esta; i++)
      if (i < 20000)
        _mm_pause();
      else if (i < 60000)
        sched_yield();
      else  // la espera va para largo: el juez de fotos de premio.h necesita los núcleos
        usleep(100);
  }
};

// --- pesos en disco: "DIBP", contadores y tensores con la forma de PyTorch ---
// Escribe en ruta.tmp y al final le cambia el nombre: nunca queda un fichero a medias
static void guarda(const std::string& ruta, const float* pesos, double vistos, double fichas,
                   double seg, double pasos) {
  std::string temporal = ruta + ".tmp";
  FILE* fichero = fopen(temporal.c_str(), "wb");
  if (!fichero) {
    perror(temporal.c_str());
    return;
  }
  double contadores[4] = {vistos, fichas, seg, pasos};
  int n_tensores = TABLA.tensores.size();
  fwrite("DIBP", 1, 4, fichero);
  fwrite(contadores, 8, 4, fichero);
  fwrite(&n_tensores, 4, 1, fichero);
  std::vector<float> matriz;
  for (auto& t : TABLA.tensores) {
    int cabecera[3] = {(int)t.nombre.size(), t.filas, t.columnas};
    fwrite(cabecera, 4, 3, fichero);
    fwrite(t.nombre.data(), 1, cabecera[0], fichero);
    matriz.resize((size_t)t.filas * t.columnas);
    const float* origen = pesos + t.inicio;
    for (int i = 0; i < t.filas; i++)
      for (int j = 0; j < t.columnas; j++)
        matriz[(size_t)i * t.columnas + j] =
            t.traspuesta ? origen[(size_t)j * t.paso_mem + i] : origen[(size_t)i * t.paso_mem + j];
    fwrite(matriz.data(), 4, matriz.size(), fichero);
  }
  bool mal = ferror(fichero);
  if (fclose(fichero) || mal || rename(temporal.c_str(), ruta.c_str())) perror(ruta.c_str());
}
// Lee lo que escribe guarda. Pueden faltar los tensores de la nota y la puntuación (eq y hq): se
// quedan como estaban
static void carga(const std::string& ruta, float* pesos) {
  FILE* fichero = fopen(ruta.c_str(), "rb");
  if (!fichero) {
    perror(ruta.c_str());
    exit(1);
  }
  char marca[4];
  double contadores[4];
  int n_tensores;
  auto lee = [&](void* destino, size_t bytes) {
    if (fread(destino, 1, bytes, fichero) != bytes) {
      fprintf(stderr, "%s cortado\n", ruta.c_str());
      exit(1);
    }
  };
  lee(marca, 4);
  lee(contadores, 32);
  lee(&n_tensores, 4);
  const int esperados = TABLA.tensores.size();
  if (memcmp(marca, "DIBP", 4) || n_tensores < esperados - 3 || n_tensores > esperados) {
    fprintf(stderr, "%s no vale\n", ruta.c_str());
    exit(1);
  }
  std::vector<float> matriz;
  std::vector<char> visto(esperados);
  for (int k = 0; k < n_tensores; k++) {
    int cabecera[3];  // letras del nombre, filas y columnas
    lee(cabecera, 12);
    std::string nombre(cabecera[0], 0);
    lee(&nombre[0], cabecera[0]);
    const Tens* t = 0;
    for (int i = 0; i < esperados; i++)
      if (TABLA.tensores[i].nombre == nombre) {
        t = &TABLA.tensores[i];
        visto[i] = 1;
      }
    if (!t || t->filas != cabecera[1] || t->columnas != cabecera[2]) {
      fprintf(stderr, "tensor inesperado %s\n", nombre.c_str());
      exit(1);
    }
    matriz.resize((size_t)cabecera[1] * cabecera[2]);
    lee(matriz.data(), matriz.size() * 4);
    float* destino = pesos + t->inicio;
    for (int i = 0; i < t->filas; i++)
      for (int j = 0; j < t->columnas; j++)
        (t->traspuesta ? destino[(size_t)j * t->paso_mem + i]
                       : destino[(size_t)i * t->paso_mem + j]) =
            matriz[(size_t)i * t->columnas + j];
  }
  for (int i = 0; i < esperados; i++)
    if (!visto[i] && TABLA.tensores[i].nombre != "eq.weight" &&
        TABLA.tensores[i].nombre.compare(0, 3, "hq.")) {
      fprintf(stderr, "faltan tensores en %s\n", ruta.c_str());
      exit(1);
    }
  fclose(fichero);
}
// Los pesos de una red, empaquetados para usarlos sin entrenarla
static Paquetes* empaqueta_red(const float* pesos) {
  Paquetes* paquetes = new Paquetes;
  bf* tmp = reserva<bf>(ANCHO * ANCHO_DENSA + 4096);
  for (size_t i = 0; i < TABLA.tensores.size(); i++) paquetes->arma(i, pesos, tmp);
  return paquetes;
}

// La cabeza del maestro: media de los estados de un dibujo y último estado -> 64 neuronas -> 1 nota
struct Cabeza {
  // en el fichero van seguidos: 64 filas de 2·ANCHO, 64 sesgos, 64 pesos de salida y su sesgo
  std::vector<float> numeros;
  explicit Cabeza(const std::string& ruta) : numeros(2 * ANCHO * 64 + 64 + 64 + 1) {
    FILE* fichero = fopen(ruta.c_str(), "rb");
    if (!fichero || fread(numeros.data(), 4, numeros.size(), fichero) != numeros.size()) {
      fprintf(stderr, "%s: cabeza no vale\n", ruta.c_str());
      exit(1);
    }
    fclose(fichero);
  }
  // estado: el de la primera ficha del dibujo, en Hilo::estado
  float puntua(const float* estado, int n_fichas) const {
    float entrada[2 * ANCHO];
    for (int j = 0; j < ANCHO; j++) {
      float suma = 0;
      for (int t = 0; t < n_fichas; t++) suma += estado[(size_t)t * ANCHO + j];
      entrada[j] = suma / n_fichas;
      entrada[ANCHO + j] = estado[(size_t)(n_fichas - 1) * ANCHO + j];
    }
    const float *peso1 = numeros.data(), *sesgo1 = peso1 + 2 * ANCHO * 64;
    const float* peso2 = sesgo1 + 64;
    float puntuacion = peso2[64];
    for (int neurona = 0; neurona < 64; neurona++) {
      float suma = sesgo1[neurona];
      const float* fila = peso1 + neurona * 2 * ANCHO;
      for (int j = 0; j < 2 * ANCHO; j++) suma += fila[j] * entrada[j];
      if (suma > 0) puntuacion += suma * peso2[neurona];
    }
    return puntuacion;
  }
};

// Pasa los dibujos por la red, de ida, en puñados de hasta `tope` fichas, y llama a hace(k, estado)
// con cada uno: k, su puesto en la lista; estado, el de su primera ficha
template <class Hace>
static void lee_en_punados(Hilo& red, const Paquetes& paquetes, const float* pesos,
                           const Dibujo* const* dibujos, int n, int tope, Hace hace) {
  int desde = 0;
  while (desde < n) {
    int hasta = desde, fichas = 0;
    while (hasta < n && fichas + dibujos[hasta]->n_fichas + 1 <= tope) {
      fichas += dibujos[hasta]->n_fichas + 1;
      hasta++;
    }
    red.coloca(dibujos + desde, hasta - desde);
    red.entra(paquetes, pesos);
    red.capas(paquetes, pesos);
    for (int k = desde; k < hasta; k++)
      hace(k, red.estado + (size_t)red.dib_inicio[k - desde] * ANCHO);
    desde = hasta;
  }
}
