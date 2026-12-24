// Lo que comparten los tres programas que miden la red, examen/examen.cpp, placas/mide_placas.cpp y
// poda/apaga.cpp: entender la orden, leer los ficheros y redondear los pesos como van en la página.
// No está en nucleo.h porque ese se compila también para el navegador, donde no hay biblioteca.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <map>
#include <set>
#include <string>
#include <vector>
#include "nucleo.h"

[[noreturn]] inline void falla(const std::string& motivo) {
  fprintf(stderr, "%s\n", motivo.c_str());
  exit(1);
}

// ---- la orden

// Los argumentos que van por su sitio y, aparte, las opciones, que se pueden poner donde se quiera.
// Las que llevan un valor lo llevan detrás, separado por un espacio, como en nca.cpp.
struct Orden {
  std::vector<std::string> sueltos;
  std::map<std::string, std::string> opciones;

  Orden(int argc, char** argv, const std::set<std::string>& con_valor,
        const std::set<std::string>& sin_valor) {
    for (int i = 1; i < argc; i++) {
      const std::string argumento = argv[i];
      if (argumento.rfind("--", 0) != 0) {
        sueltos.push_back(argumento);
      } else if (con_valor.count(argumento)) {
        if (i + 1 == argc) falla("falta un valor detrás de " + argumento);
        opciones[argumento] = argv[++i];
      } else if (sin_valor.count(argumento)) {
        opciones[argumento] = "";
      } else {
        falla("no conozco la opción " + argumento);
      }
    }
  }

  bool tiene(const std::string& nombre) const { return opciones.count(nombre) > 0; }

  std::string texto(const std::string& nombre, const std::string& si_falta) const {
    return tiene(nombre) ? opciones.at(nombre) : si_falta;
  }

  long entero(const std::string& nombre, long si_falta) const {
    if (!tiene(nombre)) return si_falta;
    const std::string& valor = opciones.at(nombre);
    char* resto = nullptr;
    const long numero = strtol(valor.c_str(), &resto, 10);
    if (valor.empty() || *resto) falla(nombre + " necesita un número entero");
    return numero;
  }
};

// ---- dormirse o no

struct Sueno {
  bool duermen;
  ReglaDeSueno regla;
};

// Las cuatro opciones de la regla. Sin --vigilia no hay reloj y no se duerme nadie. Con --salto las
// células notan solas la herida, y no se les avisa si no se pide con --vigilia-herida.
inline Sueno lee_sueno(const Orden& orden) {
  if (!orden.tiene("--vigilia")) {
    if (orden.tiene("--vigilia-herida") || orden.tiene("--desgaste") || orden.tiene("--salto"))
      falla("--vigilia-herida, --desgaste y --salto solo valen con --vigilia");
    return {false, {}};
  }
  const long vigilia = orden.entero("--vigilia", 0);
  const double salto = atof(orden.texto("--salto", "0").c_str());
  const long tras_herida = orden.entero("--vigilia-herida", salto > 0 ? 0 : vigilia);
  const long desgaste = orden.entero("--desgaste", 1);
  constexpr long MAXIMO = 32767;  // el reloj guarda cada cuenta en 16 bits
  if (vigilia < 1 || vigilia > MAXIMO) falla("--vigilia va de 1 a 32767 pasos");
  if (tras_herida < 0 || tras_herida > MAXIMO) falla("--vigilia-herida va de 0 a 32767 pasos");
  if (desgaste < 0 || desgaste > MAXIMO) falla("--desgaste va de 0 a 32767");
  if (salto < 0) falla("--salto no puede ser negativo");
  return {true, {int(vigilia), int(tras_herida), int(desgaste), float(salto)}};
}

// Un paso con la regla que se haya pedido.
inline int paso(const Red& red, int forma, float* hoja, Azar& azar, Cambios& cambios, Reloj& reloj,
                const Sueno& sueno) {
  const auto un_paso = sueno.duermen ? paso<true> : paso<false>;
  return un_paso(red, red.genes[forma], hoja, azar, cambios, reloj, sueno.regla);
}

// ---- los ficheros

template <class T>
std::vector<T> lee_fichero(const std::string& ruta) {
  FILE* fichero = fopen(ruta.c_str(), "rb");
  if (!fichero) falla("no encuentro " + ruta);
  fseek(fichero, 0, SEEK_END);
  std::vector<T> datos(ftell(fichero) / sizeof(T));
  rewind(fichero);
  if (fread(datos.data(), sizeof(T), datos.size(), fichero) != datos.size())
    falla("no he podido leer " + ruta);
  fclose(fichero);
  return datos;
}

// Lee la red que guarda el entrenador y devuelve la vuelta en la que se guardó. Detrás de los pesos
// van las dos medias del optimizador, que aquí no hacen falta, y al final la vuelta.
inline long lee_red(const std::string& ruta, Red& red) {
  FILE* fichero = fopen(ruta.c_str(), "rb");
  if (!fichero) falla("no encuentro " + ruta);
  long vuelta = 0;
  const bool entera = fread(&red, sizeof red, 1, fichero) == 1 &&
                      fseek(fichero, -long(sizeof vuelta), SEEK_END) == 0 &&
                      fread(&vuelta, sizeof vuelta, 1, fichero) == 1;
  if (!entera) falla(ruta + " está cortado");
  fclose(fichero);
  return vuelta;
}

// Un bloque de pesos, redondeado a enteros de 16 bits con una escala común.
inline void redondea_bloque(float* pesos, size_t cuantos) {
  float mayor = 0;
  for (size_t i = 0; i < cuantos; i++) mayor = std::max(mayor, fabsf(pesos[i]));
  if (mayor == 0) return;
  const double escala = (double)mayor / 32767;
  for (size_t i = 0; i < cuantos; i++) pesos[i] = nearbyint(pesos[i] / escala) * escala;
}

// Redondea la red como exporta.py, para medir lo que corre en la página. Los genes van en uno o en
// más bloques seguidos; en grupos_de_formas, cuántas formas tiene cada uno.
inline void redondea_red(Red& red, const std::vector<int>& grupos_de_formas) {
  redondea_bloque(&red.entrada[0][0], ENTRADAS * OCULTAS);
  redondea_bloque(red.sesgo, OCULTAS);
  redondea_bloque(&red.salida[0][0], OCULTAS * CANALES);
  int primera = 0;
  for (const int cuantas : grupos_de_formas) {
    redondea_bloque(red.genes[primera], (size_t)cuantas * OCULTAS);
    primera += cuantas;
  }
}
