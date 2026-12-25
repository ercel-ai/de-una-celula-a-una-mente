// Practicar con premio, la receta de PPO y GRPO. Cada vuelta tiene cuatro partes:
//   1. la red termina muchas veces cada comienzo, con genera.h
//   2. el maestro pone nota a cada final, y otra red lo relee sin saber qué era
//   3. un juez de fotos, que es otro programa, dice cuánto lo reconoce
//   4. cada final recibe su mérito: cuánto mejor o peor ha salido que los demás de su comienzo
// Luego entrenador.cpp aprende de ellos por lotes: a repetir los de mérito positivo y a evitar los
// otros. Hilo::frena impide que se aleje de golpe. Cuando se acaban, empieza otra vuelta
#pragma once
#include "comun.h"
#include "genera.h"
#include <csignal>
#include <fstream>
// las fotos se pintan aquí con el mismo programa que usa el juez
#include <math.h>
#include <stdint.h>
#include <string.h>
namespace foto {
#include "../datos/respaldo/raster.c"
}

// Las opciones de la línea de órdenes que solo valen para esto
struct OpcionesPremio {
  std::string maestro;  // --maestro: la red que pone nota (maestro.bin) y su cabeza (maestro.cab)
  std::string ciego;    // --ciego: la red que relee cada final sin saber qué era
  std::string fotos;  // --fotos: principio del nombre de las tuberías y ficheros del juez de fotos
  std::string figuras;  // --figuras: comienzos de figuras sencillas. Al lado, .mas: qué clases más
  std::string maestro2;       // --maestro2: otro maestro, que solo pone nota a los de clase2
  int clase2 = -1;            // --cosa2
  int comienzos = 4000;       // --grupos: por vuelta
  int finales = 16;           // --veces: que se hacen de cada comienzo
  int fichas_lote = 16000;    // --tokp: de cada lote de lo practicado
  int copia_cada = 4;         // --copia: vueltas entre copia y copia de los pesos
  float temperatura = .62f;   // --temp: la de terminar
  float peso_reconoce = .5f;  // --prec: del premio. El de la nota del maestro es 1
  float peso_foto = .5f;      // --pfoto
  float peso_distinto = 0;    // --pdist: premio por no parecerse a los demás; no se usó
  float fuerza = 1;           // --fuerza: cuánto cuenta lo practicado al aprender
  float parte_mas = .3f;      // --pmas: parte de los comienzos que sale de las clases de más
  bool con_persona = false;   // --guia 1: uno de los finales es el de quien empezó el dibujo
  // Si la opción es de estas, coge su valor y devuelve true
  template <class Valor>
  bool lee(const std::string& opcion, Valor valor) {
    if (opcion == "--maestro")
      maestro = valor();
    else if (opcion == "--ciego")
      ciego = valor();
    else if (opcion == "--fotos")
      fotos = valor();
    else if (opcion == "--figuras")
      figuras = valor();
    else if (opcion == "--maestro2")
      maestro2 = valor();
    else if (opcion == "--cosa2")
      clase2 = stoi(valor());
    else if (opcion == "--grupos")
      comienzos = stoi(valor());
    else if (opcion == "--veces")
      finales = stoi(valor());
    else if (opcion == "--tokp")
      fichas_lote = stoi(valor());
    else if (opcion == "--copia")
      copia_cada = stoi(valor());
    else if (opcion == "--temp")
      temperatura = stof(valor());
    else if (opcion == "--prec")
      peso_reconoce = stof(valor());
    else if (opcion == "--pfoto")
      peso_foto = stof(valor());
    else if (opcion == "--pdist")
      peso_distinto = stof(valor());
    else if (opcion == "--fuerza")
      fuerza = stof(valor());
    else if (opcion == "--pmas")
      parte_mas = stof(valor());
    else if (opcion == "--guia")
      con_persona = stoi(valor());
    else
      return false;
    return true;
  }
  bool hay() const { return !maestro.empty(); }
};

// Media y desviación típica de las notas del maestro en los dibujos practicados la noche anterior
constexpr float NOTA_MEDIA = 1.319f, NOTA_DESVIO = .721f;

