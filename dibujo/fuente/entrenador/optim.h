// Optimizador: Muon para las matrices de bl.*, AdamW para el resto, y media móvil de los pesos
#pragma once
#include "red.h"
// a + peso_b·(b - a): media móvil como torch.lerp, que cambia de fórmula en 0,5
EN_LINEA v16 interpola(v16 a, v16 b, float peso_b) {
  return peso_b < .5f ? _mm512_fmadd_ps(repite16(peso_b), _mm512_sub_ps(b, a), a)
                      : _mm512_fnmadd_ps(_mm512_sub_ps(b, a), repite16(1 - peso_b), b);
}
// Pesos, gradiente y estado del optimizador: vectores de TABLA.total floats con todos los tensores
// seguidos. El trabajo va en tareas que se reparten los hilos
struct Optim {
  float *pesos, *grad;         // el gradiente, ya sumado entre hilos y sin recortar
  float *momento1, *momento2;  // medias del gradiente y de su cuadrado; Muon solo usa la primera
  float* media;                // media móvil de los pesos: la red que se guarda
  struct Tarea {
    int tensor;           // índice en TABLA
    size_t desde, hasta;  // su sitio en los vectores; solo para AdamW
  };
  std::vector<Tarea> tareas;  // una por tensor: primero las de Muon y luego las de AdamW
  Optim() {
    pesos = reserva<float>(TABLA.total);
    grad = reserva<float>(TABLA.total);
    momento1 = reserva<float>(TABLA.total);
    momento2 = reserva<float>(TABLA.total);
    media = reserva<float>(TABLA.total);
    // delante las matrices más grandes, que son las que más tardan
    for (int paso_mem : {ANCHO_DENSA, ANCHO})
      for (size_t i = 0; i < TABLA.tensores.size(); i++)
        if (TABLA.tensores[i].con_muon && TABLA.tensores[i].paso_mem == paso_mem)
          tareas.push_back({(int)i, 0, 0});
    for (size_t i = 0; i < TABLA.tensores.size(); i++) {
      const Tens& t = TABLA.tensores[i];
      if (!t.con_muon) tareas.push_back({(int)i, t.inicio, t.inicio + t.tam});
    }
  }
  // Espacio de trabajo de cada hilo
  struct Mesa {
    bf* O;                    // la matriz que se va haciendo ortogonal, ANCHO × columnas
    bf *gram, *cambio;        // O·Oᵀ y el polinomio que la multiplica, ANCHO × ANCHO
    bf *paneles, *paneles2;   // paneles2 no se usa
    bf* tmp;                  // para Paquetes::arma
    float *floats, *floats2;  // floats2 no se usa
    Mesa() {
      O = reserva<bf>(ANCHO * ANCHO_DENSA);
      gram = reserva<bf>(ANCHO * ANCHO);
      cambio = reserva<bf>(ANCHO * ANCHO);
      paneles = reserva<bf>(ANCHO * ANCHO_DENSA);
      paneles2 = reserva<bf>(ANCHO * ANCHO_DENSA);
      tmp = reserva<bf>(ANCHO * ANCHO_DENSA + 4096);
      floats = reserva<float>(ANCHO * ANCHO_DENSA);
      floats2 = reserva<float>(ANCHO * ANCHO_DENSA);
    }
  };
  // Newton-Schulz de 5 pasos en bf16, con los mismos redondeos que torch.optim.Muon. Entra en
  // mesa.floats (ANCHO × columnas) y sale en mesa.O. Cada paso, con G = O·Oᵀ:
  //   O = aO + (bG + cG²)·O,  a = 3.4445, b = -4.7750 y c = 2.0315
  static void ortogonal(Mesa& mesa, int columnas) {
    const size_t n = (size_t)ANCHO * columnas;
    // O = entrada / norma de la entrada, pasada por bf16 como hace torch
    floats_a_bf(mesa.floats, mesa.O, n);
    double suma = 0;
    for (size_t i = 0; i < n; i += 16) {
      v16 v = lee16_bf(mesa.O + i);
      suma += suma16(_mm512_mul_ps(v, v));
    }
    alignas(64) float norma[32] = {(float)std::sqrt(suma)};
    alignas(64) bf norma_bf[32];
    floats_a_bf(norma, norma_bf, 32);
    alignas(64) bf solo_norma[16] = {norma_bf[0]};
    v16 divisor = repite16(std::max(_mm512_cvtss_f32(lee16_bf(solo_norma)), 1e-7f));
    for (size_t i = 0; i < n; i += 32)
      escribe32_bf(mesa.O + i, _mm512_div_ps(lee16_bf(mesa.O + i), divisor),
                   _mm512_div_ps(lee16_bf(mesa.O + i + 16), divisor));

    for (int paso = 0; paso < 5; paso++) {
      // gram = O·Oᵀ
      empaqueta_traspuesta(mesa.O, columnas, ANCHO, columnas, mesa.paneles, columnas * 16);
      mm(mesa.O, columnas, mesa.paneles, columnas * 16, mesa.floats, ANCHO, ANCHO, columnas, ANCHO,
         false);
      floats_a_bf(mesa.floats, mesa.gram, ANCHO * ANCHO);
      // cambio = b·gram + c·gram²
      empaqueta(mesa.gram, ANCHO, ANCHO, ANCHO, mesa.paneles, ANCHO * 16);
      mm(mesa.gram, ANCHO, mesa.paneles, ANCHO * 16, mesa.floats, ANCHO, ANCHO, ANCHO, ANCHO,
         false);
      for (int i = 0; i < ANCHO * ANCHO; i += 32) {
        v16 v0 = _mm512_fmadd_ps(lee16(mesa.floats + i), repite16(2.0315f),
                                 _mm512_mul_ps(lee16_bf(mesa.gram + i), repite16(-4.7750f)));
        v16 v1 = _mm512_fmadd_ps(lee16(mesa.floats + i + 16), repite16(2.0315f),
                                 _mm512_mul_ps(lee16_bf(mesa.gram + i + 16), repite16(-4.7750f)));
        escribe32_bf(mesa.cambio + i, v0, v1);
      }
      // O = a·O + cambio·O
      empaqueta(mesa.O, columnas, ANCHO, columnas, mesa.paneles, ANCHO * 16);
      mm(mesa.cambio, ANCHO, mesa.paneles, ANCHO * 16, mesa.floats, columnas, ANCHO, ANCHO,
         columnas, false);
      for (size_t i = 0; i < n; i += 32)
        escribe32_bf(
            mesa.O + i,
            _mm512_fmadd_ps(lee16_bf(mesa.O + i), repite16(3.4445f), lee16(mesa.floats + i)),
            _mm512_fmadd_ps(lee16_bf(mesa.O + i + 16), repite16(3.4445f),
                            lee16(mesa.floats + i + 16)));
    }
  }
  // Hace una tarea. num_paso: 1, 2, 3...; recorte: factor de recorte del gradiente; inercia: lo que
  // conserva la media móvil de los pesos
  void aplica(const Tarea& tarea, Mesa& mesa, float lr, int num_paso, float recorte,
              float inercia) {
    const Tens& t = TABLA.tensores[tarea.tensor];
    if (t.con_muon) {  // Muon: momento .95 de Nesterov, matriz ortogonal, decaimiento .01
      const size_t n = (size_t)t.filas_mem * t.paso_mem;
      float *peso = pesos + t.inicio, *g = grad + t.inicio;
      float *momento = momento1 + t.inicio, *media_t = media + t.inicio;
      for (size_t i = 0; i < n; i += 16) {
        v16 recortado = _mm512_mul_ps(lee16(g + i), repite16(recorte));
        v16 nuevo = interpola(lee16(momento + i), recortado, 1 - .95f);
        escribe16(momento + i, nuevo);
        escribe16(mesa.floats + i, interpola(recortado, nuevo, .95f));
      }
      ortogonal(mesa, t.paso_mem);
      const v16 decae = repite16(1 - lr * .01f);
      const v16 tam_paso =
          repite16(lr * (t.filas > t.columnas ? sqrtf(float(t.filas) / t.columnas) : 1.f));
      for (size_t i = 0; i < n; i += 16) {
        v16 nuevo =
            _mm512_fnmadd_ps(tam_paso, lee16_bf(mesa.O + i), _mm512_mul_ps(lee16(peso + i), decae));
        escribe16(peso + i, nuevo);
        escribe16(media_t + i, interpola(lee16(media_t + i), nuevo, 1 - inercia));
      }
    } else {  // AdamW: betas .9 y .98, sin decaimiento, a 0,15 de lr
      const double sesgo1 = 1 - pow(.9, num_paso), raiz_sesgo2 = sqrt(1 - pow(.98, num_paso));
      const v16 menos_lr = repite16(float(-lr * .15 / sesgo1));
      const v16 raiz2 = repite16(float(raiz_sesgo2)), epsilon = repite16(1e-8f);
      for (size_t i = tarea.desde; i < tarea.hasta; i += 16) {
        v16 g = _mm512_mul_ps(lee16(grad + i), repite16(recorte));
        v16 m1 = interpola(lee16(momento1 + i), g, .1f);
        v16 m2 = _mm512_fmadd_ps(_mm512_mul_ps(g, g), repite16(.02f),
                                 _mm512_mul_ps(lee16(momento2 + i), repite16(.98f)));
        escribe16(momento1 + i, m1);
        escribe16(momento2 + i, m2);
        v16 divisor = _mm512_add_ps(_mm512_div_ps(_mm512_sqrt_ps(m2), raiz2), epsilon);
        v16 nuevo = _mm512_fmadd_ps(menos_lr, _mm512_div_ps(m1, divisor), lee16(pesos + i));
        escribe16(pesos + i, nuevo);
        escribe16(media + i, interpola(lee16(media + i), nuevo, 1 - inercia));
      }
    }
  }
};
