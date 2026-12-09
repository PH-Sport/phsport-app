---
paths:
  - "vercel.json"
  - "middleware.ts"
  - "lib/supabase/**"
---

# Región y middleware

**La app corre en Dublín porque la base está en Irlanda** (`vercel.json`,
`regions: ["dub1"]`). Sin eso Vercel la ponía en Washington y cada consulta
desde el servidor cruzaba el Atlántico: 1,3–3,5 s en empezar a responder. Si
algún día la base se muda, se muda esto con ella. Y **cada consulta a la base
que se añada al middleware la pagan todas las navegaciones**: lo que el
servidor necesite saber en cada petición debe viajar en la sesión
(`app_metadata`, que escribe la base; nunca `user_metadata`, que lo edita el
usuario). Para comprobar dónde corre, mirar la cabecera `x-vercel-id` de una
respuesta: `cdg1::dub1` es «entró por París, se ejecutó en Dublín».

**La lista de rutas del middleware se escribe a mano** (`config.matcher`: Next.js la
exige literal). Una pantalla del panel que no esté en ella se sirve sin sesión, se
asoma antes de saltar a la entrada y no renueva la sesión caducada; pasó con el
campograma y con Revisión (F2.1). `middleware.test.ts` falla si falta una carpeta de
`app/(dashboard)` o `/reset-password`: si añades una pantalla fuera de ese grupo
que también exija sesión, añádela a la lista y a la prueba.
