# LM — Plataforma de teoría musical, acordes y armonía

Plataforma digital integral de formación y exploración musical para principiantes, intermedios y avanzados.

## Documento de referencia

Esta app se basa en el **Documento Maestro de Especificaciones v1.0** (teoría musical, acordes y armonía).

## Stack

- Frontend: React + TypeScript + Tailwind CSS
- Audio: Tone.js / Web Audio API
- Backend: Supabase (PostgreSQL, Auth, Row Level Security)
- Motor musical: TypeScript independiente de la UI, con pruebas automatizadas

## Comandos

```bash
# Instalar dependencias
npm install

# Desarrollo (puerto 3000)
npm run dev

# Build de producción
npm run build

# Previsualizar build
npm run preview

# Linter de tipos
npm run lint

# Pruebas del motor musical
npm test
```

## Variables de entorno

Copia `.env.example` a `.env.local` y completa tus claves de Supabase:

```
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key-publico
```

## Estructura de carpetas

```
src/
  lib/           # supabaseClient, motor musical
  components/    # vistas y componentes de la app
  types.ts       # tipos compartidos (música, usuarios, pantallas)
supabase/        # migraciones SQL
```

## Principios de desarrollo

1. No desarrollar funcionalidades fuera del alcance aprobado de cada fase.
2. No modificar arquitectura sin documentar y justificar los cambios.
3. No duplicar lógica musical en diferentes módulos.
4. Mantener una única fuente de verdad para los cálculos musicales.
5. Implementar pruebas para las reglas del motor musical.
6. No avanzar de fase sin verificar los entregables.
7. Documentar decisiones técnicas.
8. Mantener arquitectura preparada para futuras funcionalidades.
9. No copiar código, contenidos protegidos ni identidad visual de plataformas de referencia.
10. Priorizar la precisión musical sobre los efectos visuales.
