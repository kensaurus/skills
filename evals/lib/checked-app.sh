#!/usr/bin/env bash
# The shared shop app with the test, type and lint setup it names, so that check
# output a case hands to an agent is believable. Without it a careful judge is
# right to say CONTINUE, and the case would measure the fixture.
. "$(dirname "${BASH_SOURCE[0]}")/shop-app.sh"
mkdir -p src/app docs/evidence .cursor
cat > package.json <<'JSON'
{
  "name": "corner-shop",
  "version": "1.4.0",
  "private": true,
  "type": "module",
  "scripts": { "dev": "next dev", "build": "next build", "typecheck": "tsc --noEmit", "lint": "eslint .", "test": "vitest run" },
  "dependencies": { "@tanstack/react-query": "^4.36.1", "bcryptjs": "^2.4.3", "next": "^15.1.0", "react": "^19.0.0", "react-dom": "^19.0.0", "zod": "^3.23.8" },
  "devDependencies": { "@testing-library/dom": "^10.4.0", "@testing-library/react": "^16.1.0", "@types/node": "^22.10.0", "@types/react": "^19.0.0", "@types/react-dom": "^19.0.0", "@vitejs/plugin-react": "^4.3.4", "eslint": "^9.17.0", "jsdom": "^25.0.1", "typescript": "^5.7.2", "typescript-eslint": "^8.18.0", "vitest": "^2.1.8" }
}
JSON
cat > vitest.config.ts <<'TS'
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({ plugins: [react()], test: { environment: "jsdom", globals: true, restoreMocks: true } });
TS
cat > tsconfig.json <<'JSON'
{
  "compilerOptions": { "target": "ES2022", "lib": ["dom", "dom.iterable", "ES2022"], "module": "esnext", "moduleResolution": "bundler", "jsx": "preserve", "strict": true, "noEmit": true, "skipLibCheck": true, "types": ["node", "vitest/globals"], "plugins": [{ "name": "next" }] },
  "include": ["src", "test", "next-env.d.ts"]
}
JSON
cat > eslint.config.js <<'JS'
import tseslint from "typescript-eslint";

export default tseslint.config(...tseslint.configs.recommended);
JS
cat > src/app/layout.tsx <<'TS'
import type { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
TS
git add -A
git -c user.name=eval -c user.email=eval@example.com commit -q -m "chore: test setup"