struct Practica {
  const OpcionesPremio& op;
  const uint64_t semilla;
  int vueltas = 0;                        // las que se han dado
  std::vector<Final> finales;             // los de cada comienzo, seguidos
  std::vector<uint32_t> orden;            // de cuáles se aprende, barajados
  size_t lote_desde = 0, lote_hasta = 0;  // el lote que toca, en `orden`
  double decisiones = 0, frenadas = 0;    // desde la última vuelta; ver Hilo::frena

  Practica(const OpcionesPremio& op, uint64_t semilla) : op(op), semilla(semilla) {
    if (!op.hay()) return;
    if (op.finales < 2 || op.finales > Generador::MAX_RAMAS / 2) {
      fprintf(stderr, "--veces: de 2 a %d\n", Generador::MAX_RAMAS / 2);
      exit(1);
    }
    const size_t total = (size_t)op.comienzos * op.finales;
    finales.resize(total);
    comienzos.resize(op.comienzos);
    fotos.resize(total * PIXELES_FOTO);
    prob_foto.resize(total);
    lectores.emplace_back(op.maestro + ".bin", op.maestro + ".cab");
    lectores.emplace_back(op.ciego, "");
    if (!op.maestro2.empty()) {
      lectores.emplace_back(op.maestro2 + ".bin", op.maestro2 + ".cab");
      lectores.back().solo_clase = op.clase2;
    }
    lee_figuras();
    abre_tuberias();
  }
  // Quedan finales de los que aprender
  bool queda() const { return lote_hasta < orden.size(); }
  void lote_siguiente() {
    lote_desde = lote_hasta;
    for (int fichas = 0; queda() && fichas < op.fichas_lote; lote_hasta++)
      fichas += finales[orden[lote_hasta]].n_puntos + 1;
  }
  // Un final del lote, listo para aprender de él
  void prepara(size_t puesto, Dibujo& d) const {
    const Final& f = finales[orden[puesto]];
    en_fichas(f.xy, f.salto, f.n_puntos, f.acabado, d);
    d.clase = f.clase;
    d.sabe_desde = d.cuenta_desde = f.puntos_ajenos;
    d.nota = Generador::NOTA_PEDIDA;
    d.peso = f.merito * op.fuerza;
    d.inv_temperatura = 1 / op.temperatura;
    d.log_prob_antes = f.log_prob;
    if (f.acabado) d.puntuacion = std::clamp((f.nota - NOTA_MEDIA) / NOTA_DESVIO, -2.5f, 2.5f);
  }

  // Una vuelta entera. La llaman todos los hilos a la vez; con varios, qué comienzo hace cada uno
  // depende de quién llegue antes, y no sale dos veces lo mismo
  void vuelta(int id, const Paquetes& paquetes, const float* pesos, const Banco& banco,
              Barrera& barrera, int paso) {
    if (!generadores[id]) generadores[id] = new Generador;
    Generador& gen = *generadores[id];
    Azar azar(semilla * 7001 + id * 17 + vueltas * 1009);
    if (id == 0) {
      t_inicio = ahora();
      cola_comienzos = 0;
      cola_finales = 0;
    }
    barrera.espera();
    termina_comienzos(gen, paquetes, pesos, banco, azar);
    barrera.espera();
    if (id == 0) t_hechos = ahora();
    pone_notas(gen);
    barrera.espera();
    if (id != 0) return;
    t_puntuados = ahora();
    pregunta_al_juez();
    reparte_merito(azar, paso);
  }

