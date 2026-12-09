/// <reference types="expo/types" />

// Metro resuelve cada asset importado a un id numerico. Vive en `lib/` a
// proposito: `expo start` reescribe el include del tsconfig y borra su propio
// `expo-env.d.ts`, pero no toca esta carpeta.
declare module "*.ttf" {
  const asset: number;
  export default asset;
}

declare module "*.png" {
  const asset: number;
  export default asset;
}
