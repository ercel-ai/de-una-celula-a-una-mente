// Generador de mundos: tejido con islas de hueco, a veces retocado como lo haria un visitante. Siempre conexo.
template <class Az> static void genera(Mundo &m, Az &z) {
  static const int TA[6][2] = {{18, 11}, {11, 18}, {18, 11}, {11, 18}, {16, 12}, {14, 14}};
  for (;;) {
    int q = z.k(6);
    m.W = TA[q][0];
    m.H = TA[q][1];
    int W = m.W, H = m.H;
    for (int i = 0; i < W * H; i++) m.libre[i] = 1;
    static thread_local short isla[CMAX];
    for (int i = 0; i < W * H; i++) isla[i] = -1;
    int muros = 0, k = 0;
    float dens = .12f + .32f * z.u();
    int lmax = 4 + z.k(11);
    int obj = dens * W * H;
    bool esq = z.k(2);
    if (esq)
      for (int i = 0; i < W * H; i++) {
        float x = (i % W + .5f) / W * 2 - 1, y = (i / W + .5f) / H * 2 - 1;
        if (x * x * x * x + y * y * y * y > 1.18f + .1f * z.u()) m.libre[i] = 0;
      }
    for (int t = 0; t < 3000 && muros < obj; t++) {
      int L = 3 + z.k(lmax - 2), c = z.k(W * H), d = z.k(6);
      short s[64];
      int n = 0;
      bool gr = z.k(4) == 0;
      auto vale = [&](int x) {
        if (x < 0 || !m.libre[x]) return false;
        int r = x / W, y = x % W;
        if (r == 0 || y == 0 || r == H - 1 || y == W - 1) return false;
        if (isla[x] >= 0 && isla[x] != k) return false;
        for (int j = 0; j < 6; j++) {
          int e = Mundo::vec(W, H, x, j);
          if (e >= 0 && isla[e] >= 0 && isla[e] != k) return false;
        }
        return true;
      };
      for (int i = 0; i < L; i++) {
        if (!vale(c)) break;
        s[n++] = c;
        if (gr) {
          int y = Mundo::vec(W, H, c, (d + 1) % 6);
          if (vale(y)) s[n++] = y;
        }
        int g = z.k(10);
        if (g < 2) d = (d + 1) % 6;
        else if (g < 4) d = (d + 5) % 6;
        c = Mundo::vec(W, H, c, d);
      }
      if (n < 3) continue;
      for (int i = 0; i < n; i++)
        if (isla[s[i]] != k) isla[s[i]] = k, muros++;
      k++;
    }
    for (int i = 0; i < W * H; i++)
      if (isla[i] >= 0) m.libre[i] = 0;
    if (z.k(3) == 0) {
      int r = 1 + z.k(8);
      for (int i = 0; i < r; i++) {
        int c = z.k(W * H);
        m.libre[c] ^= 1;
      }
    } // retoques sueltos
    if (m.cierra() && m.N > 70) return;
  }
}