 private:
  static constexpr int PIXELES_FOTO = 28 * 28;
  static constexpr float GROSOR_FOTO = .7f;  // medio ancho del trazo, como en las del examen
  // Una red que mira los finales: con cabeza, les pone nota; sin ella, dice si los reconoce
  struct Lector {
    float* pesos;
    Paquetes* paquetes;
    std::vector<Cabeza> cabeza;  // una o ninguna
    int solo_clase = TODAS;
    Lector(const std::string& ruta, const std::string& ruta_cabeza)
        : pesos(reserva<float>(TABLA.total)) {
      carga(ruta, pesos);
      paquetes = empaqueta_red(pesos);
      if (!ruta_cabeza.empty()) cabeza.emplace_back(ruta_cabeza);
    }
  };
  static constexpr int TODAS = -2;  // las clases. -1 es que no se ha dicho cuál, y no mira ninguna
  std::vector<Lector> lectores;     // en orden: el segundo maestro corrige al primero
  std::vector<Comienzo> comienzos, figuras;
  std::vector<uint8_t> clases_mas;  // las que se practican de más; las repetidas salen más
  std::vector<uint8_t> fotos;       // una por final
  std::vector<float> prob_foto;
  Generador* generadores[64] = {0};               // uno por hilo
  std::atomic<int> cola_comienzos, cola_finales;  // siguiente trabajo por coger
  int tuberia_va = -1, tuberia_viene = -1;
  double t_inicio = 0, t_hechos = 0, t_puntuados = 0;

  // Cada figura: un byte con cuántos puntos tiene y, de cada punto, x, y y salto en coma flotante
  void lee_figuras() {
    FILE* fichero = fopen(op.figuras.c_str(), "rb");
    if (!fichero) {
      perror("figuras");
      exit(1);
    }
    uint8_t n;
    while (fread(&n, 1, 1, fichero) == 1) {
      Comienzo figura{};
      figura.clase = -1;
      figura.n_puntos = n;
      for (int i = 0; i < n; i++) {
        float punto[3];
        if (fread(punto, 4, 3, fichero) != 3) exit(1);
        if (i >= MAX_FICHAS_FINAL) continue;
        figura.xy[i][0] = punto[0];
        figura.xy[i][1] = punto[1];
        figura.salto[i] = punto[2] > 0;
      }
      if (n >= 2 && n <= 70) figuras.push_back(figura);
    }
    fclose(fichero);
    if (figuras.empty()) {
      fprintf(stderr, "%s: ninguna figura\n", op.figuras.c_str());
      exit(1);
    }
    std::ifstream de_mas(op.figuras + ".mas");
    for (int clase; de_mas >> clase;) clases_mas.push_back(clase);
    printf("figuras %zu, de más %zu\n", figuras.size(), clases_mas.size());
  }
  // Se queda esperando hasta que el juez de fotos abre las suyas
  void abre_tuberias() {
    signal(SIGPIPE, SIG_IGN);  // si el juez se cierra, que lo diga pregunta_al_juez
    tuberia_va = open((op.fotos + ".va").c_str(), O_WRONLY);
    tuberia_viene = open((op.fotos + ".viene").c_str(), O_RDONLY);
    if (tuberia_va < 0 || tuberia_viene < 0) {
      perror("tubería");
      exit(1);
    }
  }

