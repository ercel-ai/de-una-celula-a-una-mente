// Derivadas de nca.cpp contra diferencias finitas, con la red ya entrenada y la hoja a medio
// crecer.
//
//   g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -I ../entrenamiento
//       gradiente-letras.cpp -o gradiente-letras
//   ./gradiente-letras red.bin     desde la carpeta de T.bin y S.bin
//
// Por cada bloque se mueve la red un poco a lo largo de su propio gradiente: el error tiene que
// cambiar justo lo que mide ese gradiente. El paso se achica hasta que mover los números no apague
// ni encienda ninguna célula, porque ahí el error da un salto y no tiene derivada.
#define main entrena
#include "nca.cpp"
#undef main

constexpr int PASOS_ANTES = 30;  // los que da la hoja antes de empezar a medir
constexpr int PASOS = 24;

// Una letra a medio crecer y lo que hace falta para medir su error después de dar PASOS más.
class Ensayo {
 public:
  Ensayo(const Red& red, const Formas& formas, int forma)
      : forma_(forma), dibujo_(formas.dibujo(forma)), pasos_(PASOS) {
    siembra(a_medio_crecer_, formas.semilla(forma));
    Azar azar{99};
    for (int i = 0; i < PASOS_ANTES; i++)
      da_paso(red, red.gen[forma], nullptr, a_medio_crecer_, nullptr, pasos_[0], azar);
  }

  // En 64 bits, porque se van a restar dos errores casi iguales.
  double error(const Red& red) {
    hoja_ = a_medio_crecer_;
    Azar azar{12345};
    vivas_.clear();
    for (Paso& paso : pasos_) {
      da_paso(red, red.gen[forma_], nullptr, hoja_, nullptr, paso, azar);
      vivas_.insert(vivas_.end(), paso.viva, paso.viva + CELULAS);
    }
    double suma = 0;
    for (int i = 0; i < CELULAS; i++)
      for (int c = 0; c < DIBUJADOS; c++) {
        const double diferencia = double(hoja_.celula[sitio(i)][c]) - dibujo_[i * DIBUJADOS + c];
        suma += PESO_CANAL[c] * diferencia * diferencia;
      }
    return suma / (CELULAS * DIBUJADOS);
  }

  // El gradiente de los pasos que dio la última llamada a error().
  void deriva(const Red& red, Red& gradiente) {
    memset(&gradiente, 0, sizeof gradiente);
    // No vale deriva_error: suma además un empujón hacia dentro que no está en el error medido.
    Hoja error{};
    for (int i = 0; i < CELULAS; i++)
      for (int c = 0; c < DIBUJADOS; c++) {
        const float diferencia = hoja_.celula[sitio(i)][c] - dibujo_[i * DIBUJADOS + c];
        error.celula[sitio(i)][c] = 2 * PESO_CANAL[c] * diferencia / (CELULAS * DIBUJADOS);
      }
    for (int i = PASOS - 1; i >= 0; i--) deshace_paso(red, pasos_[i], error, gradiente);
    copy_n(gradiente.sesgo, OCULTAS, gradiente.gen[forma_]);
  }

  // Qué células estaban vivas en cada paso de la última llamada a error().
  const vector<uint8_t>& vivas() const { return vivas_; }

 private:
  const int forma_;
  const float* dibujo_;
  vector<Paso> pasos_;
  Hoja a_medio_crecer_;
  Hoja hoja_;
  vector<uint8_t> vivas_;
};

struct Bloque {
  const char* nombre;
  size_t desde;
  int cuantos;
};

static void comprueba_bloque(const Bloque& bloque, int forma, Ensayo& ensayo, const Red& red,
                             const Red& gradiente, const vector<uint8_t>& vivas) {
  const float* pendiente = en_fila(gradiente) + bloque.desde;
  const double calculado = sqrt(suma_de_cuadrados(pendiente, bloque.cuantos));
  static Red movida;
  for (double paso = 2e-2; paso > 1e-6; paso /= 2) {
    double errores[2];
    bool mismas_vivas = true;
    for (int lado = 0; lado < 2; lado++) {
      movida = red;
      float* numeros = en_fila(movida) + bloque.desde;
      const double cuanto = lado == 0 ? paso : -paso;
      for (int i = 0; i < bloque.cuantos; i++) numeros[i] += cuanto * pendiente[i] / calculado;
      errores[lado] = ensayo.error(movida);
      mismas_vivas &= ensayo.vivas() == vivas;
    }
    if (!mismas_vivas) continue;
    printf("%s forma %d: %.6g medido, %.6g calculado, paso %.1g\n", bloque.nombre, forma,
           (errores[0] - errores[1]) / (2 * paso), calculado, paso);
    return;
  }
}

int main(int argc, char** argv) {
  if (argc != 2) para("uso: gradiente-letras red.bin");
  static Estado estado;
  lee_red(argv[1], estado);
  const Red& red = estado.red;
  const Formas formas = lee_formas(".", "");
  for (int forma : {0, 4, 17}) {
    Ensayo ensayo(red, formas, forma);
    ensayo.error(red);
    const vector<uint8_t> vivas = ensayo.vivas();
    static Red gradiente;
    ensayo.deriva(red, gradiente);
    const Bloque bloques[] = {
        {"W1", offsetof(Red, pesos1) / sizeof(float), VISTA * OCULTAS},
        {"b1", offsetof(Red, sesgo) / sizeof(float), OCULTAS},
        {"W2", offsetof(Red, pesos2) / sizeof(float), OCULTAS * CANALES},
        {"gen", (offsetof(Red, gen) + forma * sizeof red.gen[0]) / sizeof(float), OCULTAS},
    };
    for (const Bloque& bloque : bloques)
      comprueba_bloque(bloque, forma, ensayo, red, gradiente, vivas);
  }
}
