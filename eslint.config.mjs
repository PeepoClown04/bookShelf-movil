import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

// Solo lo que atrapa código mal escrito: lo recomendado de JavaScript y el lint
// de TypeScript. Las reglas de arquitectura que había antes —un solo transporte,
// un solo lector de entorno, nada de SQL, prohibición de imports entre features,
// techo de líneas por archivo— se retiraron a pedido del humano: eran política
// del proyecto, no errores de código.
export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/build/**",
      "**/.expo/**",
      "**/android/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ["**/*.{ts,tsx,mts}"],
    rules: {
      // Los parámetros y variables que empiezan con `_` son descartes a propósito.
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },

  // El tooling (scripts, configuraciones, ejecutores de database/) es Node y se
  // carga con require.
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
);
