// Entrenador propio de la red de garabatos: lo mismo que entrena.py, a mano para AMX bf16 y
// AVX-512, y además aprende de dibujos con nota y con puntuación.
// Cada hilo genera sus dibujos, calcula su gradiente y se queda con una parte de la suma y del
// optimizador.
//
// main va en este orden: opciones, dibujos, lotes de validación, puntuar dibujos (con --cabeza,
// y ahí acaba) y entrenar. Cada paso está en la función `hilo`, en cinco partes numeradas
#include "datos.h"
#include "optim.h"
#include <array>
#include <atomic>
#include <chrono>
#include <pthread.h>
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
      else
        sched_yield();
  }
};
// La línea de órdenes. Cada campo dice de qué opción sale. lr es el tamaño de paso
struct Args {
  double minutos = 5;           // --min: cuánto entrena
  std::string salida = "cpp0";  // --sal: pesos que escribe (salida.bin); con --cabeza, puntuaciones
  std::string pesos_iniciales;  // --de: pesos de los que parte; sin ella, al azar
  std::string buenos;           // --buenos: un byte por dibujo; se entrena con los que no son 0
  std::string notas;            // --notas: un byte por dibujo, de 0 a 3 (Dibujo::nota)
  std::string puntuaciones;     // --puntos: un byte por dibujo; 0, sin puntuación
  std::string otros;            // --otros: segundo banco de dibujos, con sus .notas, .puntos y .nb
  std::string cabeza;           // --cabeza: no entrena, puntúa los dibujos con esta red pequeña
  std::string prueba;           // --prueba: un paso con cada lote de este fichero, y acaba
  std::string vuelca;           // --vuelca: prefijo donde --prueba deja gradientes y pesos
  std::string tren, examen;     // --tren y --examen: bancos de entrenar y de validar
  std::string lotes_valida;     // sin opción: valida.lotes, los de validación ya hechos
  float lr = .02f;              // --lr: el de Muon; AdamW lleva 0,15 veces eso
  int fichas_lote = 11000;      // --tok: más o menos
  int hilos = 4;                // --hilos
  int fichas_pasada = 1024;     // --micro: fichas que un hilo pasa de una vez por la red
  bool decae = false;           // --decae: lr baja desde el principio, sin meseta
  float flojos = 1;             // --flojos: parte de los dibujos de nota 3 que se queda
  float parte_otros = .3f;      // --parte: parte de los lotes que sale de --otros
  double parte_bajada = .7;     // --meseta: parte final del tiempo en la que baja lr
  int64_t cuantos = 0;          // --cuantos: dibujos que puntúa --cabeza; 0, todos
  uint64_t semilla = 0;         // --sem: de ella salen los pesos iniciales y todos los sorteos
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
// Mismo arranque que red.py: uniforme ±1/raíz(entradas), incrustaciones N(0,.02) y salidas a cero
static void inicia(float* pesos, uint64_t semilla) {
  Azar azar(semilla + 12345);
  memset(pesos, 0, TABLA.total * 4);
  for (auto& t : TABLA.tensores) {
    const std::string& nombre = t.nombre;
    float* destino = pesos + t.inicio;
    auto acaba = [&](const char* final) {
      size_t n = strlen(final);
      return nombre.size() >= n && !nombre.compare(nombre.size() - n, n, final);
    };
    if (acaba(".g") || acaba(".t"))  // ganancias y temperaturas, a uno
      for (int j = 0; j < t.columnas; j++) destino[j] = 1;
    else if (nombre == "ec.weight" || nombre == "ep.weight")
      for (int i = 0; i < t.filas_mem; i++)
        for (int j = 0; j < t.columnas; j++) destino[(size_t)i * t.paso_mem + j] = azar.normal(.02);
    else if (acaba("qkv.weight") || acaba("a.weight") || nombre == "ent.weight" ||
             nombre == "ex.weight" || nombre == "mx.weight") {
      double limite = 1 / sqrt((double)t.columnas);
      int columnas_mem = t.traspuesta ? t.filas : t.columnas;
      for (int i = 0; i < t.filas_mem; i++)
        for (int j = 0; j < columnas_mem; j++)
          destino[(size_t)i * t.paso_mem + j] = azar.uniforme(-limite, limite);
    }
  }
}
// Dibujos marcados en el fichero de --buenos, que lleva un byte por dibujo: un .npy de uint8 o
// bool, o los bytes sin más. Sin fichero, lista vacía, que quiere decir todos
static std::vector<uint32_t> lee_buenos(const std::string& ruta, int64_t n_dibujos) {
  std::vector<uint32_t> buenos;
  if (ruta.empty()) return buenos;
  FILE* fichero = fopen(ruta.c_str(), "rb");
  if (!fichero) {
    perror(ruta.c_str());
    exit(1);
  }
  unsigned char principio[10];
  size_t tam_cabecera = 0;  // bytes que hay antes de las marcas
  if (fread(principio, 1, 10, fichero) == 10 && !memcmp(principio, "\x93NUMPY", 6)) {
    tam_cabecera = principio[6] == 1 ? 10 + principio[8] + 256 * principio[9] : 0;
    if (!tam_cabecera) {
      fprintf(stderr, "versión de .npy no admitida\n");
      exit(1);
    }
    std::string cabecera(tam_cabecera - 10, 0);
    if (fread(&cabecera[0], 1, cabecera.size(), fichero) != cabecera.size() ||
        (cabecera.find("|u1") == std::string::npos && cabecera.find("|b1") == std::string::npos)) {
      fprintf(stderr, "--buenos: hace falta uint8 o bool\n");
      exit(1);
    }
  }
  fseek(fichero, 0, SEEK_END);
  if (ftell(fichero) - (long)tam_cabecera != n_dibujos) {
    fprintf(stderr, "--buenos: %ld marcas para %ld dibujos\n", ftell(fichero) - (long)tam_cabecera,
            (long)n_dibujos);
    exit(1);
  }
  fseek(fichero, tam_cabecera, SEEK_SET);
  std::vector<uint8_t> marcas(n_dibujos);
  if (fread(marcas.data(), 1, n_dibujos, fichero) != (size_t)n_dibujos) exit(1);
  fclose(fichero);
  for (int64_t i = 0; i < n_dibujos; i++)
    if (marcas[i]) buenos.push_back(i);
  if (buenos.empty()) {
    fprintf(stderr, "--buenos: vacío\n");
    exit(1);
  }
  return buenos;
}

int main(int argc, char** argv) {
  setvbuf(stdout, 0, _IOLBF, 0);
  // los ficheros por defecto están junto al programa
  std::string carpeta = argv[0];
  carpeta = carpeta.find('/') == std::string::npos ? "." : carpeta.substr(0, carpeta.rfind('/'));
  Args args;
  args.tren = carpeta + "/tren.bin";
  args.examen = carpeta + "/examen.bin";
  args.lotes_valida = carpeta + "/valida.lotes";
  for (int i = 1; i < argc; i++) {
    std::string opcion = argv[i];
    auto valor = [&] {
      if (i + 1 >= argc) {
        fprintf(stderr, "falta el valor de %s\n", opcion.c_str());
        exit(1);
      }
      return std::string(argv[++i]);
    };
    if (opcion == "--min")
      args.minutos = stod(valor());
    else if (opcion == "--sal")
      args.salida = valor();
    else if (opcion == "--lr")
      args.lr = stof(valor());
    else if (opcion == "--tok")
      args.fichas_lote = stoi(valor());
    else if (opcion == "--de")
      args.pesos_iniciales = valor();
    else if (opcion == "--hilos")
      args.hilos = stoi(valor());
    else if (opcion == "--buenos")
      args.buenos = valor();
    else if (opcion == "--decae")
      args.decae = true;
    else if (opcion == "--notas")
      args.notas = valor();
    else if (opcion == "--puntos")
      args.puntuaciones = valor();
    else if (opcion == "--otros")
      args.otros = valor();
    else if (opcion == "--parte")
      args.parte_otros = stof(valor());
    else if (opcion == "--flojos")
      args.flojos = stof(valor());
    else if (opcion == "--cabeza")
      args.cabeza = valor();
    else if (opcion == "--cuantos")
      args.cuantos = stoll(valor());
    else if (opcion == "--meseta")
      args.parte_bajada = stod(valor());
    else if (opcion == "--sem")
      args.semilla = stoull(valor());
    else if (opcion == "--micro")
      args.fichas_pasada = stoi(valor());
    else if (opcion == "--tren")
      args.tren = valor();
    else if (opcion == "--examen")
      args.examen = valor();
    else if (opcion == "--prueba")
      args.prueba = valor();
    else if (opcion == "--vuelca")
      args.vuelca = valor();
    else {
      fprintf(stderr, "argumento desconocido %s\n", opcion.c_str());
      return 1;
    }
  }
  amx_pide_permiso();
  Optim optim;
  if (args.pesos_iniciales.empty())
    inicia(optim.pesos, args.semilla);
  else
    carga(args.pesos_iniciales, optim.pesos);
  memcpy(optim.media, optim.pesos, TABLA.total * 4);

  // --- dibujos: los lotes de --prueba, o el banco de entrenar y, si se da, el de --otros
  const bool prueba = !args.prueba.empty();
  std::vector<std::vector<Dibujo>> lotes_prueba;
  Banco *banco = 0, *banco_otros = 0, *banco_paso = 0;  // banco_paso: de dónde sale este lote
  Grupos *grupos = 0, *grupos_otros = 0;
  Azar azar_banco(args.semilla);  // para elegir banco
  if (prueba) {
    lotes_prueba = lee_lotes(args.prueba);
    if (lotes_prueba.empty()) {
      fprintf(stderr, "sin lotes de prueba\n");
      return 1;
    }
  } else {
    banco = new Banco(args.tren);
    // un fichero con un byte por dibujo
    auto trae = [](const std::string& ruta, std::vector<uint8_t>& bytes, size_t n) {
      if (ruta.empty()) return;
      bytes.resize(n);
      FILE* fichero = fopen(ruta.c_str(), "rb");
      if (!fichero || fread(bytes.data(), 1, n, fichero) != n) {
        fprintf(stderr, "%s no vale\n", ruta.c_str());
        exit(1);
      }
      fclose(fichero);
    };
    trae(args.notas, banco->nota, banco->n_dibujos);
    trae(args.puntuaciones, banco->puntuacion, banco->n_dibujos);
    if (!args.otros.empty()) {
      banco_otros = new Banco(args.otros);
      trae(args.otros + ".notas", banco_otros->nota, banco_otros->n_dibujos);
      trae(args.otros + ".puntos", banco_otros->puntuacion, banco_otros->n_dibujos);
      trae(args.otros + ".nb", banco_otros->puntos_ajenos, banco_otros->n_dibujos);
      grupos_otros =
          new Grupos(*banco_otros, {}, args.fichas_lote,
                     std::min<int64_t>(60000, banco_otros->n_dibujos), args.semilla * 7919 + 1);
      grupos_otros->flojos = args.flojos;
      printf("otros %ld\n", (long)banco_otros->n_dibujos);
    }
    auto buenos = lee_buenos(args.buenos, banco->n_dibujos);
    printf("dibujos %ld %ld\n", (long)banco->n_dibujos,
           (long)(buenos.empty() ? banco->n_dibujos : buenos.size()));
    grupos = new Grupos(*banco, std::move(buenos), args.fichas_lote, 60000, args.semilla * 7919);
    if (!args.notas.empty()) grupos->flojos = args.flojos;
  }
  size_t n_parametros = 0;
  for (auto& t : TABLA.tensores) n_parametros += (size_t)t.filas * t.columnas;
  printf("números %zu\n", n_parametros);

  // validación: los mismos 12+12 lotes que entrena.py si están volcados; si no, equivalentes. Los
  // 12 primeros, a ciegas; los otros, con la clase dicha
  std::vector<std::vector<Dibujo>> lotes_valida;
  if (!prueba) {
    lotes_valida = lee_lotes(args.lotes_valida);
    if (lotes_valida.size() != 24) {
      lotes_valida.clear();
      Banco examen(args.examen);
      for (int dicho = 0; dicho < 2; dicho++) {
        Azar azar(7 + dicho);
        Grupos grupos_examen(examen, {}, 6000, 6000, 70 + dicho);
        std::vector<uint32_t> ids;
        for (int i = 0; i < 12; i++) {
          grupos_examen.da(ids);
          lotes_valida.emplace_back(ids.size());
          for (size_t k = 0; k < ids.size(); k++)
            prepara_dibujo(examen, ids[k], azar, dicho ? DICHO : CIEGO, lotes_valida.back()[k]);
        }
      }
    }
  }

  // --- con --cabeza no entrena: puntúa los dibujos con la red y una cabeza aparte (media y
  // última ficha -> 64 -> 1), que juntas son «el maestro», y guarda un float por dibujo (NAN,
  // sin mirar)
  if (!args.cabeza.empty()) {
    // pesos de la cabeza, seguidos: 64 filas de 2·ANCHO, 64 sesgos, 64 pesos de salida y su sesgo
    std::vector<float> cabeza(2 * ANCHO * 64 + 64 + 64 + 1);
    FILE* fichero = fopen(args.cabeza.c_str(), "rb");
    if (!fichero || fread(cabeza.data(), 4, cabeza.size(), fichero) != cabeza.size()) {
      fprintf(stderr, "cabeza no vale\n");
      return 1;
    }
    fclose(fichero);
    std::vector<float> puntuaciones(banco->n_dibujos, NAN);
    // con --cuantos, los primeros de `orden` son una muestra al azar
    std::vector<uint32_t> orden(banco->n_dibujos);
    for (int64_t i = 0; i < banco->n_dibujos; i++) orden[i] = i;
    Azar azar(5);
    if (args.cuantos && args.cuantos < banco->n_dibujos)
      for (int64_t i = 0; i < args.cuantos; i++)
        std::swap(orden[i], orden[i + azar.entero(banco->n_dibujos - i)]);
    const int64_t total =
        args.cuantos ? std::min(args.cuantos, banco->n_dibujos) : banco->n_dibujos;
    std::atomic<int64_t> cola{0};
    double inicio = ahora();
    Paquetes paquetes;
    {
      bf* tmp = reserva<bf>(ANCHO * ANCHO_DENSA + 4096);
      for (size_t i = 0; i < TABLA.tensores.size(); i++) paquetes.arma(i, optim.pesos, tmp);
    }
    // lo que hace cada hilo: coge dibujos de 32 en 32 hasta que no quedan
    auto puntua = [&](int id) {
      cpu_set_t nucleo;
      CPU_ZERO(&nucleo);
      CPU_SET(id, &nucleo);
      pthread_setaffinity_np(pthread_self(), sizeof nucleo, &nucleo);
      amx_configura();
      Hilo red(2048);
      std::vector<Dibujo> dibujos(32);
      std::vector<const Dibujo*> punteros;
      for (auto& d : dibujos) punteros.push_back(&d);
      for (int64_t i; (i = cola.fetch_add(32)) < total;) {
        int n = std::min<int64_t>(32, total - i);
        for (int k = 0; k < n; k++) prepara_dibujo_fijo(*banco, orden[i + k], dibujos[k]);
        int desde = 0;
        while (desde < n) {  // por la red pasan en puñados de hasta 1500 fichas
          int hasta = desde, fichas = 0;
          while (hasta < n && fichas + dibujos[hasta].n_fichas + 1 <= 1500) {
            fichas += dibujos[hasta].n_fichas + 1;
            hasta++;
          }
          red.coloca(punteros.data() + desde, hasta - desde);
          red.entra(paquetes, optim.pesos);
          red.capas(paquetes, optim.pesos);
          for (int k = desde; k < hasta; k++) {
            int primera = red.dib_inicio[k - desde], n_fichas = dibujos[k].n_fichas;
            float entrada[2 * ANCHO];  // media de los estados del dibujo y el último
            for (int j = 0; j < ANCHO; j++) {
              float suma = 0;
              for (int t = 0; t < n_fichas; t++)
                suma += red.estado[(size_t)(primera + t) * ANCHO + j];
              entrada[j] = suma / n_fichas;
              entrada[ANCHO + j] = red.estado[(size_t)(primera + n_fichas - 1) * ANCHO + j];
            }
            const float *peso1 = cabeza.data(), *sesgo1 = peso1 + 2 * ANCHO * 64;
            const float* peso2 = sesgo1 + 64;
            float puntuacion = peso2[64];
            for (int neurona = 0; neurona < 64; neurona++) {
              float suma = sesgo1[neurona];
              const float* fila = peso1 + neurona * 2 * ANCHO;
              for (int j = 0; j < 2 * ANCHO; j++) suma += fila[j] * entrada[j];
              if (suma > 0) puntuacion += suma * peso2[neurona];
            }
            puntuaciones[orden[i + k]] = puntuacion;
          }
          desde = hasta;
        }
        if (id == 0 && (i / 32) % 4096 < 4) printf("%.0f %ld\n", ahora() - inicio, (long)i);
      }
    };
    std::vector<std::thread> hilos;
    for (int i = 1; i < args.hilos; i++) hilos.emplace_back(puntua, i);
    puntua(0);
    for (auto& h : hilos) h.join();
    fichero = fopen(args.salida.c_str(), "wb");
    fwrite(puntuaciones.data(), 4, puntuaciones.size(), fichero);
    fclose(fichero);
    printf("%ld dibujos en %.0f s\n", (long)total, ahora() - inicio);
    _exit(0);
  }

  // --- entrenamiento
  const int n_hilos = args.hilos;
  Barrera barrera(n_hilos);
  std::vector<Hilo*> redes(n_hilos);  // la de cada hilo
  Paquetes paquetes, paquetes_media;  // de los pesos y de su media móvil
  std::atomic<int> cola{0};           // siguiente trabajo por coger: tensor, lote o tarea
  // estado compartido del paso; lo escribe el hilo 0 entre barreras, menos los cuatro vectores
  // acabados en _de, donde cada hilo escribe lo suyo
  std::vector<uint32_t> ids;  // dibujos del lote
  // un número por hilo, a 8 de distancia para que no compartan línea de caché: fichas que
  // cuentan, fichas que adivinan la clase, dibujos con puntuación y cuadrado de la norma de su
  // tramo del gradiente
  std::vector<double> fichas_de(n_hilos * 8), adivinan_de(n_hilos * 8), puntuados_de(n_hilos * 8),
      norma2_de(n_hilos * 8);
  // puntuados_paso: los de todos los hilos. media_perdida_punt: media móvil de la pérdida de la
  // puntuación; en los informes sale como «nota»
  double puntuados_paso = 0, media_perdida_punt = 0;
  double fichas_paso = 0, adivinan_paso = 0;                 // también de todos los hilos
  double inicio = 0, ultimo_informe = 0, ultima_valida = 0;  // cuándo, según ahora()
  double dibujos_vistos = 0, fichas_vistas = 0;  // desde el principio; fichas, las que cuentan
  float lr = 0, recorte = 1, inercia = 0;        // de este paso: ver Optim::aplica
  int paso = 0;
  bool fin = false, valida = false;
  double medias[6];  // medias móviles: pérdida de pluma + x + y, clase, pluma, x, y, aciertos
  bool hay_medias = false;
  std::vector<Perdidas> perdidas_valida(lotes_valida.size());
  // de cada lote de validación: fichas, y cuántas adivinan la clase
  std::vector<std::array<double, 2>> cuentas_valida(lotes_valida.size());
  for (size_t i = 0; i < lotes_valida.size(); i++)
    for (auto& d : lotes_valida[i]) {
      cuentas_valida[i][0] += d.n_fichas;
      cuentas_valida[i][1] += std::min(d.sabe_desde, d.n_fichas);
    }
  double fase[6] = {0};  // segundos: generar, red, espera, suma, optimizador, espera

  // lo que hace cada hilo, de principio a fin
  auto hilo = [&](int id) {
    {
      cpu_set_t nucleo;
      CPU_ZERO(&nucleo);
      CPU_SET(id % sysconf(_SC_NPROCESSORS_ONLN), &nucleo);
      if (n_hilos > 1) pthread_setaffinity_np(pthread_self(), sizeof nucleo, &nucleo);
    }
    amx_configura();
    Hilo& red = *(redes[id] = new Hilo(std::max(args.fichas_pasada * 2, 2048)));
    Optim::Mesa mesa;
    Azar azar(args.semilla * 1000003 + id + 1);
    std::vector<Dibujo> propios(1200);   // sitio para los dibujos que prepara
    std::vector<const Dibujo*> dibujos;  // los que le tocan de este lote
    const int n_tensores = TABLA.tensores.size();
    auto empaqueta_todo = [&](const float* pesos, Paquetes& destino) {
      for (int i; (i = cola.fetch_add(1)) < n_tensores;) destino.arma(i, pesos, mesa.tmp);
    };
    // Reparte `dibujos` en puñados de unas `fichas_pasada` fichas y los pasa por la red
    auto corre = [&](const Paquetes& paq, const float* pesos, double n_cuentan, double n_adivinan,
                     bool atras) {
      int total = 0;
      for (auto d : dibujos) total += (d->n_fichas + 1) & ~1;
      int n_pasadas = std::max(1, int(total / (double)args.fichas_pasada + .5));
      size_t desde = 0;
      int hechas = 0;
      for (int i = 1; i <= n_pasadas; i++) {
        size_t hasta = desde;
        int meta = (int64_t)total * i / n_pasadas;
        while (hasta < dibujos.size() && (i == n_pasadas || hechas < meta))
          hechas += (dibujos[hasta++]->n_fichas + 1) & ~1;
        if (hasta > desde)
          red.pasa(paq, pesos, dibujos.data() + desde, hasta - desde, n_cuentan, n_adivinan, atras);
        desde = hasta;
      }
    };
    auto evalua = [&] {  // 12 lotes a ciegas y 12 con la clase dicha, con los pesos medios
      if (id == 0) cola = 0;
      barrera.espera();
      empaqueta_todo(optim.media, paquetes_media);
      barrera.espera();
      if (id == 0) cola = 0;
      barrera.espera();
      for (int i; (i = cola.fetch_add(1)) < (int)lotes_valida.size();) {
        dibujos.clear();
        for (auto& d : lotes_valida[i]) dibujos.push_back(&d);
        red.perdidas = Perdidas();
        red.n_puntuados = 0;
        corre(paquetes_media, optim.media, cuentas_valida[i][0], cuentas_valida[i][1], false);
        perdidas_valida[i] = red.perdidas;
      }
      barrera.espera();
      if (id == 0) {
        double res[4] = {0};  // a ciegas: pérdida, la de la clase y aciertos; dicha: pérdida
        for (int i = 0; i < 24; i++) {
          double perdida =
              (perdidas_valida[i].pluma + perdidas_valida[i].x + perdidas_valida[i].y) /
              cuentas_valida[i][0];
          if (i < 12) {
            res[0] += perdida / 12;
            res[1] += perdidas_valida[i].clase / cuentas_valida[i][1] / 12;
            res[2] += perdidas_valida[i].aciertos / cuentas_valida[i][1] / 12;
          } else
            res[3] += perdida / 12;
        }
        printf(
            "%s ciego %.4f clase %.3f acierta %.3f | dicho %.4f %s\n", fin ? "FIN VAL" : "   VAL",
            res[0], res[1], res[2], res[3],
            fin ? (std::to_string(paso) + " " + std::to_string((long)dibujos_vistos)).c_str() : "");
        guarda(args.salida + ".bin", optim.media, dibujos_vistos, fichas_vistas, ahora() - inicio,
               paso);
      }
      barrera.espera();
    };

    if (id == 0) cola = 0;
    barrera.espera();
    empaqueta_todo(optim.pesos, paquetes);
    barrera.espera();
    if (id == 0) inicio = ultimo_informe = ultima_valida = ahora();
    barrera.espera();
    for (;;) {  // un paso por vuelta
      if (id == 0) {
        double t = ahora(), hecho = (t - inicio) / (args.minutos * 60);  // parte del tiempo, 0 a 1
        fin = prueba ? paso >= (int)lotes_prueba.size() : hecho >= 1;
        if (prueba) hecho = 0;
        // sube en los 150 primeros pasos y luego baja hasta el 1 %
        double factor_lr = std::min(1., (paso + 1) / 150.) *
                           (args.decae ? 1 - hecho : std::min(1., (1 - hecho) / args.parte_bajada));
        lr = args.lr * std::max(factor_lr, .01);
        if (prueba) lr = args.lr;
        inercia = std::min(.999, (paso + 1.) / (paso + 20));
        if (!fin && !prueba) {
          const bool de_otros = grupos_otros && azar_banco.uniforme() < args.parte_otros;
          (de_otros ? grupos_otros : grupos)->da(ids);
          banco_paso = de_otros ? banco_otros : banco;
        }
      }
      barrera.espera();
      if (fin) break;
      double t_inicio = ahora();

      // 1. cada hilo prepara sus dibujos
      dibujos.clear();
      if (prueba) {
        auto& lote = lotes_prueba[paso];
        for (size_t i = id; i < lote.size(); i += n_hilos) dibujos.push_back(&lote[i]);
      } else {
        size_t n = 0;
        if (propios.size() < ids.size() / n_hilos + 1) propios.resize(ids.size() / n_hilos + 1);
        for (size_t i = id; i < ids.size(); i += n_hilos) {
          prepara_dibujo(*banco_paso, ids[i], azar, MEZCLA, propios[n]);
          dibujos.push_back(&propios[n++]);
        }
      }
      double cuentan = 0, adivinan = 0, puntuados = 0;
      for (auto d : dibujos) {
        cuentan += d->n_fichas - d->cuenta_desde;
        adivinan += std::max(0, std::min(d->sabe_desde, d->n_fichas) - d->cuenta_desde);
        puntuados += d->puntuacion == d->puntuacion && d->sabe_desde < d->n_fichas;  // no es NAN
      }
      fichas_de[id * 8] = cuentan;
      adivinan_de[id * 8] = adivinan;
      puntuados_de[id * 8] = puntuados;
      red.perdidas = Perdidas();
      barrera.espera();
      double total_fichas = 0, total_adivinan = 0, total_puntuados = 0;
      for (int i = 0; i < n_hilos; i++) {
        total_fichas += fichas_de[i * 8];
        total_adivinan += adivinan_de[i * 8];
        total_puntuados += puntuados_de[i * 8];
      }
      red.n_puntuados = total_puntuados;
      if (id == 0) puntuados_paso = total_puntuados;
      double t_generado = ahora();

      // 2. ida y vuelta
      corre(paquetes, optim.pesos, total_fichas, total_adivinan, true);
      double t_red = ahora();
      barrera.espera();
      double t_todos = ahora();

      // 3. suma de gradientes y norma, cada hilo un tramo
      {
        size_t tam_tramo = (TABLA.total / n_hilos + 63) & ~size_t(63);
        size_t desde = std::min(TABLA.total, tam_tramo * id);
        size_t hasta = std::min(TABLA.total, desde + tam_tramo);
        double norma2 = 0;
        float* grads[64];
        for (int i = 0; i < n_hilos; i++) grads[i] = redes[i]->grad;
        for (size_t bloque = desde; bloque < hasta; bloque += 4096) {
          v16 norma2_v = cero16();
          for (size_t i = bloque; i < std::min(hasta, bloque + 4096); i += 16) {
            v16 suma = lee16(grads[0] + i);
            escribe16(grads[0] + i, cero16());
            for (int j = 1; j < n_hilos; j++) {
              suma = _mm512_add_ps(suma, lee16(grads[j] + i));
              escribe16(grads[j] + i, cero16());
            }
            escribe16(optim.grad + i, suma);
            norma2_v = _mm512_fmadd_ps(suma, suma, norma2_v);
          }
          norma2 += suma16(norma2_v);
        }
        norma2_de[id * 8] = norma2;
      }
      if (id == 0) cola = 0;
      barrera.espera();
      double t_sumado = ahora();
      if (id == 0) {
        double norma2 = 0;
        for (int i = 0; i < n_hilos; i++) norma2 += norma2_de[i * 8];
        recorte = std::min(1., 2 / (sqrt(norma2) + 1e-6));
        fichas_paso = total_fichas;
        adivinan_paso = total_adivinan;
        if (prueba) {
          Perdidas suma;
          for (auto r : redes) suma.acumula(r->perdidas);
          printf(
              "prueba %d perdida %.9g pluma %.9g x %.9g y %.9g clase %.9g acierto %.9g norma "
              "%.9g\n",
              paso,
              (suma.pluma + suma.x + suma.y) / total_fichas + .25 * suma.clase / total_adivinan,
              suma.pluma / total_fichas, suma.x / total_fichas, suma.y / total_fichas,
              suma.clase / total_adivinan, suma.aciertos / total_adivinan, sqrt(norma2));
          if (!args.vuelca.empty())
            guarda(args.vuelca + std::to_string(paso) + ".grad", optim.grad, 0, 0, 0, 0);
        }
      }
      barrera.espera();

      // 4. optimizador, media móvil y empaquetado: una tarea por tensor
      for (int i; (i = cola.fetch_add(1)) < n_tensores;) {
        auto& tarea = optim.tareas[i];
        optim.aplica(tarea, mesa, lr, paso + 1, recorte, inercia);
        paquetes.arma(tarea.tensor, optim.pesos, mesa.tmp);
      }
      double t_optimizado = ahora();
      barrera.espera();

      // 5. el hilo 0 lleva las cuentas e informa
      if (id == 0) {
        paso++;
        dibujos_vistos += prueba ? lotes_prueba[paso - 1].size() : ids.size();
        fichas_vistas += fichas_paso;
        Perdidas suma;
        for (auto r : redes) suma.acumula(r->perdidas);
        if (puntuados_paso > 0)
          media_perdida_punt =
              media_perdida_punt ? media_perdida_punt * .98 + suma.puntuacion / puntuados_paso * .02
                                 : suma.puntuacion / puntuados_paso;
        double de_este_paso[6] = {(suma.pluma + suma.x + suma.y) / fichas_paso,
                                  suma.clase / adivinan_paso,
                                  suma.pluma / fichas_paso,
                                  suma.x / fichas_paso,
                                  suma.y / fichas_paso,
                                  suma.aciertos / adivinan_paso};
        if (adivinan_paso > 0 || !hay_medias)
          for (int i = 0; i < 6; i++)
            medias[i] = hay_medias ? medias[i] * .98 + de_este_paso[i] * .02 : de_este_paso[i];
        hay_medias = true;
        fase[0] += t_generado - t_inicio;
        fase[1] += t_red - t_generado;
        fase[2] += t_todos - t_red;
        fase[3] += t_sumado - t_todos;
        fase[4] += t_optimizado - t_sumado;
        double t = ahora();
        fase[5] += t - t_optimizado;
        valida = !prueba && t - ultima_valida > 300;
        if (prueba && !args.vuelca.empty()) {
          guarda(args.vuelca + std::to_string(paso - 1) + ".pesos", optim.pesos, 0, 0, 0, 0);
          guarda(args.vuelca + std::to_string(paso - 1) + ".ema", optim.media, 0, 0, 0, 0);
        }
        if (!prueba && (paso == 1 || t - ultimo_informe > (args.minutos < 10 ? 20 : 60))) {
          ultimo_informe = t;
          printf(
              "%.1fm paso %d dib %.0fk %.0f/s fich/s %.0f lr %.2f | %.3f %.3f %.3f %.3f %.3f %.3f "
              "nota %.3f\n",
              (t - inicio) / 60, paso, dibujos_vistos / 1e3, dibujos_vistos / (t - inicio),
              fichas_vistas / (t - inicio), lr / args.lr, medias[0], medias[1], medias[2],
              medias[3], medias[4], medias[5], media_perdida_punt);
        }
        if (valida) ultima_valida = t;
      }
      barrera.espera();
      if (valida) evalua();
    }
#ifndef PERFIL
    if (!prueba) evalua();
#endif
  };
  std::vector<std::thread> hilos;
  for (int i = 1; i < n_hilos; i++) hilos.emplace_back(hilo, i);
  hilo(0);
  for (auto& h : hilos) h.join();
#ifdef PERFIL
  {
    // en el orden de enum Tramo
    const char* nombres[] = {"entra",   "norma1", "mm qkv",     "giro qkv", "atención",
                             "o+densa", "pluma",  "clase",      "xy",       "v densa",
                             "g densa", "v o",    "v atención", "v qkv",    "v entra"};
    double suma = 0;
    for (int i = 0; i < NUM_TRAMOS; i++) {
      printf("%s %.0f, ", nombres[i], ciclos_tramo[i] / fichas_vistas);
      suma += ciclos_tramo[i] / fichas_vistas;
    }
    printf("total %.0f ciclos/ficha\n", suma);
  }
#endif
  printf(
      "fases (s): generar %.1f, red %.1f, espera %.1f, suma %.1f, optimizador %.1f, espera %.1f | "
      "%.0f fichas en %.1f s\n",
      fase[0], fase[1], fase[2], fase[3], fase[4], fase[5], fichas_vistas, ahora() - inicio);
  fflush(stdout);
  _exit(0);
}
