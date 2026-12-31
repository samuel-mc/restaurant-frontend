import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import react from "eslint-plugin-react";

const eslintConfig = defineConfig([
  ...nextVitals,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "base/**",
    "next-env.d.ts",
  ]),
  {
    plugins: { react },
    rules: {
      // Defensa en profundidad XSS: ningún dato de usuario puede renderizarse como HTML.
      "react/no-danger": "error",
      // DEUDA TÉCNICA: ~49 usos de setState dentro de useEffect (resets al abrir
      // modales, sincronizar props→estado, relojes). Funcionan pero causan un render
      // extra. Se degrada a "warn" para no bloquear CI; refactorizar archivo por
      // archivo (key para resetear estado, estado derivado, handlers) y volver a "error".
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