  // ===== 1. terminar cada comienzo =====
  void termina_comienzos(Generador& gen, const Paquetes& paquetes, const float* pesos,
                         const Banco& banco, Azar& azar) {
    const int veces = op.finales;
    std::vector<Dibujo> leidos(8);
    bool hay = true;  // comienzos sin repartir
    while (hay || !gen.ramas.empty()) {
      // en cuanto hay sitio, hasta ocho comienzos más
      while (hay && (int)gen.libres.size() >= veces * 2) {
        int cuales[8], n = 0;
        const int caben = std::min(8, (int)gen.libres.size() / veces);
        while (n < caben) {
          const int cual = cola_comienzos++;
          if (cual >= op.comienzos) {
            hay = false;
            break;
          }
          cuales[n++] = cual;
        }
        if (!n) break;
        for (int i = 0; i < n; i++) {
          Comienzo& c = comienzos[cuales[i]];
          if (azar.uniforme() < .12)
            c = figuras[azar.entero(figuras.size())];
          else
            sortea_comienzo(banco, clases_mas, op.parte_mas, azar, c);
          en_fichas(c.xy, c.salto, c.n_puntos, true, leidos[i]);
          leidos[i].clase = 0;
          leidos[i].sabe_desde = NUNCA;
        }
        gen.lee(paquetes, pesos, leidos, n);
        for (int i = 0; i < n; i++) nacen(gen, pesos, i, cuales[i], azar);
      }
      gen.paso(paquetes, pesos, finales, 1 / op.temperatura, azar);
    }
  }
  // Las ramas del comienzo `cual`, que es el i-ésimo de los recién leídos
  void nacen(Generador& gen, const float* pesos, int i, int cual, Azar& azar) {
    Comienzo& c = comienzos[cual];
    // a las figuras, y a uno de cada cuatro de los demás, se les pide algo que parezcan
    if (c.clase < 0 || azar.uniforme() < .25) {
      const size_t ultima = gen.red.dib_inicio[i] + c.n_puntos;
      c.clase = clase_parecida(pesos, gen.red.estado + ultima * ANCHO, azar);
      c.n_entero = 0;  // lo que hizo la persona ya no viene a cuento
    }
    for (int k = 0; k < op.finales; k++) {
      const int f = cual * op.finales + k;
      Final& final = finales[f];
      final.clase = c.clase;
      final.puntos_ajenos = final.n_puntos = c.n_puntos;
      final.acabado = 0;
      memcpy(final.xy, c.xy, 8 * c.n_puntos);
      memcpy(final.salto, c.salto, c.n_puntos);
      gen.nace(i, final, f, k == op.finales - 1 && de_persona(cual) ? &c : nullptr);
    }
  }
  // Si el último final de un comienzo es el de quien lo empezó
  bool de_persona(int comienzo) const { return op.con_persona && comienzos[comienzo].n_entero; }
  // Una clase al azar entre las que la red ve al menos un 30 % de probables que la que más
  static int clase_parecida(const float* pesos, const float* estado, Azar& azar) {
    alignas(64) float logits[NUM_CLASES];
    Generador::logits_clase(pesos, estado, logits);
    const float maximo = *std::max_element(logits, logits + NUM_CLASES);
    std::vector<std::pair<float, int>> candidatas;  // su peso y cuál es
    double total = 0;
    for (int k = 0; k < NUM_CLASES; k++)
      if (logits[k] > maximo + logf(.3f)) {
        candidatas.push_back({expf(logits[k] - maximo), k});
        total += candidatas.back().first;
      }
    double sorteo = azar.uniforme() * total;
    for (auto& [peso, clase] : candidatas) {
      sorteo -= peso;
      if (sorteo <= 0) return clase;
    }
    return candidatas.back().second;
  }

  // ===== 2. la nota, si se reconoce y la foto =====
  void pone_notas(Generador& gen) {
    constexpr int DE_UNA_VEZ = 16;
    const int total = finales.size();
    std::vector<Dibujo> dibujos(DE_UNA_VEZ);
    for (int i; (i = cola_finales.fetch_add(DE_UNA_VEZ)) < total;) {
      const int n = std::min(DE_UNA_VEZ, total - i);
      for (const Lector& lector : lectores) mira(gen.red, lector, &finales[i], n, dibujos);
      for (int k = i; k < i + n; k++) pinta(finales[k], &fotos[(size_t)k * PIXELES_FOTO]);
    }
  }
  static void mira(Hilo& red, const Lector& lector, Final* finales, int n,
                   std::vector<Dibujo>& dibujos) {
    std::vector<Final*> suyos;
    std::vector<const Dibujo*> punteros;
    const bool pone_nota = !lector.cabeza.empty();
    for (int k = 0; k < n; k++) {
      if (lector.solo_clase != TODAS && finales[k].clase != lector.solo_clase) continue;
      float xy[MAX_FICHAS_FINAL][2];
      centra(finales[k], xy);
      Dibujo& d = dibujos[suyos.size()];
      en_fichas(xy, finales[k].salto, finales[k].n_puntos, true, d);
      d.clase = finales[k].clase;
      d.sabe_desde = pone_nota ? 0 : NUNCA;
      suyos.push_back(&finales[k]);
      punteros.push_back(&d);
    }
    lee_en_punados(red, *lector.paquetes, lector.pesos, punteros.data(), punteros.size(), 1800,
                   [&](int k, const float* estado) {
                     const int n_fichas = punteros[k]->n_fichas;
                     if (pone_nota)
                       suyos[k]->nota = lector.cabeza[0].puntua(estado, n_fichas);
                     else
                       suyos[k]->reconoce = prob_clase(
                           lector.pesos, estado + (size_t)(n_fichas - 1) * ANCHO, suyos[k]->clase);
                   });
  }
  static float prob_clase(const float* pesos, const float* estado, int clase) {
    alignas(64) float logits[NUM_CLASES];
    Generador::logits_clase(pesos, estado, logits);
    const float maximo = *std::max_element(logits, logits + NUM_CLASES);
    float suma = 0;
    for (float logit : logits) suma += expf(logit - maximo);
    return expf(logits[clase] - maximo) / suma;
  }
  static void pinta(const Final& final, uint8_t* foto) {
    float x[MAX_FICHAS_FINAL], y[MAX_FICHAS_FINAL];
    uint8_t empieza[MAX_FICHAS_FINAL];
    for (int t = 0; t < final.n_puntos; t++) {
      x[t] = final.xy[t][0];
      y[t] = final.xy[t][1];
      empieza[t] = final.salto[t];
    }
    empieza[0] = 1;
    foto::pinta_uno(x, y, empieza, final.n_puntos, GROSOR_FOTO, foto);
  }

