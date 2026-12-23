/** @type {import('next').NextConfig} */
const nextConfig = {
  // La versión que se lee al final de Ajustes: el año y el mes en que se publicó. Se
  // calcula al compilar, así que no hay que acordarse de subirla.
  env: { NEXT_PUBLIC_APP_VERSION: new Date().toISOString().slice(0, 7).replace('-', '.') },
  outputFileTracingRoot: __dirname,
  experimental: {
    // Caché del Router del lado cliente: reutiliza el RSC de rutas ya visitadas
    // para que revisitar sea instantáneo (sin ida y vuelta al servidor). La
    // frescura de los datos la sigue garantizando SWR al montar/enfocar.
    staleTimes: {
      dynamic: 30,
      // Lo que se trae por adelantado (las pestañas). Una hora y no tres minutos: esas
      // páginas no llevan datos, y la app instalada se queda abierta todo el día.
      static: 3600,
    },
    // Mochi exporta todo desde un único punto de entrada; con webpack (el que usa
    // `next build` aquí), esto hace que cada página cargue solo los componentes que
    // importa. Lo recomienda su README.
    optimizePackageImports: ['mochi-ui'],
  },
  // Transpile packages if needed
  transpilePackages: [],
  async redirects() {
    return [
      { source: '/dashboard', destination: '/inicio', permanent: true },
      { source: '/dashboard/:path*', destination: '/inicio/:path*', permanent: true },
      { source: '/designs', destination: '/disenos', permanent: true },
      { source: '/designs/:path*', destination: '/disenos/:path*', permanent: true },
      { source: '/my-week', destination: '/mi-semana', permanent: true },
      { source: '/my-week/:path*', destination: '/mi-semana/:path*', permanent: true },
      // «Equipo» pasó a llamarse «Semana» también en la dirección (Mario, P2.11 de la
      // auditoría de cierre, 2026-12-04). Los enlaces viejos siguen sirviendo.
      { source: '/team', destination: '/semana', permanent: true },
      { source: '/team/:path*', destination: '/semana/:path*', permanent: true },
      { source: '/equipo', destination: '/semana', permanent: true },
      { source: '/equipo/:path*', destination: '/semana/:path*', permanent: true },
      { source: '/settings', destination: '/ajustes', permanent: true },
      { source: '/settings/:path*', destination: '/ajustes/:path*', permanent: true },
      { source: '/communications', destination: '/inicio', permanent: true },
      { source: '/communications/:path*', destination: '/inicio', permanent: true },
    ];
  },
};

module.exports = nextConfig;