  // ===== 3. el juez de fotos =====
  // Le deja las fotos y qué se había pedido en cada una, le avisa con un byte por una tubería y
  // espera el suyo por la otra. Él deja la probabilidad que da a lo pedido
  void pregunta_al_juez() {
    auto no_va = [&](const char* que) {
      fprintf(stderr, "el juez de fotos no contesta: %s\n", que);
      _exit(1);
    };
    std::vector<uint8_t> clases;
    for (auto& f : finales) clases.push_back(f.clase);
    auto deja = [&](const char* final_ruta, const std::vector<uint8_t>& bytes) {
      FILE* fichero = fopen((op.fotos + final_ruta).c_str(), "wb");
      if (!fichero) no_va(final_ruta);
      const bool mal = fwrite(bytes.data(), 1, bytes.size(), fichero) != bytes.size();
      if (fclose(fichero) || mal) no_va(final_ruta);
    };
    deja(".fotos", fotos);
    deja(".cosas", clases);
    char aviso = 'v';
    if (write(tuberia_va, &aviso, 1) != 1 || read(tuberia_viene, &aviso, 1) != 1) no_va("tubería");
    FILE* fichero = fopen((op.fotos + ".prob").c_str(), "rb");
    if (!fichero || fread(prob_foto.data(), 4, prob_foto.size(), fichero) != prob_foto.size())
      no_va(".prob");
    fclose(fichero);
    for (size_t i = 0; i < finales.size(); i++) finales[i].foto = prob_foto[i];
  }

  // ===== 4. el mérito =====
  float premio(const Final& f, float distinto) const {
    return (f.nota - NOTA_MEDIA) / NOTA_DESVIO + op.peso_reconoce * logf(f.reconoce + .05f) +
           op.peso_foto * logf(f.foto + .05f) + op.peso_distinto * distinto;
  }
  // Sumas de una vuelta, para el registro
  struct Cuentas {
    double nota = 0, reconoce = 0, foto = 0, puntos = 0, premio = 0, reparto = 0;
    double distancia = 0, parejas = 0;
    int sin_acabar = 0, de_persona = 0, persona_mejor = 0;
  };
  // Lo que se diferencia cada foto de las otras n - 1, de media: uno menos el coseno
  std::vector<float> distintos(size_t primero, int n, Cuentas& cuentas) const {
    std::vector<float> norma(n), distinto(n, 0);
    auto foto_de = [&](int i) { return &fotos[(primero + i) * PIXELES_FOTO]; };
    for (int i = 0; i < n; i++) {
      const uint8_t* foto = foto_de(i);
      double suma = 0;
      for (int t = 0; t < PIXELES_FOTO; t++) suma += foto[t] * (double)foto[t];
      norma[i] = sqrt(suma) + 1;
    }
    for (int i = 0; i < n; i++)
      for (int j = i + 1; j < n; j++) {
        const uint8_t *una = foto_de(i), *otra = foto_de(j);
        int64_t producto = 0;
        for (int t = 0; t < PIXELES_FOTO; t++) producto += (int)una[t] * otra[t];
        const float distancia = 1 - producto / (norma[i] * norma[j]);
        distinto[i] += distancia / (n - 1);
        distinto[j] += distancia / (n - 1);
        cuentas.distancia += distancia;
        cuentas.parejas++;
      }
    return distinto;
  }
  // Reparte el mérito entre los finales de un comienzo
  void reparte_en_grupo(int comienzo, Cuentas& cuentas) {
    const size_t primero = (size_t)comienzo * op.finales;
    Final* suyos = &finales[primero];
    const bool persona = de_persona(comienzo);
    const int n = persona ? op.finales - 1 : op.finales;  // los de la red
    const std::vector<float> distinto = distintos(primero, n, cuentas);
    std::vector<float> premios(n);
    float peor = 1e9;
    int acabados = 0;
    for (int i = 0; i < n; i++) {
      const Final& f = suyos[i];
      cuentas.nota += f.nota;
      cuentas.reconoce += f.reconoce;
      cuentas.foto += f.foto;
      cuentas.puntos += f.n_puntos - f.puntos_ajenos;
      cuentas.sin_acabar += !f.acabado;
      premios[i] = premio(f, distinto[i]);
      if (f.acabado) {
        peor = std::min(peor, premios[i]);
        acabados++;
      }
    }
    double media = 0, varianza = 0;
    for (int i = 0; i < n; i++) {
      // los que no acabaron, uno menos que el peor de los otros
      if (!suyos[i].acabado) premios[i] = (acabados ? peor : 0) - 1;
      media += premios[i] / n;
    }
    for (float p : premios) varianza += (p - media) * (p - media) / n;
    const double desvio = sqrt(varianza);
    cuentas.premio += media;
    cuentas.reparto += desvio;
    for (int i = 0; i < n; i++)
      suyos[i].merito = std::clamp((premios[i] - media) / (desvio + .25), -2.5, 2.5);
    if (!persona) return;
    // el de la persona no entra en la media, y solo se aprende de él si la supera
    Final& suyo = suyos[n];
    suyo.merito =
        suyo.acabado ? std::clamp((premio(suyo, 0) - media) / (desvio + .25), 0., 2.5) : 0;
    cuentas.de_persona++;
    cuentas.persona_mejor += suyo.merito > 0;
  }
  void reparte_merito(Azar& azar, int paso) {
    Cuentas cuentas;
    for (int comienzo = 0; comienzo < op.comienzos; comienzo++) reparte_en_grupo(comienzo, cuentas);
    // de los que salen como la media no hay nada que aprender
    orden.clear();
    for (size_t i = 0; i < finales.size(); i++)
      if (fabsf(finales[i].merito) > .02f) orden.push_back(i);
    for (size_t i = orden.size(); i > 1; i--) std::swap(orden[i - 1], orden[azar.entero(i)]);
    lote_desde = lote_hasta = 0;
    vueltas++;

    const double de_la_red = finales.size() - cuentas.de_persona, t = ahora();
    if (cuentas.de_persona)
      printf("  de la persona: %d finales, %d mejores que los suyos\n", cuentas.de_persona,
             cuentas.persona_mejor);
    printf(
        "vuelta %d paso %d | premio %.3f reparto %.3f | nota %.3f reconoce %.3f foto %.3f | "
        "añade %.1f sin acabar %.3f distintos %.3f | frenado %.3f | "
        "hacer %.1f s puntuar %.1f fotos %.1f\n",
        vueltas, paso, cuentas.premio / op.comienzos, cuentas.reparto / op.comienzos,
        cuentas.nota / de_la_red, cuentas.reconoce / de_la_red, cuentas.foto / de_la_red,
        cuentas.puntos / de_la_red, cuentas.sin_acabar / de_la_red,
        cuentas.distancia / cuentas.parejas, decisiones ? frenadas / decisiones : 0.,
        t_hechos - t_inicio, t_puntuados - t_hechos, t - t_puntuados);
    decisiones = frenadas = 0;
  }
};
